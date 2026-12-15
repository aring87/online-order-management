'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');
const { mapItem, mapOrder, ecwidDate } = require('../src/ecwid');

const TOKEN = 'secret_test';
const STORE = '113477012';
const now = Math.floor(Date.now() / 1000);
const local = (d) => [`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`,
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`];

// An order the way Ecwid's REST API v3 returns it.
const ecwidOrder = (over = {}) => ({
  id: 'XJ12H', internalId: 555000111, orderNumber: 20417, email: 'buyer@example.com',
  paymentStatus: 'PAID', paymentModule: 'Stripe', externalTransactionId: 'pi_3Real123',
  fulfillmentStatus: 'AWAITING_PROCESSING', total: 30.27, subtotal: 29.97,
  createDate: '2026-11-26 15:04:00 +0000', createTimestamp: now - 60, updateTimestamp: now - 60,
  billingPerson: { name: 'Pat Buyer', phone: '555-010-0901' },
  shippingPerson: { name: 'Pat Buyer', phone: '555-010-0901' },
  shippingOption: { shippingMethodName: 'Pickup', fulfillmentType: 'PICKUP' },
  pickupTime: '2026-12-03 15:30:00 +0000',
  orderComments: 'Call when ready',
  items: [
    { name: 'Ground Chuck 85/15', quantity: 2, price: 11.24, selectedOptions: [
      { name: 'Amount per package', type: 'CHOICE', value: '1.5lbs', selections: [{ selectionTitle: '1.5lbs' }] },
      { name: 'Special Requests', type: 'TEXT', value: 'Frozen please' }] },
    { name: 'Whole Chicken', quantity: 1, price: 7.49, selectedOptions: [] },
  ],
  ...over,
});

test('maps Ecwid items: package size × quantity → pounds at price per lb; requests → cut', () => {
  const it = mapItem(ecwidOrder().items[0]);
  assert.deepEqual([it.unit, it.quantity, it.unitPriceCents, it.lineTotalCents], ['lb', 3, 749, 2248]);
  assert.equal(it.cut, '2 × 1.5 lb packs; Frozen please');
  const each = mapItem(ecwidOrder().items[1]);
  assert.deepEqual([each.unit, each.quantity, each.lineTotalCents], ['each', 1, 749]);
  assert.equal(mapItem({ name: 'Filet', quantity: 1, price: 8.75, selectedOptions: [{ name: 'Size', value: '8 oz' }] }).quantity, 0.5);

  const { customer, order } = mapOrder(ecwidOrder());
  assert.deepEqual(customer, { name: 'Pat Buyer', email: 'buyer@example.com', phone: '555-010-0901' });
  const [d, t] = local(ecwidDate('2026-12-03 15:30:00 +0000'));
  assert.deepEqual([order.pickupDate, order.pickupTime], [d, t], 'pickup time converted to local time');
  assert.equal(order.orderRef, 'pi_3Real123', 'Stripe payment id kept so weighing refunds can go through Stripe');
  assert.equal(order.paymentStatus, 'paid');
  assert.equal(order.id, 20417);
  assert.equal(order.notes, 'Call when ready');

  const del = mapOrder(ecwidOrder({ shippingOption: { fulfillmentType: 'DELIVERY', shippingMethodName: 'Local delivery' },
    shippingPerson: { name: 'Pat', street: '12 Maple Ave', city: 'Springfield', stateOrProvinceCode: 'VA', postalCode: '22150' },
    paymentStatus: 'AWAITING_PAYMENT', externalTransactionId: '' })).order;
  assert.equal(del.fulfillment, 'delivery');
  assert.equal(del.pickupDate, d, 'a delivery is counted on its day');
  assert.equal(del.pickupTime, null, "a delivery doesn't take a pickup slot or number");
  assert.match(del.notes, /Delivery time: \d{1,2}:\d{2} [AP]M/);
  assert.equal(del.deliveryAddress, '12 Maple Ave, Springfield, VA 22150');
  assert.equal(del.paymentStatus, null);
  assert.equal(del.orderRef, 'Ecwid 20417');
});

async function mockEcwid(orders) {
  const calls = [];
  const server = http.createServer((req, res) => {
    calls.push(req.url);
    res.setHeader('Content-Type', 'application/json');
    if (req.headers.authorization !== `Bearer ${TOKEN}`) { res.statusCode = 403; return res.end('{"errorMessage":"forbidden"}'); }
    const u = new URL(req.url, 'http://x');
    if (u.pathname !== `/api/v3/${STORE}/orders`) { res.statusCode = 404; return res.end('{}'); }
    const offset = Number(u.searchParams.get('offset') || 0);
    const page = orders.slice(offset, offset + 100);
    res.end(JSON.stringify({ total: orders.length, count: page.length, offset, limit: 100, items: page }));
  }).listen(0);
  await new Promise((r) => server.once('listening', r));
  return { base: `http://127.0.0.1:${server.address().port}`, calls, close: () => server.close() };
}

