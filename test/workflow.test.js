'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');

async function withServer(fn) {
  const db = openDb(':memory:');
  // A fixed clock (Sunday Nov 15, 2026, 8 AM) so the dates below are always in the future for online orders.
  const server = createApp(db, { adminPassword: 'secret', now: () => new Date(2026, 10, 15, 8, 0) }).listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'secret' }),
  });
  const Cookie = login.headers.get('set-cookie').split(';')[0];
  const req = async (p, { method = 'GET', body, auth = true } = {}) => {
    const res = await fetch(base + p, {
      method, headers: { 'Content-Type': 'application/json', ...(auth ? { Cookie } : {}) }, body: body && JSON.stringify(body),
    });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  req.base = base; req.Cookie = Cookie;
  try { await fn(req); } finally { server.closeAllConnections(); server.close(); }
}

const online = (o = {}) => ({
  name: 'Web Customer', email: 'web@example.com', phone: '555-0199', pickup_date: '2026-12-01', pickup_time: '15:30',
  items: [{ product_id: 1, quantity: 2 }, { product_id: 4, quantity: 1, cut_instructions: 'double ground' }], ...o,
});

test('online orders arrive unread and can be marked seen', () => withServer(async (req) => {
  const { data: o } = await req('/api/orders', { method: 'POST', body: online(), auth: false });
  assert.equal(o.pickup_time, '15:30');
  await req('/api/admin/orders', { method: 'POST', body: { name: 'Phone Pat', items: [{ name: 'Bacon', quantity: 1 }] } });

  let { data: counts } = await req('/api/admin/counts');
  assert.equal(counts.unseen_online, 1, 'staff-entered orders are not "unread"');
  assert.equal(counts.open_orders, 2);

  const { data: list } = await req('/api/admin/online');
  assert.deepEqual(list.map((x) => x.id), [o.id], 'only online orders on the Online tab');
  assert.equal(list[0].items.length, 2);
  assert.equal(list[0].customer_name, 'Web Customer');

  assert.equal((await req(`/api/admin/orders/${o.id}/seen`, { method: 'POST' })).status, 200);
  ({ data: counts } = await req('/api/admin/counts'));
  assert.equal(counts.unseen_online, 0);

  await req('/api/orders', { method: 'POST', body: online({ email: 'b@example.com', phone: '555-0177' }), auth: false });
  await req('/api/admin/online/seen-all', { method: 'POST' });
  ({ data: counts } = await req('/api/admin/counts'));
  assert.equal(counts.unseen_online, 0);
  assert.equal((await req('/api/orders', { method: 'POST', body: online({ pickup_time: '25:99' }), auth: false })).status, 400);
}));

test('prep board lists open orders by pickup time and items can be ticked off', () => withServer(async (req) => {
  const mk = (name, pickup_date, pickup_time) => req('/api/admin/orders', {
    method: 'POST', body: { name, pickup_date, pickup_time, items: [{ name: 'Ribeye Steak', quantity: 1, unit: 'lb' }, { name: 'Bacon', quantity: 2 }] },
  });
  const later = (await mk('Later', '2026-12-02', '09:00')).data;
  const soon = (await mk('Soon', '2026-12-01', '16:00')).data;
  const sooner = (await mk('Sooner', '2026-12-01', '10:00')).data;
  const undated = (await mk('Whenever')).data;
  const done = (await mk('Done', '2026-11-30')).data;
  await req(`/api/admin/orders/${done.id}`, { method: 'PATCH', body: { status: 'picked_up' } });

  let { data: board } = await req('/api/admin/board');
  assert.deepEqual(board.map((o) => o.customer_name), ['Sooner', 'Soon', 'Later', 'Whenever']);

  const item = sooner.items[0];
  const r = await req(`/api/admin/items/${item.id}`, { method: 'PATCH', body: { packed: true } });
  assert.equal(r.status, 200);
  assert.equal(r.data.status, 'preparing', 'packing the first item starts the order');
  assert.equal(r.data.items.find((i) => i.id === item.id).packed, 1);
  await req(`/api/admin/items/${item.id}`, { method: 'PATCH', body: { packed: false } });
  ({ data: board } = await req('/api/admin/board'));
  assert.equal(board[0].items[0].packed, 0);
  assert.ok(later && soon && undated);
  assert.equal((await req('/api/admin/items/99999', { method: 'PATCH', body: { packed: true } })).status, 404);
}));

