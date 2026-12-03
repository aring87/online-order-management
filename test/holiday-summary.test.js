'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { openDb } = require('../src/db');
const { findOrCreateCustomer, insertOrder } = require('../src/orders');
const { holidaySummary, matches } = require('../src/holiday-summary');

// One order line, as the phone menu or the website saves it.
const line = (name, { qty = 1, unit = 'each', options = [], cut = null } = {}) => ({
  name, quantity: qty, unit, unitPriceCents: 0, lineTotalCents: 0, cut, options,
});
const opt = (label, value, kind = 'choice') => ({ label, value, kind });

function setup() {
  const db = openDb(':memory:');
  const order = (day, source, items) => {
    const c = findOrCreateCustomer(db, { name: `Customer ${Math.random()}` });
    insertOrder(db, { customerId: c.id, source, pickupDate: day, items });
  };
  return { db, order };
}

test('choice words match the way the website writes them', () => {
  assert.ok(matches('14-16', 'Size: 14-16lbs'));
  assert.ok(!matches('14-16', '114-16lbs'));
  assert.ok(!matches('12-14', '14-16lbs'));
  assert.ok(matches('9"', '9 inch'));
  assert.ok(matches('Ham & Cheese', '9" Ham and Cheese'));
  assert.ok(matches('Half', 'Half Leg 4- 5lb'));
  assert.ok(matches('Mini', 'Mini feeds 4'));
});

test('holiday summary: phone and website orders counted together, by pickup day', () => {
  const { db, order } = setup();
  // Phone orders (the holiday menu's choices).
  order('2026-12-22', 'manual', [
    line('Prime Rib Roast', { options: [opt('Ribs', '5'), opt('Crack & tie', 'Yes', 'yes')] }),
    line('Whole Turkey', { options: [opt('Size (lb)', '14-16'), opt('Seasoned', 'Yes', 'yes'), opt('Spatchcock', 'Yes', 'yes')] }),
    line('Mashed Potatoes', { qty: 2, options: [opt('Size', 'Small')] }),
  ]);
  order('2026-12-23', 'manual', [
    line('Prime Rib Roast', { qty: 2, options: [opt('Ribs', '3'), opt('Crack & tie', 'No', 'no')] }),
    line('Filet Roast', { options: [opt('Size', 'Whole')] }),
    line('Pecan Pie', { options: [opt('Size', '9"')] }),
  ]);
  // Website orders (their own names and options).
  order('2026-12-22', 'online', [
    line('Bone in Prime Rib Roast', { qty: 6, unit: 'lb', options: [opt('Size', '6lbs', 'size'), opt('Crack & tie', 'Yes', 'yes')] }),
    line('Fresh Whole Seasoned Turkey', { qty: 32, unit: 'lb', cut: '2 × 16 lb packs', options: [opt('Size', '14-16lbs', 'size')] }),
    line('Fresh Whole Turkey', { qty: 12, unit: 'lb', options: [opt('Size', '10-12lbs', 'size')] }),
    line('Prime Tenderloin', { qty: 4, unit: 'lb', options: [opt('Size', '4lbs', 'size')] }),
    line('Pecan Pie', { options: [opt('Size', '9 inch')] }),
    line('Ribeye Steak', { qty: 2, unit: 'lb' }),
  ]);
  order('2026-12-24', 'manual', [line('Gravy (pint)', { qty: 3 })]);
  order('2026-12-28', 'manual', [line('Gravy (pint)', { qty: 9 })]);   // after the holiday: not counted

  const s = holidaySummary(db, { from: '2026-12-22', to: '2026-12-24' });
  assert.deepEqual(s.days, ['2026-12-22', '2026-12-23', '2026-12-24']);
  const rows = Object.fromEntries(s.groups.flatMap((g) => g.rows).map((r) => [r.label, { ...r.days, total: r.total }]));

  assert.deepEqual(rows['Prime Rib Roast (ribs)'], { '2026-12-22': 5, '2026-12-23': 6, total: 11 });
  assert.deepEqual(rows['Prime Rib Roast (website, lb)'], { '2026-12-22': 6, total: 6 });
  // One prime rib number: phone ribs + website pounds at 2.5 lb a rib (6 lb ≈ 2 ribs).
  assert.deepEqual(rows['Prime Rib Roast — all ribs (website at 2.5 lb a rib)'], { '2026-12-22': 7, '2026-12-23': 6, total: 13 });
  assert.deepEqual(rows['Prime Rib Roast · Crack & tie'], { '2026-12-22': 2, total: 2 });   // one phone, one website
  assert.deepEqual(rows['Filet Roast — Whole'], { '2026-12-23': 1, total: 1 });
  assert.deepEqual(rows['Filet Roast (website, lb)'], { '2026-12-22': 4, total: 4 });
  assert.deepEqual(rows['Whole Turkey — 14-16 lb, seasoned'], { '2026-12-22': 3, total: 3 });   // 1 phone + 2 website
  assert.deepEqual(rows['Whole Turkey — 10-12 lb'], { '2026-12-22': 1, total: 1 });
  assert.deepEqual(rows['Whole Turkey · Spatchcock'], { '2026-12-22': 1, total: 1 });
  assert.deepEqual(rows['Mashed Potatoes — Small'], { '2026-12-22': 2, total: 2 });
  assert.deepEqual(rows['Pecan Pie — 9"'], { '2026-12-22': 1, '2026-12-23': 1, total: 2 });
  assert.deepEqual(rows['Gravy (pint)'], { '2026-12-24': 3, total: 3 });
  assert.deepEqual(rows['Ribeye Steak (lb)'], { '2026-12-22': 2, total: 2 });
  // Holiday items in menu order (Beef first), anything else at the end.
  assert.deepEqual(s.groups.map((g) => g.category), ['Beef', 'Poultry', 'Sides', 'Quiche & desserts', 'Other items']);
  assert.equal(s.orders, 4);
});

test('pick lists: every customer for each holiday item, with their choices and the item totals', () => {
  const { db, order } = setup();
  order('2026-12-22', 'manual', [line('Prime Rib Roast', { options: [opt('Ribs', '5'), opt('Crack & tie', 'Yes', 'yes'), opt('Special requests', 'first 2 ribs', 'note')] })]);
  order('2026-12-21', 'online', [line('Bone in Prime Rib Roast', { qty: 6, unit: 'lb', options: [opt('Size', '6lbs', 'size')] })]);
  order('2026-12-23', 'manual', [line('Filet Roast', { options: [opt('Size', 'Half')] })]);
  const { holidayPickLists } = require('../src/holiday-summary');
  const p = holidayPickLists(db, { from: '2026-12-19', to: '2026-12-24' });
  assert.deepEqual(p.lists.map((l) => l.name), ['Prime Rib Roast', 'Filet Roast']);
  const rib = p.lists[0];
  assert.equal(rib.hint, '1 rib = about 2.5 lb');
  assert.deepEqual(rib.entries.map((e) => [e.date, e.choices, e.note, e.online]),
    [['2026-12-21', '6 lb', '', true], ['2026-12-22', '5 ribs · crack & tie', 'first 2 ribs', false]]);
  assert.deepEqual(rib.totals.map((t) => [t.label, t.total]), [
    ['Prime Rib Roast (ribs)', 5], ['Prime Rib Roast (website, lb)', 6],
    ['Prime Rib Roast — all ribs (website at 2.5 lb a rib)', 7], ['Prime Rib Roast · Crack & tie', 1]]);
});