async function withServer(ecwid, fn) {
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null, ecwid }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const req = async (p, { method = 'GET', body } = {}) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  try { await fn(req, db); } finally { server.closeAllConnections(); server.close(); }
}

test('Ecwid store orders are pulled in, updated when paid/cancelled, and never duplicated', async () => {
  const orders = [
    ecwidOrder(),
    ecwidOrder({ id: 'AB34C', orderNumber: 20418, paymentStatus: 'AWAITING_PAYMENT', email: 'cash@example.com',
      billingPerson: { name: 'Cash Customer', phone: '555-010-0902' }, externalTransactionId: '' }),
    ecwidOrder({ id: 'ZZ99Z', orderNumber: 20419, paymentStatus: 'INCOMPLETE', email: 'abandoned@example.com' }),
  ];
  const ecwid = await mockEcwid(orders);
  try {
    await withServer({ storeId: STORE, token: TOKEN, apiBase: ecwid.base }, async (req) => {
      let r = await req('/api/admin/ecwid/sync', { method: 'POST' });
      assert.equal(r.status, 200, JSON.stringify(r.data));
      assert.deepEqual([r.data.added, r.data.updated], [2, 0], 'abandoned checkout skipped');
      assert.ok(ecwid.calls[0].includes('updatedFrom='));

      const { data: online } = await req('/api/admin/online');
      const o = online.find((x) => x.customer_name === 'Pat Buyer');
      assert.equal(o.id, 20417, "Ecwid's order number kept");
      assert.equal(o.payment_status, 'paid');
      assert.equal(o.weigh.can_refund_in_stripe, true);
      assert.equal(o.items[0].quantity, 3);
      assert.equal(o.items[0].cut_instructions, '2 × 1.5 lb packs; Frozen please');
      assert.equal(o.seen_at, null, 'arrives unread');
      assert.ok(o.slot_number == null || o.slot_number > 0);

      // Customer pays the pay-at-pickup order online later; another order is cancelled in Ecwid.
      orders[1] = { ...orders[1], paymentStatus: 'PAID', updateTimestamp: now };
      orders[0] = { ...orders[0], paymentStatus: 'CANCELLED', updateTimestamp: now };
      r = await req('/api/admin/ecwid/sync', { method: 'POST' });
      assert.deepEqual([r.data.added, r.data.updated], [0, 2]);
      const { data: all } = await req('/api/admin/orders/browse?show=all');
      assert.equal(all.find((x) => x.id === 20418).payment_status, 'paid');
      assert.equal(all.find((x) => x.id === 20417).status, 'cancelled');
      assert.equal(all.length, 2);

      const { data: st } = await req('/api/admin/ecwid');
      assert.equal(st.enabled, true);
      assert.equal(st.store_id, STORE);
    });
  } finally { ecwid.close(); }
});

test('a wrong Ecwid token gives a clear message; not configured = 400', async () => {
  const ecwid = await mockEcwid([]);
  try {
    await withServer({ storeId: STORE, token: 'secret_wrong', apiBase: ecwid.base }, async (req) => {
      const r = await req('/api/admin/ecwid/sync', { method: 'POST' });
      assert.equal(r.status, 502);
      assert.match(r.data.error, /ECWID_TOKEN/);
    });
  } finally { ecwid.close(); }
  await withServer({}, async (req) => {
    assert.equal((await req('/api/admin/ecwid/sync', { method: 'POST' })).status, 400);
    assert.deepEqual((await req('/api/admin/ecwid')).data.enabled, false);
  });
});

