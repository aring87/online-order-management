'use strict';

// The shop's holiday order workbooks ("2025 - Christmas - 4 day - PICK.xlsx"): a tab per holiday item
// (Prime Rib, Filet Roast, Whole Turkey, Ham, Sides, Quiche-Desserts…), one row per customer with NAME,
// PHONE NUMBER, the item's choices (# RIBS, C&T, SIZE W/H, FRESH 14-16…), PICK UP DAY (SUN, MON…),
// INITALS, P'ED UP and Notes. Imported as one order per customer per pickup day, with the same items and
// choices as the holiday menu, so last year's numbers show in the prep list and the holiday Summary.
//
// Rows starting "O " are website orders typed in by hand ("ONLINE #27"): they come from the store's own
// export instead, so they're skipped here. "Total…" rows at the bottom of a tab are skipped too. Other
// one-letter codes in front of a name ("D " = dry-aged & paid) are dropped from the name; the row's note,
// which says what they mean, goes on the order.

const { transaction, nameKey } = require('./db');
const { findOrCreateCustomer, insertOrder } = require('./orders');
const { HOLIDAY_MENU, choiceValue, estimateCents } = require('./holiday-menu');

const MENU = new Map(HOLIDAY_MENU.map((m) => [m.key, m]));
const H = (s) => String(s ?? '').replace(/\s+/g, ' ').trim().toUpperCase();
const num = (v) => { const n = parseFloat(String(v ?? '').replace(/[^\d.]/g, '')); return Number.isFinite(n) && n > 0 ? n : null; };
const yes = (v) => /^(y|yes|x|true)$/i.test(String(v ?? '').trim());
const letter = (v, map) => map[String(v ?? '').trim().toUpperCase().charAt(0)];
const WHOLE_HALF = { W: 'Whole', H: 'Half' };

