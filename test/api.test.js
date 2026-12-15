'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');

let AUTH; // set per server by logging in

async function login(req, password = 'secret') {
  const res = await fetch(req.base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }),
  });
  return { status: res.status, cookie: (res.headers.get('set-cookie') || '').split(';')[0] };
}

async function withServer(fn) {
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: 'secret', now: () => new Date(2026, 10, 15, 8, 0) }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const req = async (path, { method = 'GET', body, headers = {} } = {}) => {
    const res = await fetch(base + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...headers },
      body: body && JSON.stringify(body),
    });
    const text = await res.text();
    let data; try { data = JSON.parse(text); } catch { data = text; }
    return { status: res.status, data };
  };
  req.base = base;
  AUTH = { Cookie: (await login(req)).cookie };
  try { await fn(req); } finally { server.close(); }
}

const order = (overrides = {}) => ({
  name: 'Jane Doe', email: 'jane@example.com', phone: '555-0100',
  pickup_date: '2026-12-01',
  items: [{ product_id: 1, quantity: 2, cut_instructions: '1.5" thick' }, { product_id: 4, quantity: 3 }],
  ...overrides,
});

test('places an order and groups orders by customer', () => withServer(async (req) => {
  const { data: products } = await req('/api/products');
  assert.ok(products.length > 0);

  const r1 = await req('/api/orders', { method: 'POST', body: order() });
  assert.equal(r1.status, 201);
  assert.equal(r1.data.items.length, 2);
  const p1 = products.find((p) => p.id === 1);
  const p4 = products.find((p) => p.id === 4);
  assert.equal(r1.data.total_cents, 2 * p1.price_cents + 3 * p4.price_cents);
  assert.equal(r1.data.items[0].cut_instructions, '1.5" thick');

  // Same email (different case) → same customer
  const r2 = await req('/api/orders', { method: 'POST', body: order({ email: 'JANE@example.com', items: [{ product_id: 2, quantity: 1 }] }) });
  assert.equal(r2.status, 201);
  await req('/api/orders', { method: 'POST', body: order({ name: 'Bob', email: 'bob@example.com' }) });

  const { data: customers } = await req('/api/admin/customers', { headers: AUTH });
  assert.equal(customers.length, 2);
  const jane = customers.find((c) => c.email === 'jane@example.com');
  assert.equal(jane.order_count, 2);

  const { data: detail } = await req(`/api/admin/customers/${jane.id}`, { headers: AUTH });
  assert.equal(detail.orders.length, 2);
  assert.equal(detail.orders[0].id, r2.data.id, 'newest order first');
  assert.equal(detail.orders[1].items.length, 2);

  const { data: search } = await req('/api/admin/customers?q=bob', { headers: AUTH });
  assert.deepEqual(search.map((c) => c.name), ['Bob']);
}));

test('updates order status', () => withServer(async (req) => {
  const { data: o } = await req('/api/orders', { method: 'POST', body: order() });
  const r = await req(`/api/admin/orders/${o.id}`, { method: 'PATCH', body: { status: 'ready' }, headers: AUTH });
  assert.equal(r.status, 200);
  assert.equal(r.data.status, 'ready');
  const bad = await req(`/api/admin/orders/${o.id}`, { method: 'PATCH', body: { status: 'eaten' }, headers: AUTH });
  assert.equal(bad.status, 400);
  const { data: ready } = await req('/api/admin/orders?status=ready', { headers: AUTH });
  assert.equal(ready.length, 1);
}));

test('rejects invalid orders', () => withServer(async (req) => {
  const cases = [
    order({ name: '' }),
    order({ email: 'nope' }),
    order({ items: [] }),
    order({ items: [{ product_id: 9999, quantity: 1 }] }),
    order({ items: [{ product_id: 1, quantity: -1 }] }),
    order({ fulfillment: 'delivery', delivery_address: '' }),
  ];
  for (const body of cases) {
    const r = await req('/api/orders', { method: 'POST', body });
    assert.equal(r.status, 400, JSON.stringify(body));
    assert.ok(r.data.error);
  }
  const { data: customers } = await req('/api/admin/customers', { headers: AUTH });
  assert.equal(customers.length, 0, 'nothing saved on failure');
}));

