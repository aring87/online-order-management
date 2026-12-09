'use strict';

// The holiday Summary, like the Summary tab of the shop's holiday sheets: every holiday item by
// pickup day — Prime Rib (ribs), Filet Roast Whole / Half, 14-16 lb turkeys (seasoned or not),
// Spatchcock, sides Small / Large, pies 6" / 9"… — counting phone orders (the holiday menu's choices)
// and website orders (their own product names and options) together.

const { HOLIDAY_MENU, choiceValue } = require('./holiday-menu');
const { cleanName, pieceCount } = require('./reports');

const norm = (s) => cleanName(s).toLowerCase();
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9"-]+/g, ' ').trim();
const round = (n) => Math.round(n * 100) / 100;

// Which menu item an order line is (by its name or one of the website's names for it).
const byName = new Map();
HOLIDAY_MENU.forEach((m, index) => {
  for (const n of [m.name, ...(m.also || [])]) byName.set(norm(n), { m, index });
});

const parseOptions = (r) => { try { return r.options ? JSON.parse(r.options) : []; } catch { return []; } };

// Does a piece of text name this choice? '14-16' ~ "14-16lbs", '9"' ~ "9 inch", 'Ham & Cheese' ~
// "9\" Ham and Cheese", 'Whole' ~ "Whole Leg 8-10lb", 'Small' ~ "Small 6-8lbs".
function matches(choice, text) {
  const t = ` ${words(text).replace(/(\d+) inch(es)?\b/g, '$1"')} `;
  const c = words(choice).replace(/\s*&\s*|\s+and\s+/g, ' ');
  if (!c) return false;
  if (/^\d+(-\d+)?$/.test(c)) return new RegExp(`(^|[^\\d-])${c}(lbs?|[^\\d-]|$)`).test(t);   // 14-16 but not 114-16
  return t.includes(` ${c.split(' ')[0]}`);   // the choice's first word: "ham", "spinach", "whole", "9""
}

/** The choices on one order line, read from the phone menu's options or the website's name/options. */
function picksFor(m, r, opts) {
  const picks = {};
  const texts = [...opts.map((o) => o.value), r.product_name];
  for (const f of m.fields || []) {
    const own = opts.find((o) => String(o.label).toLowerCase() === f.label.toLowerCase());
    if (f.kind === 'yesno') {
      if (own) picks[f.key] = own.kind === 'no' || /^no\b/i.test(own.value) ? 'No' : 'Yes';
      // Website: "Fresh Whole Seasoned Turkey", "Spatchcocked", "Crack & tie: Yes" …
      else if (opts.some((o) => o.kind === 'yes' && words(o.label).includes(words(f.label).split(' ')[0]))) picks[f.key] = 'Yes';
      else picks[f.key] = texts.some((t) => words(t).includes(words(f.label).slice(0, 6))) ? 'Yes' : 'No';
    } else if (f.kind === 'count') {
      // The phone menu's own "Ribs" choice, or the website's ("Number of ribs: 3", "3 ribs").
      const word = words(f.label).split(' ')[0].replace(/s$/, '');
      const web = own || opts.find((o) => words(o.label).includes(word) && /^\s*\d+/.test(String(o.value)))
        || opts.find((o) => new RegExp(`^\\s*\\d+\\s*${word}s?\\b`, 'i').test(String(o.value)));
      const n = web ? parseFloat(web.value) : NaN;
      if (Number.isFinite(n)) picks[f.key] = n;
    } else {
      const choices = (f.choices || []).map(choiceValue);
      const pool = own ? [own.value] : texts;
      picks[f.key] = choices.find((c) => pool.some((t) => matches(c, t)));
    }
  }
  return picks;
}

