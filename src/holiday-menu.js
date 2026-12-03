'use strict';

// The holiday menu for phone orders: the same items and choices as the shop's holiday sheets
// (Prime Rib # ribs + crack & tie, Filet Roast whole/half, turkey size + seasoned + spatchcock…).
// A phone order is entered once by tapping these; the choices are saved on the order item like a
// website order's options, so tickets, the prep list and the holiday summary read them the same way.
//
//   name     what the item is called on tickets and the prep list
//   also     the website's names for the same item, counted together in the holiday summary
//   scale    priced at the scale when it's cut (no price until then)
//   price    fixed price in cents (each), or per choice: { v: 'Whole', price: 32999 }
//   fields   the choices to tap: kind 'choice' (one of the choices), 'yesno', or 'count' (a number,
//            added up in the summary, e.g. ribs)
//   summary  how the holiday summary counts it: 'sum:<field>' (e.g. total ribs) or 'by:<field>[,<field>]'
//            (one line per choice, e.g. Filet Roast Whole / Half); default one line for the item.
//   hint     what staff tell the customer on the phone (from the holiday sheets: "1 rib = about 2.5 lb")
//   ribLb    pounds per rib, so website roasts sold by the pound count as ribs too
//   est      the estimate for meat priced at the scale, shown beside the scale-price box until it's weighed:
//            { perLb, lb } (pounds × price a pound) or { each, times } (a price per piece). Each part is a number, or
//            depends on a choice: { ribs: 2.5 } = ribs × 2.5, { size: { Whole: 6.5, Half: 3.5 } }, { size: 'range' }
//            = the middle of "14-16". From the website's prices and the holiday sheets' notes.
// Prices are the website's latest (Nov 2026).

const WH = ['Whole', 'Half'];
const TURKEY_SIZES = ['10-12', '12-14', '14-16', '16-18', '18-20', '20-22', '22-24', '24-26'];
const side = (name, extra = {}) => ({
  name, category: 'Sides', ...extra,
  fields: [{ key: 'size', label: 'Size', kind: 'choice', required: true, choices: [{ v: 'Small', price: 1999 }, { v: 'Large', price: 3499 }] }],
  summary: 'by:size',
});
const pie = (name, sizes, extra = {}) => ({
  name, category: 'Quiche & desserts', ...extra,
  fields: [{ key: 'size', label: 'Size', kind: 'choice', required: true, choices: sizes }],
  summary: 'by:size',
});

