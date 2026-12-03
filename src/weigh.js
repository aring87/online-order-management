'use strict';

// Weighed pricing: customers pay for an estimated weight; once each item is cut and weighed the
// scale prints the real price, staff type it in, and the difference from the estimate is settled
// (Stripe refund, a Stripe payment link for the extra, collected at the counter, or waived).
// (A weight can still be typed instead; the price is then worked out at the same price per lb.)

// Priced at the scale: sold by the pound, marked as weighed (its price is an estimate, e.g. a holiday prime rib by
// the rib), or with no price yet.
const byScale = (i) => i.unit === 'lb' || Boolean(i.by_scale) || !i.unit_price_cents;

/** Weighing summary for an order (adds `weigh` to it). Needs order.items. */
function weighSummary(db, order) {
  const adjustments = db.prepare('SELECT * FROM adjustments WHERE order_id = ? ORDER BY id').all(order.id);
  const itemsEst = order.items.reduce((s, i) => s + i.line_total_cents, 0);
  const itemsAct = order.items.reduce((s, i) => s + (i.actual_line_total_cents ?? i.line_total_cents), 0);
  // Tax and the payment fee follow the weighed price at the same rates as the original order.
  const taxEst = order.tax_cents || 0;
  const feeEst = order.fee_cents || 0;
  const delivery = order.delivery_cents || 0;
  const taxRate = itemsEst ? taxEst / itemsEst : 0;
  const feeRate = itemsEst + taxEst ? feeEst / (itemsEst + taxEst) : 0;
  const taxAct = itemsAct === itemsEst ? taxEst : Math.round(itemsAct * taxRate);
  const feeAct = itemsAct === itemsEst ? feeEst : Math.round((itemsAct + taxAct) * feeRate);
  // "estimated" / "actual" are the full totals the customer pays (what the card is charged).
  const estimated = itemsEst + taxEst + feeEst + delivery;
  const actual = itemsAct + taxAct + feeAct + delivery;
  const toWeigh = order.items.filter(byScale);
  // "Weighed" = the final price is known: typed from the scale's printed price (or worked out from a typed weight).
  const isWeighed = (i) => i.actual_line_total_cents != null || i.actual_quantity != null;
  const weighed = toWeigh.filter(isWeighed).length;
  const difference = actual - estimated;          // weighed total vs. estimate
  const done = adjustments.filter((a) => a.status === 'done');
  const paidOnline = order.payment_status === 'paid';
  const onHold = order.payment_status === 'authorized';        // card held at checkout, not charged yet
  // Money actually received: the online payment (the estimate, or the amount charged from a card hold),
  // plus extra paid by link or at the counter, minus refunds.
  const charged = paidOnline ? (order.captured_cents ?? estimated) : 0;
  const extra = done.filter((a) => a.kind === 'charge' || a.kind === 'collected').reduce((s, a) => s + a.amount_cents, 0);
  const refunded = done.filter((a) => a.kind === 'refund').reduce((s, a) => s + a.amount_cents, 0);
  const received = charged + extra - refunded;
  const waived = done.some((a) => a.kind === 'waive');
  const cancelled = order.status === 'cancelled';
  // + customer still owes the shop (or pays at pickup), − the shop owes the customer a refund
  const outstanding = waived || cancelled ? 0 : actual - received;
  order.weigh = {
    estimated_cents: estimated,
    items_estimated_cents: itemsEst,
    items_actual_cents: itemsAct,
    tax_estimated_cents: taxEst,
    tax_actual_cents: taxAct,
    fee_estimated_cents: feeEst,
    fee_actual_cents: feeAct,
    delivery_cents: delivery,
    actual_cents: actual,
    difference_cents: difference,
    outstanding_cents: outstanding,
    items_to_weigh: toWeigh.length,
    items_weighed: weighed,
    all_weighed: toWeigh.length > 0 ? weighed === toWeigh.length : order.items.some(isWeighed),
    paid_online: paidOnline,
    on_hold: onHold,
    hold_cents: onHold ? estimated : 0,
    // Stripe card holds last about 7 days from the order.
    hold_charge_by: onHold && order.created_at ? new Date(Date.parse(`${order.created_at.replace(' ', 'T')}Z`) + 7 * 864e5).toISOString().slice(0, 10) : null,
    captured_cents: order.captured_cents ?? null,
    released_cents: order.captured_cents != null && order.captured_cents < estimated ? estimated - order.captured_cents : 0,
    can_capture: onHold && /^pi_/.test(order.order_ref || ''),
    paid_online_cents: charged,
    extra_paid_cents: extra,
    refunded_cents: refunded,
    received_cents: received,
    waived,
    // One word for the payment situation, used for the labels on screen.
    pay_state: cancelled ? 'cancelled'
      : onHold ? 'on_hold'
      : outstanding < 0 ? 'refund_due'
        : outstanding > 0 ? (paidOnline || received > 0 ? 'owes' : 'pay_at_pickup')
          : received > 0 && !paidOnline ? 'paid_in_store' : paidOnline ? 'paid' : 'settled',
    can_refund_in_stripe: order.payment_status === 'paid' && /^pi_/.test(order.order_ref || ''),
    pending_link: adjustments.find((a) => a.kind === 'charge' && a.status === 'pending') || null,
    adjustments,
  };
  return order;
}

/** Record the actual weight (or count) of one item and reprice it. null clears it. */
function setActualWeight(db, itemId, value) {
  const item = db.prepare('SELECT * FROM order_items WHERE id = ?').get(itemId);
  if (!item) return null;
  if (value == null || value === '') {
    db.prepare('UPDATE order_items SET actual_quantity = NULL, actual_line_total_cents = NULL WHERE id = ?').run(itemId);
  } else {
    const q = Math.round(Number(value) * 1000) / 1000;
    if (!Number.isFinite(q) || q < 0 || q > 10000) throw new Error('Invalid weight');
    db.prepare('UPDATE order_items SET actual_quantity = ?, actual_line_total_cents = ? WHERE id = ?')
      .run(q, Math.round(q * item.unit_price_cents), itemId);
  }
  return item.order_id;
}

/**
 * Record the price the scale printed for one item (dollars, e.g. 106.21) as its final price.
 * No weight is needed: the difference from the estimate is worked out from the price. null clears it.
 */
function setActualPrice(db, itemId, value) {
  const item = db.prepare('SELECT * FROM order_items WHERE id = ?').get(itemId);
  if (!item) return null;
  if (value == null || value === '') {
    db.prepare('UPDATE order_items SET actual_quantity = NULL, actual_line_total_cents = NULL WHERE id = ?').run(itemId);
  } else {
    const dollars = typeof value === 'string' ? Number(value.replace(/^\$/, '').trim()) : value;
    if (typeof dollars !== 'number' || !Number.isFinite(dollars) || dollars < 0 || dollars > 100000) throw new Error('Invalid price');
    // A typed price replaces any weight typed earlier (it would no longer match).
    db.prepare('UPDATE order_items SET actual_quantity = NULL, actual_line_total_cents = ? WHERE id = ?')
      .run(Math.round(dollars * 100), itemId);
  }
  return item.order_id;
}

module.exports = { weighSummary, setActualWeight, setActualPrice, byScale };
