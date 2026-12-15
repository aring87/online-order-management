'use strict';

// The website store's order export (Ecwid → My Sales → Orders → Export: a ";"-separated .csv with one
// row per item, the options in one "options" column). It's brought in through the same code as the live
// store connection, with the same order key ("ecwid:<order number>"), so an order is never counted twice
// when the store is connected later. Past orders come in as picked up and none of them show as NEW.

const { transaction } = require('./db');
const { findOrCreateCustomer, insertOrder } = require('./orders');
const { mapOrder } = require('./ecwid');

const isEcwidExport = (headers) => Array.isArray(headers)
  && ['order_number', 'sku', 'options', 'payment_status'].every((h) => headers.includes(h));

// "Size:6lbs\nWould you like us to crack and tie…:Yes\nSpecial Requests:" → Ecwid-style selected options.
function parseOptions(text) {
  const out = [];
  for (const line of String(text || '').split(/\r?\n/)) {
    const i = line.indexOf(':');
    if (i < 0) { if (out.length && line.trim()) out[out.length - 1].value += ` ${line.trim()}`; continue; }
    out.push({ name: line.slice(0, i).trim(), value: line.slice(i + 1).trim() });
  }
  return out.filter((o) => o.name && o.value)
    .map((o) => ({ ...o, type: /request|instruction|comment|note|let us know/i.test(o.name) ? 'TEXT' : 'CHOICE' }));
}

const localDate = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const num = (v) => Number(String(v || '').replace(/[^0-9.-]/g, '')) || 0;

/** Count the orders in an export (for the preview). */
const countOrders = (headers, rows) => new Set(rows.map((r) => String(r[headers.indexOf('order_number')] ?? '').trim()).filter(Boolean)).size;

