'use strict';

// Item totals: how much of each item (and each cut of it) is on the orders in a period.
// Used for the day-before prep list (by pickup date) and for sales (by order date).

const CATEGORY_ORDER = ['Beef', 'Pork', 'Poultry', 'Lamb', 'Other'];

// Guess the meat for items that aren't in the product list (imported, Stripe, typed in).
function guessCategory(name) {
  const n = name.toLowerCase();
  if (/lamb|mutton/.test(n)) return 'Lamb';
  if (/chicken|turkey|duck|hen|poultry|wing|drumstick/.test(n)) return 'Poultry';
  if (/pork|bacon|ham\b|sausage|baby back|spare rib|chorizo|bratwurst|prosciutto|tenderloin.*pork/.test(n)) return 'Pork';
  if (/beef|steak|ribeye|rib eye|strip|sirloin|filet|brisket|chuck|short rib|prime rib|tenderloin|roast|burger|ground|jerky|t-bone|porterhouse|flank|skirt|tri-tip|oxtail|veal/.test(n)) return 'Beef';
  return 'Other';
}

// "Ribeye Steak (per lb)", "Ribeye steak /lb" and "ribeye steak" are the same thing.
function cleanName(name) {
  return String(name || '').replace(/\s*[(-]?\s*(per|\/)\s*(lb|pound)\s*\)?\s*$/i, '').replace(/\s+/g, ' ').trim();
}
const cleanCut = (cut) => String(cut || '').replace(/\s+/g, ' ').trim();
// "2 × 8 lb packs; Crack & tie" → { cut: 'Crack & tie', packs: ['2 × 8 lb'] }
function splitPacks(text) {
  const parts = String(text || '').split(';').map(cleanCut).filter(Boolean);
  const packs = parts.filter((x) => PACKS.test(x)).map((x) => x.replace(/\s*packs?$/i, ''));
  return { cut: parts.filter((x) => !PACKS.test(x)).join('; '), packs };
}

/**
 * @param basis 'pickup' (prep list) or 'order' (sales)
 * @param show  'all' (everything except cancelled), 'open' (not picked up yet), 'done' (picked up)
 * @param source '' (all), 'online', 'store' (staff-entered + imported), 'manual', 'import'
 */