test('admin screens get a live event when an online order comes in', () => withServer(async (req) => {
  const ac = new AbortController();
  const res = await fetch(req.base + '/api/admin/events', { headers: { Cookie: req.Cookie }, signal: ac.signal });
  assert.equal(res.status, 200);
  assert.match(res.headers.get('content-type'), /text\/event-stream/);
  const reader = res.body.getReader();
  const got = (async () => {
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) return buf;
      buf += Buffer.from(value).toString();
      if (buf.includes('online-order')) return buf;
    }
  })();
  await new Promise((r) => setTimeout(r, 50));
  const { data: o } = await req('/api/orders', { method: 'POST', body: online(), auth: false });
  const text = await got;
  ac.abort();
  const evt = JSON.parse(text.split('data: ').pop().split('\n')[0]);
  assert.equal(evt.type, 'online-order');
  assert.equal(evt.id, o.id);
  assert.equal(evt.name, 'Web Customer');

  const anon = await fetch(req.base + '/api/admin/events');
  assert.equal(anon.status, 401, 'events need login');
}));

test('browse orders with items, filtered by status, pickup date, source and search', () => withServer(async (req) => {
  const mk = (body) => req('/api/admin/orders', { method: 'POST', body });
  const a = (await mk({ name: 'Ann', pickup_date: '2026-12-01', items: [{ name: 'Beef Brisket', quantity: 12, unit: 'lb', cut_instructions: 'trimmed' }, { name: 'Bacon', quantity: 2, unit: 'lb' }] })).data;
  const b = (await mk({ name: 'Bob', pickup_date: '2026-12-03', items: [{ name: 'beef brisket', quantity: 5, unit: 'lb' }] })).data;
  const c = (await mk({ name: 'Cal', items: [{ name: 'Whole Chicken', quantity: 2 }] })).data;
  const d = (await mk({ name: 'Dee', pickup_date: '2026-11-20', status: 'picked_up', items: [{ name: 'Beef Brisket', quantity: 3, unit: 'lb' }] })).data;
  await req('/api/orders', { method: 'POST', body: online({ pickup_date: '2026-12-02' }), auth: false });

  const ids = async (qs) => (await req(`/api/admin/orders/browse?${qs}`)).data.map((o) => o.customer_name);
  assert.deepEqual(await ids(''), ['Ann', 'Web Customer', 'Bob', 'Cal'], 'open orders by pickup date, undated last');
  assert.deepEqual(await ids('show=all'), ['Dee', 'Ann', 'Web Customer', 'Bob', 'Cal']);
  assert.deepEqual(await ids('show=picked_up'), ['Dee']);
  assert.deepEqual(await ids('from=2026-12-01&to=2026-12-02'), ['Ann', 'Web Customer']);
  assert.deepEqual(await ids('nodate=1'), ['Cal']);
  assert.deepEqual(await ids('source=online'), ['Web Customer']);
  assert.deepEqual(await ids('q=brisket&show=all'), ['Dee', 'Ann', 'Bob']);
  assert.deepEqual(await ids('q=trimmed'), ['Ann'], 'search includes cut instructions');
  assert.deepEqual(await ids(`q=%23${b.id}`), ['Bob'], 'search by #number');
  const { data } = await req('/api/admin/orders/browse?q=Ann');
  assert.equal(data[0].items.length, 2);
  assert.ok(a && c && d);
}));

test('with no password there is no login screen', async () => {
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const s = await (await fetch(base + '/api/admin/session')).json();
    assert.deepEqual(s, { ok: true, login: false });
    assert.equal((await fetch(base + '/api/admin/customers')).status, 200);
    assert.equal((await fetch(base + '/api/admin/login', { method: 'POST' })).status, 200);
  } finally { server.closeAllConnections(); server.close(); }
});

