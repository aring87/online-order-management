'use strict';

const { phoneKey, nameKey } = require('./db');
const { assignSlotNumber } = require('./slots');
const { weighSummary } = require('./weigh');

/**
 * Find the customer this order belongs to, or create them.
 * Match order: email → phone number → name (only when the contact details don't conflict).
 * Missing contact details are filled in on the existing record.
 */
function findOrCreateCustomer(db, { name, email, phone }, { refresh = false } = {}) {
  email = email ? String(email).trim().toLowerCase() : null;
  phone = phone ? String(phone).trim() : null;
  name = String(name || '').trim() || email || phone;
  const pKey = phoneKey(phone);
  const nKey = nameKey(name);

  let c = null;
  if (email) c = db.prepare('SELECT * FROM customers WHERE email = ?').get(email);
  // Same phone counts unless both records have different emails (e.g. a shared family phone).
  if (!c && pKey) {
    c = db.prepare('SELECT * FROM customers WHERE phone_key = ? AND (? IS NULL OR email IS NULL) ORDER BY id LIMIT 1')
      .get(pKey, email);
  }
  if (!c && nKey) {
    // Same name only counts as the same person if their email/phone don't contradict each other.
    c = db.prepare(`
      SELECT * FROM customers WHERE name_key = ?
        AND (? IS NULL OR email IS NULL OR email = ?)
        AND (? IS NULL OR phone_key IS NULL OR phone_key = ?)
      ORDER BY id LIMIT 1`).get(nKey, email, email, pKey, pKey);
  }

  if (!c) {
    const row = db.prepare('INSERT INTO customers (name, email, phone, phone_key, name_key) VALUES (?, ?, ?, ?, ?) RETURNING id')
      .get(name, email, phone, pKey, nKey);
    return { id: row.id, created: true };
  }

  // Fill in blanks (or refresh details for a customer ordering online themselves).
  const emailFree = email && !db.prepare('SELECT 1 FROM customers WHERE email = ? AND id != ?').get(email, c.id);
  const next = {
    // Keep the name on file, but fix all-lowercase typing ("sam whitfield") when a properly capitalised one comes in.
    name: refresh || (c.name === c.name.toLowerCase() && name !== name.toLowerCase() && nameKey(name) === nameKey(c.name))
      ? name : c.name,
    email: (refresh || !c.email) && emailFree ? email : c.email,
    phone: (refresh || !c.phone) && phone ? phone : c.phone,
  };
  db.prepare('UPDATE customers SET name = ?, email = ?, phone = ?, phone_key = ?, name_key = ? WHERE id = ?')
    .run(next.name, next.email, next.phone, phoneKey(next.phone), nameKey(next.name), c.id);
  return { id: c.id, created: false };
}

/**
 * Insert an order and its items. Items: { productId?, name, unit, quantity, unitPriceCents, lineTotalCents, cut? }
 * Returns the new order id.
 */
function insertOrder(db, o) {
  const total = o.items.reduce((sum, it) => sum + it.lineTotalCents, 0);
  // Online orders start unread so they stand out on the Online orders tab; staff-entered/imported ones don't.
  const { id } = db.prepare(`
    INSERT INTO orders (id, customer_id, status, fulfillment, pickup_date, pickup_time, delivery_address, notes, total_cents,
                        created_at, source, order_ref, import_key, seen_at, payment_status, tax_cents, fee_cents, delivery_cents)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, datetime('now')), ?, ?, ?,
            CASE WHEN ? = 'online' THEN NULL ELSE datetime('now') END, ?, ?, ?, ?) RETURNING id`).get(
    o.id ?? null, o.customerId, o.status || 'new', o.fulfillment || 'pickup', o.pickupDate || null, o.pickupTime || null,
    o.fulfillment === 'delivery' ? o.deliveryAddress || null : null, o.notes || null, total,
    o.createdAt || null, o.source || 'online', o.orderRef || null, o.importKey || null, o.source || 'online',
    o.paymentStatus || null,
    // Tax: given (website/Stripe orders) or worked out at the shop's rate (taxRate, e.g. 0.01 = 1%).
    Math.max(0, Math.round(o.taxCents ?? total * (o.taxRate || 0))),
    Math.max(0, Math.round(o.feeCents || 0)), Math.max(0, Math.round(o.deliveryCents || 0)));

  const insertItem = db.prepare(`
    INSERT INTO order_items (order_id, product_id, product_name, unit, quantity, unit_price_cents, line_total_cents, cut_instructions, options, pieces)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
  for (const it of o.items) {
    insertItem.run(id, it.productId ?? null, it.name, it.unit || 'each', it.quantity,
      it.unitPriceCents, it.lineTotalCents, it.cut || null, it.options?.length ? JSON.stringify(it.options) : null,
      Number.isInteger(it.pieces) && it.pieces > 0 ? it.pieces : null);
  }
  assignSlotNumber(db, id);
  return id;
}

// Options are stored as JSON text; hand them out as a list.
function withOptions(it) {
  let options = [];
  try { options = it.options ? JSON.parse(it.options) : []; } catch { /* ignore */ }
  return { ...it, options };
}

function getOrderWithItems(db, orderId) {
  const order = db.prepare(`
    SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, c.email AS customer_email
    FROM orders o JOIN customers c ON c.id = o.customer_id WHERE o.id = ?`).get(orderId);
  if (!order) return null;
  order.items = db.prepare('SELECT * FROM order_items WHERE order_id = ? ORDER BY id').all(orderId).map(withOptions);
  return weighSummary(db, order);
}

/** Orders with their items, for the prep board and online-orders tab. */
function listOrdersWithItems(db, where, params = [], orderBy = 'o.created_at DESC, o.id DESC', limit = 300) {
  const orders = db.prepare(`
    SELECT o.*, c.name AS customer_name, c.phone AS customer_phone, c.email AS customer_email
    FROM orders o JOIN customers c ON c.id = o.customer_id
    WHERE ${where} ORDER BY ${orderBy} LIMIT ${Number(limit)}`).all(...params);
  if (!orders.length) return orders;
  const items = db.prepare(`SELECT * FROM order_items WHERE order_id IN (${orders.map(() => '?').join(',')}) ORDER BY id`)
    .all(...orders.map((o) => o.id));
  const byOrder = new Map(orders.map((o) => [o.id, Object.assign(o, { items: [] })]));
  for (const it of items) byOrder.get(it.order_id).items.push(withOptions(it));
  for (const o of orders) weighSummary(db, o);
  return orders;
}

module.exports = { findOrCreateCustomer, insertOrder, getOrderWithItems, listOrdersWithItems };
