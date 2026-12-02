'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');
const { openDb } = require('../src/db');
const { createApp } = require('../src/app');
const { verifySignature, parseTime, pickupDate, sessionToOrder } = require('../src/stripe');

const KEY = 'rk_test_123';
const WHSEC = 'whsec_test_abc';
const now = Math.floor(Date.now() / 1000);

const paidSession = (id = 'cs_test_1', extra = {}) => ({
  id, object: 'checkout.session', status: 'complete', payment_status: 'paid', created: now - 60, payment_intent: `pi_${id}`,
  customer_details: { name: 'Jane Buyer', email: 'jane@example.com', phone: '+1 555 201 0000' },
  custom_fields: [
    { key: 'pickupdate', label: { type: 'custom', custom: 'Pickup date' }, type: 'text', text: { value: '12/24/2026' } },
    { key: 'pickuptime', label: { type: 'custom', custom: 'Pickup time' }, type: 'dropdown',
      dropdown: { value: '3pm', options: [{ label: '3:00 PM', value: '3pm' }] } },
    { key: 'cuts', label: { type: 'custom', custom: 'Cutting instructions' }, type: 'text', text: { value: 'Ribeyes 1.5 inch' } },
  ],
  metadata: {},
  ...extra,
});
const LINE_ITEMS = [
  { id: 'li_1', description: 'Ribeye Steak (per lb)', quantity: 3, amount_total: 7497,
    price: { unit_amount: 2499, product: { name: 'Ribeye Steak (per lb)', metadata: {} } } },
  { id: 'li_2', description: 'Whole Chicken', quantity: 2, amount_total: 2998,
    price: { unit_amount: 1499, product: { name: 'Whole Chicken', metadata: { cut_instructions: 'spatchcock' } } } },
];

// A stand-in for api.stripe.com.
async function mockStripe(sessions) {
  const calls = [];
  const posts = [];
  const server = http.createServer((req, res) => {
    calls.push(req.url);
    res.setHeader('Content-Type', 'application/json');
    if (req.headers.authorization !== `Bearer ${KEY}`) {
      res.statusCode = 401;
      return res.end(JSON.stringify({ error: { message: 'Invalid API Key provided' } }));
    }
    const url = new URL(req.url, 'http://x');
    if (req.method === 'POST') {
      let body = '';
      req.on('data', (c) => { body += c; });
      req.on('end', () => {
        const form = Object.fromEntries(new URLSearchParams(body));
        posts.push({ path: url.pathname, form, idem: req.headers['idempotency-key'] });
        if (url.pathname === '/v1/refunds') return res.end(JSON.stringify({ id: `re_${posts.length}`, object: 'refund', status: 'succeeded', amount: Number(form.amount) }));
        if (url.pathname === '/v1/checkout/sessions') return res.end(JSON.stringify({ id: `cs_adj_${posts.length}`, object: 'checkout.session', url: `https://checkout.stripe.com/c/pay/cs_adj_${posts.length}` }));
        res.statusCode = 404; res.end('{}');
      });
      return;
    }
    if (url.pathname === '/v1/checkout/sessions') return res.end(JSON.stringify({ object: 'list', data: sessions, has_more: false }));
    const m = url.pathname.match(/^\/v1\/checkout\/sessions\/([^/]+)\/line_items$/);
    if (m) return res.end(JSON.stringify({ object: 'list', data: LINE_ITEMS, has_more: false }));
    res.statusCode = 404; res.end('{}');
  }).listen(0);
  await new Promise((r) => server.once('listening', r));
  return { base: `http://127.0.0.1:${server.address().port}`, calls, posts, close: () => server.close() };
}

async function withServer(stripeOpts, fn) {
  const db = openDb(':memory:');
  const app = createApp(db, { adminPassword: 'secret', stripe: stripeOpts });
  const server = app.listen(0);
  await new Promise((r) => server.once('listening', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  const login = await fetch(base + '/api/admin/login', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password: 'secret' }),
  });
  const Cookie = login.headers.get('set-cookie').split(';')[0];
  const req = async (p, { method = 'GET', body, headers = {} } = {}) => {
    const res = await fetch(base + p, { method, headers: { Cookie, 'Content-Type': 'application/json', ...headers }, body });
    return { status: res.status, data: await res.json().catch(() => null) };
  };
  req.base = base;
  try { await fn(req, app); } finally { server.closeAllConnections(); server.close(); }
}

