'use strict';

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { openDb } = require('./db');
const { createApp } = require('./app');
const { createBackups } = require('./backup');

const PORT = Number(process.env.PORT) || 3000;
const DB_FILE = process.env.DB_FILE || path.join(__dirname, '..', 'data', 'orders.db');
// No password (or the old default "changeme") = no login screen, and for safety the program then only
// answers on this computer. Set a real ADMIN_PASSWORD to use it from other devices or to host it online.
const rawPassword = (process.env.ADMIN_PASSWORD || '').trim();
const ADMIN_PASSWORD = rawPassword && rawPassword !== 'changeme' ? rawPassword : null;
const HOST = ADMIN_PASSWORD ? (process.env.HOST || undefined) : '127.0.0.1';

// Keep staff logged in across restarts: use SESSION_SECRET, or a random one saved next to the database.
function sessionSecret() {
  if (process.env.SESSION_SECRET) return process.env.SESSION_SECRET;
  const file = path.join(path.dirname(DB_FILE), '.session-secret');
  try { return fs.readFileSync(file, 'utf8').trim(); } catch { /* create it */ }
  const secret = crypto.randomBytes(32).toString('hex');
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, secret, { mode: 0o600 }); } catch { /* in-memory only */ }
  return secret;
}

// Stripe DEMO: with no real Stripe settings, a local secret lets scripts/demo-stripe-orders.js send fake
// "customer paid" notices through the real Stripe webhook code. Off as soon as real Stripe is set up.
function stripeDemoSecret() {
  if (process.env.STRIPE_SECRET_KEY || process.env.STRIPE_WEBHOOK_SECRET || process.env.STRIPE_DEMO === '0') return '';
  const file = path.join(path.dirname(DB_FILE), '.stripe-demo-secret');
  try { return fs.readFileSync(file, 'utf8').trim(); } catch { /* create it */ }
  const secret = `whsec_demo_${crypto.randomBytes(24).toString('hex')}`;
  try { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, secret, { mode: 0o600 }); } catch { return ''; }
  return secret;
}
const demoSecret = stripeDemoSecret();

// Pickup days: PICKUP_CLOSED_DAYS=mon (comma-separated, blank = open every day) and optional
// PICKUP_HOURS_SUN=10:00-15:00 style overrides for any day. Defaults: closed Monday, Sunday 10-3.
function pickupDays() {
  const names = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const closed = (process.env.PICKUP_CLOSED_DAYS ?? 'mon').toLowerCase().split(/[\s,]+/).map((d) => d.slice(0, 3));
  const defaults = { sun: '10:00-15:00' };
  return names.map((n) => {
    if (closed.includes(n)) return null;
    const m = String(process.env[`PICKUP_HOURS_${n.toUpperCase()}`] ?? defaults[n] ?? '').match(/^(\d{2}:\d{2})\s*-\s*(\d{2}:\d{2})$/);
    return m ? { open: m[1], close: m[2] } : {};
  });
}

// Ecwid store (the website's online shop). With no token, demo orders are read from this file instead.
const ecwidLive = Boolean(process.env.ECWID_STORE_ID && process.env.ECWID_TOKEN);
const ecwidDemoFile = !ecwidLive && process.env.ECWID_DEMO !== '0' ? path.join(path.dirname(DB_FILE), 'ecwid-demo-orders.json') : null;