test('admin endpoints require login', () => withServer(async (req) => {
  assert.equal((await req('/api/admin/customers')).status, 401);
  assert.equal((await req('/api/admin/session')).status, 401);
  assert.equal((await login(req, 'nope')).status, 401);
  assert.equal((await req('/api/admin/customers', { headers: { Cookie: 'admin_session=123.forged' } })).status, 401);

  const ok = await login(req);
  assert.equal(ok.status, 200);
  assert.match(ok.cookie, /^admin_session=/);
  assert.equal((await req('/api/admin/session', { headers: { Cookie: ok.cookie } })).status, 200);
  assert.equal((await req('/api/admin/customers', { headers: { Cookie: ok.cookie } })).status, 200);

  // Admin page shell is public (it shows a login form); data is not.
  assert.equal((await req('/admin')).status, 200);
}));

test('locks out repeated wrong passwords', () => withServer(async (req) => {
  for (let i = 0; i < 10; i++) assert.equal((await login(req, 'wrong')).status, 401);
  assert.equal((await login(req)).status, 429);
}));

test('serves phone-app files', () => withServer(async (req) => {
  for (const path of ['/manifest.webmanifest', '/admin.webmanifest', '/sw.js', '/icons/icon-192.png', '/icons/admin-icon-512.png']) {
    assert.equal((await req(path)).status, 200, path);
  }
  const { data: manifest } = await req('/manifest.webmanifest');
  assert.equal(manifest.display, 'standalone');
}));

test('backup status needs a login, and says when backups are off', () => withServer(async (req) => {
  assert.equal((await req('/api/admin/backup')).status, 401);
  const r = await req('/api/admin/backup', { headers: AUTH });
  assert.equal(r.status, 200);
  assert.equal(r.data.off, true);
  assert.equal((await req('/api/admin/backup', { method: 'POST', headers: AUTH })).status, 400);
}));

test('a holiday week opens the days the shop is normally closed (the Monday before Christmas)', () => withServer(async (req) => {
  const slots = (date) => req(`/api/slots?date=${date}`);
  assert.equal((await slots('2026-12-07')).data.closed, true);                // an ordinary Monday
  const xmas = (await slots('2026-12-21')).data;                                // Monday in the Christmas pickup week
  assert.ok(!xmas.closed);
  assert.equal(xmas.slots[0].start, '10:00');
  assert.equal((await req('/api/orders', { method: 'POST', body: order({ pickup_date: '2026-12-21', pickup_time: '10:00' }) })).status, 201);
  const monday = await req('/api/orders', { method: 'POST', body: order({ pickup_date: '2026-12-07', pickup_time: '10:00' }) });
  assert.equal(monday.status, 400);
  assert.match(monday.data.error, /closed/i);
}));

test('holiday phone order: menu choices, initials, and scale prices for items without a price', () => withServer(async (req) => {
  assert.equal((await req('/api/admin/holiday-menu')).status, 401);
  const menu = (await req('/api/admin/holiday-menu', { headers: AUTH })).data;
  const rib = menu.find((m) => m.key === 'prime-rib');
  assert.deepEqual(rib.fields.map((f) => f.label), ['Ribs', 'Crack & tie']);
  assert.ok(menu.find((m) => m.key === 'wellington').fields[0].choices.every((c) => c.price > 0));

  const r = await req('/api/admin/orders', { method: 'POST', headers: AUTH, body: {
    name: 'Butcher, Sam', phone: '555-010-0142', pickup_date: '2026-12-22', taken_by: 'sk',
    items: [
      { name: 'Prime Rib Roast', quantity: 1, unit: 'each', unit_price_cents: 0, options: [
        { label: 'Ribs', value: '5', kind: 'choice' }, { label: 'Crack & tie', value: 'Yes', kind: 'yes' },
        { label: 'Special requests', value: 'first 2 ribs', kind: 'note' }, { label: 'Bad', value: 'x', kind: 'script' }] },
      { name: 'Mashed Potatoes', quantity: 2, unit: 'each', unit_price_cents: 1999, options: [{ label: 'Size', value: 'Small', kind: 'choice' }] },
    ] } });
  assert.equal(r.status, 201);
  assert.equal(r.data.taken_by, 'SK');
  const [ribItem, mashed] = r.data.items;
  assert.deepEqual(ribItem.options.map((o) => `${o.label}=${o.value}/${o.kind}`),
    ['Ribs=5/choice', 'Crack & tie=Yes/yes', 'Special requests=first 2 ribs/note', 'Bad=x/choice']);
  assert.equal(mashed.line_total_cents, 3998);
  // The prime rib has no price yet: it waits for the scale price.
  assert.equal(r.data.weigh.items_to_weigh, 1);
  assert.equal(r.data.weigh.all_weighed, false);
  const priced = await req(`/api/admin/items/${ribItem.id}/weight`, { method: 'PATCH', headers: AUTH, body: { actual_price: 164.95 } });
  assert.equal(priced.data.weigh.all_weighed, true);
  assert.equal(priced.data.weigh.items_actual_cents, 16495 + 3998);
}));

