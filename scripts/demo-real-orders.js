'use strict';

// DEMO WITH THE STORE'S REAL ORDERS — for showing the program, not for running the shop.
// Builds a separate demo copy (the data-demo folder; the real data folder is never touched) from the website
// store's order export (Ecwid → My Sales → Orders → Export, e.g. orders_2026-12-02_18-51.csv), moves a run of
// recent ordinary days onto this week so the everyday screens look like a working day, and opens it at
// http://localhost:3001/admin. It's rebuilt fresh every time, so "today" is always today.
//
//   Windows: double-click demo-real-orders.bat (or drag the export file onto it)
//   node scripts/demo-real-orders.js [path/to/orders_….csv] [--port 3001] [--build-only]
//
// Safety: the demo has no Stripe, no live store connection and no backups, whatever .env says, so nothing in it
// can charge, refund or change a real order. It uses the .env password (if any) so a tablet can open it too.

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn } = require('node:child_process');

const ROOT = path.join(__dirname, '..');
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true) : null; };
const PORT = Number(flag('port')) || 3001;
const DEMO_DIR = path.join(ROOT, 'data-demo');
const DB_FILE = path.join(DEMO_DIR, 'orders.db');

const env = {};
try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2];
  }
} catch { /* no .env */ }

// The export: the file given, or the newest orders_….csv in the program folder, Downloads or Desktop.
function findExport() {
  const given = args.find((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1] === '--port'));
  if (given) return fs.existsSync(given) ? given : null;
  const places = [ROOT, path.join(os.homedir(), 'Downloads'), path.join(os.homedir(), 'Desktop')];
  const found = [];
  for (const dir of places) {
    try {
      for (const f of fs.readdirSync(dir)) {
        if (/^orders.*\.csv$/i.test(f)) found.push({ file: path.join(dir, f), at: fs.statSync(path.join(dir, f)).mtimeMs });
      }
    } catch { /* folder not there */ }
  }
  return found.sort((a, b) => b.at - a.at)[0]?.file || null;
}

async function build(file) {
  const { openDb } = require('../src/db');
  const { readSpreadsheet, importRows } = require('../src/importer');
  const { everydayWeek } = require('../src/demo-week');
  fs.mkdirSync(DEMO_DIR, { recursive: true });
  for (const f of ['orders.db', 'orders.db-wal', 'orders.db-shm']) fs.rmSync(path.join(DEMO_DIR, f), { force: true });
  const sheet = await readSpreadsheet(fs.readFileSync(file), path.basename(file));
  if (sheet.kind !== 'ecwid') throw new Error(`${path.basename(file)} isn't the website store's order export (Ecwid → My Sales → Orders → Export).`);
  const db = openDb(DB_FILE);
  const r = importRows(db, { headers: sheet.headers, rows: sheet.rows, mapping: {}, status: 'picked_up' });
  const closed = (env.PICKUP_CLOSED_DAYS ?? 'mon').toLowerCase().split(/[\s,]+/).map((d) => ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'].indexOf(d.slice(0, 3))).filter((n) => n >= 0);
  const week = everydayWeek(db, { closedWeekdays: closed });
  db.close();
  return { r, week };
}

(async () => {
  const file = findExport();
  if (!file) {
    console.log('\n  Couldn\'t find the store\'s order export (orders_….csv).');
    console.log('  Put it in the program folder, Downloads or the Desktop, or drag it onto demo-real-orders.bat.\n');
    process.exit(1);
  }
  console.log(`\n  Building the demo from ${path.basename(file)} …`);
  const { r, week } = await build(file);
  console.log(`  ${r.orders_created.toLocaleString()} real orders and ${r.customers_created.toLocaleString()} customers.`);
  for (const d of week.days) console.log(`    ${d.from} → ${d.to}: ${d.orders} order${d.orders === 1 ? '' : 's'}`);
  console.log(`  (His real days above moved onto this week, so the Prep board and Counter look like a working day.)`);
  console.log(`  This is a DEMO copy in the data-demo folder. The real program and its data are not touched.\n`);
  if (flag('build-only')) return;

  // Start the program on the demo copy, with nothing that can reach real money or the real store.
  const childEnv = { ...process.env };
  for (const k of Object.keys(childEnv)) if (/^(STRIPE_|ECWID_|BACKUP_DIR|DB_FILE|PORT$)/.test(k)) delete childEnv[k];
  for (const k of Object.keys(env)) if (/^(ADMIN_PASSWORD|SESSION_SECRET|PICKUP_|TAX_|SHOP_)/.test(k)) childEnv[k] = env[k];
  Object.assign(childEnv, { DB_FILE, PORT: String(PORT), BACKUP_DIR: 'off', STRIPE_DEMO: '0', ECWID_DEMO: '0',
    DEMO_LABEL: `A demo copy built from ${path.basename(file)}: his real orders, with recent ordinary days moved onto this week. Nothing here is live.`, OPEN_BROWSER: process.env.OPEN_BROWSER === '0' ? '0' : '1' });
  console.log(`  Opening http://localhost:${PORT}/admin  (close this window to stop the demo)\n`);
  const child = spawn(process.execPath, ['--no-warnings', path.join(ROOT, 'src', 'server.js')], { env: childEnv, stdio: 'inherit', cwd: ROOT });
  child.on('exit', (code) => process.exit(code ?? 0));
})().catch((err) => { console.error(`\n  ${err.message}\n`); process.exit(1); });