test('Ecwid demo mode reads fake orders from the demo file through the same code', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ecwid-demo-'));
  const file = path.join(dir, 'ecwid-demo-orders.json');
  fs.writeFileSync(file, JSON.stringify([ecwidOrder({ id: 'DEMO1', orderNumber: 20001, orderComments: 'DEMO order' })]));
  await withServer({ demoFile: file }, async (req) => {
    const { data: st } = await req('/api/admin/ecwid');
    assert.equal(st.demo, true);
    const r = await req('/api/admin/ecwid/sync', { method: 'POST' });
    assert.equal(r.data.added, 1);
    const { data: online } = await req('/api/admin/online');
    assert.equal(online[0].id, 20001);
    assert.match(online[0].notes, /DEMO/);
    assert.equal((await req('/api/admin/ecwid/sync', { method: 'POST' })).data.added, 0, 'not added twice');
  });
});

// ---------- Card holds (authorize now, charge the final amount after weighing) ----------
async function mockStripeHolds(pis) {
  const captures = [];
  const server = http.createServer((req, res) => {
    res.setHeader('Content-Type', 'application/json');
    const u = new URL(req.url, 'http://x');
    if (req.method === 'POST' && u.pathname === '/v1/payment_intents') {      // new charge to a saved card
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const f = Object.fromEntries(new URLSearchParams(body));
        captures.push({ id: 'new', amount: Number(f.amount), customer: f.customer, payment_method: f.payment_method, off_session: f.off_session });
        res.end(JSON.stringify({ id: `pi_extra_${captures.length}`, status: 'succeeded', amount: Number(f.amount) }));
      });
      return;
    }
    const m = u.pathname.match(/^\/v1\/payment_intents\/([^/]+)(\/capture)?$/);
    if (!m || !pis[m[1]]) { res.statusCode = 404; return res.end('{"error":{"message":"No such payment_intent"}}'); }
    const pi = pis[m[1]];
    if (req.method === 'GET') return res.end(JSON.stringify(pi));
    let body = '';
    req.on('data', (c) => { body += c; });
    req.on('end', () => {
      const amount = Number(new URLSearchParams(body).get('amount_to_capture'));
      captures.push({ id: m[1], amount, idem: req.headers['idempotency-key'] });
      Object.assign(pi, { status: 'succeeded', amount_received: amount });
      res.end(JSON.stringify(pi));
    });
  }).listen(0);
  await new Promise((r) => server.once('listening', r));
  return { base: `http://127.0.0.1:${server.address().port}`, captures, close: () => server.close() };
}