test('counter: shelf, picked-up time, and the counter list (open orders + handed over today)', () => withServer(async (req) => {
  const make = (name, pickup_date) => req('/api/admin/orders', { method: 'POST', headers: AUTH,
    body: { name, pickup_date, items: [{ name: 'Gravy (pint)', quantity: 1, unit: 'each', unit_price_cents: 799 }] } });
  const a = (await make('Ann Counter', '2026-11-15')).data;
  const b = (await make('Bob Counter', '2026-11-20')).data;
  const shelf = await req(`/api/admin/orders/${a.id}`, { method: 'PATCH', headers: AUTH, body: { shelf: 'Cooler 2' } });
  assert.equal(shelf.data.shelf, 'Cooler 2');
  assert.equal(shelf.data.status, 'new');                       // a shelf alone doesn't change the status
  const done = await req(`/api/admin/orders/${a.id}`, { method: 'PATCH', headers: AUTH, body: { status: 'picked_up' } });
  assert.equal(done.data.picked_up_at, new Date(2026, 10, 15, 8, 0).toISOString().replace('T', ' ').slice(0, 19));   // the test clock
  let list = (await req('/api/admin/counter', { headers: AUTH })).data;
  assert.deepEqual(list.map((o) => [o.customer_name, o.status]), [['Ann Counter', 'picked_up'], ['Bob Counter', 'new']]);
  // Undo: back to Ready clears the picked-up time.
  const undo = await req(`/api/admin/orders/${a.id}`, { method: 'PATCH', headers: AUTH, body: { status: 'ready' } });
  assert.equal(undo.data.picked_up_at, null);
  list = (await req('/api/admin/counter', { headers: AUTH })).data;
  assert.deepEqual(list.map((o) => o.status), ['ready', 'new']);
  assert.equal((await req('/api/admin/counter')).status, 401);
}));

test('a holiday roast with an estimate still waits for its scale price', () => withServer(async (req) => {
  const r = await req('/api/admin/orders', { method: 'POST', headers: AUTH, body: {
    name: 'Sam Butcher', phone: '555-010-0150', pickup_date: '2026-12-22',
    items: [{ name: 'Prime Rib Roast', quantity: 1, unit: 'each', unit_price_cents: 41238, by_scale: true,
      options: [{ label: 'Ribs', value: '5', kind: 'choice' }] }] } });
  assert.equal(r.status, 201);
  assert.equal(r.data.items[0].by_scale, 1);
  assert.equal(r.data.weigh.items_to_weigh, 1);
  assert.equal(r.data.weigh.all_weighed, false);
  assert.equal(r.data.weigh.items_estimated_cents, 41238);
  const w = await req(`/api/admin/items/${r.data.items[0].id}/weight`, { method: 'PATCH', headers: AUTH, body: { actual_price: 405.12 } });
  assert.equal(w.data.weigh.all_weighed, true);
  assert.equal(w.data.weigh.items_actual_cents, 40512);
}));

test('the tablet address: shown once a password is set (login required to see it)', () => withServer(async (req) => {
  const anon = await fetch(`${req.base}/api/admin/network`);
  assert.equal(anon.status, 401);
  const r = await req('/api/admin/network', { headers: AUTH });
  assert.equal(r.status, 200);
  assert.equal(r.data.password, true);
  assert.ok(Array.isArray(r.data.urls));
  for (const u of r.data.urls) assert.match(u, /^http:\/\/\d+\.\d+\.\d+\.\d+:\d+\/admin\.html$/);
}));
