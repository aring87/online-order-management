'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { findOrCreateCustomer, insertOrder } = require('../src/orders');
const { everydayWeek } = require('../src/demo-week');

// The demo built from the store's real export: recent ordinary days move onto this week.
test('everyday demo: real ordinary days become yesterday, today and the next open days', () => {
  const db = openDb(':memory:');
  const c = findOrCreateCustomer(db, { name: 'Pat Rib', phone: '5715550101' });
  const add = (date, time, extra = {}) => insertOrder(db, { customerId: c.id, status: 'picked_up', source: 'online', pickupDate: date, pickupTime: time,
    createdAt: `${date} 09:00:00`, paymentStatus: 'paid', items: [{ name: 'Ribeye', unit: 'lb', quantity: 2, unitPriceCents: 2499, lineTotalCents: 4998 }], ...extra });
  // Past ordinary days (Thanksgiving week left out on purpose: holidays stay where they are).
  for (const [d, n] of [['2026-11-10', 3], ['2026-11-12', 8], ['2026-11-13', 4]]) for (let i = 0; i < n; i++) add(d, `${10 + i}:00`);
  add('2026-11-24', '11:00');                                      // Thanksgiving week: not moved
  // Today is Wednesday Dec 16, 2026; yesterday Tuesday; Monday Dec 14 is closed.
  const r = everydayWeek(db, { today: '2026-12-16', closedWeekdays: [1] });
  assert.deepEqual(r.days.map((d) => d.to), ['2026-12-15', '2026-12-16', '2026-12-17']);
  assert.equal(r.days.find((d) => d.to === '2026-12-16').orders, 8, 'today gets the busiest day');
  const on = (d) => db.prepare('SELECT status, seen_at, slot_number FROM orders WHERE pickup_date = ?').all(d);
  assert.ok(on('2026-12-15').every((o) => o.status === 'picked_up'));
  const today = on('2026-12-16').map((o) => o.status);
  for (const st of ['picked_up', 'ready', 'preparing', 'new']) assert.ok(today.includes(st), `today has ${st}`);
  assert.ok(on('2026-12-17').every((o) => o.status === 'new'));
  assert.ok(on('2026-12-17').some((o) => o.seen_at === null), 'the latest website orders show NEW');
  assert.equal(db.prepare("SELECT COUNT(*) AS n FROM orders WHERE pickup_date = '2026-11-24'").get().n, 1);
  // Ready / picked-up orders today have their scale prices, so the counter isn't full of warnings.
  const ready = db.prepare("SELECT id FROM orders WHERE pickup_date = '2026-12-16' AND status = 'ready'").all();
  for (const { id } of ready) assert.equal(db.prepare('SELECT actual_line_total_cents a FROM order_items WHERE order_id = ?').get(id).a, 4998);
});