const HOLIDAY_MENU = [
  // ---- Beef ----
  { key: 'prime-rib', name: 'Prime Rib Roast', category: 'Beef', scale: true, also: ['Bone in Prime Rib Roast'],
    hint: '1 rib = about 2.5 lb', ribLb: 2.5, est: { perLb: 3299, lb: { ribs: 2.5 } },
    fields: [
      { key: 'ribs', label: 'Ribs', kind: 'count', required: true, choices: ['2', '3', '4', '5', '6', '7'] },
      { key: 'ct', label: 'Crack & tie', kind: 'yesno' },
    ],
    summary: 'sum:ribs' },
  { key: 'dry-aged-prime-rib', name: 'Dry Aged Prime Rib Roast', category: 'Beef', scale: true,
    hint: 'Pre-paid · 1 rib = about 2.5 lb', ribLb: 2.5,
    fields: [
      { key: 'ribs', label: 'Ribs', kind: 'count', required: true, choices: ['2', '3', '4', '5', '6', '7'] },
      { key: 'ct', label: 'Crack & tie', kind: 'yesno' },
    ],
    summary: 'sum:ribs' },
  { key: 'filet-roast', name: 'Filet Roast', category: 'Beef', scale: true, also: ['Prime Tenderloin'], hint: 'Whole about 6–7 lb · Half about 3–4 lb',
    est: { perLb: 4299, lb: { size: { Whole: 6.5, Half: 3.5 } } },
    fields: [{ key: 'size', label: 'Size', kind: 'choice', required: true, choices: WH }], summary: 'by:size' },
  { key: 'steamship', name: 'Steamship Roast', category: 'Beef', scale: true, also: ['Steamship (Rump)'], est: { perLb: 1099, lb: { lbs: 1 } },
    fields: [{ key: 'lbs', label: 'Pounds', kind: 'count', choices: ['10', '15', '20', '25'] }], summary: 'sum:lbs' },
  { key: 'wellington', name: 'Beef Wellington', category: 'Beef', hint: 'All pre-paid',
    fields: [{ key: 'size', label: 'Size', kind: 'choice', required: true,
      choices: [{ v: 'Whole', price: 32999 }, { v: 'Half', price: 21999 }, { v: 'Mini', price: 15999 }] }],
    summary: 'by:size' },
  { key: 'tomahawk', name: 'Tomahawk Rib Eye', category: 'Beef', scale: true, also: ['Tomahawk Ribeye'], est: { perLb: 3499, lb: { ribs: 2.5 } },
    fields: [{ key: 'ribs', label: 'Ribs', kind: 'count', choices: ['1', '2', '3'] }] },

  // ---- Pork ----
  { key: 'ham', name: 'Ham', category: 'Pork', scale: true, also: ['Fresh Ham', 'Smoked Ham', 'Spiral Sliced Ham'], hint: 'Spiral 8–10 lb · Whole about 20 lb',
    est: { each: { type: { Spiral: 6299, Smoked: 5990, Fresh: 5489 } }, times: { size: { Whole: 2, Half: 1, '*': 1 } } },
    fields: [
      { key: 'type', label: 'Type', kind: 'choice', required: true, choices: ['Spiral', 'Smoked', 'Fresh'] },
      { key: 'size', label: 'Size', kind: 'choice', choices: WH },
    ],
    summary: 'by:type,size' },
  { key: 'berkshire', name: 'Berkshire Ham', category: 'Pork', scale: true,
    also: ['Berkshire Spiral Sliced Ham', 'Berkshire Smoked Ham', 'Boneless Berkshire Ham'],
    est: { each: { type: { Spiral: 11192, Smoked: 11192, Boneless: 4797 } } },
    fields: [{ key: 'type', label: 'Type', kind: 'choice', required: true, choices: ['Spiral', 'Smoked', 'Boneless'] }],
    summary: 'by:type' },
  { key: 'crown-pork', name: 'Crown Pork Roast', category: 'Pork', scale: true, also: ['Pork Crown Roast'], est: { each: 7689 },
    fields: [{ key: 'stuffed', label: 'Stuffed', kind: 'yesno' }], summary: 'by:stuffed' },

  // ---- Lamb & veal ----
  { key: 'leg-of-lamb', name: 'Leg of Lamb', category: 'Lamb & veal', scale: true, also: ['Bone in Leg of Lamb'], hint: 'Whole about 8 lb · Half about 4 lb',
    est: { each: { size: { Whole: 11691, Half: 6495 } } },
    fields: [
      { key: 'size', label: 'Size', kind: 'choice', required: true, choices: WH },
      { key: 'type', label: 'Type', kind: 'choice', choices: ['As-is', 'Butterfly', 'Boned', 'Rolled'] },
    ],
    summary: 'by:size' },
  { key: 'lamb-rack', name: 'Lamb Rack', category: 'Lamb & veal', scale: true, also: ['Frenched Rack of Lamb', 'Rack of Lamb'], est: { each: 4499 },
    fields: [{ key: 'style', label: 'Style', kind: 'choice', required: true, choices: ['Rack', 'Crown'] }], summary: 'by:style' },
  { key: 'lamb-shank', name: 'Lamb Shank', category: 'Lamb & veal', scale: true, also: ['Lamb Shanks'], est: { each: 1623 } },
  { key: 'veal-shank', name: 'Veal Shank', category: 'Lamb & veal', scale: true, est: { each: 2499 } },

  // ---- Poultry ----
  { key: 'turkey', name: 'Whole Turkey', category: 'Poultry', scale: true, also: ['Fresh Whole Turkey', 'Fresh Whole Seasoned Turkey'],
    est: { perLb: { seasoned: { Yes: 699, No: 599 } }, lb: { size: 'range' } },
    fields: [
      { key: 'size', label: 'Size (lb)', kind: 'choice', required: true, choices: TURKEY_SIZES },
      { key: 'seasoned', label: 'Seasoned', kind: 'yesno' },
      { key: 'spatchcock', label: 'Spatchcock', kind: 'yesno' },
    ],
    summary: 'by:size,seasoned' },
  { key: 'turkey-breast', name: 'Turkey Breast', category: 'Poultry', scale: true, also: ['Whole Turkey Breast'],
    est: { each: { size: { Small: 4893, Large: 7689 } } },
    fields: [
      { key: 'size', label: 'Size', kind: 'choice', required: true, choices: ['Small', 'Large'] },
      { key: 'seasoned', label: 'Seasoned', kind: 'yesno' },
    ],
    summary: 'by:size' },
  { key: 'turducken', name: 'Turducken', category: 'Poultry', also: ['Turduckin'], hint: 'All pre-paid',
    fields: [{ key: 'size', label: 'Size', kind: 'choice', required: true,
      choices: [{ v: 'Large', price: 19999 }, { v: 'Small', price: 18999 }, { v: 'Breast', price: 14999 }] }],
    summary: 'by:size' },
  { key: 'turkey-leg', name: 'Turkey Leg', category: 'Poultry', scale: true, also: ['Turkey Legs'] },
  { key: 'duck', name: 'Whole Duck', category: 'Poultry', price: 3995, hint: 'About 5 lb' },
  { key: 'goose', name: 'Goose', category: 'Poultry', scale: true, also: ['Whole Goose'], hint: 'About 10 lb', est: { each: 17991 } },
  { key: 'cornish-hen', name: 'Cornish Hen', category: 'Poultry', scale: true, also: ['Cornish Game Hen'] },

  // ---- Sides ----
  side('Mashed Potatoes', { key: 'mashed', also: ['Garlic Mashed Potatoes'] }),
  side('Sweet Potatoes', { key: 'sweet-potatoes', also: ['Sweet Potato Caserole', 'Sweet Potato Casserole'] }),
  side('Stuffing', { key: 'stuffing' }),
  { key: 'gravy', name: 'Gravy (pint)', category: 'Sides', price: 799, also: ['Gravy'] },

  // ---- Quiche & desserts ----
  { key: 'quiche', name: 'Quiche', category: 'Quiche & desserts', price: 1999,
    fields: [{ key: 'kind', label: 'Kind', kind: 'choice', required: true, choices: ['Ham & Cheese', 'Spinach & Mushroom'] }],
    summary: 'by:kind' },
  pie('Apple Pie', [{ v: '9"', price: 2899 }], { key: 'apple-pie' }),
  pie('Pecan Pie', [{ v: '6"', price: 1499 }, { v: '9"', price: 2899 }], { key: 'pecan-pie' }),
  pie('Praline Pumpkin Pie', [{ v: '6"', price: 1499 }, { v: '9"', price: 2899 }], { key: 'pumpkin-pie', also: ['Pumpkin Praline Pie'] }),
  pie('Key Lime Pie', [{ v: '6"', price: 1999 }, { v: '9"', price: 2899 }], { key: 'key-lime-pie' }),
  pie('Strawberry Pie', ['6"', '9"'], { key: 'strawberry-pie' }),
  { key: 'carrot-cake', name: 'Carrot Cake (8"×8")', category: 'Quiche & desserts', also: ['Carrot Cake'] },
];

