'use strict';

const path = require('node:path');
const crypto = require('node:crypto');
const { EventEmitter } = require('node:events');
const express = require('express');
const { transaction } = require('./db');
const { findOrCreateCustomer, insertOrder, getOrderWithItems, listOrdersWithItems } = require('./orders');
const { readSpreadsheet, importRows, FIELDS, ImportError } = require('./importer');
const { createStripe } = require('./stripe');
const { createEcwid } = require('./ecwid');
const { itemTotals } = require('./reports');
const { listHolidays, saveHolidays, HolidayError } = require('./holidays');
const { holidayMenu } = require('./holiday-menu');
const { holidaySummary, holidayPickLists } = require('./holiday-summary');
const { holidayStock, saveHolidayStock, StockError } = require('./holiday-stock');
const { importHolidaySheets } = require('./holiday-sheets');
const { setActualWeight, setActualPrice } = require('./weigh');
const { slotsFor, slotCount, configure: configureSlots, assignSlotNumber, backfillSlotNumbers, pickupProblem, hoursOn, noticeProblem } = require('./slots');

// The shop's week (Sunday first): closed Monday, Sunday until 3 PM, otherwise the general hours.
const DEFAULT_DAYS = [{ open: '10:00', close: '15:00' }, null, {}, {}, {}, {}, {}];

const STATUSES = ['new', 'preparing', 'ready', 'picked_up', 'cancelled'];
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const OPEN_STATUSES = ['new', 'preparing', 'ready'];

function time(v) {
  const t = typeof v === 'string' ? v.trim() : '';
  if (t && !/^([01]\d|2[0-3]):[0-5]\d$/.test(t)) throw new ValidationError('Invalid time.');
  return t || null;
}

class ValidationError extends Error {}

function str(v, max = 500) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function validateOrder(body, db) {
  const name = str(body.name, 120);
  const email = str(body.email, 200).toLowerCase();
  const phone = str(body.phone, 40);
  const fulfillment = body.fulfillment === 'delivery' ? 'delivery' : 'pickup';
  const pickupDate = str(body.pickup_date, 20);
  const pickupTime = time(body.pickup_time);
  const deliveryAddress = str(body.delivery_address, 300);
  const notes = str(body.notes, 1000);

  if (!name) throw new ValidationError('Name is required.');
  if (!EMAIL_RE.test(email)) throw new ValidationError('A valid email is required.');
  if (!phone) throw new ValidationError('Phone number is required.');
  if (!pickupDate) throw new ValidationError(fulfillment === 'delivery' ? 'Please choose a delivery date.' : 'Please choose a pickup date.');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(pickupDate) || Number.isNaN(Date.parse(pickupDate))) throw new ValidationError('Invalid date.');
  if (fulfillment === 'delivery' && !deliveryAddress) throw new ValidationError('Delivery address is required.');
  if (!Array.isArray(body.items) || body.items.length === 0) throw new ValidationError('Add at least one item.');
  if (body.items.length > 50) throw new ValidationError('Too many items.');

  const getProduct = db.prepare('SELECT * FROM products WHERE id = ? AND active = 1');
  const items = body.items.map((it) => {
    const product = getProduct.get(Number(it.product_id));
    if (!product) throw new ValidationError('One of the selected products is not available.');
    const qty = Number(it.quantity);
    if (!Number.isFinite(qty) || qty <= 0 || qty > 500) throw new ValidationError(`Invalid quantity for ${product.name}.`);
    if (product.unit === 'each' && !Number.isInteger(qty)) throw new ValidationError(`${product.name} must be ordered in whole units.`);
    const quantity = Math.round(qty * 100) / 100;
    return {
      product,
      quantity,
      lineTotal: Math.round(quantity * product.price_cents),
      cut: str(it.cut_instructions, 300),
    };
  });

  return { name, email, phone, fulfillment, pickupDate, pickupTime, deliveryAddress, notes, items };
}

// ---------- Admin sessions ----------
// A signed, HttpOnly cookie keeps staff logged in (works in home-screen apps,
// unlike browser Basic-auth prompts).
const COOKIE = 'admin_session';
const SESSION_DAYS = 30;

function sign(secret, value) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}

function makeToken(secret) {
  const expires = String(Date.now() + SESSION_DAYS * 864e5);
  return `${expires}.${sign(secret, expires)}`;
}

function validToken(secret, token) {
  const [expires, sig] = String(token || '').split('.');
  if (!expires || !sig) return false;
  const expected = Buffer.from(sign(secret, expires));
  const given = Buffer.from(sig);
  return given.length === expected.length && crypto.timingSafeEqual(given, expected) && Number(expires) > Date.now();
}

function readCookie(req, name) {
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return null;
}

function passwordMatches(given, password) {
  const a = crypto.createHash('sha256').update(String(given ?? '')).digest();
  const b = crypto.createHash('sha256').update(password).digest();
  return crypto.timingSafeEqual(a, b);
}

// Simple in-memory brute-force protection: 10 failed logins per IP per 15 min.
function loginLimiter() {
  const failures = new Map();
  const WINDOW = 15 * 60 * 1000;
  return {
    blocked(ip) {
      const f = failures.get(ip);
      if (f && Date.now() - f.start > WINDOW) failures.delete(ip);
      return (failures.get(ip)?.count || 0) >= 10;
    },
    fail(ip) {
      const f = failures.get(ip) || { count: 0, start: Date.now() };
      f.count += 1;
      failures.set(ip, f);
    },
    reset(ip) { failures.delete(ip); },
  };
}

