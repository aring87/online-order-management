'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { parseCsv, importRows } = require('../src/importer');
const { classifyOption } = require('../src/options');
const { holidaySummary } = require('../src/holiday-summary');

test('website sizes keep their range and words; a plain weight is tidied', () => {
  assert.equal(classifyOption('Size', '6lbs').value, '6 lb');
  assert.equal(classifyOption('Size', '2lb average per pack').value, '2 lb');
  assert.equal(classifyOption('Size', '14-16lbs').value, '14-16 lb');
  assert.equal(classifyOption('Size', 'Half 10-12lbs').value, 'Half 10-12 lb');
  assert.equal(classifyOption('Size', 'Small 2lbs').value, 'Small 2 lb');
});

// The website store's export: ";"-separated, one row per item, options in one column (and the same
// names again later as option columns).
const HEAD = ['order_number', 'email', 'sku', 'name', 'weight', 'price', 'total', 'quantity', 'options', 'quantity',
  'timestamp', 'shipto_person_name', 'shipto_person_phone', 'bill_person_name', 'bill_person_phone', 'payment_status',
  'payment_status_code', 'fulfillment_status_code', 'shipping_method', 'order_tax', 'order_total', 'surcharges',
  'order_comments', 'Pickup date and time'];
const row = (o) => HEAD.map((h, i) => (i === 9 ? '' : o[h] ?? ''));
const csvOf = (rows) => [HEAD, ...rows.map(row)].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n');

test('the website order export is imported like the live store connection, once', () => {
  const Y = new Date().getFullYear() + 1;   // an upcoming pickup, whatever today's date is
  const db = openDb(':memory:');
  const base = { email: 'pat@example.com', bill_person_name: 'Pat Rib', bill_person_phone: ' +15715550101', payment_status: 'Paid',
    payment_status_code: 'ACCEPTED', shipping_method: 'Self Pickup', order_tax: '2.31', order_total: '230.93', surcharges: 'Payment fee:10.81' };
  const grid = parseCsv(csvOf([
    { ...base, order_number: 'TEST1', sku: '6', name: 'Bone in Prime Rib Roast', price: '230.93', quantity: '1',
      options: 'Size:7lbs\nWould you like us to crack and tie your roast?:Yes\nSpecial Requests:', timestamp: 'Dec 1, 2026 06:51 PM',
      fulfillment_status_code: 'AWAITING_PROCESSING', 'Pickup date and time': `${Y}-12-23 12:00:00` },
    { ...base, order_number: 'TEST1', sku: '92', name: 'Fresh Whole Seasoned Turkey', price: '104.85', quantity: '2',
      options: 'Size:14-16lbs\nOptions:Spatchcocked', timestamp: 'Dec 1, 2026 06:51 PM',
      fulfillment_status_code: 'AWAITING_PROCESSING', 'Pickup date and time': `${Y}-12-23 12:00:00` },
    { ...base, order_number: 'OLD01', sku: '70', name: 'Quiche', price: '19.99', quantity: '1', options: 'Select Variety:9" Ham and Cheese',
      timestamp: 'Nov 20, 2025 10:00 AM', fulfillment_status_code: 'PROCESSING', 'Pickup date and time': '2025-11-25 10:30:00' },
    { ...base, order_number: 'GONE1', sku: '70', name: 'Quiche', price: '19.99', quantity: '1', options: '', payment_status_code: 'REFUNDED',
      timestamp: 'Nov 20, 2025 10:00 AM', fulfillment_status_code: 'AWAITING_PROCESSING', 'Pickup date and time': '2025-11-25 10:30:00' },
  ]));
  const [headers, ...rows] = grid;
  const r = importRows(db, { headers, rows, mapping: {} });
  assert.equal(r.orders_created, 3);
  assert.equal(r.customers_created, 1);
  assert.equal(importRows(db, { headers, rows, mapping: {} }).duplicates, 3);   // never twice

  const orders = db.prepare('SELECT * FROM orders ORDER BY id').all();
  const [rib, old, gone] = orders;
  assert.equal(rib.import_key, 'ecwid:TEST1');                    // the same key as the live store connection
  assert.equal(rib.pickup_date, `${Y}-12-23`);
  assert.equal(rib.pickup_time, '12:00');
  assert.equal(rib.status, 'new');
  assert.equal(rib.payment_status, 'paid');
  assert.equal(rib.tax_cents, 231);
  assert.equal(rib.fee_cents, 1081);
  assert.ok(rib.seen_at, 'imported orders are not shown as NEW');
  assert.equal(old.status, 'picked_up');                          // its pickup day has passed
  assert.equal(gone.status, 'cancelled');
  const items = db.prepare('SELECT product_name, unit, quantity, unit_price_cents, cut_instructions FROM order_items WHERE order_id = ? ORDER BY id').all(rib.id);
  assert.deepEqual(items.map((i) => [i.product_name, i.unit, i.quantity]), [['Bone in Prime Rib Roast', 'lb', 7], ['Fresh Whole Seasoned Turkey', 'lb', 30]]);
  assert.equal(items[1].unit_price_cents, 699);                    // 104.85 for the 15 lb middle of 14-16 lb

  const s = holidaySummary(db, { from: `${Y}-12-19`, to: `${Y}-12-24` });
  const rows2 = Object.fromEntries([...s.groups.flatMap((g) => g.rows), ...s.item_extras].map((x) => [x.label, x.total]));
  assert.equal(rows2['Prime Rib Roast (website, lb)'], 7);
  assert.equal(rows2['Prime Rib Roast · Crack & tie'], 1);
  assert.equal(rows2['Whole Turkey — 14-16 lb, seasoned'], 2);
  assert.equal(rows2['Whole Turkey · Spatchcock'], 2);
});