const choiceValue = (c) => (typeof c === 'object' ? c.v : c);

/**
 * The estimate (cents, one piece) for a meat item priced at the scale, from its choices: 5 ribs of prime rib
 * ≈ 5 × 2.5 lb × $32.99. 0 when there's no estimate (or a choice it needs is missing).
 * (public/admin.js has the same few lines, to show it while the order is being taken.)
 */
function estimateCents(m, picks = {}) {
  const e = m?.est;
  if (!e) return 0;
  const part = (spec, fallback) => {
    if (spec == null) return fallback;
    if (typeof spec === 'number') return spec;
    const [field, rule] = Object.entries(spec)[0];
    // A yes/no not tapped = No; '*' = what to use when the choice wasn't made (a ham's size: half).
    const v = picks[field] ?? (rule && typeof rule === 'object' ? ('No' in rule ? 'No' : '*' in rule ? '*' : null) : null);
    if (v == null || v === '') return null;
    if (rule === 'range') { const [a, b] = String(v).split('-').map(Number); return b ? (a + b) / 2 : a || null; }
    if (typeof rule === 'number') return Number(v) * rule || null;
    return rule[v] ?? null;
  };
  const [a, b] = e.each != null ? [part(e.each), part(e.times, 1)] : [part(e.lb), part(e.perLb)];
  return a == null || b == null ? 0 : Math.round(a * b);
}

/** The menu as sent to the order screen: every choice as { v, price? }. */
function holidayMenu() {
  return HOLIDAY_MENU.map((it) => ({
    ...it,
    fields: (it.fields || []).map((f) => ({ ...f, choices: (f.choices || []).map((c) => (typeof c === 'object' ? c : { v: c })) })),
  }));
}

module.exports = { HOLIDAY_MENU, holidayMenu, choiceValue, estimateCents };