// Staff-entered orders (phone / walk-in): email and phone are optional, items can be anything.
function validateManualOrder(body, db) {
  const name = str(body.name, 120);
  const email = str(body.email, 200).toLowerCase();
  const phone = str(body.phone, 40);
  if (!name) throw new ValidationError('Customer name is required.');
  if (email && !EMAIL_RE.test(email)) throw new ValidationError('That email address doesn\'t look right.');
  const date = (v) => {
    const d = str(v, 20);
    if (d && !/^\d{4}-\d{2}-\d{2}$/.test(d)) throw new ValidationError('Invalid date.');
    return d || null;
  };
  const status = STATUSES.includes(body.status) ? body.status : 'new';
  const fulfillment = body.fulfillment === 'delivery' ? 'delivery' : 'pickup';
  if (!Array.isArray(body.items) || body.items.length === 0) throw new ValidationError('Add at least one item.');
  if (body.items.length > 100) throw new ValidationError('Too many items.');

  const byName = db.prepare('SELECT id FROM products WHERE name = ? COLLATE NOCASE');
  // Choices tapped on the holiday menu (Ribs: 5, ✓ Crack & tie…), kept like a website order's options.
  const OPTION_KINDS = new Set(['choice', 'yes', 'no', 'size', 'note']);
  const optionsOf = (list) => (Array.isArray(list) ? list.slice(0, 12) : [])
    .map((o) => ({ label: str(o?.label, 40), value: str(o?.value, 300), kind: OPTION_KINDS.has(o?.kind) ? o.kind : 'choice' }))
    .filter((o) => o.label && o.value);
  const items = body.items.map((it, i) => {
    const itemName = str(it.name, 200);
    if (!itemName) throw new ValidationError(`Item ${i + 1} needs a name.`);
    const quantity = Math.round(Number(it.quantity) * 100) / 100;
    if (!Number.isFinite(quantity) || quantity <= 0 || quantity > 10000) throw new ValidationError(`Invalid quantity for ${itemName}.`);
    const unitPriceCents = Math.round(Number(it.unit_price_cents) || 0);
    if (unitPriceCents < 0) throw new ValidationError(`Invalid price for ${itemName}.`);
    return {
      productId: byName.get(itemName)?.id ?? null,
      name: itemName,
      unit: it.unit === 'lb' ? 'lb' : 'each',
      quantity,
      unitPriceCents,
      lineTotalCents: Math.round(quantity * unitPriceCents),
      cut: str(it.cut_instructions, 300),
      options: optionsOf(it.options),
      byScale: Boolean(it.by_scale),   // priced at the scale: the price is an estimate until it's weighed
    };
  });
  return {
    customer: { name, email: email || null, phone: phone || null },
    order: {
      status, fulfillment,
      pickupDate: date(body.pickup_date),
      pickupTime: time(body.pickup_time),
      createdAt: date(body.order_date) ? `${date(body.order_date)} 12:00:00` : null,
      deliveryAddress: str(body.delivery_address, 300),
      notes: str(body.notes, 1000),
      source: 'manual',
      takenBy: str(body.taken_by, 12).toUpperCase() || null,
      items,
    },
  };
}