/** The choices on one row of a tab → [{ key, qty, picks }] (most tabs: one item; Sides / Desserts: several). */
const TABS = {
  'PRIME RIB': (c, row, cols, code) => [{ key: code === 'D' ? 'dry-aged-prime-rib' : 'prime-rib',   // "D " in front = dry aged & paid
    picks: { ribs: num(c('# RIBS')), ct: yes(c('C&T')) ? 'Yes' : 'No' } }],
  'DRY AGED PRIME RIB (PP)': (c) => [{ key: 'dry-aged-prime-rib', picks: { ribs: num(c('# RIBS')), ct: yes(c('C&T')) ? 'Yes' : 'No' } }],
  'FILET ROAST': (c) => [{ key: 'filet-roast', picks: { size: letter(c('SIZE'), WHOLE_HALF) } }],
  'STEAMSHIP ROAST': (c) => [{ key: 'steamship', picks: { lbs: num(c('# LBS')) } }],
  'BEEF WELLINGTON': (c) => [{ key: 'wellington', picks: { size: letter(c('SIZE'), { W: 'Whole', H: 'Half', M: 'Mini' }) } }],
  'TOMAHAWK RIB EYE': (c) => [{ key: 'tomahawk', picks: { ribs: num(c('# RIBS')) } }],
  TURDUCKIN: (c) => [{ key: 'turducken', picks: { size: letter(c('SIZE'), { L: 'Large', S: 'Small', B: 'Breast' }) } }],
  BERKSHIRE: (c) => [{ key: 'berkshire', picks: { type: letter(c('TYPE'), { S: /smok/i.test(c('TYPE')) ? 'Smoked' : 'Spiral', B: 'Boneless' }) } }],
  'CROWN PORK': (c) => [{ key: 'crown-pork', picks: { stuffed: yes(c('STUFFED')) ? 'Yes' : 'No' } }],
  HAM: (c) => [{ key: 'ham', picks: { type: letter(c('TYPE'), { S: /smok/i.test(c('TYPE')) ? 'Smoked' : 'Spiral', F: 'Fresh' }), size: letter(c('SIZE'), WHOLE_HALF) } }],
  'LEG OF LAMB': (c) => [{ key: 'leg-of-lamb', picks: { size: letter(c('SIZE'), WHOLE_HALF),
    type: { A: 'As-is', B: /^bon/i.test(c('TYPE')) ? 'Boned' : 'Butterfly', R: 'Rolled' }[String(c('TYPE')).trim().toUpperCase().charAt(0)] } }],
  'LAMB RACK-CROWN': (c) => [
    ...(num(c('RACK #')) ? [{ key: 'lamb-rack', qty: num(c('RACK #')), picks: { style: 'Rack' } }] : []),
    ...(num(c('CROWN #')) ? [{ key: 'lamb-rack', qty: num(c('CROWN #')), picks: { style: 'Crown' } }] : []),
  ],
  'WHOLE TURKEY': (c, row, cols) => {
    // FRESH and SEASONED hold the size ("14-16"); the S/C column after each marks a spatchcock.
    const sc = (i) => i >= 0 && H(cols[i + 1]) === 'S/C' && String(row[i + 1] ?? '').trim() !== '' && String(row[i + 1]).trim() !== '0';
    const fresh = cols.indexOf('FRESH');
    const seasoned = cols.indexOf('SEASONED');
    const size = (v) => (/\d+\s*-\s*\d+/.test(String(v ?? '')) ? String(v).replace(/\s+/g, '') : null);
    const out = [];
    if (fresh >= 0 && String(row[fresh] ?? '').trim()) out.push({ key: 'turkey', picks: { size: size(row[fresh]), seasoned: 'No', spatchcock: sc(fresh) ? 'Yes' : 'No' } });
    if (seasoned >= 0 && String(row[seasoned] ?? '').trim()) out.push({ key: 'turkey', picks: { size: size(row[seasoned]), seasoned: 'Yes', spatchcock: sc(seasoned) ? 'Yes' : 'No' } });
    return out.length ? out : [{ key: 'turkey', picks: {} }];
  },
  'TURKEY BREAST': (c) => {
    const s = { S: 'Small', L: 'Large' };
    if (String(c('SEASONED')).trim()) return [{ key: 'turkey-breast', picks: { size: letter(c('SEASONED'), s), seasoned: 'Yes' } }];
    return [{ key: 'turkey-breast', picks: { size: letter(c('FRESH'), s), seasoned: 'No' } }];
  },
  'TURKEY LEG': (c) => [{ key: 'turkey-leg', qty: num(c('QTY')) }],
  DUCK: (c) => [{ key: 'duck', qty: num(c('#')) }],
  GOOSE: () => [{ key: 'goose' }],
  'CORNISH HEN': (c) => [{ key: 'cornish-hen', qty: num(c('QTY')) }],
  'LAMB SHANK': (c) => [{ key: 'lamb-shank', qty: num(c('#')) }],
  'VEAL SHANK': (c) => [{ key: 'veal-shank', qty: num(c('#')) }],
  SIDES: (c) => [
    ['MASHED SMALL', 'mashed', 'Small'], ['MASHED LARGE', 'mashed', 'Large'], ['SWEET SMALL', 'sweet-potatoes', 'Small'],
    ['SWEET LARGE', 'sweet-potatoes', 'Large'], ['STUFFING SMALL', 'stuffing', 'Small'], ['STUFFING LARGE', 'stuffing', 'Large'], ['GRAVY', 'gravy'],
  ].filter(([col]) => num(c(col))).map(([col, key, size]) => ({ key, qty: num(c(col)), picks: size ? { size } : {} })),
  'QUICHE-DESSERTS': (c) => [
    ['QUICHE H&CH', 'quiche', { kind: 'Ham & Cheese' }], ['QUICHE S&M', 'quiche', { kind: 'Spinach & Mushroom' }],
    ['APPLE 9"', 'apple-pie', { size: '9"' }], ['PECAN 6"', 'pecan-pie', { size: '6"' }], ['PECAN 9"', 'pecan-pie', { size: '9"' }],
    ['PRA/PUM 6"', 'pumpkin-pie', { size: '6"' }], ['PRA/PUM 9"', 'pumpkin-pie', { size: '9"' }], ['KEY LIME 6"', 'key-lime-pie', { size: '6"' }],
    ['KEY LIME 9"', 'key-lime-pie', { size: '9"' }], ['STRAWBRY 6"', 'strawberry-pie', { size: '6"' }], ['STRAWBRY 9"', 'strawberry-pie', { size: '9"' }],
    ['CARROT 8"X 8"', 'carrot-cake', {}],
  ].filter(([col]) => num(c(col))).map(([col, key, picks]) => ({ key, qty: num(c(col)), picks })),
};