test('item totals: per item and per cut, filtered by pickup/order date and source', () => withServer(async (req) => {
  const mk = (body) => req('/api/admin/orders', { method: 'POST', body });
  await mk({ name: 'A', pickup_date: '2026-12-01', items: [
    { name: 'Ribeye Steak', quantity: 4, unit: 'lb', unit_price_cents: 2499, cut_instructions: '1.25" thick' },
    { name: 'Whole Chicken', quantity: 2, unit: 'each', unit_price_cents: 1499 }] });
  await mk({ name: 'B', pickup_date: '2026-12-01', items: [
    { name: 'ribeye steak', quantity: 2, unit: 'lb', unit_price_cents: 2499, cut_instructions: '1.25"  thick' },
    { name: 'Ribeye Steak (per lb)', quantity: 3, unit: 'lb', unit_price_cents: 2499 }] });
  await mk({ name: 'C', pickup_date: '2026-12-02', items: [{ name: 'Ribeye Steak', quantity: 10, unit: 'lb' }] });
  const x = (await mk({ name: 'X', pickup_date: '2026-12-01', items: [{ name: 'Ribeye Steak', quantity: 99, unit: 'lb' }] })).data;
  await req(`/api/admin/orders/${x.id}`, { method: 'PATCH', body: { status: 'cancelled' } });
  await req('/api/orders', { method: 'POST', auth: false, body: online({ pickup_date: '2026-12-01',
    items: [{ product_id: 1, quantity: 1.5, cut_instructions: '1.25" thick' }] }) });   // product 1 = Ribeye Steak

  const get = async (qs) => (await req(`/api/admin/reports/items?${qs}`)).data;
  const day = await get('basis=pickup&from=2026-12-01&to=2026-12-01');
  const ribeye = day.items.find((i) => i.name === 'Ribeye Steak');
  assert.equal(ribeye.lb, 10.5, 'same item spelled differently is counted together; cancelled excluded');
  assert.equal(ribeye.orders, 3);
  assert.equal(ribeye.category, 'Beef');
  assert.deepEqual(ribeye.cuts.map((c) => [c.cut, c.lb, c.orders]), [['1.25" thick', 7.5, 3], ['', 3, 1]]);
  // each count lists the orders behind it, so the screen can link to them
  assert.equal(ribeye.order_refs.length, 3);
  assert.ok(ribeye.order_refs.every((r) => r.id && r.customer_id && r.name && r.number));
  assert.equal(ribeye.cuts[1].order_refs.length, 1);
  const chicken = day.items.find((i) => i.name === 'Whole Chicken');
  assert.equal(chicken.each, 2);
  assert.equal(chicken.category, 'Poultry');
  assert.equal(day.totals.orders, 3);

  const onlineOnly = await get('basis=pickup&from=2026-12-01&to=2026-12-01&source=online');
  assert.deepEqual(onlineOnly.items.map((i) => [i.name, i.lb]), [['Ribeye Steak', 1.5]]);
  const store = await get('basis=pickup&from=2026-12-01&to=2026-12-01&source=store');
  assert.equal(store.items.find((i) => i.name === 'Ribeye Steak').lb, 9);

  const allTime = await get('basis=order');
  assert.equal(allTime.items.find((i) => i.name === 'Ribeye Steak').lb, 20.5);
}));

test('pickup slots: settings and item totals for one half-hour slot', async () => {
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null, pickup: { open: '09:00', close: '17:00' } }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const post = (body) => fetch(base + '/api/admin/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  try {
    const { days, ...general } = (await (await fetch(base + '/api/settings')).json()).pickup;
    assert.deepEqual(general, { open: '09:00', close: '17:00', slot_minutes: 30, slot_max: 10, lead_minutes: 60 });
    assert.equal(days[1], null, 'closed Monday by default');
    assert.deepEqual(days[0], { open: '10:00', close: '15:00' }, 'Sunday until 3 PM by default');
    assert.deepEqual(days[2], { open: '09:00', close: '17:00' }, 'other days use the general hours');
    await post({ name: 'A', pickup_date: '2026-12-01', pickup_time: '10:00', items: [{ name: 'Brisket', quantity: 5, unit: 'lb' }] });
    await post({ name: 'B', pickup_date: '2026-12-01', pickup_time: '10:20', items: [{ name: 'Brisket', quantity: 3, unit: 'lb' }] });
    await post({ name: 'C', pickup_date: '2026-12-01', pickup_time: '10:30', items: [{ name: 'Brisket', quantity: 7, unit: 'lb' }] });
    await post({ name: 'D', pickup_date: '2026-12-01', items: [{ name: 'Brisket', quantity: 1, unit: 'lb' }] });
    const get = async (qs) => (await (await fetch(`${base}/api/admin/reports/items?basis=pickup&from=2026-12-01&to=2026-12-01&${qs}`)).json());
    assert.equal((await get('time_from=10:00&time_to=10:30')).items[0].lb, 8, '10:00 and 10:20 are in the 10:00 slot; 10:30 is not');
    assert.equal((await get('time_from=10:30&time_to=11:00')).items[0].lb, 7);
    assert.equal((await get('notime=1')).items[0].lb, 1);
    assert.equal((await get('')).items[0].lb, 16);
  } finally { server.closeAllConnections(); server.close(); }
});

