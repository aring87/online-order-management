'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { findOrCreateCustomer, insertOrder } = require('../src/orders');
const { holidayStock, saveHolidayStock, StockError } = require('../src/holiday-stock');

const line = (name, { qty = 1, unit = 'each', options = [] } = {}) => ({
  name, quantity: qty, unit, unitPriceCents: 0, lineTotalCents: 0, cut: null, options,
});
const opt = (label, value, kind = 'choice') => ({ label, value, kind });
const XMAS = { key: 'christmas-2026', name: 'Christmas 2026', from: '2026-12-19', to: '2026-12-24' };

function setup() {
  const db = openDb(':memory:');
  const order = (day, source, items, status) => {
    const c = findOrCreateCustomer(db, { name: `Customer ${Math.random()}` });
    const o = insertOrder(db, { customerId: c.id, source, pickupDate: day, items });
    if (status) db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, o.id ?? o);
  };
  return { db, order };
}
const item = (s, key) => s.items.find((i) => i.key === key);
const choice = (s, key, v) => item(s, key).choices.find((c) => c.key === `${key}|${v}`);

test('holiday stock: what is left after website and phone orders', () => {
  const { db, order } = setup();
  saveHolidayStock(db, XMAS.key, { 'prime-rib': 40, turkey: 10, 'turkey|14-16': 3, 'pecan-pie|9"': 2 });
  // Phone: 2 roasts of 5 ribs, a 14-16 turkey.
  order('2026-12-22', 'manual', [
    line('Prime Rib Roast', { qty: 2, options: [opt('Ribs', '5'), opt('Crack & tie', 'Yes', 'yes')] }),
    line('Whole Turkey', { options: [opt('Size (lb)', '14-16')] }),
  ]);
  // Website: its own names and options ("Number of ribs: 3", "Size: 14-16lbs", 9 inch pie), and a roast sold by the pound.
  order('2026-12-23', 'online', [
    line('Bone in Prime Rib Roast', { options: [opt('Number of ribs', '3')] }),
    line('Bone in Prime Rib Roast', { qty: 5, unit: 'lb' }),
    line('Fresh Whole Turkey', { qty: 2, options: [opt('Size', '14-16lbs')] }),
    line('Pecan Pie', { qty: 3, options: [opt('Size', '9 inch')] }),
  ]);
  // Not counted: cancelled, and outside the holiday's pickup days.
  order('2026-12-22', 'online', [line('Fresh Whole Turkey', { options: [opt('Size', '14-16lbs')] })], 'cancelled');
  order('2026-12-28', 'online', [line('Fresh Whole Turkey', { options: [opt('Size', '14-16lbs')] })]);

  const s = holidayStock(db, XMAS);
  assert.equal(s.set, 4);
  const rib = item(s, 'prime-rib');
  assert.equal(rib.unit, 'ribs');
  assert.deepEqual([rib.ordered, rib.phone, rib.online, rib.left], [15, 10, 5, 25]);   // 10 + 3 + 5 lb ≈ 2 ribs
  const t = item(s, 'turkey');
  assert.deepEqual([t.ordered, t.online, t.phone, t.left], [3, 2, 1, 7]);
  assert.deepEqual([choice(s, 'turkey', '14-16').ordered, choice(s, 'turkey', '14-16').left], [3, 0]);   // sold out
  assert.equal(choice(s, 'pecan-pie', '9"').left, -1);   // oversold by one
  assert.equal(item(s, 'pecan-pie').have, null);         // no limit on pecan pies as a whole
  assert.equal(item(s, 'pecan-pie').left, null);
});

test('holiday stock: amounts are checked, blank means no limit, and kept per holiday', () => {
  const { db } = setup();
  assert.throws(() => saveHolidayStock(db, XMAS.key, { 'no-such-item': 3 }), StockError);
  assert.throws(() => saveHolidayStock(db, XMAS.key, { turkey: -1 }), StockError);
  assert.throws(() => saveHolidayStock(db, XMAS.key, { turkey: 'lots' }), StockError);
  saveHolidayStock(db, XMAS.key, { turkey: '12', 'prime-rib': '' });
  saveHolidayStock(db, 'thanksgiving-2026', { turkey: 150 });
  assert.equal(item(holidayStock(db, XMAS), 'turkey').have, 12);
  assert.equal(item(holidayStock(db, XMAS), 'prime-rib').have, null);
  assert.equal(item(holidayStock(db, { ...XMAS, key: 'thanksgiving-2026' }), 'turkey').have, 150);
  saveHolidayStock(db, XMAS.key, {});   // clearing every box removes the limits
  assert.equal(holidayStock(db, XMAS).set, 0);
});
