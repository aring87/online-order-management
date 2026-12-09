'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const ExcelJS = require('exceljs');
const { openDb } = require('../src/db');
const { readSpreadsheet } = require('../src/importer');
const { importHolidaySheets, displayName } = require('../src/holiday-sheets');
const { holidaySummary } = require('../src/holiday-summary');

// A small copy of the shop's holiday workbook: a tab per item, title row, header row, one row per customer.
async function workbook() {
  const wb = new ExcelJS.Workbook();
  const tab = (name, header, rows) => {
    const ws = wb.addWorksheet(name);
    ws.addRow([`${name}\n   `]);
    ws.addRow(header);
    for (const r of rows) ws.addRow(r);
  };
  tab('Summary', ['', 'SUN', 'MON'], [['Prime Rib (Ribs)', 1, 2]]);
  tab('Date Selection', ['Date Selection'], [['SUN'], ['MON'], ['TUE'], ['WED']]);
  tab('Prime Rib', ['NAME', 'PHONE NUMBER', '# RIBS', 'C&T', 'PICK UP DAY', 'INITALS', "P'ED UP", 'Notes'], [
    ['BUTCHER, SAM', '5550100171', 3, 'YES', 'TUE', 'CKS'],
    ['CLEAVER, JO', '5550100172', 2, 'NO', 'MON', 'SK/KL', '', 'FIRST 2 RIBS 5#S'],
    ['O ROAST, PAT', '5550100173', 4, 'YES', 'MON', 'MC', '', 'ONLINE #27'],
    ['D SHANKS, LOU', '5550100174', 4, 'YES', 'WED', 'MC', '', 'DRY AGE & PAID #123'],
    ['Total', '', 5],
  ]);
  tab('Whole Turkey', ['NAME', 'PHONE NUMBER', 'FRESH', 'S/C', 'SEASONED', 'S/C', 'PICK UP DAY', 'INITALS', "P'ED UP", 'Notes'], [
    ['BUTCHER, SAM', '5550100171', '', '', '14-16', 'S/C', 'TUE', 'CKS'],
    ['Total 10-12', '', 2, 1, 0, 0],
  ]);
  tab('Sides', ['NAME', 'PHONE NUMBER', 'Mashed\nSmall', 'Mashed\nLarge', 'Sweet\nSmall', 'Sweet\nLarge', 'Stuffing\nSmall', 'Stuffing\nLarge', 'Gravy', 'PICK UP DAY', 'INITALS', "P'ED UP", 'Notes'], [
    ['BUTCHER, SAM', '5550100171', 1, '', '', '', '', '', 2, 'TUE', 'CKS', '', 'P.RIB'],
  ]);
  return Buffer.from(await wb.xlsx.writeBuffer());
}

test('"LAST, FIRST" names become "First Last"', () => {
  assert.equal(displayName('BUTCHER, SAM'), 'Sam Butcher');
  assert.equal(displayName("O'BRIEN, MARY-KATE"), "Mary-Kate O'Brien");
  assert.equal(displayName('MACGAWENS'), 'Macgawens');
});

test("the holiday workbook: each customer's rows on every tab become one order per pickup day", async () => {
  const sheet = await readSpreadsheet(await workbook(), '2025 - Christmas - 4 day - PICK.xlsx');
  assert.equal(sheet.kind, 'holiday-sheets');
  assert.deepEqual(sheet.days, ['SUN', 'MON', 'TUE', 'WED']);
  assert.equal(sheet.online, 1);
  assert.equal(sheet.count, 5);   // Sam ×3 tabs + Jo + Lou (not the Total rows)

  const db = openDb(':memory:');
  const holiday = { key: 'christmas-2025', name: 'Christmas 2025', from: '2025-12-19', to: '2025-12-24' };
  const r = importHolidaySheets(db, { book: sheet.book, holiday, today: new Date(2026, 11, 3) });
  assert.equal(r.orders_created, 3);          // Sam (Tuesday: prime rib + turkey + sides), Jo (Monday), Lou (Wednesday)
  assert.equal(r.online_skipped, 1);
  assert.equal(importHolidaySheets(db, { book: sheet.book, holiday, today: new Date(2026, 11, 3) }).duplicates, 3);

  const sam = db.prepare("SELECT o.* FROM orders o JOIN customers c ON c.id = o.customer_id WHERE c.name = 'Sam Butcher'").get();
  assert.equal(sam.pickup_date, '2025-12-23');   // TUE in that Christmas week
  assert.equal(sam.status, 'picked_up');         // last year's
  assert.equal(sam.taken_by, 'CKS');
  assert.match(sam.notes, /Sides: P\.RIB/);
  const items = db.prepare('SELECT product_name, quantity, unit_price_cents, options FROM order_items WHERE order_id = ? ORDER BY id').all(sam.id);
  assert.deepEqual(items.map((i) => [i.product_name, i.quantity]),
    [['Prime Rib Roast', 1], ['Whole Turkey', 1], ['Mashed Potatoes', 1], ['Gravy (pint)', 2]]);
  assert.equal(items[2].unit_price_cents, 1999);   // the menu's price for a small side

  const s = holidaySummary(db, { from: holiday.from, to: holiday.to });
  const rows = Object.fromEntries([...s.groups.flatMap((g) => g.rows), ...s.item_extras].map((x) => [x.label, x.days]));
  assert.deepEqual(rows['Prime Rib Roast (ribs)'], { '2025-12-22': 2, '2025-12-23': 3 });
  assert.deepEqual(rows['Prime Rib Roast · Crack & tie'], { '2025-12-23': 1 });
  assert.deepEqual(rows['Whole Turkey — 14-16 lb, seasoned'], { '2025-12-23': 1 });
  assert.deepEqual(rows['Whole Turkey · Spatchcock'], { '2025-12-23': 1 });
  assert.deepEqual(rows['Gravy (pint)'], { '2025-12-23': 2 });
  // "D LAST, FIRST" = dry aged & paid: its own item, under the customer's own name, with the note.
  assert.deepEqual(rows['Dry Aged Prime Rib Roast (ribs)'], { '2025-12-24': 4 });
  const lou = db.prepare("SELECT o.notes FROM orders o JOIN customers c ON c.id = o.customer_id WHERE c.name = 'Lou Shanks'").get();
  assert.match(lou.notes, /DRY AGE & PAID #123/);
});