function itemTotals(db, { basis = 'pickup', from, to, show = 'all', source = '', timeFrom, timeTo, noTime = false } = {}) {
  const where = ["o.status != 'cancelled'"];
  const params = [];
  const dateCol = basis === 'order' ? "date(o.created_at, 'localtime')" : 'o.pickup_date';
  if (from) { where.push(`${dateCol} >= ?`); params.push(from); }
  // Pickup time slot, e.g. 10:00 up to (not including) 10:30; or orders with no pickup time.
  if (noTime) where.push('o.pickup_time IS NULL');
  if (timeFrom) { where.push('o.pickup_time >= ?'); params.push(timeFrom); }
  if (timeTo) { where.push('o.pickup_time < ?'); params.push(timeTo); }
  if (to) { where.push(`${dateCol} <= ?`); params.push(to); }
  if (show === 'open') where.push("o.status IN ('new', 'preparing', 'ready')");
  if (show === 'done') where.push("o.status = 'picked_up'");
  if (source === 'store') where.push("o.source IN ('manual', 'import')");
  else if (['online', 'manual', 'import'].includes(source)) { where.push('o.source = ?'); params.push(source); }

  const rows = db.prepare(`
    SELECT i.product_name, i.unit, i.quantity, i.line_total_cents, i.cut_instructions, i.packed, i.order_id,
           i.options, o.slot_number, o.id AS oid, o.customer_id, o.pickup_date, c.name AS customer_name, p.category
    FROM order_items i JOIN orders o ON o.id = i.order_id JOIN customers c ON c.id = o.customer_id
    LEFT JOIN products p ON p.id = i.product_id
    WHERE ${where.join(' AND ')}`).all(...params);

  const items = new Map();
  const orderIds = new Set();
  // The orders behind each "N orders" count, so the screen can link to them.
  const refs = new Map();
  const refsOf = (set) => [...set].map((id) => refs.get(id)).sort((a, b) => (a.pickup_date || '').localeCompare(b.pickup_date || '') || a.number - b.number);
  // "By cut": each cut / option (Spatchcock, Crack & tie, Thickness: 1.5"…) with the items that need it.
  const cuts = new Map();
  // Amounts per pickup day ('' = no date), for the day-by-day grid on multi-day lists (holidays, next 7 days).
  const addDay = (days, r, unitKey, pieces) => {
    if (basis === 'order') return;
    const k = r.pickup_date || '';
    if (!days.has(k)) days.set(k, { count: 0, lb: 0, each: 0 });
    const d = days.get(k);
    d[unitKey] += r.quantity;
    d.count += pieces;
  };
  const dayObj = (days) => Object.fromEntries([...days].map(([k, v]) => [k, { count: round(v.count), lb: round(v.lb), each: round(v.each) }]));
  const addCut = (key, label, kind, r, name, note) => {
    if (!cuts.has(key)) cuts.set(key, { cut: label, kind, count: 0, lb: 0, each: 0, days: new Map(), orders: new Set(), items: new Map(), notes: [] });
    const c = cuts.get(key);
    const unitKey = r.unit === 'lb' ? 'lb' : 'each';
    const pieces = pieceCount(r);
    c[unitKey] += r.quantity;
    c.count += pieces;
    addDay(c.days, r, unitKey, pieces);
    c.orders.add(r.order_id);
    if (!c.items.has(name.toLowerCase())) c.items.set(name.toLowerCase(), { name, count: 0, lb: 0, each: 0, orders: new Set() });
    const ci = c.items.get(name.toLowerCase());
    ci[unitKey] += r.quantity;
    ci.count += pieces;
    ci.orders.add(r.order_id);
    if (note) c.notes.push({ item: name, note, order_id: r.oid, number: r.slot_number ?? r.oid, qty: r.quantity, unit: r.unit, customer_id: r.customer_id });
  };
  const round = (n) => Math.round(n * 100) / 100;
  const days = new Map();
  for (const r of rows) {
    orderIds.add(r.order_id);
    const dk = basis === 'order' ? null : r.pickup_date || '';
    if (dk !== null) {
      if (!days.has(dk)) days.set(dk, { date: dk || null, orders: new Set(), lb: 0, each: 0 });
      const dd = days.get(dk);
      dd.orders.add(r.order_id);
      dd[r.unit === 'lb' ? 'lb' : 'each'] += r.quantity;
    }
    if (!refs.has(r.order_id)) {
      refs.set(r.order_id, { id: r.order_id, number: r.slot_number ?? r.order_id, customer_id: r.customer_id,
        name: r.customer_name, pickup_date: r.pickup_date });
    }
    const name = cleanName(r.product_name);
    const key = name.toLowerCase();
    if (!items.has(key)) {
      items.set(key, { name, category: r.category || guessCategory(name), lb: 0, each: 0, revenue_cents: 0,
        lines: 0, packed_lines: 0, days: new Map(), orders: new Set(), cuts: new Map() });
    }
    const it = items.get(key);
    const unitKey = r.unit === 'lb' ? 'lb' : 'each';
    it[unitKey] += r.quantity;
    it.revenue_cents += r.line_total_cents;
    it.lines++;
    addDay(it.days, r, unitKey, pieceCount(r));
    if (r.packed) it.packed_lines++;
    it.orders.add(r.order_id);

    for (const t of cutTags(r)) addCut(t.key, t.label, t.kind, r, name, t.note);
    // The same cut adds up whatever packs it comes in: "2 × 8 lb packs; Crack & tie" and "Crack & tie" are one job
    // (the pack sizes are listed beside it).
    const { cut, packs } = splitPacks(r.cut_instructions);
    const ck = cut.toLowerCase();
    if (!it.cuts.has(ck)) it.cuts.set(ck, { cut, count: 0, lb: 0, each: 0, orders: new Set(), packs: new Map() });
    const c = it.cuts.get(ck);
    c[unitKey] += r.quantity;
    c.count += pieceCount(r);
    c.orders.add(r.order_id);
    for (const pk of packs) c.packs.set(pk.toLowerCase(), pk);
  }

  const list = [...items.values()].map((it) => ({
    name: it.name,
    category: it.category,
    lb: round(it.lb),
    each: round(it.each),
    revenue_cents: it.revenue_cents,
    orders: it.orders.size,
    order_refs: refsOf(it.orders),
    lines: it.lines,
    packed_lines: it.packed_lines,
    days: dayObj(it.days),
    // Special cuts first (most needed first), "no special cut" last.
    cuts: [...it.cuts.values()]
      .map((c) => ({ cut: c.cut, count: round(c.count), lb: round(c.lb), each: round(c.each), packs: [...c.packs.values()],
        orders: c.orders.size, order_refs: refsOf(c.orders) }))
      .sort((a, b) => (!a.cut - !b.cut) || (b.lb + b.each) - (a.lb + a.each)),
  })).sort((a, b) => (CATEGORY_ORDER.indexOf(a.category) - CATEGORY_ORDER.indexOf(b.category))
    || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));

  const order = { cut: 0, request: 1, none: 2 };
  const round2 = (n) => Math.round(n * 100) / 100;
  const byCut = [...cuts.values()].map((c) => ({
    // count = how many pieces / packages need this cut (lb and each = the amounts they add up to)
    cut: c.cut, kind: c.kind, count: round2(c.count), lb: round2(c.lb), each: round2(c.each), days: dayObj(c.days),
    orders: c.orders.size, order_refs: refsOf(c.orders),
    items: [...c.items.values()].map((i) => ({ name: i.name, count: round2(i.count), lb: round2(i.lb), each: round2(i.each), orders: i.orders.size, order_refs: refsOf(i.orders) }))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })),
    notes: c.notes,
  })).sort((a, b) => (order[a.kind] - order[b.kind]) || a.cut.localeCompare(b.cut, undefined, { sensitivity: 'base' }));

  return {
    items: list,
    by_cut: byCut,
    by_day: [...days.values()].sort((a, b) => (a.date || '9999').localeCompare(b.date || '9999'))
      .map((d) => ({ date: d.date, orders: d.orders.size, lb: round(d.lb), each: round(d.each) })),
    totals: {
      lb: round(list.reduce((s, i) => s + i.lb, 0)),
      each: round(list.reduce((s, i) => s + i.each, 0)),
      revenue_cents: list.reduce((s, i) => s + i.revenue_cents, 0),
      orders: orderIds.size,
      items: list.length,
    },
  };
}