test('slots: counts per slot and 10-per-slot limit for online orders (staff can override)', () => withServer(async (req) => {
  const date = '2026-12-05';
  for (let i = 0; i < 10; i++) {
    const r = await req('/api/orders', { method: 'POST', auth: false,
      body: online({ email: `c${i}@example.com`, phone: `555-010-0${400 + i}`, pickup_date: date, pickup_time: i % 2 ? '10:15' : '10:00' }) });
    assert.equal(r.status, 201, JSON.stringify(r.data));
  }
  const full = await req('/api/orders', { method: 'POST', auth: false, body: online({ email: 'late@example.com', phone: '555-010-0499', pickup_date: date, pickup_time: '10:00' }) });
  assert.equal(full.status, 400, '11th online order in the 10:00 slot is refused');
  assert.match(full.data.error, /filled up/);
  assert.equal((await req('/api/orders', { method: 'POST', auth: false, body: online({ email: 'ok@example.com', phone: '555-010-0498', pickup_date: date, pickup_time: '10:30' }) })).status, 201);

  const staff = await req('/api/admin/orders', { method: 'POST', body: { name: 'Regular', pickup_date: date, pickup_time: '10:00', items: [{ name: 'Bacon', quantity: 1 }] } });
  assert.equal(staff.status, 201, 'staff can add to a full slot');
  const x = await req('/api/admin/orders', { method: 'POST', body: { name: 'Gone', pickup_date: date, pickup_time: '11:00', items: [{ name: 'Bacon', quantity: 1 }] } });
  await req(`/api/admin/orders/${x.data.id}`, { method: 'PATCH', body: { status: 'cancelled' } });

  const pub = (await req(`/api/slots?date=${date}`, { auth: false })).data;
  const s10 = pub.slots.find((s) => s.start === '10:00');
  assert.deepEqual([s10.count, s10.max, s10.full], [11, 10, true]);
  assert.equal(pub.slots.find((s) => s.start === '10:30').count, 1);
  assert.equal(pub.slots.find((s) => s.start === '11:00').count, 0, 'cancelled orders free the slot');
  assert.equal(s10.orders, undefined, 'customers see counts only');

  const admin = (await req(`/api/admin/slots?date=${date}`)).data;
  assert.equal(admin.slots.find((s) => s.start === '10:00').orders.length, 11);
  assert.equal(admin.total, 12);
}));

test('pickup numbers: slot 1 = #1-10, slot 2 = #11-20, per day; cancelling frees a number', () => withServer(async (req) => {
  const mk = async (date, time, name = 'X') => (await req('/api/admin/orders', { method: 'POST',
    body: { name, pickup_date: date, pickup_time: time, items: [{ name: 'Bacon', quantity: 1 }] } })).data;
  const d1 = '2026-12-10';
  const a = await mk(d1, '10:00');          // first slot (10:00-10:30)
  const b = await mk(d1, '10:15');
  const c = await mk(d1, '10:30');          // second slot
  const d = await mk(d1, '17:30');          // last slot of the day (16th) → #151
  assert.deepEqual([a.slot_number, b.slot_number, c.slot_number, d.slot_number], [1, 2, 11, 151]);
  const next = await mk('2026-12-11', '10:00');
  assert.equal(next.slot_number, 1, 'numbers start again each day');
  assert.equal((await mk(d1, '09:00')).slot_number, null, 'outside opening hours: no pickup number');
  assert.equal((await mk(d1)).slot_number ?? null, null, 'no pickup time: no pickup number');

  await req(`/api/admin/orders/${a.id}`, { method: 'PATCH', body: { status: 'cancelled' } });
  assert.equal((await mk(d1, '10:20')).slot_number, 1, 'a cancelled order frees its number');
  for (let i = 0; i < 8; i++) await mk(d1, '10:05');      // fills #3-#10
  const extra = await mk(d1, '10:10');                     // 11th in the slot: staff override
  assert.equal(extra.slot_number, null, 'no number left in the block: keeps its order number');
  const reopen = (await req(`/api/admin/orders/${a.id}`, { method: 'PATCH', body: { status: 'new' } })).data;
  assert.equal(reopen.slot_number, null, 'block is full, so the un-cancelled order has no pickup number');

  const { data: slots } = await req(`/api/admin/slots?date=${d1}`);
  assert.deepEqual(slots.slots.find((s) => s.start === '10:30').numbers, { first: 11, last: 20 });
  assert.equal(slots.slots.find((s) => s.start === '09:00').numbers, null);
  const { data: found } = await req(`/api/admin/orders/browse?show=all&q=%23151`);
  assert.ok(found.some((o) => o.id === d.id), 'search by pickup number');
}));

test('closed Mondays and Sunday pickups only until 3 PM', () => withServer(async (req) => {
  const mon = '2026-11-30';   // Monday
  const sun = '2026-11-29';   // Sunday
  const order = (date, time, extra = {}) => req('/api/orders', { method: 'POST', auth: false,
    body: online({ pickup_date: date, pickup_time: time, ...extra }) });

  const m = await order(mon, '10:00');
  assert.equal(m.status, 400);
  assert.match(m.data.error, /closed on Mondays/);
  assert.equal((await order(mon, '')).status, 400, 'Mondays are closed even without a time');

  const late = await order(sun, '15:00');
  assert.equal(late.status, 400);
  assert.match(late.data.error, /Sundays pickup is between 10:00 AM and 3:00 PM/);
  const ok = await order(sun, '14:30', { email: 'sun@example.com', phone: '555-010-0601' });
  assert.equal(ok.status, 201, 'last Sunday slot 2:30-3:00 is fine');
  assert.equal(ok.data.slot_number, 91, 'Sunday numbering still starts at 10:00 (2:30 slot = #91-100)');

  const { data: monSlots } = await req(`/api/slots?date=${mon}`, { auth: false });
  assert.equal(monSlots.closed, true);
  assert.equal(monSlots.slots.length, 0);
  const { data: sunSlots } = await req(`/api/slots?date=${sun}`, { auth: false });
  assert.equal(sunSlots.slots.at(-1).start, '14:30', 'Sunday ends with the 2:30 slot');
  assert.equal(sunSlots.slots.length, 10);

  // Staff can still book a closed day (special arrangement); it just doesn't get a pickup number.
  const staff = await req('/api/admin/orders', { method: 'POST', body: { name: 'Special', pickup_date: mon, pickup_time: '11:00', items: [{ name: 'Bacon', quantity: 1 }] } });
  assert.equal(staff.status, 201);
  assert.equal(staff.data.slot_number, null);
  const { data: adminMon } = await req(`/api/admin/slots?date=${mon}`);
  assert.equal(adminMon.closed, true);
  assert.equal(adminMon.slots[0].orders.length, 1, 'a staff order on a closed day still shows');
}));