test('card holds: charge the final weighed amount, release the rest; cap at the hold unless overcapture is allowed', async () => {
  const hold = (id, extra = {}) => ({ id, status: 'requires_capture', amount: 2997, amount_capturable: 2997, latest_charge: { payment_method_details: { card: {} } }, ...extra });
  const pis = {
    pi_less: hold('pi_less'), pi_more: hold('pi_more', { customer: 'cus_1', payment_method: 'pm_1', currency: 'usd' }),
    pi_over: hold('pi_over', { latest_charge: { payment_method_details: { card: { overcapture: { status: 'available', maximum_amount_capturable: 3600 } } } } }),
    pi_gone: hold('pi_gone', { status: 'canceled' }),
  };
  const stripe = await mockStripeHolds(pis);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'holds-'));
  const file = path.join(dir, 'ecwid-demo-orders.json');
  const mk = (id, pi) => ecwidOrder({ id, orderNumber: null, paymentStatus: 'AUTHORIZED', externalTransactionId: pi,
    email: `${id}@example.com`, billingPerson: { name: `Cust ${id}`, phone: `555-010-0${id.length}${id.charCodeAt(0)}` },
    total: 29.97, items: [{ name: 'Brisket', quantity: 1, price: 29.97, selectedOptions: [{ name: 'Amount per package', type: 'CHOICE', value: '3lbs' }] }] });
  fs.writeFileSync(file, JSON.stringify([mk('LESS', 'pi_less'), mk('MORE', 'pi_more'), mk('OVER', 'pi_over'), mk('GONE', 'pi_gone')]));

  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null, ecwid: { demoFile: file }, stripe: { secretKey: 'rk_test', apiBase: stripe.base } })
    .listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const req = async (p, method = 'GET', body) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  try {
    await req('/api/admin/ecwid/sync', 'POST');
    const { data: list } = await req('/api/admin/orders/browse?show=all');
    const by = Object.fromEntries(list.map((o) => [o.customer_name.split(' ')[1], o]));
    assert.equal(by.LESS.weigh.pay_state, 'on_hold');
    assert.equal(by.LESS.weigh.hold_cents, 2997);
    assert.ok(by.LESS.weigh.hold_charge_by);
    const weigh = (o, lb) => req(`/api/admin/items/${o.items[0].id}/weight`, 'PATCH', { actual: lb });
    const capture = (o) => req(`/api/admin/orders/${o.id}/settle`, 'POST', { action: 'capture' });

    // Weighed less (2.8 lb): charge only the final amount; the rest of the hold is released — no refund.
    await weigh(by.LESS, 2.8);
    let r = await capture(by.LESS);
    assert.equal(r.status, 200, JSON.stringify(r.data));
    assert.equal(stripe.captures.find((c) => c.id === 'pi_less').amount, Math.round(2.8 * 999));
    assert.ok(stripe.captures[0].idem);
    assert.equal(r.data.weigh.pay_state, 'paid');
    assert.equal(r.data.weigh.released_cents, 2997 - Math.round(2.8 * 999));
    assert.equal(r.data.weigh.outstanding_cents, 0);

    // Weighed more (3.3 lb), no overcapture: charge the full hold; the rest is still owed.
    await weigh(by.MORE, 3.3);
    r = await capture(by.MORE);
    assert.equal(stripe.captures.find((c) => c.id === 'pi_more').amount, 2997);
    assert.equal(r.data.weigh.pay_state, 'owes');
    const rest = Math.round(3.3 * 999) - 2997;
    assert.equal(r.data.weigh.outstanding_cents, rest);
    // ...then charge the rest straight to the same saved card — no payment link, no customer approval.
    r = await req(`/api/admin/orders/${by.MORE.id}/settle`, 'POST', { action: 'charge_card' });
    assert.equal(r.status, 200, JSON.stringify(r.data));
    const extra = stripe.captures.find((c) => c.id === 'new');
    assert.deepEqual([extra.amount, extra.customer, extra.payment_method, extra.off_session], [rest, 'cus_1', 'pm_1', 'true']);
    assert.equal(r.data.weigh.outstanding_cents, 0);
    assert.equal(r.data.weigh.pay_state, 'paid');

    // A card that wasn't saved can't be charged again: clear message, nothing charged.
    await weigh(by.LESS, 3.2);
    r = await req(`/api/admin/orders/${by.LESS.id}/settle`, 'POST', { action: 'charge_card' });
    assert.equal(r.status, 502);
    assert.match(r.data.error, /wasn't saved/);
    r = await req(`/api/admin/orders/${by.LESS.id}/settle`, 'POST', { action: 'charged_manually' });
    assert.equal(r.data.weigh.outstanding_cents, 0, '"Charged in Stripe" records it');

    // Weighed more, overcapture available on this card: charge the full final amount.
    await weigh(by.OVER, 3.3);
    r = await capture(by.OVER);
    assert.equal(stripe.captures.find((c) => c.id === 'pi_over').amount, Math.round(3.3 * 999));
    assert.equal(r.data.weigh.outstanding_cents, 0);

    // Expired hold: clear message, order falls back to pay at pickup.
    r = await capture(by.GONE);
    assert.equal(r.status, 400);
    assert.match(r.data.error, /expired/);
    const { data: gone } = await req(`/api/admin/orders/${by.GONE.id}`);
    assert.equal(gone.weigh.pay_state, 'pay_at_pickup');
  } finally { server.closeAllConnections(); server.close(); stripe.close(); }
});