// Labels too generic to show on their own ("Cut: Spatchcock" → just "Spatchcock").
const GENERIC = new Set(['cut', 'style', 'option', 'options', 'preparation', 'prep', 'type', 'how would you like it']);
const PACKS = /^(\d+)\s*×\s*[\d.]+\s*lb packs?$/i;

/**
 * How many pieces / packages one order line needs cutting: the quantity for items sold by the piece,
 * and for items sold by the pound the number of packages ("3 × 1.5 lb packs" = 3), otherwise one.
 */
function pieceCount(r) {
  if (r.unit !== 'lb') return r.quantity;
  for (const part of String(r.cut_instructions || '').split(';')) {
    const m = part.trim().match(PACKS);
    if (m) return Number(m[1]);
  }
  return 1;
}

/** The cuts / jobs on one item, from its website options or its typed cut instructions. */
function cutTags(r) {
  let opts = [];
  try { opts = r.options ? JSON.parse(r.options) : []; } catch { /* ignore */ }
  const tags = [];
  if (opts.length) {
    for (const o of opts) {
      if (!o.value || o.kind === 'size' || o.kind === 'no') continue;
      if (o.kind === 'note') { tags.push({ key: 'req:special', label: 'Special requests', kind: 'request', note: o.value }); continue; }
      const label = o.kind === 'yes' ? o.label
        : GENERIC.has(String(o.label).toLowerCase()) ? o.value : `${o.label}: ${o.value}`;
      tags.push({ key: `cut:${label.toLowerCase()}`, label: o.kind === 'yes' ? `✓ ${label}` : label, kind: 'cut' });
    }
  } else if (r.cut_instructions) {
    for (const part of String(r.cut_instructions).split(';').map((x) => x.replace(/\s+/g, ' ').trim()).filter(Boolean)) {
      if (PACKS.test(part)) continue;
      const label = part.charAt(0).toUpperCase() + part.slice(1);
      tags.push({ key: `cut:${part.toLowerCase()}`, label, kind: 'cut' });
    }
  }
  return tags.length ? tags : [{ key: 'none', label: 'No special cut', kind: 'none' }];
}

module.exports = { itemTotals, guessCategory, cleanName, cutTags, pieceCount };