test('slot day buttons: order counts per day, closed days marked', () => withServer(async (req) => {
  const mk = (date) => req('/api/admin/orders', { method: 'POST', body: { name: 'X', pickup_date: date, pickup_time: '11:00', items: [{ name: 'Bacon', quantity: 1 }] } });
  await mk('2026-12-01'); await mk('2026-12-01'); await mk('2026-12-03');
  const { data } = await req('/api/admin/slots/days?from=2026-11-29&days=7');
  assert.equal(data.length, 7);
  const by = Object.fromEntries(data.map((d) => [d.date, d]));
  assert.equal(by['2026-12-01'].count, 2);
  assert.equal(by['2026-12-03'].count, 1);
  assert.equal(by['2026-11-30'].closed, true, 'Monday closed');
  assert.equal(by['2026-11-29'].closed, false);
}));

test('holidays: Thanksgiving & Christmas filled in, editable, with order counts and a per-day split', () => withServer(async (req) => {
  const { thanksgivingDay } = require('../src/holidays');
  assert.equal(thanksgivingDay(2025), 27);
  assert.equal(thanksgivingDay(2026), 26);
  const y = new Date().getFullYear();
  let { data: hol } = await req('/api/admin/holidays');
  const tg = hol.find((h) => h.key === `thanksgiving-${y}`);
  assert.ok(tg && hol.find((h) => h.key === `christmas-${y}`) && hol.find((h) => h.key === `christmas-${y - 1}`));
  assert.equal(hol.find((h) => h.key === `christmas-${y}`).from, `${y}-12-19`);

  const mk = (pickup_date, quantity) => req('/api/admin/orders', { method: 'POST', body: { name: `P${pickup_date}${quantity}`, pickup_date,
    items: [{ name: 'Fresh Turkey', quantity, unit: 'lb' }] } });
  await mk(`${y}-12-20`, 14); await mk(`${y}-12-24`, 12); await mk(`${y}-12-24`, 16); await mk(`${y}-12-26`, 99);
  ({ data: hol } = await req('/api/admin/holidays'));
  assert.equal(hol.find((h) => h.key === `christmas-${y}`).orders, 3, 'only pickups inside the window');

  const { data: r } = await req(`/api/admin/reports/items?basis=pickup&from=${y}-12-19&to=${y}-12-24`);
  assert.equal(r.items[0].lb, 42);
  assert.deepEqual(r.by_day.map((d) => [d.date, d.orders, d.lb]), [[`${y}-12-20`, 1, 14], [`${y}-12-24`, 2, 28]]);

  // edit: change Christmas, delete Thanksgiving, add Easter
  const list = hol.filter((h) => h.key !== tg.key).map((h) => (h.key === `christmas-${y}` ? { ...h, from: `${y}-12-22` } : h));
  list.push({ name: '🐣 Easter', from: `${y}-04-01`, to: `${y}-04-04` });
  const saved = await req('/api/admin/holidays', { method: 'PUT', body: { holidays: list } });
  assert.equal(saved.status, 200, JSON.stringify(saved.data));
  assert.equal(saved.data.find((h) => h.key === `christmas-${y}`).orders, 2);
  assert.ok(saved.data.some((h) => h.name === '🐣 Easter' && h.key.startsWith('custom-')));
  ({ data: hol } = await req('/api/admin/holidays'));
  assert.ok(!hol.some((h) => h.key === tg.key), 'a deleted holiday stays deleted');

  const bad = await req('/api/admin/holidays', { method: 'PUT', body: { holidays: [{ name: '', from: `${y}-01-01`, to: `${y}-01-02` }] } });
  assert.equal(bad.status, 400);
}));

