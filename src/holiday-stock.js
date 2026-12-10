'use strict';

// Holiday stock: "we have 400 ribs of prime rib, 30 turkeys (10 of them 14-16 lb), 40 pecan pies".
// The shop types how many it has of each holiday item for a holiday; every order for that holiday's pickup
// days — website and phone alike — is counted against it, so the Summary shows what's left as orders come in.
//
// Amounts are kept per holiday in the settings table ("holiday_stock"): { [holidayKey]: { [stockKey]: number } }.
//   stockKey  "prime-rib"            the whole item (in ribs for Prime Rib, pieces for everything else)
//             "turkey|14-16"         one size / type of it (turkeys by size, pies 6" / 9", ham Spiral / Smoked…)

const { getSetting, setSetting } = require('./db');
const { HOLIDAY_MENU, choiceValue } = require('./holiday-menu');
const { cleanName, pieceCount } = require('./reports');
const { picksFor } = require('./holiday-summary');

const norm = (s) => cleanName(s).toLowerCase();
const round1 = (n) => Math.round(n * 10) / 10;

const byName = new Map();
for (const m of HOLIDAY_MENU) for (const n of [m.name, ...(m.also || [])]) byName.set(norm(n), m);

/** How an item is counted: in ribs / pounds (summed) or pieces, and which choice it's split by (size, type…). */
function shape(m) {
  const [rule, list = ''] = String(m.summary || '').split(':');
  const fields = list.split(',').filter(Boolean).map((k) => (m.fields || []).find((f) => f.key === k)).filter(Boolean);
  if (rule === 'sum' && fields[0]) {
    const f = fields[0];
    return { unit: f.key === 'lbs' ? 'lb' : f.label.toLowerCase(), sumField: f, split: null };
  }
  const split = rule === 'by' ? fields.find((f) => f.kind === 'choice') || null : null;
  return { unit: 'each', sumField: null, split };
}

class StockError extends Error {}

const readAll = (db) => { try { return JSON.parse(getSetting(db, 'holiday_stock') || '{}') || {}; } catch { return {}; } };

/** Every stock key the menu allows, with its label: prime-rib, turkey, turkey|14-16… */
function stockKeys() {
  const keys = new Map();
  for (const m of HOLIDAY_MENU) {
    keys.set(m.key, m.name);
    const { split } = shape(m);
    for (const c of split?.choices || []) keys.set(`${m.key}|${choiceValue(c)}`, `${m.name} — ${choiceValue(c)}${/\(lb\)/i.test(split.label) ? ' lb' : ''}`);
  }
  return keys;
}

/** What's ordered (website and phone) for each holiday item over these pickup days, against what the shop has. */
function holidayStock(db, holiday) {
  const have = readAll(db)[holiday.key] || {};
  const lines = db.prepare(`
    SELECT i.product_name, i.unit, i.quantity, i.options, i.cut_instructions, o.source
    FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE o.status != 'cancelled' AND o.pickup_date >= ? AND o.pickup_date <= ?`).all(holiday.from, holiday.to);

  const count = new Map();   // stockKey → { online, phone, unsure }
  const bump = (key, n, online) => {
    const c = count.get(key) || { online: 0, phone: 0, unsure: 0 };
    if (online) c.online += n; else c.phone += n;
    count.set(key, c);
  };
  for (const r of lines) {
    const m = byName.get(norm(r.product_name));
    if (!m) continue;
    let opts = [];
    try { opts = r.options ? JSON.parse(r.options) : []; } catch { /* ignore */ }
    const picks = picksFor(m, r, opts);
    const online = r.source === 'online';
    const { sumField, split } = shape(m);
    if (sumField) {
      // Ribs: roasts × ribs each. A website roast sold by the pound counts as ribs at about 2.5 lb a rib.
      let n = null;
      if (picks[sumField.key] != null) n = r.quantity * picks[sumField.key];
      else if (r.unit === 'lb' && sumField.key === 'lbs') n = r.quantity;
      else if (r.unit === 'lb' && m.ribLb) n = r.quantity / m.ribLb;
      if (n == null) { const c = count.get(m.key) || { online: 0, phone: 0, unsure: 0 }; c.unsure += pieceCount(r); count.set(m.key, c); continue; }
      bump(m.key, n, online);
      continue;
    }
    const n = pieceCount(r);
    bump(m.key, n, online);
    const v = split ? picks[split.key] : null;
    if (v) bump(`${m.key}|${v}`, n, online);
  }

  const row = (key, label) => {
    const c = count.get(key) || { online: 0, phone: 0, unsure: 0 };
    const ordered = round1(c.online + c.phone);
    const h = Number.isFinite(have[key]) ? have[key] : null;
    return { key, label, have: h, ordered, online: round1(c.online), phone: round1(c.phone), unsure: c.unsure,
      left: h == null ? null : round1(h - ordered) };
  };
  const items = HOLIDAY_MENU.map((m) => {
    const { unit, split, sumField } = shape(m);
    const choices = (split?.choices || []).map((c) => row(`${m.key}|${choiceValue(c)}`, `${choiceValue(c)}${/\(lb\)/i.test(split.label) ? ' lb' : ''}`));
    return { ...row(m.key, m.name), name: m.name, category: m.category, unit, split: split ? split.label : null,
      split_key: split?.key || null, sum_key: sumField?.key || null, choices };
  });
  const set = items.reduce((n, it) => n + (it.have != null) + it.choices.filter((c) => c.have != null).length, 0);
  return { holiday: { key: holiday.key, name: holiday.name, from: holiday.from, to: holiday.to }, set, items };
}

/** Save how many the shop has for a holiday: { "prime-rib": 400, "turkey|14-16": 10, … } (blank = no limit). */
function saveHolidayStock(db, holidayKey, input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new StockError('stock must be { item: amount }');
  const known = stockKeys();
  const clean = {};
  for (const [key, raw] of Object.entries(input)) {
    if (!known.has(key)) throw new StockError(`Unknown item: ${key}`);
    if (raw === null || raw === '' || raw === undefined) continue;
    const n = Number(raw);
    if (!Number.isFinite(n) || n < 0 || n > 100000) throw new StockError(`${known.get(key)}: enter how many you have (0 or more)`);
    clean[key] = round1(n);
  }
  const all = readAll(db);
  if (Object.keys(clean).length) all[holidayKey] = clean; else delete all[holidayKey];
  setSetting(db, 'holiday_stock', JSON.stringify(all));
  return clean;
}

module.exports = { holidayStock, saveHolidayStock, StockError };