const isHolidayWorkbook = (names) => {
  const known = names.map(H).filter((n) => TABS[n]);
  return known.length >= 3 && names.map(H).includes('DATE SELECTION');
};

/** A menu item with its choices → an order line (the same as the holiday menu on New order). */
function menuLine(key, picks = {}, qty = 1) {
  const m = MENU.get(key);
  let price = m.price || 0;
  const options = [];
  for (const f of m.fields || []) {
    const v = picks[f.key];
    if (v == null || v === '') continue;
    const choice = (f.choices || []).find((c) => choiceValue(c) === v);
    if (choice && typeof choice === 'object' && choice.price != null) price = choice.price;
    options.push(f.kind === 'yesno' ? { label: f.label, value: v, kind: v === 'Yes' ? 'yes' : 'no' } : { label: f.label, value: String(v), kind: 'choice' });
  }
  const quantity = qty > 0 ? qty : 1;
  if (m.scale) price = estimateCents(m, picks);   // meat: the estimate until it's weighed
  return { productId: null, name: m.name, unit: 'each', quantity, unitPriceCents: price, lineTotalCents: Math.round(price * quantity), cut: null, options, byScale: Boolean(m.scale) };
}

// "BUTCHER, SAM" → "Sam Butcher"
function displayName(raw) {
  const s = String(raw).replace(/\s+/g, ' ').trim();
  const [last, first] = s.includes(',') ? s.split(',').map((x) => x.trim()) : [s, ''];
  const title = (x) => x.toLowerCase().replace(/(^|[\s'-])([a-z])/g, (_, a, b) => a + b.toUpperCase());
  return [title(first), title(last)].filter(Boolean).join(' ');
}

const DOW = { SUN: 0, MON: 1, TUE: 2, WED: 3, THU: 4, FRI: 5, SAT: 6 };
const addDay = (iso, n) => new Date(Date.parse(`${iso}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** Read the workbook's tabs (grids of cell text) into a short description for the preview. */
function describeWorkbook(book) {
  let count = 0, online = 0;
  for (const [name, grid] of Object.entries(book)) {
    if (!TABS[H(name)]) continue;
    const h = grid.findIndex((r) => H(r[0]) === 'NAME');   // rows under the NAME / PHONE NUMBER header
    for (const r of grid.slice(h + 1)) {
      const n = String(r[0] ?? '').trim();
      if (!n || H(n) === 'NAME' || /^total/i.test(n)) continue;
      if (/^O\s/.test(n)) online++; else count++;
    }
  }
  const days = (book['Date Selection'] || []).flat().map(H).filter((d) => d in DOW);
  return { count, online, days, tabs: Object.keys(book).filter((n) => TABS[H(n)]) };
}

function importHolidaySheets(db, { book, holiday, today = new Date() }) {
  if (!holiday) throw new Error('Choose which holiday this workbook is for.');
  // SUN, MON… → the date in the holiday's pickup window with that weekday (or just around it).
  const dateFor = (day) => {
    const want = DOW[H(day).slice(0, 3)];
    if (want == null) return null;
    const find = (a, b) => { for (let d = a; d <= b; d = addDay(d, 1)) if (new Date(`${d}T12:00:00Z`).getUTCDay() === want) return d; return null; };
    return find(holiday.from, holiday.to) || find(addDay(holiday.from, -3), addDay(holiday.to, 3));
  };
  const done = holiday.to < `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  const orders = new Map();
  const result = { orders_created: 0, items_created: 0, customers_created: 0, duplicates: 0, skipped: [], online_skipped: 0, no_date: 0, source: 'holiday sheets' };

  for (const [tab, grid] of Object.entries(book)) {
    const build = TABS[H(tab)];
    if (!build) continue;
    const h = grid.findIndex((r) => H(r[0]) === 'NAME');
    if (h < 0) continue;
    const cols = grid[h].map(H);
    const hasPickedUp = cols.some((x) => /^P'?ED UP$/.test(x));
    grid.slice(h + 1).forEach((row, i) => {
      let name = String(row[0] ?? '').replace(/\s+/g, ' ').trim();
      if (!name || /^total/i.test(name) || /^X+$/i.test(name)) return;
      if (/^O\s/.test(name)) { result.online_skipped++; return; }
      // Older sheets cross off picked-up orders with X's in front of the name.
      if (!hasPickedUp) name = name.replace(/^X+\s*(?=[A-Z])/i, '').trim();
      // A one-letter code in front of "LAST, FIRST" ("D SHANKS, LOU" = dry-aged & paid): the note says what it
      // means and stays on the order; the name is the customer's.
      const code = name.match(/^([A-Z])\s+(?=[^,]+,)/)?.[1] || '';
      name = name.replace(/^[A-Z]\s+(?=[^,]+,)/, '');
      if (name.length < 2) return;
      const c = (col) => { const k = cols.indexOf(col); return k >= 0 ? row[k] ?? '' : ''; };
      const items = build(c, row, cols, code).map((x) => menuLine(x.key, x.picks, x.qty || 1));
      if (!items.length) return;
      const phone = String(c('PHONE NUMBER')).replace(/\D/g, '').length >= 7 ? String(c('PHONE NUMBER')).trim() : '';
      const date = dateFor(c('PICK UP DAY'));
      const key = `${nameKey(displayName(name))}|${phone.replace(/\D/g, '').slice(-10)}|${date || ''}`;
      if (!orders.has(key)) orders.set(key, { name: displayName(name), phone, date, items: [], notes: new Set(), by: '', pickedUp: false, rows: [] });
      const o = orders.get(key);
      o.items.push(...items);
      const note = String(c('NOTES')).replace(/\s+/g, ' ').trim();
      if (note) o.notes.add(`${tab}: ${note}`);
      o.by ||= String(c('INITALS') || c('INITIALS')).split(/[/\s]/)[0].trim().toUpperCase().slice(0, 6);
      if (hasPickedUp && String(c("P'ED UP")).trim()) o.pickedUp = true;
      o.rows.push(`${tab} row ${h + i + 2}`);
    });
  }

  const exists = db.prepare('SELECT 1 FROM orders WHERE import_key = ?');
  transaction(db, () => {
    for (const [key, o] of orders) {
      const importKey = `sheets:${holiday.key}:${key}`;
      if (exists.get(importKey)) { result.duplicates++; continue; }
      const c = findOrCreateCustomer(db, { name: o.name, phone: o.phone || null, email: null });
      if (c.created) result.customers_created++;
      insertOrder(db, {
        customerId: c.id,
        status: done || o.pickedUp ? 'picked_up' : 'new',
        pickupDate: o.date,
        notes: [...o.notes].join('\n').slice(0, 1000),
        createdAt: `${holiday.from} 12:00:00`,
        source: 'import',
        importKey,
        takenBy: o.by || null,
        items: o.items,
      });
      if (!o.date) result.no_date++;
      result.orders_created++;
      result.items_created += o.items.length;
    }
  });
  return result;
}

module.exports = { isHolidayWorkbook, describeWorkbook, importHolidaySheets, menuLine, displayName, TABS };