test('weighing by the scale price: type the price, the difference from the estimate is worked out', () => withServer(async (req) => {
  const { data: order } = await req('/api/admin/orders', { method: 'POST', body: {
    name: 'Scale Sam', pickup_date: '2026-12-01', items: [
      { name: 'Ribeye Steak', quantity: 3, unit: 'lb', unit_price_cents: 2499 },       // estimate $74.97
      { name: 'New York Strip', quantity: 2, unit: 'lb', unit_price_cents: 2199 },     // estimate $43.98
      { name: 'Whole Chicken', quantity: 1, unit: 'each', unit_price_cents: 1499 }] } });
  const [ribeye, strip] = order.items;
  assert.equal(order.weigh.items_to_weigh, 2);
  assert.equal(order.weigh.items_weighed, 0);
  const weigh = (id, body) => req(`/api/admin/items/${id}/weight`, { method: 'PATCH', body });

  // The scale printed $80.25 for the ribeye (estimate was $74.97): +$5.28, no weight needed.
  let { status, data: o } = await weigh(ribeye.id, { actual_price: 80.25 });
  assert.equal(status, 200);
  const r = o.items.find((i) => i.id === ribeye.id);
  assert.equal(r.actual_line_total_cents, 8025);
  assert.equal(r.actual_quantity, null, 'no weight is stored or needed');
  assert.equal(o.weigh.items_weighed, 1);
  assert.equal(o.weigh.all_weighed, false, 'the strip is still to weigh');
  assert.equal(o.weigh.items_actual_cents, 8025 + 4398 + 1499, 'unweighed items keep their estimate');
  assert.equal(o.weigh.items_actual_cents - o.weigh.items_estimated_cents, 8025 - 7497);

  // Came in cheaper than estimated: −$1.50, typed with a dollar sign; the order is now fully weighed.
  ({ data: o } = await weigh(strip.id, { actual_price: '$42.48' }));
  assert.equal(o.items.find((i) => i.id === strip.id).actual_line_total_cents, 4248);
  assert.equal(o.weigh.all_weighed, true);
  assert.equal(o.weigh.items_actual_cents - o.weigh.items_estimated_cents, (8025 - 7497) + (4248 - 4398));
  assert.equal(o.weigh.difference_cents, (8025 - 7497) + (4248 - 4398), 'the order is +$5.28 and −$1.50 = +$3.78 (no tax in this test)');
  assert.equal(o.weigh.outstanding_cents, 8025 + 4248 + 1499, 'pay-at-pickup order: the customer owes the weighed total');

  // Retyping replaces it; a price typed over an earlier weight drops that weight.
  await weigh(ribeye.id, { actual: 3.1 });
  ({ data: o } = await weigh(ribeye.id, { actual_price: 76 }));
  assert.equal(o.items.find((i) => i.id === ribeye.id).actual_quantity, null);
  assert.equal(o.items.find((i) => i.id === ribeye.id).actual_line_total_cents, 7600);

  // Bad prices are refused and change nothing.
  for (const bad of [-1, 'abc', 1e9, true, {}]) {
    assert.equal((await weigh(ribeye.id, { actual_price: bad })).status, 400, `rejects ${JSON.stringify(bad)}`);
  }
  assert.equal((await req('/api/admin/board')).data[0].items[0].actual_line_total_cents, 7600);

  // Empty clears it back to the estimate.
  ({ data: o } = await weigh(ribeye.id, { actual_price: null }));
  assert.equal(o.items.find((i) => i.id === ribeye.id).actual_line_total_cents, null);
  assert.equal(o.weigh.items_weighed, 1);
  assert.equal((await weigh(99999, { actual_price: 5 })).status, 404);
}));