test('local deliveries take their day from "Delivery date and time" (no pickup slot); a re-import fills in a missing day', () => {
  const db = openDb(':memory:');
  const H = [...HEAD, 'Delivery date and time', 'delivery_time'];
  const line = (o) => H.map((h, i) => (i === 9 ? '' : o[h] ?? ''));
  const base = { email: 'dee@example.com', bill_person_name: 'Dee Livery', payment_status: 'Paid', payment_status_code: 'ACCEPTED',
    shipping_method: 'Local delivery – ZONE 2', order_total: '120.00', sku: '6', name: 'Bone in Prime Rib Roast', price: '120.00',
    quantity: '1', options: 'Size:4lbs', timestamp: 'Dec 10, 2025 10:00 AM', fulfillment_status_code: 'PROCESSING' };
  const grid = parseCsv([H, line({ ...base, order_number: 'DEL01', 'Delivery date and time': '2025-12-23 10:00:00',
    delivery_time: 'Dec 23, 2025 10:00 AM — 02:00 PM' })].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(';')).join('\n'));
  const [headers, ...rows] = grid;
  importRows(db, { headers, rows, mapping: {} });
  const o = db.prepare('SELECT * FROM orders').get();
  assert.equal(o.pickup_date, '2025-12-23');              // counted on its day (prep list, holiday totals, stock)
  assert.equal(o.pickup_time, null);                      // a delivery doesn't take a pickup slot or number
  assert.equal(o.slot_number, null);
  assert.equal(o.fulfillment, 'delivery');
  assert.equal(o.status, 'picked_up');                    // its day has passed, though the store left it "Processing"
  assert.match(o.notes, /Delivery window: 10:00 AM – 2:00 PM/);

  // Imported earlier without its day (and left open): importing the export again fixes it.
  db.prepare("UPDATE orders SET pickup_date = NULL, status = 'preparing', notes = 'Delivery: Local delivery – ZONE 2'").run();
  const again = importRows(db, { headers, rows, mapping: {} });
  assert.equal(again.orders_created, 0);
  assert.equal(again.dates_added, 1);
  const fixed = db.prepare('SELECT * FROM orders').get();
  assert.equal(fixed.pickup_date, '2025-12-23');
  assert.equal(fixed.status, 'picked_up');
  assert.match(fixed.notes, /Delivery window/);
  assert.equal(importRows(db, { headers, rows, mapping: {} }).dates_added, 0);   // and only once
});