test('marking an order Ready charges the card automatically; refunds stay a button; big jumps are held back', async () => {
  const hold = (id, extra = {}) => ({ id, status: 'requires_capture', amount: 2997, amount_capturable: 2997, currency: 'usd',
    customer: 'cus_9', payment_method: 'pm_9', latest_charge: { payment_method_details: { card: {} } }, ...extra });
  const pis = { pi_a: hold('pi_a'), pi_b: hold('pi_b'), pi_t: hold('pi_t'), pi_paid: { id: 'pi_paid', status: 'succeeded', amount_received: 2997 } };
  const stripe = await mockStripeHolds(pis);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'auto-'));
  const file = path.join(dir, 'ecwid-demo-orders.json');
  const mk = (id, pi, status = 'AUTHORIZED') => ecwidOrder({ id, orderNumber: null, paymentStatus: status, externalTransactionId: pi,
    email: `${id}@example.com`, billingPerson: { name: `Cust ${id}`, phone: `555-010-${String(id.charCodeAt(0)).padStart(4, '0')}` },
    total: 29.97, items: [{ name: 'Brisket', quantity: 1, price: 29.97, selectedOptions: [{ name: 'Amount per package', type: 'CHOICE', value: '3lbs' }] }] });
  fs.writeFileSync(file, JSON.stringify([mk('A', 'pi_a'), mk('B', 'pi_b'), mk('T', 'pi_t'), mk('P', 'pi_paid', 'PAID')]));
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null, ecwid: { demoFile: file }, stripe: { secretKey: 'rk_test', apiBase: stripe.base } }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const req = async (p, method = 'GET', body) => {
    const res = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  try {
    await req('/api/admin/ecwid/sync', 'POST');
    const by = Object.fromEntries((await req('/api/admin/orders/browse?show=all')).data.map((o) => [o.customer_name.split(' ')[1], o]));
    const weigh = (o, lb) => req(`/api/admin/items/${o.items[0].id}/weight`, 'PATCH', { actual: lb });
    const ready = (o) => req(`/api/admin/orders/${o.id}`, 'PATCH', { status: 'ready' });

    // Hold, weighed less → Ready charges just the final amount.
    await weigh(by.A, 2.8);
    assert.equal(stripe.captures.length, 0, 'typing a weight charges nothing');
    let r = await ready(by.A);
    assert.equal(stripe.captures.find((c) => c.id === 'pi_a').amount, Math.round(2.8 * 999));
    assert.equal(r.data.weigh.pay_state, 'paid');
    assert.equal(r.data.charge_error, null);

    // Hold, weighed a little more (3.2 lb: +$2.00, 6.7%) → Ready charges the hold, then the extra to the same saved card.
    await weigh(by.B, 3.2);
    r = await ready(by.B);
    assert.equal(stripe.captures.find((c) => c.id === 'pi_b').amount, 2997);
    assert.equal(stripe.captures.find((c) => c.id === 'new').amount, Math.round(3.2 * 999) - 2997);
    assert.equal(r.data.weigh.outstanding_cents, 0);

    // Already charged, weighed less → Ready does NOT refund; it waits for the Refund button.
    await weigh(by.P, 2.5);
    const before = stripe.captures.length;
    r = await ready(by.P);
    assert.equal(r.data.weigh.pay_state, 'refund_due');
    assert.equal(stripe.captures.length, before);

    // More than 10% over (3.4 lb: +$4.00, 13%) → not charged; it asks to check.
    await weigh(by.T, 3.4);
    r = await ready(by.T);
    assert.ok(r.data.charge_error.includes('10% / $5.00 check'), r.data.charge_error);
    // Likely typo (30 lb instead of 3.0) → not charged; "Charge now" after fixing the weight.
    await weigh(by.T, 30);
    r = await ready(by.T);
    assert.ok(r.data.charge_error.includes('over the estimate'), r.data.charge_error);
    assert.equal(stripe.captures.some((c) => c.id === 'pi_t'), false);
    await weigh(by.T, 3.1);
    r = await req(`/api/admin/orders/${by.T.id}/charge-now`, 'POST');
    assert.equal(r.data.charge_error, null);
    assert.ok(stripe.captures.some((c) => c.id === 'pi_t'));
  } finally { server.closeAllConnections(); server.close(); stripe.close(); }
});

test('the charge check uses 10% or $5 over the estimate, whichever comes first (configurable)', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'check-'));
  const file = path.join(dir, 'ecwid-demo-orders.json');
  // $99.90 order (10 lb @ $9.99), paid by card.
  fs.writeFileSync(file, JSON.stringify([ecwidOrder({ id: 'BIG', orderNumber: null, paymentStatus: 'PAID', externalTransactionId: 'pi_big',
    items: [{ name: 'Brisket', quantity: 1, price: 99.90, selectedOptions: [{ name: 'Amount per package', type: 'CHOICE', value: '10lbs' }] }] })]));
  const cases = [
    [{}, 10.4, false],                            // +$4.00 (4%): under both → charged automatically (demo)
    [{}, 10.6, true],                             // +$5.99 (6%): over $5 → check first
    [{ dollars: 20 }, 10.6, false],               // $20 limit: +$5.99 is fine
    [{ dollars: 20, percent: 5 }, 10.6, true],    // 5% limit: +6% stops
  ];
  for (const [opts, lb, stopped] of cases) {
    const db = openDb(':memory:');
    const server = createApp(db, { adminPassword: null, ecwid: { demoFile: file }, stripe: { webhookSecret: 'whsec_demo', demo: true }, chargeCheck: opts })
      .listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
    const base = `http://127.0.0.1:${server.address().port}`;
    const req = async (p, method = 'GET', body) => (await fetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json();
    try {
      await req('/api/admin/ecwid/sync', 'POST');
      const [o] = await req('/api/admin/orders/browse?show=all');
      await req(`/api/admin/items/${o.items[0].id}/weight`, 'PATCH', { actual: lb });
      const r = await req(`/api/admin/orders/${o.id}`, 'PATCH', { status: 'ready' });
      assert.equal(Boolean(r.charge_error), stopped, `${JSON.stringify(opts)} ${lb} lb`);
      assert.equal(r.weigh.outstanding_cents === 0, !stopped);
    } finally { server.closeAllConnections(); server.close(); }
  }
});