test('prep list by cut: how many of each cut are needed', () => withServer(async (req) => {
  const mk = (body) => req('/api/admin/orders', { method: 'POST', body: { pickup_date: '2026-12-01', ...body } });
  await mk({ name: 'A', items: [
    { name: 'Whole Chicken', quantity: 3, unit: 'each', unit_price_cents: 1499, cut_instructions: 'Spatchcock' },
    { name: 'Ribeye Steak', quantity: 4, unit: 'lb', unit_price_cents: 2499, cut_instructions: '1.5" thick' }] });
  await mk({ name: 'B', items: [
    { name: 'whole chicken', quantity: 2, unit: 'each', unit_price_cents: 1499, cut_instructions: 'spatchcock' },
    { name: 'Ribeye Steak', quantity: 2.5, unit: 'lb', unit_price_cents: 2499, cut_instructions: '1.5" thick' },
    { name: 'New York Strip', quantity: 3, unit: 'lb', unit_price_cents: 2199, cut_instructions: '1.5" thick' }] });
  // Sold as packs: 3 packages of 1.5 lb to crack & tie = 3 to do (4.5 lb), not 1.
  await mk({ name: 'C', items: [
    { name: 'Prime Rib', quantity: 4.5, unit: 'lb', unit_price_cents: 2999, cut_instructions: '3 × 1.5 lb packs; Crack & tie' },
    { name: 'Ground Chuck', quantity: 2, unit: 'lb', unit_price_cents: 749 }] });
  await mk({ name: 'D', pickup_date: '2026-12-02', items: [{ name: 'Whole Chicken', quantity: 7, unit: 'each', cut_instructions: 'Spatchcock' }] });

  const { data: day } = await req('/api/admin/reports/items?basis=pickup&from=2026-12-01&to=2026-12-01');
  const by = Object.fromEntries(day.by_cut.map((c) => [c.cut, c]));
  assert.equal(by.Spatchcock.count, 5, '3 + 2 chickens, only that day');
  assert.equal(by.Spatchcock.each, 5);
  assert.deepEqual(by.Spatchcock.items.map((i) => [i.name, i.count]), [['Whole Chicken', 5]]);
  assert.equal(by['1.5" thick'].count, 3, 'three order lines to cut, not the 9.5 lb');
  assert.equal(by['1.5" thick'].lb, 9.5, 'pounds are still there too');
  assert.deepEqual(by['1.5" thick'].items.map((i) => [i.name, i.count, i.lb]), [['New York Strip', 1, 3], ['Ribeye Steak', 2, 6.5]]);
  assert.equal(by['Crack & tie'].count, 3, 'a "3 × 1.5 lb packs" line is three to do');
  assert.equal(by['Crack & tie'].lb, 4.5);
  assert.equal(by['No special cut'].count, 1);

  const { data: both } = await req('/api/admin/reports/items?basis=pickup&from=2026-12-01&to=2026-12-02');
  assert.equal(both.by_cut.find((c) => c.cut === 'Spatchcock').count, 12, 'a longer range adds the days together');
}));

test('prep list over several days: each item and cut has its own per-day amounts', () => withServer(async (req) => {
  const mk = (pickup_date, items, name = 'C') => req('/api/admin/orders', { method: 'POST', body: { name, pickup_date, items } });
  const chicken = (q, cut) => ({ name: 'Whole Chicken', quantity: q, unit: 'each', unit_price_cents: 1499, cut_instructions: cut });
  const ribeye = (q) => ({ name: 'Ribeye Steak', quantity: q, unit: 'lb', unit_price_cents: 2499, cut_instructions: '1.5" thick' });
  await mk('2026-11-25', [chicken(3, 'Spatchcock'), ribeye(4)], 'A');
  await mk('2026-11-25', [chicken(2, 'spatchcock')], 'B');
  await mk('2026-11-26', [ribeye(2.5), chicken(1)], 'C');
  await mk(undefined, [chicken(6, 'Spatchcock')], 'No date');
  await mk('2026-11-30', [chicken(9, 'Spatchcock')], 'Outside the range');

  const { data: r } = await req('/api/admin/reports/items?basis=pickup&from=2026-11-25&to=2026-11-26');
  assert.deepEqual(r.by_day.map((d) => d.date), ['2026-11-25', '2026-11-26'], 'one column per day in the range');
  const item = (name) => r.items.find((i) => i.name === name);
  assert.deepEqual(Object.keys(item('Whole Chicken').days).sort(), ['2026-11-25', '2026-11-26']);
  assert.equal(item('Whole Chicken').days['2026-11-25'].each, 5);
  assert.equal(item('Whole Chicken').days['2026-11-26'].each, 1);
  assert.equal(item('Ribeye Steak').days['2026-11-25'].lb, 4);
  assert.equal(item('Ribeye Steak').days['2026-11-26'].lb, 2.5);
  const sum = (o, k) => Object.values(o).reduce((s, d) => s + d[k], 0);
  assert.equal(sum(item('Whole Chicken').days, 'each'), item('Whole Chicken').each, 'the days add up to the total');

  const cut = (name) => r.by_cut.find((c) => c.cut === name);
  assert.deepEqual([cut('Spatchcock').days['2026-11-25'].count, cut('Spatchcock').days['2026-11-26']], [5, undefined],
    'a cut is only listed for the days that need it');
  assert.equal(cut('1.5" thick').days['2026-11-25'].count, 1);
  assert.equal(cut('1.5" thick').days['2026-11-26'].lb, 2.5);
  assert.equal(sum(cut('1.5" thick').days, 'count'), cut('1.5" thick').count);

  // Orders without a pickup date are their own "no date" column.
  const { data: all } = await req('/api/admin/reports/items?basis=pickup');
  assert.equal(all.by_cut.find((c) => c.cut === 'Spatchcock').days[''].count, 6);
  // Sales (by order date) doesn't split by pickup day.
  const { data: sales } = await req('/api/admin/reports/items?basis=order');
  assert.deepEqual(sales.items.find((i) => i.name === 'Whole Chicken').days, {});
}));