function importEcwidExport(db, { headers, rows }, { today = new Date() } = {}) {
  // First column with each name ("quantity" and "options" also appear later as option questions).
  const C = (name) => headers.indexOf(name);
  const get = (r, name) => (C(name) >= 0 ? String(r[C(name)] ?? '').trim() : '');
  const groups = new Map();
  for (const r of rows) {
    const n = get(r, 'order_number');
    if (!n) continue;
    if (!groups.has(n)) groups.set(n, []);
    groups.get(n).push(r);
  }
  const todayIso = localDate(today);
  const result = { orders_created: 0, items_created: 0, customers_created: 0, duplicates: 0, dates_added: 0, skipped: [], source: 'website export' };
  const exists = db.prepare('SELECT id, pickup_date, status, notes FROM orders WHERE import_key = ?');
  // Local deliveries keep their day in "Delivery date and time" (pickups in "Pickup date and time"), and the
  // window in "delivery_time" ("Dec 23, 2025 10:00 AM — 02:00 PM"). A delivery gets its day but no pickup time,
  // so it doesn't take a pickup slot or a pickup number; the window goes on the order's note.
  const whenOf = (r) => {
    const delivery = /deliver|ship/i.test(get(r, 'shipping_method'));
    const pickupAt = get(r, 'Pickup date and time');
    const at = pickupAt || (delivery ? get(r, 'Delivery date and time') : '');
    const m = at.match(/^(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?/);
    // "04:00 PM — 08:00 PM" → "4:00 – 8:00 PM"; "10:00 AM — 02:00 PM" → "10:00 AM – 2:00 PM"
    const w = delivery ? get(r, 'delivery_time').match(/(\d{1,2}:\d{2})\s*([AP]M)\s*[—–-]\s*(\d{1,2}:\d{2})\s*([AP]M)/i) : null;
    const t = (hm) => hm.replace(/^0(\d)/, '$1');
    const win = w ? (w[2].toUpperCase() === w[4].toUpperCase() ? `${t(w[1])} – ${t(w[3])} ${w[4].toUpperCase()}` : `${t(w[1])} ${w[2].toUpperCase()} – ${t(w[3])} ${w[4].toUpperCase()}`) : '';
    return {
      date: m ? m[1] : null,
      time: pickupAt && m && m[2] && m[2] !== '00:00' ? m[2] : null,   // only a pickup has a pickup time
      window: win ? `Delivery window: ${win}` : '',
    };
  };

  transaction(db, () => {
    for (const [number, lines] of groups) {
      const r = lines[0];
      const had = exists.get(`ecwid:${number}`);
      if (had) {
        // Imported before without its day (a delivery, before deliveries' dates were read): add the day now,
        // and close it if that day has passed and it was left open.
        const w = whenOf(r);
        if (!had.pickup_date && w.date) {
          const stale = ['new', 'preparing'].includes(had.status) && w.date < todayIso;
          db.prepare(`UPDATE orders SET pickup_date = ?, status = ?, notes = ? WHERE id = ?`).run(
            w.date, stale ? 'picked_up' : had.status,
            w.window && !String(had.notes || '').includes(w.window) ? [had.notes, w.window].filter(Boolean).join('\n') : had.notes, had.id);
          result.dates_added++;
        }
        result.duplicates++;
        continue;
      }
      const pay = get(r, 'payment_status_code').toUpperCase();
      const ful = get(r, 'fulfillment_status_code').toUpperCase();
      if (pay === 'INCOMPLETE') { result.skipped.push({ row: number, reason: 'unfinished checkout' }); continue; }
      const delivery = /deliver|ship/i.test(get(r, 'shipping_method'));
      const surcharge = get(r, 'surcharges').split(';').reduce((s, x) => s + num(x.split(':')[1]), 0);
      // Shaped like the store's own API, so the live connection's code reads it.
      const e = {
        id: number,
        email: get(r, 'email'),
        billingPerson: { name: get(r, 'bill_person_name'), phone: get(r, 'bill_person_phone') },
        shippingPerson: {
          name: get(r, 'shipto_person_name'), phone: get(r, 'shipto_person_phone'), street: get(r, 'shipto_person_street_1'),
          city: get(r, 'shipto_person_city'), stateOrProvinceCode: get(r, 'shipto_person_state_code'), postalCode: get(r, 'shipto_person_postal_code'),
        },
        shippingOption: { fulfillmentType: delivery ? 'DELIVERY' : 'PICKUP', shippingMethodName: get(r, 'shipping_method'), shippingRate: num(get(r, 'order_shipping')) },
        tax: num(get(r, 'order_tax')),
        total: num(get(r, 'order_total')),
        handlingFee: { value: num(get(r, 'order_handling_fee')) },
        customSurcharges: surcharge ? [{ total: surcharge }] : [],
        orderComments: get(r, 'order_comments'),
        externalTransactionId: get(r, 'payment_transaction_id'),
        paymentStatus: ['ACCEPTED', 'PAID', 'PARTIALLY_REFUNDED'].includes(pay) ? 'PAID' : pay === 'AWAITING_PAYMENT' ? 'AWAITING_PAYMENT' : pay,
        items: lines.filter((x) => get(x, 'name')).map((x) => ({
          name: get(x, 'name'), sku: get(x, 'sku'), price: num(get(x, 'price')), quantity: num(get(x, 'quantity')) || 1,
          selectedOptions: parseOptions(x[C('options')]),
        })),
      };
      if (!e.items.length) { result.skipped.push({ row: number, reason: 'no items' }); continue; }
      const { customer, order } = mapOrder(e);
      // The export's dates are the shop's local time ("2025-12-23 10:30:00", "Dec 2, 2026 6:51 PM").
      const w = whenOf(r);
      order.pickupDate = w.date;
      order.pickupTime = w.time;
      if (w.window) order.notes = [order.notes, w.window].filter(Boolean).join('\n');
      const placed = new Date(get(r, 'timestamp'));
      order.createdAt = Number.isNaN(placed.getTime()) ? null : placed.toISOString().slice(0, 19).replace('T', ' ');
      // Status: cancelled / refunded; done if it was handed over or its day has passed; otherwise as the store has it.
      const cancelled = ['REFUNDED', 'CANCELLED'].includes(pay) || /CANCEL|RETURN|WILL_NOT/.test(ful);
      order.status = cancelled ? 'cancelled'
        : ful === 'DELIVERED' || (order.pickupDate && order.pickupDate < todayIso) || (!order.pickupDate && ful !== 'READY_FOR_PICKUP' && ful !== 'PROCESSING') ? 'picked_up'
          : ful === 'READY_FOR_PICKUP' ? 'ready' : ful === 'PROCESSING' ? 'preparing' : 'new';
      order.importKey = `ecwid:${number}`;
      const c = findOrCreateCustomer(db, customer, { refresh: false });
      if (c.created) result.customers_created++;
      const id = insertOrder(db, { ...order, id: null, customerId: c.id });
      db.prepare("UPDATE orders SET seen_at = COALESCE(created_at, datetime('now')) WHERE id = ?").run(id);   // not NEW
      result.orders_created++;
      result.items_created += order.items.length;
    }
  });
  return result;
}

module.exports = { isEcwidExport, importEcwidExport, parseOptions, countOrders };