// Counts every holiday line for these pickup days: key → { label, category, sort, unit, days, total, orders }.
function buildRows(db, { from, to, show = 'all', source = '' }) {
  const { where, params } = filters({ from, to, show, source });
  const lines = db.prepare(`
    SELECT i.product_name, i.unit, i.quantity, i.options, i.cut_instructions, o.pickup_date, o.id AS order_id
    FROM order_items i JOIN orders o ON o.id = i.order_id
    WHERE ${where}`).all(...params);

  const days = [];
  for (let d = from; d <= to && days.length < 62; d = new Date(Date.parse(`${d}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)) days.push(d);
  const rows = new Map();   // key → { label, category, sort, unit, days: {date: n}, total, orders, extras }
  const itemExtras = new Map();   // "Prime Rib Roast · Crack & tie" for the whole item (pick lists)
  let lineKeys = [];   // the rows this order line was counted in (its extras go in their columns)
  const add = (key, { label, category, sort, unit = '' }, date, n, orderId, into = rows) => {
    if (!into.has(key)) into.set(key, { label, category, sort, unit, days: {}, total: 0, orders: new Set(), extras: {} });
    if (into === rows) lineKeys.push(key);
    const row = into.get(key);
    row.days[date] = round((row.days[date] || 0) + n);
    row.total = round(row.total + n);
    row.orders.add(orderId);
  };

  for (const r of lines) {
    lineKeys = [];
    const hit = byName.get(norm(r.product_name));
    const opts = parseOptions(r);
    if (!hit) {
      // Not a holiday item (steaks, sausage…): listed at the end so nothing is missed.
      add(`other:${norm(r.product_name)}:${r.unit}`, { label: `${cleanName(r.product_name)}${r.unit === 'lb' ? ' (lb)' : ''}`,
        category: 'Other items', sort: [1e6, cleanName(r.product_name).toLowerCase()], unit: r.unit === 'lb' ? 'lb' : '' }, r.pickup_date, r.quantity, r.order_id);
      continue;
    }
    const { m, index } = hit;
    const picks = picksFor(m, r, opts);
    const n = pieceCount(r);   // roasts / turkeys / pies (a website "2 × 16 lb packs" turkey line is 2 turkeys)
    const base = { category: m.category };
    const [rule, fieldList = ''] = String(m.summary || '').split(':');
    const fields = fieldList.split(',').filter(Boolean).map((k) => (m.fields || []).find((f) => f.key === k)).filter(Boolean);
    let size = null;   // this roast's size ("3-rib", "Whole", "14-16 lb"), to split the extras (crack & tie…) by size

    if (rule === 'sum' && fields[0]) {
      const f = fields[0];
      // Roasts by size, for rib roasts: "Prime Rib Roast — 3-rib roasts: 5".
      const bySize = (ribs) => {
        if (!m.ribLb || !(ribs > 0)) return;
        size = { text: `${ribs}-rib roasts`, sort: ribs };
        add(`${m.key}:size:${ribs}`, { ...base, label: `${m.name} — ${ribs}-rib roasts`, sort: [index, 0, ribs] }, r.pickup_date, n, r.order_id);
      };
      if (picks[f.key] != null) {
        add(`${m.key}:sum`, { ...base, label: `${m.name} (${f.label.toLowerCase()})`, sort: [index, 0] }, r.pickup_date, r.quantity * picks[f.key], r.order_id);
        bySize(picks[f.key]);
      } else if (r.unit === 'lb') {
        // Website roasts are sold by the pound ("6 lb"), not by the rib.
        add(`${m.key}:lb`, { ...base, label: `${m.name} (website, lb)`, sort: [index, 1], unit: 'lb' }, r.pickup_date, r.quantity, r.order_id);

      } else {
        add(`${m.key}:n`, { ...base, label: `${m.name} (${f.label.toLowerCase()} not given)`, sort: [index, 2] }, r.pickup_date, n, r.order_id);
      }
    } else if (rule === 'by' && fields.length && r.unit === 'lb' && fields.some((f) => f.kind !== 'yesno' && !picks[f.key])) {
      // A website roast sold by the pound ("4 lb" tenderloin), not as Whole / Half.
      add(`${m.key}:lb`, { ...base, label: `${m.name} (website, lb)`, sort: [index, 98], unit: 'lb' }, r.pickup_date, r.quantity, r.order_id);
    } else if (rule === 'by' && fields.length) {
      const parts = [];
      const sort = [index];
      for (const f of fields) {
        const v = picks[f.key];
        if (f.kind === 'yesno') { if (v === 'Yes') parts.push(f.label.toLowerCase()); sort.push(v === 'Yes' ? 1 : 0); continue; }
        const choices = (f.choices || []).map(choiceValue);
        parts.push(v ? `${v}${/\(lb\)/i.test(f.label) ? ' lb' : ''}` : `${f.label.replace(/\s*\(.*\)/, '').toLowerCase()} not given`);
        sort.push(v ? choices.indexOf(v) : 99);
      }
      const label = `${m.name}${parts.length ? ` — ${parts.join(', ')}` : ''}`;
      const sized = fields.filter((f) => f.kind !== 'yesno' && picks[f.key]);
      if (sized.length) size = { text: sized.map((f) => `${picks[f.key]}${/\(lb\)/i.test(f.label) ? ' lb' : ''}`).join(', '), sort: sort.slice(1) };
      add(`${m.key}:${label}`, { ...base, label, sort }, r.pickup_date, n, r.order_id);
    } else {
      add(m.key, { ...base, label: m.name, sort: [index] }, r.pickup_date, n, r.order_id);
    }
    // Extras that change the prep: how many to crack & tie, spatchcock, season, stuff…
    for (const f of (m.fields || []).filter((x) => x.kind === 'yesno' && !fields.includes(x))) {
      if (picks[f.key] !== 'Yes') continue;
      // In its own column on each row this line counts in: "3-rib roasts 16 | Crack & tie 9".
      for (const key of new Set(lineKeys)) {
        const x = (rows.get(key).extras[f.label] ||= { days: {}, total: 0 });
        x.days[r.pickup_date] = round((x.days[r.pickup_date] || 0) + n);
        x.total = round(x.total + n);
      }
      add(`${m.key}:yes:${f.key}`, { ...base, label: `${m.name} · ${f.label}`, sort: [index, 50, f.key] }, r.pickup_date, n, r.order_id, itemExtras);
    }
  }

  // Prime Rib in one number: phone roasts in ribs plus website roasts (sold by the pound) at about 2.5 lb a rib.
  HOLIDAY_MENU.forEach((m, index) => {
    const ribs = rows.get(`${m.key}:sum`);
    const lb = rows.get(`${m.key}:lb`);
    if (!m.ribLb || !lb) return;
    const all = { label: `${m.name} — all ribs (website at ${m.ribLb} lb a rib)`, category: m.category, sort: [index, 3], unit: '',
      days: {}, total: 0, extras: {}, orders: new Set([...(ribs?.orders || []), ...lb.orders]) };
    for (const d of days) {
      const n = (ribs?.days[d] || 0) + Math.round((lb.days[d] || 0) / m.ribLb);
      if (n) { all.days[d] = n; all.total += n; }
    }
    rows.set(`${m.key}:all`, all);
  });

  const dayOrders = {};
  for (const l of lines) (dayOrders[l.pickup_date] ||= new Set()).add(l.order_id);
  return { rows, itemExtras, days, orders: new Set(lines.map((l) => l.order_id)).size,
    day_orders: Object.fromEntries(Object.entries(dayOrders).map(([d, set]) => [d, set.size])) };
}

/**
 * The holiday Summary for these pickup days. With compare = last year's same holiday, each line also gets last year's
 * total (`last`), and the items sold last year that nobody has ordered yet this year are listed too, at 0.
 */
function holidaySummary(db, { from, to, show = 'all', source = '', compare = null } = {}) {
  const { rows, itemExtras, days, orders, day_orders } = buildRows(db, { from, to, show, source });
  let last = null;
  if (compare?.from && compare?.to) {
    last = buildRows(db, { from: compare.from, to: compare.to, show: 'all', source });
    for (const [key, row] of last.rows) {
      if (!rows.has(key)) rows.set(key, { ...row, days: {}, total: 0, orders: new Set(), extras: {} });
      rows.get(key).last = row.total;
    }
    for (const row of rows.values()) row.last ??= 0;
  }
  const cmp = (a, b) => {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
      const x = a[i] ?? -1, y = b[i] ?? -1;
      if (x !== y) return typeof x === 'string' || typeof y === 'string' ? String(x).localeCompare(String(y)) : x - y;
    }
    return 0;
  };
  const list = [...rows.entries()].map(([key, row]) => ({ key, ...row })).sort((a, b) => cmp(a.sort, b.sort))
    .map(({ sort, orders: o, ...row }) => ({ ...row, orders: o.size }));
  const groups = [];
  for (const row of list) {
    let g = groups.find((x) => x.category === row.category);
    if (!g) groups.push(g = { category: row.category, rows: [] });
    g.rows.push(row);
  }
  // The extra columns (Crack & tie, Seasoned, Spatchcock…) that have anything in them, in menu order.
  const extras = [...new Set(HOLIDAY_MENU.flatMap((m) => (m.fields || []).filter((f) => f.kind === 'yesno').map((f) => f.label)))]
    .filter((x) => list.some((r) => r.extras?.[x]?.total));
  const item_extras = [...itemExtras.entries()].map(([key, { sort, orders: o, extras: _, ...row }]) => ({ key, ...row, orders: o.size }));
  return { from, to, days, groups, orders, day_orders, extras, item_extras, ...(last ? { compare: { from: compare.from, to: compare.to, orders: last.orders } } : {}) };
}

// The orders' filters, shared by the Summary and the pick lists.
function filters({ from, to, show, source }) {
  const where = ["o.status != 'cancelled'", 'o.pickup_date >= ?', 'o.pickup_date <= ?'];
  const params = [from, to];
  if (show === 'open') where.push("o.status IN ('new', 'preparing', 'ready')");
  if (show === 'done') where.push("o.status = 'picked_up'");
  if (source === 'store') where.push("o.source IN ('manual', 'import')");
  else if (['online', 'manual', 'import'].includes(source)) { where.push('o.source = ?'); params.push(source); }
  return { where: where.join(' AND '), params };
}

/**
 * Pick lists, like the tabs of the holiday sheets: for each holiday item, every customer who ordered it with
 * their choices ("5 ribs · crack & tie"), pickup day, initials and note, and the item's totals by day.
 */
function holidayPickLists(db, opts = {}) {
  const { where, params } = filters(opts);
  const lines = db.prepare(`
    SELECT i.product_name, i.unit, i.quantity, i.options, i.cut_instructions, o.id AS order_id, o.slot_number, o.pickup_date,
           o.pickup_time, o.status, o.source, o.taken_by, c.name, c.phone
    FROM order_items i JOIN orders o ON o.id = i.order_id JOIN customers c ON c.id = o.customer_id
    WHERE ${where}`).all(...params);
  const summary = holidaySummary(db, opts);
  const totals = [...summary.groups.flatMap((g) => g.rows), ...summary.item_extras];
  const lists = new Map();
  for (const r of lines) {
    const hit = byName.get(norm(r.product_name));
    if (!hit) continue;
    const { m, index } = hit;
    const opts2 = parseOptions(r);
    const picks = picksFor(m, r, opts2);
    const choices = [];
    for (const f of m.fields || []) {
      const v = picks[f.key];
      if (f.kind === 'yesno') { if (v === 'Yes') choices.push(f.label.toLowerCase()); continue; }
      if (v == null || v === '') continue;
      choices.push(f.kind === 'count' ? `${v} ${f.label.toLowerCase()}` : `${v}${/\(lb\)/i.test(f.label) ? ' lb' : ''}`);
    }
    if (r.unit === 'lb') choices.unshift(`${r.quantity} lb`);
    const note = opts2.filter((o) => o.kind === 'note').map((o) => o.value).join('; ') || (opts2.length ? '' : r.cut_instructions || '');
    if (!lists.has(m.key)) lists.set(m.key, { key: m.key, name: m.name, hint: m.hint || '', category: m.category, index, entries: [] });
    lists.get(m.key).entries.push({
      order_id: r.order_id, number: r.slot_number ?? r.order_id, name: r.name, phone: r.phone || '', date: r.pickup_date,
      time: r.pickup_time || '', qty: pieceCount(r), choices: choices.join(' · '), note, taken_by: r.taken_by || '',
      picked_up: r.status === 'picked_up', online: r.source === 'online',
    });
  }
  return {
    from: opts.from, to: opts.to, days: summary.days,
    lists: [...lists.values()].sort((a, b) => a.index - b.index).map(({ index, ...l }) => ({
      ...l,
      entries: l.entries.sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.name.localeCompare(b.name)),
      totals: totals.filter((t) => t.key === l.key || t.key.startsWith(`${l.key}:`)),
    })),
  };
}

module.exports = { holidaySummary, holidayPickLists, picksFor, matches };