const db = openDb(DB_FILE);
// Automatic backups: a copy for each day, refreshed every hour, kept 30 days (BACKUP_DIR, BACKUP_KEEP_DAYS).
const keepDays = Number(process.env.BACKUP_KEEP_DAYS);
const backups = process.env.BACKUP_DIR === 'off' ? null : createBackups(db, {
  dir: path.resolve(process.env.BACKUP_DIR || path.join(path.dirname(DB_FILE), 'backups')),
  keepDays: Number.isInteger(keepDays) && keepDays > 0 ? keepDays : 30,
  onThisComputer: !process.env.BACKUP_DIR,   // the default folder sits next to the orders
});
backups?.start();
const app = createApp(db, {
  backups,
  adminPassword: ADMIN_PASSWORD,
  demoLabel: process.env.DEMO_LABEL || null,   // set by demo-real-orders: a DEMO tag in the header
  sessionSecret: sessionSecret(),
  stripe: {
    secretKey: process.env.STRIPE_SECRET_KEY || '',
    webhookSecret: process.env.STRIPE_WEBHOOK_SECRET || demoSecret,
    demo: Boolean(demoSecret),
    // Where customers land after paying an extra-weight link (e.g. your website).
    successUrl: process.env.STRIPE_SUCCESS_URL || 'https://stripe.com',
    ...(process.env.STRIPE_API_BASE ? { apiBase: process.env.STRIPE_API_BASE } : {}),  // for testing only
  },
  chargeCheck: { percent: process.env.CHARGE_CHECK_PERCENT, dollars: process.env.CHARGE_CHECK_DOLLARS },
  // VA Food Tax (1%) on orders taken in the program; website orders keep the tax they were charged.
  tax: { rate: process.env.TAX_RATE ?? '1', label: process.env.TAX_LABEL || 'VA Food Tax' },
  ecwid: {
    storeId: process.env.ECWID_STORE_ID || '',
    token: process.env.ECWID_TOKEN || '',
    demoFile: ecwidDemoFile,
    ...(process.env.ECWID_API_BASE ? { apiBase: process.env.ECWID_API_BASE } : {}),  // for testing only
  },
  pickup: {
    open: process.env.PICKUP_OPEN, close: process.env.PICKUP_CLOSE,
    slotMinutes: process.env.PICKUP_SLOT_MINUTES, slotMax: process.env.PICKUP_SLOT_MAX,
    leadMinutes: process.env.PICKUP_LEAD_MINUTES,
    days: pickupDays(),
  },
});
app.locals.stripe.start();
app.locals.ecwid.start();
// Behind a hosting proxy (Render, Railway, Fly, nginx…) this makes HTTPS detection and IPs correct.
if (process.env.TRUST_PROXY) app.set('trust proxy', process.env.TRUST_PROXY === 'true' ? true : process.env.TRUST_PROXY);

function openBrowser(url) {
  const [cmd, args] = process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]]
    : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  try { spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref(); } catch { /* no browser */ }
}

const server = app.listen(PORT, HOST, () => {
  const url = `http://localhost:${PORT}`;
  console.log('');
  console.log(`  Orders program:  ${url}/admin`);
  console.log(`  Online order form: ${url}/`);
  console.log(`  Database:        ${DB_FILE}`);
  console.log(`  Backups:         ${backups ? `${backups.status.dir} (every hour, kept ${backups.status.keep_days} days)` : 'off'}`);
  console.log(`  Login:           ${ADMIN_PASSWORD ? 'password required' : 'off — only this computer can open the program (set ADMIN_PASSWORD in .env to turn on)'}`);
  const ec = app.locals.ecwid.status;
  console.log(`  Ecwid store:     ${ec.enabled ? `connected (store ${ec.store_id}) — checking for orders every minute` : ec.demo ? 'demo mode (run demo-ecwid-orders.bat)' : 'not connected'}`);
  const st = app.locals.stripe.status;
  console.log(`  Stripe:          ${st.enabled ? `connected — checking for paid orders every minute${st.webhook ? ' (+ instant webhook)' : ''}` : 'not connected (add STRIPE_SECRET_KEY to .env)'}`);
  console.log('');
  console.log('  Keep this window open while using the program. Close it to stop.');
  if (process.env.OPEN_BROWSER === '1') openBrowser(`${url}/admin`);
});
server.on('error', (err) => {
  if (err.code === 'EADDRINUSE') {
    console.error(`\n  Port ${PORT} is already in use — the program is probably already running.`);
    console.error(`  Open http://localhost:${PORT}/admin in your browser.\n`);
    if (process.env.OPEN_BROWSER === '1') openBrowser(`http://localhost:${PORT}/admin`);
    process.exitCode = 1;
  } else throw err;
});