const sign = (payload, secret = WHSEC, t = now) =>
  `t=${t},v1=${crypto.createHmac('sha256', secret).update(`${t}.${payload}`).digest('hex')}`;

test('paid Stripe checkouts are pulled in as unread online orders', async () => {
  const stripe = await mockStripe([
    paidSession('cs_test_1'),
    paidSession('cs_test_unpaid', { payment_status: 'unpaid' }),
  ]);
  try {
    await withServer({ secretKey: KEY, apiBase: stripe.base }, async (req) => {
      const r = await req('/api/admin/stripe/sync', { method: 'POST' });
      assert.equal(r.status, 200, JSON.stringify(r.data));
      assert.equal(r.data.added, 1, 'unpaid checkout skipped');

      const { data: online } = await req('/api/admin/online');
      assert.equal(online.length, 1);
      const o = online[0];
      assert.equal(o.customer_name, 'Jane Buyer');
      assert.equal(o.customer_email, 'jane@example.com');
      assert.equal(o.payment_status, 'paid');
      assert.equal(o.order_ref, 'pi_cs_test_1');
      assert.equal(o.pickup_date, '2026-12-24');
      assert.equal(o.pickup_time, '15:00');
      assert.match(o.notes, /Cutting instructions: Ribeyes 1.5 inch/);
      assert.equal(o.seen_at, null);
      assert.equal(o.total_cents, 7497 + 2998);
      assert.deepEqual(o.items.map((i) => [i.product_name, i.quantity, i.unit]), [['Ribeye Steak (per lb)', 3, 'lb'], ['Whole Chicken', 2, 'each']]);
      assert.equal(o.items[1].cut_instructions, 'spatchcock');

      const started = await req(`/api/admin/orders/${o.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'preparing' }) });
      assert.ok(started.data.seen_at, 'pressing Start clears the NEW mark');

      const again = await req('/api/admin/stripe/sync', { method: 'POST' });
      assert.equal(again.data.added, 0, 'never added twice');
      const { data: status } = await req('/api/admin/stripe');
      assert.equal(status.enabled, true);
      assert.ok(status.lastSyncAt);
      assert.ok(stripe.calls.some((c) => c.includes('status=complete')));
    });
  } finally { stripe.close(); }
});

test('Stripe webhook adds the order instantly, verifies signatures, and never duplicates', async () => {
  const stripe = await mockStripe([paidSession('cs_test_2')]);
  try {
    await withServer({ secretKey: KEY, webhookSecret: WHSEC, apiBase: stripe.base }, async (req) => {
      const event = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', data: { object: paidSession('cs_test_2') } });
      const post = (body, sig) => fetch(req.base + '/api/stripe/webhook', {
        method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': sig }, body,
      });

      assert.equal((await post(event, sign(event, 'whsec_wrong'))).status, 400, 'forged webhook rejected');
      assert.equal((await post(event, sign(event, WHSEC, now - 3600))).status, 400, 'old replayed webhook rejected');
      let { data: online } = await req('/api/admin/online');
      assert.equal(online.length, 0);

      assert.equal((await post(event, sign(event))).status, 200);
      ({ data: online } = await req('/api/admin/online'));
      assert.equal(online.length, 1);
      assert.equal(online[0].items.length, 2);

      assert.equal((await post(event, sign(event))).status, 200, 'Stripe retries are fine');
      const sync = await req('/api/admin/stripe/sync', { method: 'POST' });
      assert.equal(sync.data.added, 0, 'polling skips orders the webhook already added');
      ({ data: online } = await req('/api/admin/online'));
      assert.equal(online.length, 1);

      const other = JSON.stringify({ type: 'customer.created', data: { object: {} } });
      assert.equal((await post(other, sign(other))).status, 200, 'other events are acknowledged and ignored');
    });
  } finally { stripe.close(); }
});

test('a wrong Stripe key gives a clear message', async () => {
  const stripe = await mockStripe([]);
  try {
    await withServer({ secretKey: 'rk_test_wrong', apiBase: stripe.base }, async (req) => {
      const r = await req('/api/admin/stripe/sync', { method: 'POST' });
      assert.equal(r.status, 502);
      assert.match(r.data.error, /STRIPE_SECRET_KEY/);
    });
  } finally { stripe.close(); }
});

test('without a Stripe key the program works and says how to connect', () => withServer({}, async (req) => {
  const { data } = await req('/api/admin/stripe');
  assert.equal(data.enabled, false);
  assert.equal((await req('/api/admin/stripe/sync', { method: 'POST' })).status, 400);
  const res = await fetch(req.base + '/api/stripe/webhook', { method: 'POST', body: '{}' });
  assert.equal(res.status, 404);
}));

test('reads pickup dates and times typed by customers', () => {
  assert.equal(parseTime('3pm'), '15:00');
  assert.equal(parseTime('3:30 PM'), '15:30');
  assert.equal(parseTime('12:15 a.m.'), '00:15');
  assert.equal(parseTime('14:45'), '14:45');
  assert.equal(parseTime('3'), null);
  assert.equal(parseTime('soon'), null);
  const year = new Date().getFullYear();
  assert.equal(pickupDate('12/24/2026'), '2026-12-24');
  assert.match(pickupDate('Dec 24'), new RegExp(`^(${year}|${year + 1})-12-24$`));

  const { order } = sessionToOrder(paidSession('cs_x', {
    custom_fields: [{ key: 'p', label: { custom: 'Pickup' }, type: 'text', text: { value: '12/20/2026 at 4:30 pm' } },
      { key: 'd', label: { custom: 'Pickup day' }, type: 'text', text: { value: 'Saturday morning' } }],
    collected_information: { shipping_details: { name: 'J', address: { line1: '1 Elm St', city: 'Springfield', state: 'IL', postal_code: '62701', country: 'US' } } },
  }), LINE_ITEMS);
  assert.equal(order.pickupDate, '2026-12-20');
  assert.equal(order.pickupTime, '16:30');
  assert.match(order.notes, /Pickup day: Saturday morning/, 'unreadable text kept as a note');
  assert.equal(order.fulfillment, 'delivery');
  assert.equal(order.deliveryAddress, '1 Elm St, Springfield, IL 62701');
});

test('signature check', () => {
  const body = '{"a":1}';
  assert.ok(verifySignature(body, sign(body), WHSEC));
  assert.ok(!verifySignature(body + ' ', sign(body), WHSEC));
  assert.ok(!verifySignature(body, 'garbage', WHSEC));
  assert.ok(!verifySignature(body, sign(body), ''));
});

test('demo mode: fake signed Stripe notices become paid orders without any Stripe key', () =>
  withServer({ webhookSecret: 'whsec_demo_x', demo: true }, async (req) => {
    const { data: st } = await req('/api/admin/stripe');
    assert.equal(st.enabled, false);
    assert.equal(st.demo, true);
    assert.equal(st.webhook, false, 'demo is not reported as a real webhook');

    const session = paidSession('cs_test_demo1', { line_items: { object: 'list', data: LINE_ITEMS, has_more: false },
      metadata: { Note: 'DEMO - fake Stripe test payment' } });
    const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: session } });
    const res = await fetch(req.base + '/api/stripe/webhook', {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'Stripe-Signature': sign(body, 'whsec_demo_x') }, body,
    });
    assert.equal(res.status, 200);
    const { data: online } = await req('/api/admin/online');
    assert.equal(online.length, 1);
    assert.equal(online[0].payment_status, 'paid');
    assert.match(online[0].notes, /DEMO/);
    assert.equal(online[0].items.length, 2, 'items taken from the notice, no Stripe API needed');
    const { data: st2 } = await req('/api/admin/stripe');
    assert.equal(st2.imported, 1);
  }));


test('weighing: reprice by actual weight, refund the difference through Stripe, or send a payment link', async () => {
  const sessions = [paidSession('cs_test_w')];
  const stripe = await mockStripe(sessions);
  try {
    await withServer({ secretKey: KEY, apiBase: stripe.base }, async (req) => {
      await req('/api/admin/stripe/sync', { method: 'POST' });
      const { data: [order] } = await req('/api/admin/online');
      const ribeye = order.items.find((i) => i.unit === 'lb');          // 3 lb @ $24.99, paid $74.97
      assert.equal(order.weigh.can_refund_in_stripe, true);
      assert.equal(order.weigh.items_to_weigh, 1);

      // Came in light: 2.8 lb → customer is owed $5.00
      let { data: o } = await req(`/api/admin/items/${ribeye.id}/weight`, { method: 'PATCH', body: JSON.stringify({ actual: 2.8 }) });
      assert.equal(o.items.find((i) => i.id === ribeye.id).actual_line_total_cents, Math.round(2.8 * 2499));
      assert.equal(o.weigh.difference_cents, Math.round(2.8 * 2499) - 7497);
      assert.equal(o.weigh.all_weighed, true);
      ({ data: o } = await req(`/api/admin/orders/${order.id}/settle`, { method: 'POST', body: JSON.stringify({ action: 'refund' }) }));
      const refundPost = stripe.posts.find((p) => p.path === '/v1/refunds');
      assert.equal(refundPost.form.payment_intent, 'pi_cs_test_w');
      assert.equal(Number(refundPost.form.amount), 7497 - Math.round(2.8 * 2499));
      assert.ok(refundPost.idem, 'refunds use an idempotency key so a double click cannot refund twice');
      assert.equal(o.weigh.outstanding_cents, 0);
      assert.equal(o.weigh.adjustments[0].stripe_id, 're_1');

      // Re-weighed heavier: 3.5 lb → now owes the extra over what was paid (and the refund already given)
      ({ data: o } = await req(`/api/admin/items/${ribeye.id}/weight`, { method: 'PATCH', body: JSON.stringify({ actual: 3.5 }) }));
      const owed = Math.round(3.5 * 2499) - 7497 + (7497 - Math.round(2.8 * 2499));
      assert.equal(o.weigh.outstanding_cents, owed);
      ({ data: o } = await req(`/api/admin/orders/${order.id}/settle`, { method: 'POST', body: JSON.stringify({ action: 'charge_link' }) }));
      const linkPost = stripe.posts.find((p) => p.path === '/v1/checkout/sessions');
      assert.equal(Number(linkPost.form['line_items[0][price_data][unit_amount]']), owed);
      assert.equal(linkPost.form['metadata[kind]'], 'weight_adjustment');
      assert.ok(o.weigh.pending_link.url.startsWith('https://checkout.stripe.com/'));
      assert.equal(o.weigh.outstanding_cents, owed, 'still owed until the customer pays the link');

      // Customer pays the link → next Stripe check marks it paid, and it is NOT added as a new order
      sessions.push({ id: o.weigh.pending_link.stripe_id, object: 'checkout.session', status: 'complete', payment_status: 'paid',
        amount_total: owed, created: now, metadata: { kind: 'weight_adjustment', order_id: String(order.id) } });
      const sync = await req('/api/admin/stripe/sync', { method: 'POST' });
      assert.equal(sync.data.added, 0);
      ({ data: o } = await req(`/api/admin/orders/${order.id}`));
      assert.equal(o.weigh.outstanding_cents, 0);
      assert.equal((await req('/api/admin/online?show=all')).data.length, 1);
    });
  } finally { stripe.close(); }
});

test('weighing in demo mode, and for orders paid at pickup', () =>
  withServer({ webhookSecret: 'whsec_demo_x', demo: true }, async (req) => {
    const session = paidSession('cs_test_demo_w', { line_items: { object: 'list', data: LINE_ITEMS, has_more: false } });
    const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: session } });
    await fetch(req.base + '/api/stripe/webhook', { method: 'POST', headers: { 'Stripe-Signature': sign(body, 'whsec_demo_x') }, body });
    const { data: [order] } = await req('/api/admin/online');
    const lb = order.items.find((i) => i.unit === 'lb');
    await req(`/api/admin/items/${lb.id}/weight`, { method: 'PATCH', body: JSON.stringify({ actual: 3.25 }) });
    let { data: o } = await req(`/api/admin/orders/${order.id}/settle`, { method: 'POST', body: JSON.stringify({ action: 'charge_link' }) });
    assert.equal(o.weigh.pending_link.demo, 1);
    assert.match(o.weigh.pending_link.url, /#demo$/);
    ({ data: o } = await req(`/api/admin/orders/${order.id}/settle`, { method: 'POST',
      body: JSON.stringify({ action: 'mark_paid', adjustment_id: o.weigh.pending_link.id }) }));
    assert.equal(o.weigh.outstanding_cents, 0);

    // In-store order (pay at pickup): no Stripe refund; difference is collected or waived at the counter.
    const { data: store } = await req('/api/admin/orders', { method: 'POST', body: JSON.stringify({
      name: 'Walk In', items: [{ name: 'Brisket', quantity: 5, unit: 'lb', unit_price_cents: 899 }] }) });
    await req(`/api/admin/items/${store.items[0].id}/weight`, { method: 'PATCH', body: JSON.stringify({ actual: 4.6 }) });
    const r = await req(`/api/admin/orders/${store.id}/settle`, { method: 'POST', body: JSON.stringify({ action: 'refund' }) });
    assert.equal(r.status, 400);
    const w = await req(`/api/admin/orders/${store.id}/settle`, { method: 'POST', body: JSON.stringify({ action: 'waive' }) });
    assert.equal(w.data.weigh.outstanding_cents, 0);
    assert.equal((await req(`/api/admin/items/999999/weight`, { method: 'PATCH', body: JSON.stringify({ actual: 1 }) })).status, 404);
    assert.equal((await req(`/api/admin/items/${lb.id}/weight`, { method: 'PATCH', body: JSON.stringify({ actual: -3 }) })).status, 400);
  }));

test('payment status: paid online, owes, refund due, pay at pickup, paid in store', () =>
  withServer({ webhookSecret: 'whsec_demo_x', demo: true }, async (req) => {
    const session = paidSession('cs_pay_1', { line_items: { object: 'list', data: LINE_ITEMS, has_more: false } });
    const body = JSON.stringify({ type: 'checkout.session.completed', data: { object: session } });
    await fetch(req.base + '/api/stripe/webhook', { method: 'POST', headers: { 'Stripe-Signature': sign(body, 'whsec_demo_x') }, body });
    let { data: [o] } = await req('/api/admin/online');
    assert.equal(o.weigh.pay_state, 'paid');
    assert.equal(o.weigh.received_cents, 7497 + 2998);
    const lb = o.items.find((i) => i.unit === 'lb');
    ({ data: o } = await req(`/api/admin/items/${lb.id}/weight`, { method: 'PATCH', body: JSON.stringify({ actual: 3.5 }) }));
    assert.equal(o.weigh.pay_state, 'owes');
    ({ data: o } = await req(`/api/admin/items/${lb.id}/weight`, { method: 'PATCH', body: JSON.stringify({ actual: 2.5 }) }));
    assert.equal(o.weigh.pay_state, 'refund_due');
    ({ data: o } = await req(`/api/admin/orders/${o.id}/settle`, { method: 'POST', body: JSON.stringify({ action: 'refund' }) }));
    assert.equal(o.weigh.pay_state, 'paid');
    assert.equal(o.weigh.refunded_cents, 7497 - Math.round(2.5 * 2499));

    // Pay at pickup: owes the full (weighed) amount until it's marked paid in store.
    let { data: s } = await req('/api/admin/orders', { method: 'POST', body: JSON.stringify({
      name: 'Counter', items: [{ name: 'Brisket', quantity: 5, unit: 'lb', unit_price_cents: 899 }] }) });
    assert.equal(s.weigh.pay_state, 'pay_at_pickup');
    assert.equal(s.weigh.outstanding_cents, 4495);
    ({ data: s } = await req(`/api/admin/items/${s.items[0].id}/weight`, { method: 'PATCH', body: JSON.stringify({ actual: 5.2 }) }));
    assert.equal(s.weigh.outstanding_cents, Math.round(5.2 * 899), 'due at pickup is the weighed price');
    ({ data: s } = await req(`/api/admin/orders/${s.id}/settle`, { method: 'POST', body: JSON.stringify({ action: 'collected' }) }));
    assert.equal(s.weigh.pay_state, 'paid_in_store');
    assert.equal(s.weigh.received_cents, Math.round(5.2 * 899));
  }));