test('online orders need a pickup date, not in the past, with an hour\'s notice today', async () => {
  // The shop's clock: Wednesday Dec 2, 2026, 2:10 PM (open 10-6, 30-minute slots, 60 minutes' notice by default).
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null, now: () => new Date(2026, 11, 2, 14, 10) }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const place = async (o) => {
    const res = await fetch(base + '/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(online(o)) });
    return { status: res.status, data: await res.json() };
  };
  try {
    let r = await place({ pickup_date: '' });
    assert.equal(r.status, 400);
    assert.match(r.data.error, /choose a pickup date/);
    assert.match((await place({ pickup_date: '', fulfillment: 'delivery', delivery_address: '1 Main St' })).data.error, /choose a delivery date/);

    r = await place({ pickup_date: '2026-12-01', pickup_time: '15:00' });
    assert.equal(r.status, 400, 'yesterday');
    assert.match(r.data.error, /already passed/);

    r = await place({ pickup_date: '2026-12-02', pickup_time: '15:00' });
    assert.equal(r.status, 400, '3:00 today is only 50 minutes away');
    assert.match(r.data.error, /too soon — we need an hour/);
    assert.equal((await place({ pickup_date: '2026-12-02', pickup_time: '11:00' })).status, 400, 'this morning has gone by');
    r = await place({ pickup_date: '2026-12-02', pickup_time: '15:30', email: 'a@example.com', phone: '555-0101' });
    assert.equal(r.status, 201, '3:30 today is fine');
    assert.equal((await place({ pickup_date: '2026-12-02', pickup_time: '', email: 'b@example.com', phone: '555-0102' })).status, 201,
      '"any time" today is fine while slots are left');
    assert.equal((await place({ pickup_date: '2026-12-03', pickup_time: '10:00', email: 'c@example.com', phone: '555-0103' })).status, 201, 'tomorrow morning');

    // The order form is told which of today's slots are too soon, and when a day can't be booked at all.
    const slots = async (d) => (await fetch(`${base}/api/slots?date=${d}`)).json();
    const today = await slots('2026-12-02');
    assert.equal(today.notice, null);
    assert.deepEqual(today.slots.filter((s) => s.too_soon).map((s) => s.start).slice(-2), ['14:30', '15:00']);
    assert.equal(today.slots.find((s) => s.start === '15:30').too_soon, false);
    assert.match((await slots('2026-12-01')).notice, /already passed/);
    assert.equal((await slots('2026-12-03')).slots.some((s) => s.too_soon), false);

    // Staff can still book anything (a walk-in wanting it in 10 minutes, or a back-dated order).
    const staff = await fetch(base + '/api/admin/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: 'Walk-in', pickup_date: '2026-12-02', pickup_time: '14:30', items: [{ name: 'Bacon', quantity: 1 }] }) });
    assert.equal(staff.status, 201);
  } finally { server.closeAllConnections(); server.close(); }
});

test('late in the day, today can no longer be booked online', async () => {
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null, now: () => new Date(2026, 11, 2, 17, 5), pickup: { leadMinutes: '30' } }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    // 5:05 PM + 30 minutes = 5:35: the last slot (5:30-6:00) has started, so nothing is left today.
    const day = await (await fetch(`${base}/api/slots?date=2026-12-02`)).json();
    assert.match(day.notice, /too late to order for pickup today/);
    const res = await fetch(base + '/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(online({ pickup_date: '2026-12-02', pickup_time: '' })) });
    assert.equal(res.status, 400);
  } finally { server.closeAllConnections(); server.close(); }
});

test('the product list is in the butcher\'s counter order: beef, pork, poultry, lamb', () => withServer(async (req) => {
  const { data } = await req('/api/products', { auth: false });
  const cats = [...new Set(data.map((p) => p.category))];
  assert.deepEqual(cats, ['Beef', 'Pork', 'Poultry', 'Lamb']);
}));

test('prep list by item: the same cut adds up whatever packs it comes in', () => withServer(async (req) => {
  const mk = (name, cut, quantity) => req('/api/admin/orders', { method: 'POST',
    body: { name, pickup_date: '2026-12-01', items: [{ name: 'Beef Brisket', quantity, unit: 'lb', unit_price_cents: 899, cut_instructions: cut }] } });
  await mk('A', '2 × 8 lb packs; Trimmed for smoking', 16);
  await mk('B', 'trimmed for smoking', 4.5);
  await mk('C', 'flat only', 6);
  await mk('D', '3 × 2 lb packs', 6);
  const { data } = await req('/api/admin/reports/items?basis=pickup&from=2026-12-01&to=2026-12-01');
  const cuts = data.items.find((i) => i.name === 'Beef Brisket').cuts;
  assert.deepEqual(cuts.map((c) => [c.cut, c.lb, c.orders, c.count, c.packs]), [
    ['Trimmed for smoking', 20.5, 2, 3, ['2 × 8 lb']],
    ['flat only', 6, 1, 1, []],
    ['', 6, 1, 3, ['3 × 2 lb']],
  ]);
}));
