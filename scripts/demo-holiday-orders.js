'use strict';

// DEMO: fills the program with FAKE holiday phone orders, so you can see the holiday buttons, the
// 📋 Summary, the prep list, the Prep board and the Counter the way they'll look in a holiday rush.
// Orders are entered like phone orders on the holiday menu (Prime Rib by the rib with crack & tie,
// turkeys by size, sides, pies…) by made-up customers with 555 phone numbers. All marked DEMO.
//
//   npm run demo-holiday-orders                       → ~120 Christmas + ~90 Thanksgiving orders (this year)
//   node scripts/demo-holiday-orders.js --christmas 200 --thanksgiving 0
//   node scripts/demo-holiday-orders.js --remove      → deletes every DEMO holiday order again
//   node scripts/demo-holiday-orders.js --port 3000
//
// The program must be running. If it has a password (ADMIN_PASSWORD in .env), the script logs in with it.

const fs = require('node:fs');
const path = require('node:path');

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : 'true']);
  return acc;
}, []));
const env = (() => {
  try {
    return Object.fromEntries(fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8').split(/\r?\n/)
      .map((l) => l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/)).filter(Boolean).map((m) => [m[1], m[2].replace(/^["']|["']$/g, '')]));
  } catch { return {}; }
})();
const PORT = Number(args.port || process.env.PORT || env.PORT || 3000);
const BASE = `http://127.0.0.1:${PORT}`;
const MARK = 'DEMO holiday order (fake)';
const XMAS = args.christmas != null ? Number(args.christmas) : 120;
const TG = args.thanksgiving != null ? Number(args.thanksgiving) : 90;

let cookie = '';
async function call(url, { method = 'GET', body } = {}) {
  const res = await fetch(BASE + url, {
    method, headers: { 'Content-Type': 'application/json', ...(cookie ? { Cookie: cookie } : {}) }, body: body && JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `${res.status} ${url}`);
  return data;
}
async function login() {
  const password = (process.env.ADMIN_PASSWORD ?? env.ADMIN_PASSWORD ?? '').trim();
  if (!password || password === 'changeme') return;
  const res = await fetch(`${BASE}/api/admin/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }) });
  if (!res.ok) throw new Error('Could not log in with ADMIN_PASSWORD from .env');
  cookie = (res.headers.get('set-cookie') || '').split(';')[0];
}

// ---- Made-up people (555 numbers are never real) ----
const FIRST = ['Sam', 'Jo', 'Pat', 'Alex', 'Chris', 'Dana', 'Lee', 'Morgan', 'Casey', 'Jamie', 'Robin', 'Terry', 'Avery', 'Quinn',
  'Riley', 'Drew', 'Jesse', 'Kerry', 'Shawn', 'Toni', 'Frankie', 'Bobbie', 'Marty', 'Lou', 'Kim', 'Gale', 'Dale', 'Jody'];
const LAST = ['Butcher', 'Cleaver', 'Roast', 'Brisket', 'Hamm', 'Porter', 'Rumpman', 'Shanks', 'Loinsby', 'Chopper', 'Flank', 'Sirloin',
  'Ribbons', 'Tenders', 'Marrow', 'Hock', 'Shoulders', 'Saddler', 'Cutlett', 'Grillo', 'Smokey', 'Basting', 'Carver', 'Trusser'];
const STAFF = ['SK', 'KL', 'MC', 'JSM', 'CKS', 'RW'];
const NOTES = ['first 2 ribs', 'trim well', 'leave the fat cap on', 'tie it tight', 'for 12 people', 'largest you have', 'smallest you have', 'bone in'];

// A small, steady random generator (mulberry32), so every run gives the same believable mix.
let seed = 20261225;
const rand = () => {
  seed = (seed + 0x6D2B79F5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const chance = (p) => rand() < p;
const pick = (a) => a[Math.floor(rand() * a.length)];
const weighted = (pairs) => { let r = rand() * pairs.reduce((s, [, w]) => s + w, 0); for (const [v, w] of pairs) { if ((r -= w) <= 0) return v; } return pairs.at(-1)[0]; };
const between = (a, b) => a + Math.floor(rand() * (b - a + 1));

// ---- Order lines from the holiday menu (same names, choices and prices as tapping them on New order) ----
let MENU = new Map();
function line(key, picks = {}, qty = 1, note = '') {
  const m = MENU.get(key);
  let price = m.price || 0;
  const options = [];
  for (const f of m.fields || []) {
    const v = picks[f.key];
    if (v == null) continue;
    const c = (f.choices || []).find((x) => x.v === v);
    if (c?.price != null) price = c.price;
    options.push(f.kind === 'yesno' ? { label: f.label, value: v, kind: v === 'Yes' ? 'yes' : 'no' } : { label: f.label, value: String(v), kind: 'choice' });
  }
  if (note) options.push({ label: 'Special requests', value: note, kind: 'note' });
  if (m.scale) price = estimate(m, picks);   // meat: the estimate until the scale price is typed
  return { name: m.name, quantity: qty, unit: 'each', unit_price_cents: price, by_scale: Boolean(m.scale), options };
}
// Same rules as src/holiday-menu.js estimateCents (5 ribs of prime rib ≈ 5 × 2.5 lb × $32.99).
function estimate(m, picks) {
  const e = m.est;
  if (!e) return 0;
  const part = (spec, fallback) => {
    if (spec == null) return fallback;
    if (typeof spec === 'number') return spec;
    const [field, rule] = Object.entries(spec)[0];
    const v = picks[field] ?? (rule && typeof rule === 'object' ? ('No' in rule ? 'No' : '*' in rule ? '*' : null) : null);
    if (v == null || v === '') return null;
    if (rule === 'range') { const [a, b] = String(v).split('-').map(Number); return b ? (a + b) / 2 : a || null; }
    if (typeof rule === 'number') return Number(v) * rule || null;
    return rule[v] ?? null;
  };
  const [a, b] = e.each != null ? [part(e.each), part(e.times, 1)] : [part(e.lb), part(e.perLb)];
  return a == null || b == null ? 0 : Math.round(a * b);
}
const yn = (p) => (chance(p) ? 'Yes' : 'No');
const TURKEY = [['10-12', 10], ['12-14', 18], ['14-16', 22], ['16-18', 18], ['18-20', 15], ['20-22', 9], ['22-24', 5], ['24-26', 3]];
const sides = (p, gravy) => {
  const out = [];
  if (chance(p)) for (const key of ['mashed', 'sweet-potatoes', 'stuffing']) if (chance(0.5)) out.push(line(key, { size: chance(0.65) ? 'Small' : 'Large' }, between(1, 2)));
  if (chance(gravy)) out.push(line('gravy', {}, between(1, 3)));
  return out;
};
const desserts = (p) => {
  const out = [];
  if (!chance(p)) return out;
  const pie = weighted([['apple-pie', 3], ['pecan-pie', 3], ['pumpkin-pie', 4], ['key-lime-pie', 2], ['quiche', 2]]);
  if (pie === 'quiche') out.push(line('quiche', { kind: chance(0.55) ? 'Ham & Cheese' : 'Spinach & Mushroom' }));
  else out.push(line(pie, { size: pie === 'apple-pie' || chance(0.75) ? '9"' : '6"' }));
  return out;
};

function christmasItems() {
  const items = [];
  if (chance(0.7)) {
    for (let n = chance(0.06) ? 2 : 1; n > 0; n--) {
      items.push(line('prime-rib', { ribs: weighted([['2', 10], ['3', 25], ['4', 25], ['5', 20], ['6', 12], ['7', 8]]), ct: yn(0.6) }, 1, chance(0.08) ? pick(NOTES) : ''));
    }
  }
  if (chance(0.25)) items.push(line('filet-roast', { size: chance(0.55) ? 'Whole' : 'Half' }));
  if (chance(0.08)) items.push(line('wellington', { size: weighted([['Whole', 3], ['Half', 4], ['Mini', 3]]) }));
  if (chance(0.10)) items.push(line('ham', { type: weighted([['Spiral', 4], ['Smoked', 3.5], ['Fresh', 2.5]]), size: chance(0.3) ? 'Whole' : 'Half' }));
  if (chance(0.05)) items.push(line('berkshire', { type: weighted([['Spiral', 6], ['Smoked', 3], ['Boneless', 1]]) }));
  if (chance(0.06)) items.push(line('leg-of-lamb', { size: chance(0.6) ? 'Whole' : 'Half', type: weighted([['As-is', 3], ['Butterfly', 3], ['Boned', 1], ['Rolled', 3]]) }));
  if (chance(0.04)) items.push(line('lamb-rack', { style: chance(0.75) ? 'Rack' : 'Crown' }, between(1, 3)));
  if (chance(0.05)) items.push(line('goose'));
  if (chance(0.03)) items.push(line('duck', {}, between(1, 2)));
  if (chance(0.03)) items.push(line('turkey', { size: weighted(TURKEY), seasoned: yn(0.3), spatchcock: yn(0.1) }));
  if (chance(0.02)) items.push(line('turducken', { size: weighted([['Large', 2], ['Small', 4], ['Breast', 3]]) }));
  if (chance(0.03)) items.push(line('crown-pork', { stuffed: yn(0.4) }));
  if (chance(0.03)) items.push(line('tomahawk', { ribs: weighted([['1', 6], ['2', 3], ['3', 1]]) }));
  if (chance(0.02)) items.push(line('veal-shank', {}, between(2, 6)));
  items.push(...sides(0.3, 0.25), ...desserts(0.2));
  return items.length ? items : [line('prime-rib', { ribs: '4', ct: 'Yes' })];
}
function thanksgivingItems() {
  const items = [];
  if (chance(0.8)) items.push(line('turkey', { size: weighted(TURKEY), seasoned: yn(0.3), spatchcock: yn(0.12) }, 1, chance(0.05) ? pick(['largest you have', 'smallest you have', 'giblets please']) : ''));
  if (chance(0.15)) items.push(line('turkey-breast', { size: chance(0.5) ? 'Small' : 'Large', seasoned: yn(0.25) }));
  if (chance(0.06)) items.push(line('turducken', { size: weighted([['Large', 2], ['Small', 4], ['Breast', 3]]) }));
  if (chance(0.08)) items.push(line('turkey-leg', {}, between(1, 4)));
  if (chance(0.06)) items.push(line('prime-rib', { ribs: weighted([['3', 3], ['4', 3], ['5', 2]]), ct: yn(0.6) }));
  if (chance(0.05)) items.push(line('ham', { type: weighted([['Spiral', 5], ['Smoked', 3], ['Fresh', 2]]), size: 'Half' }));
  if (chance(0.03)) items.push(line('crown-pork', { stuffed: yn(0.5) }));
  items.push(...sides(0.55, 0.5), ...desserts(0.35));
  if (chance(0.15)) items.push(...desserts(1));
  return items.length ? items : [line('turkey', { size: '14-16', seasoned: 'No', spatchcock: 'No' })];
}

const iso = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const addDays = (s, n) => new Date(Date.parse(`${s}T12:00:00Z`) + n * 864e5).toISOString().slice(0, 10);
const dayList = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };

async function makeHoliday(h, count, itemsFor, busiest, orderedFrom) {
  const today = iso(new Date());
  const past = h.to < today;
  const days = dayList(h.from, h.to);
  // The busiest days get most of the pickups (like the sheets: Mon–Tue before Christmas, Tue–Wed before Thanksgiving).
  const dayWeights = days.map((d, i) => [d, busiest.includes(i - days.length) || busiest.includes(i) ? 6 : 1.5]);
  let made = 0;
  for (let i = 0; i < count; i++) {
    const date = weighted(dayWeights);
    const sunday = new Date(`${date}T12:00:00Z`).getUTCDay() === 0;
    const time = chance(0.5) ? `${String(between(10, sunday ? 14 : 17)).padStart(2, '0')}:${chance(0.5) ? '00' : '30'}` : '';
    const ordered = addDays(orderedFrom, Math.floor(rand() * Math.max(1, Math.min(dayList(orderedFrom, date).length - 1, dayList(orderedFrom, today).length))));
    await call('/api/admin/orders', { method: 'POST', body: {
      name: `${pick(FIRST)} ${pick(LAST)}`, phone: `555-02${String(i % 10)}-${String(1000 + Math.floor(rand() * 9000))}`,
      order_date: ordered <= today ? ordered : today, pickup_date: date, pickup_time: time,
      status: past ? 'picked_up' : 'new', taken_by: pick(STAFF), notes: MARK, items: itemsFor(),
    } });
    made++;
  }
  return made;
}

async function removeAll() {
  let removed = 0;
  for (const status of ['new', 'preparing', 'ready', 'picked_up', 'cancelled']) {
    const list = await call(`/api/admin/orders?status=${status}`);
    for (const o of list.filter((x) => (x.notes || '').includes(MARK))) {
      await call(`/api/admin/orders/${o.id}`, { method: 'DELETE' });
      removed++;
    }
  }
  return removed;
}

async function main() {
  try { await fetch(`${BASE}/api/products`); } catch {
    console.error(`\n  Can't reach the orders program at ${BASE}.`);
    console.error('  Start the program first (desktop icon or start-windows.bat), then run this again.\n');
    process.exit(1);
  }
  await login();
  if (args.remove) {
    console.log(`\n  Removed ${await removeAll()} DEMO holiday orders.\n`);
    return;
  }
  MENU = new Map((await call('/api/admin/holiday-menu')).map((m) => [m.key, m]));
  const hols = await call('/api/admin/holidays');
  const year = new Date().getFullYear();
  const find = (word) => hols.find((h) => new RegExp(word, 'i').test(h.name) && h.from.startsWith(String(year)));
  const xmas = find('christmas');
  const tg = find('thanksgiving');
  console.log('\n  DEMO: adding FAKE holiday phone orders (made-up names, 555 numbers, marked DEMO).');
  if (xmas && XMAS > 0) {
    const n = await makeHoliday(xmas, XMAS, christmasItems, [-4, -3, -2], addDays(xmas.from, -24));
    console.log(`  ✓ ${n} orders for ${xmas.name} (${xmas.from} to ${xmas.to})`);
  }
  if (tg && TG > 0) {
    const n = await makeHoliday(tg, TG, thanksgivingItems, [-2, -1], addDays(tg.from, -21));
    console.log(`  ✓ ${n} orders for ${tg.name} (${tg.from} to ${tg.to})`);
  }
  console.log('\n  Now open the Prep list, tap a holiday button, and choose 📋 Summary.');
  console.log('  To delete them again: demo-holiday-orders --remove\n');
}

main().catch((err) => { console.error(`\n  Something went wrong: ${err.message}\n`); process.exit(1); });