test('tax, payment fee and delivery: carried from Ecwid, recalculated after weighing, used for charges', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tax-'));
  const file = path.join(dir, 'ecwid-demo-orders.json');
  // Like his receipt: Items $297.00 + VA Food Tax $2.97 + Payment fee $11.70 = $311.67
  fs.writeFileSync(file, JSON.stringify([ecwidOrder({ id: 'RCPT', orderNumber: null, paymentStatus: 'PAID', externalTransactionId: 'pi_r',
    subtotal: 297, tax: 2.97, total: 311.67,
    items: [{ name: 'Prime Rib Roast', quantity: 1, price: 297, selectedOptions: [{ name: 'Amount per package', type: 'CHOICE', value: '10lbs' }] }] })]));
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null, ecwid: { demoFile: file }, stripe: { webhookSecret: 'whsec_demo', demo: true },
    tax: { rate: 1, label: 'VA Food Tax' } }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const req = async (p, method = 'GET', body) => (await fetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json();
  try {
    await req('/api/admin/ecwid/sync', 'POST');
    let [o] = await req('/api/admin/orders/browse?show=all');
    assert.deepEqual([o.weigh.items_estimated_cents, o.weigh.tax_estimated_cents, o.weigh.fee_estimated_cents, o.weigh.estimated_cents],
      [29700, 297, 1170, 31167], 'receipt lines carried from Ecwid');
    assert.equal(o.weigh.received_cents, 31167, 'the card was charged the full total');
    assert.equal(o.weigh.outstanding_cents, 0);

    // Weighed 10.5 lb: items $311.85, tax 1% $3.12, fee at the same rate (3.9%) $12.28 → $327.25
    o = await req(`/api/admin/items/${o.items[0].id}/weight`, 'PATCH', { actual: 10.5 });
    assert.equal(o.weigh.items_actual_cents, 31185);
    assert.equal(o.weigh.tax_actual_cents, 312);
    assert.equal(o.weigh.fee_actual_cents, Math.round((31185 + 312) * (1170 / 29997)));
    assert.equal(o.weigh.outstanding_cents, o.weigh.actual_cents - 31167, 'difference includes tax and fee');

    // Phone order: VA Food Tax 1% added; due at pickup includes it.
    const s = await req('/api/admin/orders', 'POST', { name: 'Phone', items: [{ name: 'Brisket', quantity: 5, unit: 'lb', unit_price_cents: 899 }] });
    assert.equal(s.tax_cents, 45);
    assert.equal(s.weigh.estimated_cents, 4540);
    assert.equal(s.weigh.outstanding_cents, 4540);
    const st = await req('/api/settings');
    assert.deepEqual(st.tax, { label: 'VA Food Tax', rate_percent: 1 });
  } finally { server.closeAllConnections(); server.close(); }
});

