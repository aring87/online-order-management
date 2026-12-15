'use strict';

// "Everyday" demo from the store's real order export: his real orders, with a run of his recent ordinary days
// moved onto this week (yesterday, today and the next open days) so the Prep board, Counter, Pickup slots and
// Order cards look like a working day. Everything else (history, holidays) stays as it was.
// Only ever used on the separate demo database (data-demo), never the real one.

const { listHolidays } = require('./holidays');

const DAY = 864e5;
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const addDays = (date, n) => iso(new Date(Date.parse(`${date}T12:00:00`) + n * DAY));
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / DAY);
const weekday = (date) => new Date(`${date}T12:00:00`).getDay();

/**
 * Move a run of real ordinary days onto this week. Returns what was moved, for the summary.
 * Yesterday's orders are picked up; today's are part way through the day (picked up, ready, being cut, new);
 * later days are new, with the last few to come in still marked NEW.
 */
function everydayWeek(db, { today = iso(new Date()), sourceDays = 8, minOrders = 3, closedWeekdays = [1] } = {}) {
  const holidays = listHolidays(db);
  const inHoliday = (d) => holidays.some((h) => d >= h.from && d <= h.to);
  // His most recent ordinary pickup days (not a holiday rush), with a few timed pickups each.
  const sources = db.prepare(`
    SELECT pickup_date AS d, COUNT(*) AS n FROM orders
    WHERE status != 'cancelled' AND pickup_time IS NOT NULL AND pickup_date < ?
    GROUP BY pickup_date HAVING n >= ? ORDER BY pickup_date DESC`).all(today, minOrders)
    .map((r) => r.d).filter((d) => !inHoliday(d)).slice(0, sourceDays).reverse();
  if (!sources.length) return { moved: 0, days: [] };
  // Yesterday, today, then the next days the shop is open.
  const targets = [];
  for (let d = addDays(today, -1); targets.length < sources.length; d = addDays(d, 1)) {
    if (closedWeekdays.includes(weekday(d)) && !inHoliday(d)) continue;
    if (/-12-25$|-01-01$/.test(d)) continue;
    targets.push(d);
  }
  // Today shows his busiest of those days, so the demo's "today" is a real working day.
  const t = targets.indexOf(today);
  if (t >= 0) {
    const count = (d) => db.prepare("SELECT COUNT(*) AS n FROM orders WHERE pickup_date = ? AND status != 'cancelled'").get(d).n;
    const busiest = sources.reduce((b, d, i) => (count(d) > count(sources[b]) ? i : b), 0);
    [sources[t], sources[busiest]] = [sources[busiest], sources[t]];
  }
  const days = [];
  const move = db.prepare(`UPDATE orders SET pickup_date = ?, slot_number = NULL, status = ?, seen_at = ?,
      created_at = CASE WHEN created_at IS NULL THEN NULL ELSE MIN(datetime(created_at, ?), datetime('now', '-20 minutes')) END WHERE id = ?`);
  const weighExact = db.prepare(`UPDATE order_items SET actual_line_total_cents = line_total_cents
      WHERE order_id = ? AND (unit = 'lb' OR by_scale = 1 OR unit_price_cents IS NULL OR unit_price_cents = 0)`);
  const future = [];
  const seen = new Date().toISOString().slice(0, 19).replace('T', ' ');   // not NEW (the last few are set back below)
  sources.forEach((src, i) => {
    const to = targets[i];
    const shift = `${daysBetween(src, to) >= 0 ? '+' : ''}${daysBetween(src, to)} days`;
    const orders = db.prepare(`SELECT id, created_at FROM orders WHERE pickup_date = ? ORDER BY pickup_time IS NULL, pickup_time, id`).all(src);
    const cancelled = new Set(db.prepare("SELECT id FROM orders WHERE pickup_date = ? AND status = 'cancelled'").all(src).map((r) => r.id));
    const live = orders.filter((o) => !cancelled.has(o.id));
    live.forEach((o, k) => {
      let status = 'new';
      if (to < today) status = 'picked_up';
      else if (to === today) {
        const part = k / Math.max(1, live.length);   // the day part way through: earliest pickups done
        status = part < 0.4 ? 'picked_up' : part < 0.6 ? 'ready' : part < 0.8 ? 'preparing' : 'new';
      }
      move.run(to, status, seen, shift, o.id);
      if (status === 'picked_up' || status === 'ready') weighExact.run(o.id);
      if (to > today) future.push(o.id);
    });
    for (const id of cancelled) move.run(to, 'cancelled', seen, shift, id);
    days.push({ from: src, to, orders: live.length });
  });
  // The last few website orders to come in still show NEW, as if they just arrived.
  const latest = future.length ? db.prepare(`SELECT id FROM orders WHERE id IN (${future.map(() => '?').join(',')}) AND source = 'online'
      ORDER BY created_at DESC LIMIT 6`).all(...future).map((r) => r.id) : [];
  for (const id of latest) db.prepare('UPDATE orders SET seen_at = NULL WHERE id = ?').run(id);
  return { moved: days.reduce((s, d) => s + d.orders, 0), days, fresh: latest.length };
}

module.exports = { everydayWeek };