function csvCell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`; // stop Excel treating text as a formula
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;

function createApp(db, {
  adminPassword, sessionSecret = crypto.randomBytes(32).toString('hex'), stripe: stripeOpts = {}, demoLabel = null,
  pickup = {}, ecwid: ecwidOpts = {}, chargeCheck = {}, tax = {},
  now = () => new Date(),   // the clock (tests pass a fixed one)
  backups = null,           // automatic backups (src/backup.js), when the program runs them
}) {
  // Sales tax added to orders taken in the program (phone/walk-in and the order page), e.g. VA Food Tax 1%.
  // Website/Stripe orders keep the exact tax they were charged.
  const taxRate = Number.isFinite(Number(tax.rate)) && tax.rate !== '' && tax.rate != null ? Number(tax.rate) / 100 : 0;
  const taxLabel = tax.label || 'Tax';
  // Automatic charges stop for a check when the weighed total is more than this over the estimate
  // (whichever comes first): 10% or $5 by default.
  const setNum = (v, d) => (v === '' || v == null || !Number.isFinite(Number(v)) ? d : Number(v));
  const checkPercent = setNum(chargeCheck.percent, 10);
  const checkCents = Math.round(setNum(chargeCheck.dollars, 5) * 100);
  // Pickup hours for the half-hour time slots offered on the order forms.
  const pickupHours = {
    open: HHMM.test(pickup.open) ? pickup.open : '10:00',
    close: HHMM.test(pickup.close) ? pickup.close : '18:00',
    slot_minutes: [15, 20, 30, 60].includes(Number(pickup.slotMinutes)) ? Number(pickup.slotMinutes) : 30,
    // Most orders per slot that customers can book online (0 = no limit). Staff can still add more.
    slot_max: Number.isInteger(Number(pickup.slotMax)) && Number(pickup.slotMax) >= 0 && pickup.slotMax !== '' && pickup.slotMax != null
      ? Number(pickup.slotMax) : 10,
    // Notice needed for online orders picked up today: a slot must start at least this many minutes from now.
    lead_minutes: Number.isInteger(Number(pickup.leadMinutes)) && Number(pickup.leadMinutes) >= 0 && pickup.leadMinutes !== '' && pickup.leadMinutes != null
      ? Math.min(Number(pickup.leadMinutes), 24 * 60) : 60,
  };
  // Per-day hours: 7 entries Sunday→Saturday, each { open, close } (missing = general hours) or null = closed.
  const days = Array.isArray(pickup.days) && pickup.days.length === 7 ? pickup.days : DEFAULT_DAYS;
  pickupHours.days = days.map((d) => (d === null ? null : {
    open: HHMM.test(d?.open) ? d.open : pickupHours.open,
    close: HHMM.test(d?.close) ? d.close : pickupHours.close,
  }));
  // Holiday pickup days are open even on a day the shop is normally closed (the Monday before Christmas).
  pickupHours.holidayOpen = (date) => listHolidays(db).some((h) => date >= h.from && date <= h.to);
  configureSlots(pickupHours);
  backfillSlotNumbers(db);
  const app = express();
  const smallJson = express.json({ limit: '100kb' });
  // Spreadsheet imports can be large; they get their own body parsers after the login check.
  // Imports can be large, and Stripe webhooks need the exact raw body to check the signature.
  const ownParser = (p) => p.startsWith('/api/admin/import') || p === '/api/stripe/webhook';
  app.use((req, res, next) => (ownParser(req.path) ? next() : smallJson(req, res, next)));

  // Live updates: every change is pushed to open admin screens (prep board, online orders…) instantly.
  const events = new EventEmitter();
  events.setMaxListeners(0);
  const changed = (type, data = {}) => events.emit('change', { type, ...data });

  // Paid Stripe orders flow in as online orders (see src/stripe.js).
  const pickupNumber = (id) => db.prepare('SELECT slot_number, pickup_date FROM orders WHERE id = ?').get(id) || {};
  const stripe = createStripe({ db, ...stripeOpts, onOrder: (e) => changed('online-order', { ...e, ...pickupNumber(e.id) }),
    onAdjustmentPaid: (e) => changed('order', { id: e.order_id }) });
  app.locals.stripe = stripe;
  app.post('/api/stripe/webhook', express.raw({ type: () => true, limit: '1mb' }), stripe.webhook);

  // Online orders from the Ecwid store behind the website (see src/ecwid.js).
  const ecwid = createEcwid({ db, ...ecwidOpts,
    onOrder: (e) => changed('online-order', { ...e, ...pickupNumber(e.id) }),
    onChange: () => changed('order') });
  app.locals.ecwid = ecwid;

  const limiter = loginLimiter();
  // No password = no login screen. (server.js then only listens on this computer.)
  const loginRequired = Boolean(adminPassword);
  const isAdmin = (req) => !loginRequired || validToken(sessionSecret, readCookie(req, COOKIE));
  const requireAdmin = (req, res, next) => (isAdmin(req) ? next() : res.status(401).json({ error: 'Please log in' }));
  const cookieOpts = (req) => `Path=/; HttpOnly; SameSite=Lax${req.secure ? '; Secure' : ''}`;

  // ---------- Public ----------
  app.get('/api/settings', (req, res) => res.json({ pickup: pickupHours, tax: { label: taxLabel, rate_percent: taxRate * 100 }, demo: demoLabel }));

  // How full each pickup slot is on a day. Customers see only counts; staff also get the orders.
  app.get('/api/slots', (req, res) => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : null;
    if (!date) return res.status(400).json({ error: 'date=YYYY-MM-DD required' });
    const r = slotsFor(db, date, pickupHours);
    const t = now();
    res.json({ ...r, no_time: r.no_time.length,
      // Why this day can't be booked online (already passed, or too late today), if it can't.
      notice: noticeProblem(date, '', pickupHours, t),
      slots: r.slots.map(({ orders, ...s }) => ({ ...s, too_soon: Boolean(noticeProblem(date, s.start, pickupHours, t)) })) });
  });

  app.get('/api/products', (req, res) => {
    // In the butcher's counter order (Beef, Pork, Poultry, Lamb, then anything else), like the prep list.
    res.json(db.prepare(`SELECT id, name, category, unit, price_cents FROM products WHERE active = 1
      ORDER BY CASE category WHEN 'Beef' THEN 0 WHEN 'Pork' THEN 1 WHEN 'Poultry' THEN 2 WHEN 'Lamb' THEN 3 ELSE 4 END, category, name`).all());
  });

  app.post('/api/orders', (req, res) => {
    const o = validateOrder(req.body || {}, db);
    const order = transaction(db, () => {
      // Online orders can't overbook a pickup slot (checked inside the transaction so two people
      // can't both take the last place).
      // Only real opening hours can be booked online (closed Mondays, Sundays until 3 PM…).
      const problem = pickupProblem(o.pickupDate, o.pickupTime, pickupHours)
        || noticeProblem(o.pickupDate, o.pickupTime, pickupHours, now());
      if (problem) throw new ValidationError(problem);
      if (o.pickupDate && o.pickupTime && pickupHours.slot_max > 0
          && slotCount(db, o.pickupDate, o.pickupTime, pickupHours.slot_minutes) >= pickupHours.slot_max) {
        throw new ValidationError('Sorry, that pickup time just filled up. Please choose another time.');
      }
      // Returning customers are matched by email / phone; their contact info is refreshed.
      const customer = findOrCreateCustomer(db, { name: o.name, email: o.email, phone: o.phone }, { refresh: true });
      const orderId = insertOrder(db, {
        customerId: customer.id,
        fulfillment: o.fulfillment,
        pickupDate: o.pickupDate,
        pickupTime: o.pickupTime,
        taxRate,
        deliveryAddress: o.deliveryAddress,
        notes: o.notes,
        source: 'online',
        items: o.items.map((it) => ({
          productId: it.product.id, name: it.product.name, unit: it.product.unit, quantity: it.quantity,
          unitPriceCents: it.product.price_cents, lineTotalCents: it.lineTotal, cut: it.cut,
        })),
      });
      return getOrderWithItems(db, orderId);
    });
    changed('online-order', { id: order.id, name: order.customer_name, total_cents: order.total_cents,
      slot_number: order.slot_number, pickup_date: order.pickup_date });
    res.status(201).json(order);
  });

  // ---------- Admin ----------
  // The admin page itself holds no data; it shows a login screen until the API accepts the session.
  app.get('/admin', (req, res) => res.sendFile(path.join(__dirname, '..', 'public', 'admin.html')));

  app.post('/api/admin/login', (req, res) => {
    const ip = req.ip;
    if (!loginRequired) return res.json({ ok: true });
    if (limiter.blocked(ip)) return res.status(429).json({ error: 'Too many attempts. Try again in 15 minutes.' });
    if (!passwordMatches(req.body?.password, adminPassword)) {
      limiter.fail(ip);
      return res.status(401).json({ error: 'Wrong password' });
    }
    limiter.reset(ip);
    res.set('Set-Cookie', `${COOKIE}=${makeToken(sessionSecret)}; Max-Age=${SESSION_DAYS * 86400}; ${cookieOpts(req)}`);
    res.json({ ok: true });
  });

  app.post('/api/admin/logout', (req, res) => {
    res.set('Set-Cookie', `${COOKIE}=; Max-Age=0; ${cookieOpts(req)}`);
    res.json({ ok: true });
  });

  app.use('/api/admin', requireAdmin);
  app.get('/api/admin/session', (req, res) => res.json({ ok: true, login: loginRequired }));

  app.get('/api/admin/customers', (req, res) => {
    const q = `%${str(req.query.q, 100)}%`;
    res.json(db.prepare(`
      SELECT c.id, c.name, c.email, c.phone, c.created_at,
             COUNT(o.id) AS order_count,
             COALESCE(SUM(CASE WHEN o.status != 'cancelled' THEN o.total_cents END), 0) AS total_spent_cents,
             MAX(o.created_at) AS last_order_at,
             SUM(CASE WHEN o.status IN ('new', 'preparing', 'ready') THEN 1 ELSE 0 END) AS open_orders
      FROM customers c LEFT JOIN orders o ON o.customer_id = c.id
      WHERE c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?
         OR EXISTS (SELECT 1 FROM orders o2 JOIN order_items i ON i.order_id = o2.id
                    WHERE o2.customer_id = c.id AND i.product_name LIKE ?)
      GROUP BY c.id
      ORDER BY last_order_at DESC, c.name COLLATE NOCASE`).all(q, q, q, q));
  });

  app.get('/api/admin/customers/:id', (req, res) => {
    const customer = db.prepare('SELECT * FROM customers WHERE id = ?').get(Number(req.params.id));
    if (!customer) return res.status(404).json({ error: 'Customer not found' });
    const orderIds = db.prepare('SELECT id FROM orders WHERE customer_id = ? ORDER BY created_at DESC, id DESC').all(customer.id);
    customer.orders = orderIds.map(({ id }) => getOrderWithItems(db, id));
    res.json(customer);
  });

  // All orders, optionally filtered by status and a search (customer name/email/phone, item, or order number).
  app.get('/api/admin/orders', (req, res) => {
    const status = STATUSES.includes(req.query.status) ? req.query.status : null;
    const term = str(req.query.q, 100);
    const q = `%${term}%`;
    res.json(db.prepare(`
      SELECT o.*, c.name AS customer_name, c.email AS customer_email, c.phone AS customer_phone,
             (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count,
             (SELECT GROUP_CONCAT(i.product_name || ' (' || printf('%g', i.quantity) || CASE i.unit WHEN 'lb' THEN ' lb' ELSE '' END || ')', ', ')
                FROM order_items i WHERE i.order_id = o.id) AS item_summary
      FROM orders o JOIN customers c ON c.id = o.customer_id
      WHERE (? IS NULL OR o.status = ?)
        AND (? = '' OR c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR o.order_ref LIKE ? OR CAST(o.id AS TEXT) = ?
             OR EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id AND i.product_name LIKE ?))
      ORDER BY o.created_at DESC, o.id DESC
      LIMIT 1000`).all(status, status, term, q, q, q, q, term, q));
  });

  // Orders with their items, for the "Organize by customer / item / pickup day" views.
  // ?show=open|all|<status>  &from=YYYY-MM-DD&to=YYYY-MM-DD (pickup date)  &nodate=1 (only orders without a date)
  // &source=online|manual|import  &q=search
  // Pickup slots with their orders, for the Slots screen.
  // Order counts for the next few days, for the day buttons on the Pickup slots screen.
  app.get('/api/admin/slots/days', (req, res) => {
    const from = /^\d{4}-\d{2}-\d{2}$/.test(req.query.from) ? req.query.from : null;
    if (!from) return res.status(400).json({ error: 'from=YYYY-MM-DD required' });
    const days = Math.min(Math.max(Number(req.query.days) || 7, 1), 31);
    const src = req.query.source;
    const srcSql = src === 'store' ? " AND source IN ('manual', 'import')" : ['online', 'manual', 'import'].includes(src) ? ' AND source = ?' : '';
    const counts = new Map(db.prepare(`
      SELECT pickup_date AS d, COUNT(*) AS n FROM orders
      WHERE pickup_date >= ? AND pickup_date <= date(?, '+' || ? || ' days') AND status != 'cancelled'${srcSql}
      GROUP BY pickup_date`).all(from, from, days - 1, ...(srcSql.includes('?') ? [src] : [])).map((r) => [r.d, r.n]));
    const out = [];
    for (let i = 0; i < days; i++) {
      const d = new Date(Date.parse(`${from}T12:00:00Z`) + i * 864e5).toISOString().slice(0, 10);
      out.push({ date: d, count: counts.get(d) || 0, closed: !hoursOn(d, pickupHours) });
    }
    res.json(out);
  });

  app.get('/api/admin/slots', (req, res) => {
    const date = /^\d{4}-\d{2}-\d{2}$/.test(req.query.date) ? req.query.date : null;
    if (!date) return res.status(400).json({ error: 'date=YYYY-MM-DD required' });
    res.json(slotsFor(db, date, pickupHours));
  });

  // Holiday pickup windows (Thanksgiving, Christmas, custom), with how many orders are due in each.
  const holidaysWithCounts = (source) => {
    const srcSql = source === 'store' ? " AND source IN ('manual', 'import')" : ['online', 'manual', 'import'].includes(source) ? ' AND source = ?' : '';
    const q = db.prepare(`SELECT COUNT(*) AS n FROM orders WHERE pickup_date >= ? AND pickup_date <= ? AND status != 'cancelled'${srcSql}`);
    return listHolidays(db).map((h) => ({ ...h, orders: q.get(h.from, h.to, ...(srcSql.includes('?') ? [source] : [])).n }));
  };
  app.get('/api/admin/holiday-menu', (req, res) => res.json(holidayMenu()));
  app.get('/api/admin/holidays', (req, res) => res.json(holidaysWithCounts(req.query.source)));
  app.put('/api/admin/holidays', (req, res) => {
    try { saveHolidays(db, req.body?.holidays); } catch (err) {
      if (err instanceof HolidayError) return res.status(400).json({ error: err.message });
      throw err;
    }
    changed('holidays');
    res.json(holidaysWithCounts(req.query.source));
  });
  // Holiday stock: how many the shop has of each holiday item, and what's left after every order (website + phone).
  const holidayByKey = (key) => listHolidays(db).find((h) => h.key === key);
  app.get('/api/admin/holidays/:key/stock', (req, res) => {
    const h = holidayByKey(req.params.key);
    if (!h) return res.status(404).json({ error: 'Holiday not found' });
    res.json(holidayStock(db, h));
  });
  app.put('/api/admin/holidays/:key/stock', (req, res) => {
    const h = holidayByKey(req.params.key);
    if (!h) return res.status(404).json({ error: 'Holiday not found' });
    try { saveHolidayStock(db, h.key, req.body?.stock); } catch (err) {
      if (err instanceof StockError) return res.status(400).json({ error: err.message });
      throw err;
    }
    changed('holidays');
    res.json(holidayStock(db, h));
  });

  // Totals per item and per cut, for the prep list (by pickup date) and sales (by order date).
  app.get('/api/admin/reports/items', (req, res) => {
    const isDate = (d) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined);
    res.json(itemTotals(db, {
      basis: req.query.basis === 'order' ? 'order' : 'pickup',
      from: isDate(req.query.from),
      to: isDate(req.query.to),
      show: ['open', 'done'].includes(req.query.show) ? req.query.show : 'all',
      source: ['online', 'store', 'manual', 'import'].includes(req.query.source) ? req.query.source : '',
      timeFrom: HHMM.test(req.query.time_from) ? req.query.time_from : undefined,
      timeTo: HHMM.test(req.query.time_to) || req.query.time_to === '24:00' ? req.query.time_to : undefined,
      noTime: req.query.notime === '1',
    }));
  });
  // The holiday Summary (like the holiday sheets' Summary tab): every holiday item by pickup day.
  app.get('/api/admin/reports/holiday-summary', (req, res) => {
    const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d));
    if (!isDate(req.query.from) || !isDate(req.query.to) || req.query.from > req.query.to) {
      return res.status(400).json({ error: 'Choose the pickup days (from and to).' });
    }
    const compare = isDate(req.query.cfrom) && isDate(req.query.cto) && req.query.cfrom <= req.query.cto
      ? { from: req.query.cfrom, to: req.query.cto } : null;   // last year's same holiday, beside this year's
    res.json(holidaySummary(db, {
      from: req.query.from, to: req.query.to, compare,
      show: ['open', 'done'].includes(req.query.show) ? req.query.show : 'all',
      source: ['online', 'store', 'manual', 'import'].includes(req.query.source) ? req.query.source : '',
    }));
  });
  // Pick lists (like the holiday sheets' tabs): every customer for each holiday item, to print.
  app.get('/api/admin/reports/holiday-picklists', (req, res) => {
    const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d));
    if (!isDate(req.query.from) || !isDate(req.query.to) || req.query.from > req.query.to) {
      return res.status(400).json({ error: 'Choose the pickup days (from and to).' });
    }
    res.json(holidayPickLists(db, {
      from: req.query.from, to: req.query.to,
      show: ['open', 'done'].includes(req.query.show) ? req.query.show : 'all',
      source: ['online', 'store', 'manual', 'import'].includes(req.query.source) ? req.query.source : '',
    }));
  });

  app.get('/api/admin/orders/browse', (req, res) => {
    const where = ['1 = 1'];
    const params = [];
    const show = str(req.query.show, 20) || 'open';
    if (show === 'open') where.push("o.status IN ('new', 'preparing', 'ready')");
    else if (STATUSES.includes(show)) { where.push('o.status = ?'); params.push(show); }
    const isDate = (d) => /^\d{4}-\d{2}-\d{2}$/.test(d);
    if (req.query.nodate === '1') where.push('o.pickup_date IS NULL');
    if (isDate(req.query.from)) { where.push('o.pickup_date >= ?'); params.push(req.query.from); }
    if (isDate(req.query.to)) { where.push('o.pickup_date <= ?'); params.push(req.query.to); }
    if (['online', 'manual', 'import'].includes(req.query.source)) { where.push('o.source = ?'); params.push(req.query.source); }
    const term = str(req.query.q, 100);
    if (term) {
      const q = `%${term}%`;
      where.push(`(c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ? OR o.order_ref LIKE ? OR CAST(o.id AS TEXT) = ? OR CAST(o.slot_number AS TEXT) = ?
                   OR EXISTS (SELECT 1 FROM order_items i WHERE i.order_id = o.id AND (i.product_name LIKE ? OR i.cut_instructions LIKE ?)))`);
      params.push(q, q, q, q, term.replace(/^#/, ''), term.replace(/^#/, ''), q, q);
    }
    res.json(listOrdersWithItems(db, where.join(' AND '), params,
      'o.pickup_date IS NULL, o.pickup_date, o.pickup_time IS NULL, o.pickup_time, o.created_at DESC, o.id DESC', 3000));
  });

  app.post('/api/admin/orders', (req, res) => {
    const { customer, order } = validateManualOrder(req.body || {}, db);
    const created = transaction(db, () => {
      const c = findOrCreateCustomer(db, customer);
      return getOrderWithItems(db, insertOrder(db, { ...order, taxRate, customerId: c.id }));
    });
    changed('order', { id: created.id });
    res.status(201).json(created);
  });

  app.delete('/api/admin/orders/:id', (req, res) => {
    const id = Number(req.params.id);
    const order = db.prepare('SELECT customer_id FROM orders WHERE id = ?').get(id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    transaction(db, () => {
      db.prepare('DELETE FROM orders WHERE id = ?').run(id);
      // Remove the customer too if this was their only order.
      db.prepare('DELETE FROM customers WHERE id = ? AND NOT EXISTS (SELECT 1 FROM orders WHERE customer_id = ?)')
        .run(order.customer_id, order.customer_id);
    });
    changed('order', { id });
    res.json({ ok: true });
  });

  // ---------- Live updates (Server-Sent Events) ----------
  app.get('/api/admin/events', (req, res) => {
    res.set({
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 3000\n\n');
    const send = (e) => res.write(`event: change\ndata: ${JSON.stringify(e)}\n\n`);
    const ping = setInterval(() => res.write(': ping\n\n'), 25000);
    events.on('change', send);
    req.on('close', () => { clearInterval(ping); events.off('change', send); });
  });

  // Badge numbers for the tabs.
  app.get('/api/admin/counts', (req, res) => {
    res.json(db.prepare(`
      SELECT
        (SELECT COUNT(*) FROM orders WHERE source = 'online' AND seen_at IS NULL) AS unseen_online,
        (SELECT COUNT(*) FROM orders WHERE status IN ('new', 'preparing', 'ready')) AS open_orders`).get());
  });

  // ---------- Prep board ----------
  // Open orders with items, soonest pickup first (orders with no date go last, oldest first).
  // The front counter: every open order (any day, so an early or late customer is found too) and the
  // orders handed over today, for Undo.
  app.get('/api/admin/counter', (req, res) => {
    const t = now();
    const midnight = new Date(t.getFullYear(), t.getMonth(), t.getDate()).toISOString().replace('T', ' ').slice(0, 19);
    res.json(listOrdersWithItems(db, `o.status IN ('new', 'preparing', 'ready') OR (o.status = 'picked_up' AND o.picked_up_at >= ?)`,
      [midnight], 'o.pickup_date IS NULL, o.pickup_date, o.pickup_time IS NULL, o.pickup_time, o.id', 1000));
  });

  app.get('/api/admin/board', (req, res) => {
    res.json(listOrdersWithItems(db, `o.status IN (${OPEN_STATUSES.map(() => '?').join(',')})`, OPEN_STATUSES,
      `o.pickup_date IS NULL, o.pickup_date, o.pickup_time IS NULL, o.pickup_time, o.created_at, o.id`, 500));
  });

  // Tick an item off as cut & packed.
  app.patch('/api/admin/items/:id', (req, res) => {
    const id = Number(req.params.id);
    const packed = req.body?.packed ? 1 : 0;
    const item = db.prepare('UPDATE order_items SET packed = ? WHERE id = ? RETURNING *').get(packed, id);
    if (!item) return res.status(404).json({ error: 'Item not found' });
    // Starting to pack a New order moves it to Preparing automatically.
    if (packed) db.prepare("UPDATE orders SET status = 'preparing' WHERE id = ? AND status = 'new'").run(item.order_id);
    changed('order', { id: item.order_id });
    res.json(getOrderWithItems(db, item.order_id));
  });

  // ---------- Weighing & settling the difference ----------
  // Body: { actual_price: 106.21 } = the price the scale printed (dollars), or { actual: 4.25 } = weight in lb.
  // null or '' clears the weighing.
  app.patch('/api/admin/items/:id/weight', (req, res) => {
    let orderId;
    try {
      const body = req.body || {};
      orderId = 'actual_price' in body
        ? setActualPrice(db, Number(req.params.id), body.actual_price)
        : setActualWeight(db, Number(req.params.id), body.actual);
    } catch (err) { return res.status(400).json({ error: err.message }); }
    if (!orderId) return res.status(404).json({ error: 'Item not found' });
    changed('order', { id: orderId });
    res.json(getOrderWithItems(db, orderId));
  });

  // action: refund | charge_link | collected | waive | refunded_manually | mark_paid (adjustment_id)
  const settleHandler = async (req, res) => {
    const id = Number(req.params.id);
    const order = getOrderWithItems(db, id);
    if (!order) return res.status(404).json({ error: 'Order not found' });
    const { action, adjustment_id: adjId } = req.body || {};
    const owed = order.weigh.outstanding_cents;            // + customer owes us, − we owe the customer
    const add = (kind, amount, extra = {}) => db.prepare(`
      INSERT INTO adjustments (order_id, kind, amount_cents, status, demo, stripe_id, url, note) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, kind, amount, extra.status || 'done', extra.demo ? 1 : 0, extra.stripe_id || null, extra.url || null, extra.note || null);
    const demo = !stripe.status.enabled && stripe.status.demo;
    const n = order.weigh.adjustments.length;
    const fail = (msg) => res.status(400).json({ error: msg });

    try {
      if (action === 'capture' || action === 'captured_manually') {
        // Charge the final (weighed) amount from a card hold; Stripe releases the rest to the customer.
        if (!order.weigh.on_hold) return fail('This payment is not a card hold.');
        const target = order.weigh.actual_cents;
        const setCharged = (cents) => db.prepare("UPDATE orders SET payment_status = 'paid', captured_cents = ? WHERE id = ?").run(cents, id);
        if (action === 'captured_manually') {
          setCharged(Math.min(target, order.weigh.hold_cents));
        } else if (stripe.status.enabled && order.weigh.can_capture) {
          const pi = await stripe.getPaymentIntent(order.order_ref);
          if (pi.status === 'succeeded') {
            setCharged(pi.amount_received);             // already charged elsewhere: refund/charge the difference instead
          } else if (pi.status === 'canceled') {
            db.prepare('UPDATE orders SET payment_status = NULL WHERE id = ?').run(id);
            changed('order', { id });
            return fail('The card hold has expired or was cancelled, so nothing can be charged from it. Collect the payment at pickup or send a payment link.');
          } else if (pi.status === 'requires_capture') {
            let max = pi.amount_capturable;
            const over = pi.latest_charge?.payment_method_details?.card?.overcapture;
            if (over?.status === 'available' && over.maximum_amount_capturable > max) max = over.maximum_amount_capturable;
            const r = await stripe.capture(pi.id, Math.min(target, max), `capture-${id}`);
            setCharged(r.amount_received ?? Math.min(target, max));
          } else {
            return fail(`Stripe says this payment is "${pi.status}", so it can't be charged from here.`);
          }
        } else if (demo) {
          setCharged(Math.min(target, order.weigh.hold_cents));
        } else {
          return fail('Stripe isn\'t connected. Charge the final amount in your Stripe or shop dashboard, then click "Charged in Stripe".');
        }
      } else if (action === 'refund') {
        if (owed >= 0) return fail('Nothing to refund.');
        if (!order.weigh.paid_online) return fail('This order was not paid online; give the customer the lower price at pickup.');
        if (stripe.status.enabled && order.weigh.can_refund_in_stripe) {
          const r = await stripe.refund(order.order_ref, -owed, `weight-refund-${id}-${n}`);
          add('refund', -owed, { stripe_id: r.id, note: `Stripe refund ${r.status}` });
        } else if (demo) {
          add('refund', -owed, { demo: true, stripe_id: `re_demo_${crypto.randomBytes(6).toString('hex')}`, note: 'DEMO refund (no money moved)' });
        } else {
          return fail('This payment can\'t be refunded from here. Refund it in your Stripe or shop dashboard, then click "Refunded in Stripe".');
        }
      } else if (action === 'refunded_manually') {
        if (owed >= 0) return fail('Nothing to refund.');
        add('refund', -owed, { note: 'Refunded outside the program' });
      } else if (action === 'charge_card' || action === 'charged_manually') {
        // Charge the extra straight to the card the customer paid with (no customer approval needed).
        if (owed <= 0) return fail('Nothing extra to charge.');
        if (action === 'charged_manually') {
          add('charge', owed, { note: 'Charged in Stripe / shop dashboard' });
        } else if (stripe.status.enabled && /^pi_/.test(order.order_ref || '')) {
          const r = await stripe.chargeSameCard({ paymentIntentId: order.order_ref, amountCents: owed, orderId: id,
            idempotencyKey: `weight-card-${id}-${n}` });
          add('charge', owed, { stripe_id: r.id, note: 'Charged to the same card' });
        } else if (demo && order.weigh.paid_online) {
          add('charge', owed, { demo: true, stripe_id: `pi_demo_${crypto.randomBytes(6).toString('hex')}`, note: 'DEMO charge to the same card (no money moved)' });
        } else {
          return fail(order.weigh.paid_online
            ? 'This card can\'t be charged from here. Charge it in your Stripe or shop dashboard, then click "Charged in Stripe".'
            : 'This order wasn\'t paid by card online. Collect the difference at pickup.');
        }
      } else if (action === 'charge_link') {
        if (owed <= 0) return fail('Nothing extra to charge.');
        if (order.weigh.pending_link) return res.json(getOrderWithItems(db, id));
        const label = `Order ${order.slot_number != null ? `#${order.slot_number} (${order.pickup_date})` : `#${id}`} - weight adjustment`;
        if (stripe.status.enabled) {
          const s = await stripe.chargeLink({ orderId: id, label, amountCents: owed, email: order.customer_email, idempotencyKey: `weight-charge-${id}-${n}` });
          add('charge', owed, { status: 'pending', stripe_id: s.id, url: s.url, note: 'Stripe payment link sent' });
        } else if (demo) {
          const fake = `cs_test_demo${crypto.randomBytes(8).toString('hex')}`;
          add('charge', owed, { status: 'pending', demo: true, stripe_id: fake, url: `https://checkout.stripe.com/c/pay/${fake}#demo`, note: 'DEMO payment link' });
        } else {
          return fail('Stripe isn\'t connected, so a payment link can\'t be made. Collect the difference at pickup instead.');
        }
      } else if (action === 'mark_paid') {
        const r = db.prepare("UPDATE adjustments SET status = 'done' WHERE id = ? AND order_id = ? AND status = 'pending'").run(Number(adjId), id);
        if (!r.changes) return fail('That payment link is not waiting for payment.');
      } else if (action === 'collected') {
        if (owed <= 0) return fail('Nothing extra to collect.');
        add('collected', owed, { note: 'Collected at pickup' });
      } else if (action === 'waive') {
        if (!owed) return fail('Nothing to waive.');
        add('waive', Math.abs(owed), { note: owed > 0 ? 'Extra charge waived' : 'Refund not needed' });
      } else {
        return fail('Unknown action');
      }
    } catch (err) {
      return res.status(502).json({ error: err.message });
    }
    changed('order', { id });
    res.json(getOrderWithItems(db, id));
  };
  app.post('/api/admin/orders/:id/settle', settleHandler);

  // Run a settle action from inside the program (same code as the buttons).
  async function settleNow(id, action) {
    const out = { status: 200, body: null };
    const res = { status(c) { out.status = c; return this; }, json(b) { out.body = b; return this; } };
    await settleHandler({ params: { id: String(id) }, body: { action } }, res);
    return out;
  }

  // Charge the card automatically when an order is marked Ready (or picked up):
  //  • card on hold → charge the final weighed amount (the rest of the hold is released)
  //  • weighed more than was paid → charge the extra to the same card
  // Refunds are never automatic. A weighed total far above the estimate (likely a typo) is not charged.
  async function autoCharge(id, { force = false } = {}) {
    const setErr = (m) => db.prepare('UPDATE orders SET charge_error = ? WHERE id = ?').run(m, id);
    let w = getOrderWithItems(db, id).weigh;
    if (!(w.on_hold || (w.paid_online && w.outstanding_cents > 0))) { setErr(null); return; }
    const over = w.actual_cents - w.estimated_cents;
    if (!force && over > 0 && (over > w.estimated_cents * (checkPercent / 100) || over > checkCents)) {
      const d = (c) => `$${(c / 100).toFixed(2)}`;
      setErr(`Not charged yet: the weighed total ${d(w.actual_cents)} is ${d(over)} `
        + `(${Math.round((over / w.estimated_cents) * 100)}%) over the estimate ${d(w.estimated_cents)}, `
        + `more than the ${checkPercent}% / ${d(checkCents)} check. Check the scale prices, then click "Charge now".`);
      return;
    }
    if (w.on_hold) {
      const r = await settleNow(id, 'capture');
      if (r.status !== 200) { setErr(r.body?.error || 'The card could not be charged.'); return; }
      w = getOrderWithItems(db, id).weigh;
    }
    if (w.paid_online && w.outstanding_cents > 0) {
      const r = await settleNow(id, 'charge_card');
      if (r.status !== 200) { setErr(r.body?.error || 'The extra could not be charged to the card.'); return; }
    }
    setErr(null);
  }

  // "Charge now" after fixing scale prices or a failed automatic charge.
  app.post('/api/admin/orders/:id/charge-now', async (req, res) => {
    const id = Number(req.params.id);
    if (!getOrderWithItems(db, id)) return res.status(404).json({ error: 'Order not found' });
    await autoCharge(id, { force: true });
    changed('order', { id });
    res.json(getOrderWithItems(db, id));
  });

  // ---------- Online orders ----------
  app.get('/api/admin/online', (req, res) => {
    const show = req.query.show === 'all' ? '1 = 1' : "(o.seen_at IS NULL OR o.status IN ('new', 'preparing', 'ready'))";
    res.json(listOrdersWithItems(db, `o.source = 'online' AND ${show}`, [], 'o.seen_at IS NOT NULL, o.created_at DESC, o.id DESC', 200));
  });

  app.post('/api/admin/orders/:id/seen', (req, res) => {
    const r = db.prepare("UPDATE orders SET seen_at = COALESCE(seen_at, datetime('now')) WHERE id = ?").run(Number(req.params.id));
    if (r.changes === 0) return res.status(404).json({ error: 'Order not found' });
    changed('seen');
    res.json({ ok: true });
  });

  app.post('/api/admin/online/seen-all', (req, res) => {
    db.prepare("UPDATE orders SET seen_at = datetime('now') WHERE source = 'online' AND seen_at IS NULL").run();
    changed('seen');
    res.json({ ok: true });
  });

  app.get('/api/admin/orders/:id', (req, res) => {
    const order = getOrderWithItems(db, Number(req.params.id));
    if (!order) return res.status(404).json({ error: 'Order not found' });
    res.json(order);
  });

  // ---------- Backups ----------
  app.get('/api/admin/backup', (req, res) => res.json(backups ? backups.status : { off: true }));
  // Using it on a tablet or another computer in the shop: the addresses to type in (only with a password set —
  // without one the program only answers on this computer).
  app.get('/api/admin/network', (req, res) => {
    const port = req.socket.localPort;
    const ips = Object.values(require('node:os').networkInterfaces()).flat()
      .filter((a) => a && a.family === 'IPv4' && !a.internal).map((a) => a.address);
    res.json({ password: loginRequired, urls: loginRequired ? ips.map((ip) => `http://${ip}:${port}/admin.html`) : [] });
  });
  app.post('/api/admin/backup', (req, res) => {
    if (!backups) return res.status(400).json({ error: 'Automatic backups are off.' });
    const st = backups.backupNow();
    if (st.error) return res.status(500).json({ error: `The backup didn't work: ${st.error}`, status: st });
    res.json(st);
  });

  // ---------- Ecwid ----------
  app.get('/api/admin/ecwid', (req, res) => res.json(ecwid.status));
  app.post('/api/admin/ecwid/sync', async (req, res) => {
    if (!ecwid.status.enabled && !ecwid.status.demo) return res.status(400).json({ error: 'The Ecwid store is not connected yet. Add ECWID_STORE_ID and ECWID_TOKEN to the .env file.' });
    try { res.json({ ...(await ecwid.sync()), status: ecwid.status }); }
    catch (err) { res.status(502).json({ error: err.message, status: ecwid.status }); }
  });

  // ---------- Stripe ----------
  app.get('/api/admin/stripe', (req, res) => res.json(stripe.status));
  app.post('/api/admin/stripe/sync', async (req, res) => {
    if (!stripe.status.enabled) return res.status(400).json({ error: 'Stripe is not connected yet. Add STRIPE_SECRET_KEY to the .env file.' });
    try {
      const r = await stripe.sync();
      res.json({ ...r, status: stripe.status });
    } catch (err) {
      res.status(502).json({ error: err.message, status: stripe.status });
    }
  });

  // ---------- Spreadsheet import / export ----------
  app.get('/api/admin/import/fields', (req, res) => {
    res.json(Object.entries(FIELDS).map(([key, f]) => ({ key, label: f.label })));
  });

  app.post('/api/admin/import/preview', express.raw({ type: () => true, limit: '25mb' }), async (req, res, next) => {
    try {
      if (!req.body?.length) throw new ImportError('No file received.');
      res.json(await readSpreadsheet(req.body, str(req.query.filename, 200), str(req.query.sheet, 200)));
    } catch (err) { next(err); }
  });

  app.post('/api/admin/import', express.json({ limit: '50mb' }), (req, res) => {
    const { headers, rows, mapping, status } = req.body || {};
    if (req.body?.kind === 'holiday-sheets') {
      // The shop's holiday order workbook, for the holiday chosen on screen.
      const holiday = listHolidays(db).find((h) => h.key === req.body.holiday);
      if (!holiday) return res.status(400).json({ error: 'Choose which holiday this workbook is for.' });
      if (!req.body.book || typeof req.body.book !== 'object') return res.status(400).json({ error: 'Nothing to import.' });
      const result = importHolidaySheets(db, { book: req.body.book, holiday, today: now() });
      if (result.orders_created) changed('import');
      return res.json(result);
    }
    const result = importRows(db, {
      headers, rows, mapping: mapping || {},
      status: STATUSES.includes(status) ? status : 'picked_up',
    });
    if (result.orders_created) changed('import');
    res.json(result);
  });

  // Everything as a spreadsheet (one row per item) — opens directly in Excel.
  app.get('/api/admin/export.csv', (req, res) => {
    const rows = db.prepare(`
      SELECT o.id, o.order_ref, o.created_at, o.status, o.fulfillment, o.pickup_date, o.pickup_time, o.delivery_address, o.notes,
             o.total_cents, o.source, c.name, c.email, c.phone,
             i.product_name, i.quantity, i.unit, i.unit_price_cents, i.line_total_cents, i.cut_instructions
      FROM orders o JOIN customers c ON c.id = o.customer_id LEFT JOIN order_items i ON i.order_id = o.id
      ORDER BY c.name COLLATE NOCASE, o.created_at, o.id, i.id`).all();
    const money = (c) => (c == null ? '' : (c / 100).toFixed(2));
    const header = ['Order #', 'Order ref', 'Order date', 'Status', 'Customer', 'Email', 'Phone', 'Pickup/Delivery',
      'Pickup date', 'Ready by', 'Delivery address', 'Item', 'Quantity', 'Unit', 'Unit price', 'Line total', 'Cut instructions',
      'Order notes', 'Order total', 'Source'];
    const lines = [header, ...rows.map((r) => [r.id, r.order_ref, r.created_at.slice(0, 10), r.status, r.name, r.email,
      r.phone, r.fulfillment, r.pickup_date, r.pickup_time, r.delivery_address, r.product_name, r.quantity, r.unit,
      money(r.unit_price_cents), money(r.line_total_cents), r.cut_instructions, r.notes, money(r.total_cents), r.source])];
    const csv = '\uFEFF' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n') + '\r\n';
    const today = new Date().toISOString().slice(0, 10);
    res.set('Content-Type', 'text/csv; charset=utf-8')
      .set('Content-Disposition', `attachment; filename="orders-${today}.csv"`)
      .send(csv);
  });

  app.patch('/api/admin/orders/:id', async (req, res) => {
    const { status } = req.body || {};
    const id = Number(req.params.id);
    // The shelf the packed order waits on ("Cooler 2"), typed on the ticket and shown at the counter.
    if (status === undefined && 'shelf' in (req.body || {})) {
      const r = db.prepare('UPDATE orders SET shelf = ? WHERE id = ?').run(str(req.body.shelf, 30) || null, id);
      if (r.changes === 0) return res.status(404).json({ error: 'Order not found' });
      changed('order', { id });
      return res.json(getOrderWithItems(db, id));
    }
    if (!STATUSES.includes(status)) return res.status(400).json({ error: 'Invalid status' });
    const stamp = now().toISOString().replace('T', ' ').slice(0, 19);
    const result = db.prepare(`UPDATE orders SET status = ?,
      seen_at = CASE WHEN ? != 'new' THEN COALESCE(seen_at, datetime('now')) ELSE seen_at END,   -- Start = seen
      picked_up_at = CASE WHEN ? = 'picked_up' THEN COALESCE(picked_up_at, ?) ELSE NULL END WHERE id = ?`)
      .run(status, status, status, stamp, id);
    if (result.changes === 0) return res.status(404).json({ error: 'Order not found' });
    // Cancelling frees the pickup number; un-cancelling gives it one again.
    const cur = db.prepare('SELECT slot_number FROM orders WHERE id = ?').get(Number(req.params.id));
    if (status === 'cancelled' || cur.slot_number == null) assignSlotNumber(db, Number(req.params.id));
    // Ready / picked up = weighed and packed: charge the card automatically (refunds stay a button).
    if (status === 'ready' || status === 'picked_up') await autoCharge(Number(req.params.id));
    changed('order', { id: Number(req.params.id) });
    res.json(getOrderWithItems(db, Number(req.params.id)));
  });

  app.use(express.static(path.join(__dirname, '..', 'public'), {
    index: 'index.html',
    extensions: ['html'],
    setHeaders(res, file) {
      // The service worker must always be fetched fresh so app updates roll out.
      if (file.endsWith('sw.js')) res.set('Cache-Control', 'no-cache');
    },
  }));

  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof ValidationError || err instanceof ImportError) return res.status(400).json({ error: err.message });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: 'That file is too big.' });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: 'Invalid JSON' });
    console.error(err);
    res.status(500).json({ error: 'Something went wrong' });
  });

  return app;
}

module.exports = { createApp, STATUSES };