test('website options become short labels: size, yes/no questions, choices and special requests', () => {
  // Exactly the options on his receipt for a Bone In Prime Rib Roast
  const it = mapItem({ name: 'Bone In Prime Rib Roast', sku: '6', quantity: 1, price: 137.94, selectedOptions: [
    { name: 'Size', type: 'CHOICE', value: '6lbs' },
    { name: 'Would you like us to crack and tie your roast? We remove the bone and tie it back on. This gives the benefit of cooking it with the bone but makes carving at the end much easier.', type: 'RADIO', value: 'Yes' },
    { name: 'Each rib averages 2.5-3lbs. Special Requests', type: 'TEXTAREA', value: 'Please trim excess fat. We will smoke this. If dry aged is better please dry age and trim aged bark please' },
    { name: 'Dry-Aged Options', type: 'CHOICE', value: 'NO THANKS' },
    { name: 'Thickness', type: 'CHOICE', value: '1.5"' },
  ] });
  assert.deepEqual([it.unit, it.quantity], ['lb', 6]);
  assert.deepEqual(it.options.map((o) => [o.label, o.kind]), [
    ['Size', 'size'], ['Crack & tie', 'yes'], ['Special requests', 'note'], ['Dry-aged', 'no'], ['Thickness', 'choice']]);
  assert.equal(it.options[1].question.slice(0, 22), 'Would you like us to c', 'full question kept for hover');
  assert.equal(it.cut, 'Crack & tie; Please trim excess fat. We will smoke this. If dry aged is better please dry age and trim aged bark please; Thickness: 1.5"',
    '"No thanks" answers and the size are left out of the to-do text');
  const { shortLabel } = require('../src/options');
  assert.equal(shortLabel('How would you like it packaged?'), 'Packaging');
  assert.equal(shortLabel('Would you like extra bones for stock?'), 'Would you like extra bones for…');
});

test('prep list by cut: website options and typed cuts grouped by cut type', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bycut-'));
  const file = path.join(dir, 'ecwid-demo-orders.json');
  const order = (id, items) => ecwidOrder({ id, orderNumber: null, email: `${id}@example.com`,
    billingPerson: { name: `C ${id}`, phone: `555-010-${String(id.charCodeAt(0)).padStart(4, '0')}` }, total: null, items });
  fs.writeFileSync(file, JSON.stringify([
    order('A', [{ name: 'Whole Chicken', quantity: 2, price: 14.99, selectedOptions: [{ name: 'Cut', type: 'CHOICE', value: 'Spatchcock' }] }]),
    order('B', [
      { name: 'Whole Chicken', quantity: 1, price: 14.99, selectedOptions: [{ name: 'Cut', type: 'CHOICE', value: 'Cut in 8' }] },
      { name: 'Bone In Prime Rib Roast', quantity: 1, price: 137.94, selectedOptions: [
        { name: 'Size', type: 'CHOICE', value: '6lbs' },
        { name: 'Would you like us to crack and tie your roast?', type: 'RADIO', value: 'Yes' },
        { name: 'Dry-Aged Options', type: 'CHOICE', value: 'NO THANKS' },
        { name: 'Each rib averages 2.5-3lbs. Special Requests', type: 'TEXTAREA', value: 'Trim excess fat please' }] }]),
    order('C', [{ name: 'Ground Chuck 85/15', quantity: 1, price: 7.49, selectedOptions: [{ name: 'Amount per package', type: 'CHOICE', value: '1lbs' }] }]),
  ]));
  const db = openDb(':memory:');
  const server = createApp(db, { adminPassword: null, ecwid: { demoFile: file } }).listen(0, '127.0.0.1');
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const req = async (p, method = 'GET', body) => (await fetch(base + p, { method, headers: { 'Content-Type': 'application/json' }, body: body && JSON.stringify(body) })).json();
  try {
    await req('/api/admin/ecwid/sync', 'POST');
    // A phone order typed as "spatchcock" joins the same group.
    await req('/api/admin/orders', 'POST', { name: 'Phone', items: [{ name: 'Whole Chicken', quantity: 3, unit: 'each', cut_instructions: 'spatchcock' }] });
    const r = await req('/api/admin/reports/items?basis=order&show=all');
    const by = Object.fromEntries(r.by_cut.map((c) => [c.cut, c]));
    assert.equal(by.Spatchcock.each, 5, 'website "Cut: Spatchcock" + typed "spatchcock" together');
    assert.equal(by.Spatchcock.orders, 2);
    assert.equal(by['Cut in 8'].each, 1);
    assert.equal(by['✓ Crack & tie'].lb, 6);
    assert.equal(by['Dry-aged: NO THANKS'], undefined, '"No thanks" answers are not jobs');
    assert.equal(by['Special requests'].notes[0].note, 'Trim excess fat please');
    assert.equal(by['No special cut'].items[0].name, 'Ground Chuck 85/15');
    assert.deepEqual(r.by_cut.map((c) => c.kind).slice(-2), ['request', 'none'], 'special requests and no-cut listed last');
  } finally { server.closeAllConnections(); server.close(); }
});
