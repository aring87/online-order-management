'use strict';

// Half-hour (or other length) pickup slots and how full each one is on a given day.

const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const slotStart = (time, step) => hhmm(Math.floor(toMin(time) / step) * step);
const DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const weekday = (date) => new Date(`${date}T12:00:00Z`).getUTCDay();

/**
 * Opening hours for one date: { open, close } or null when closed that day.
 * hours.days is a 7-item list (Sunday first) of { open, close } or null; missing → the general open/close.
 */
function hoursOn(date, hours) {
  const d = hours.days ? hours.days[weekday(date)] : undefined;
  // A day the shop is normally closed (Monday) is open during a holiday rush, with the general hours.
  if (d === null) return hours.holidayOpen?.(date) ? { open: hours.open, close: hours.close } : null;
  return { open: d?.open || hours.open, close: d?.close || hours.close };
}

/** Every slot of the day with its order count. Cancelled orders don't count. */
function slotsFor(db, date, hours) {
  const { slot_minutes: step, slot_max: max } = hours;
  const today = hoursOn(date, hours);
  const { open, close } = today || { open: '00:00', close: '00:00' };   // closed: only slots that have orders
  const orders = db.prepare(`
    SELECT o.id, o.slot_number, o.pickup_date, o.customer_id, o.pickup_time, o.status, o.source, o.payment_status, o.fulfillment, c.name AS customer_name,
           (SELECT COUNT(*) FROM order_items i WHERE i.order_id = o.id) AS item_count
    FROM orders o JOIN customers c ON c.id = o.customer_id
    WHERE o.pickup_date = ? AND o.status != 'cancelled'
    ORDER BY o.pickup_time, o.id`).all(date);

  const slots = new Map();
  for (let m = toMin(open); m + step <= toMin(close); m += step) slots.set(hhmm(m), []);
  const noTime = [];
  for (const o of orders) {
    if (!o.pickup_time) { noTime.push(o); continue; }
    const s = slotStart(o.pickup_time, step);
    if (!slots.has(s)) slots.set(s, []);          // a time outside opening hours still shows up
    slots.get(s).push(o);
  }
  const list = [...slots.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([start, os]) => ({
    start,
    numbers: numberRange(start, date),
    end: hhmm(toMin(start) + step),
    count: os.length,
    max,
    full: max > 0 && os.length >= max,
    orders: os,
  }));
  return { date, max, closed: !today, day: DAY_NAMES[weekday(date)], open: today?.open ?? null, close: today?.close ?? null,
    slots: list, no_time: noTime, total: orders.length };
}

/** How many orders are already in the slot this time falls in (for the 10-per-slot limit). */
function slotCount(db, date, time, step) {
  const start = slotStart(time, step);
  const end = hhmm(toMin(start) + step);
  return db.prepare(`
    SELECT COUNT(*) AS n FROM orders
    WHERE pickup_date = ? AND pickup_time >= ? AND pickup_time < ? AND status != 'cancelled'`).get(date, start, end).n;
}

// ---------- Pickup numbers ----------
// Each pickup slot owns a block of numbers for the day: first slot #1-10, second #11-20, ...
// (block size = the per-slot limit), so the number alone tells you when the order is due.
let config = { open: '10:00', close: '18:00', slot_minutes: 30, slot_max: 10 };
function configure(hours) { config = { ...config, ...hours }; }
const blockSize = () => (config.slot_max > 0 ? config.slot_max : 10);

/** 0 for the first slot of the day, 1 for the next…; null if the time is outside that day's hours. */
function slotIndex(time, date) {
  const step = config.slot_minutes;
  const h = date ? hoursOn(date, config) : config;
  if (!h) return null;
  const start = toMin(slotStart(time, step));
  const idx = (start - toMin(h.open)) / step;
  if (idx < 0 || start + step > toMin(h.close)) return null;
  return idx;
}
function numberRange(time, date) {
  const idx = slotIndex(time, date);
  if (idx == null) return null;
  const first = idx * blockSize() + 1;
  return { first, last: first + blockSize() - 1 };
}

/** Give an order the lowest free number in its slot's block (or none if the block is used up). */
function assignSlotNumber(db, orderId) {
  const o = db.prepare('SELECT id, pickup_date, pickup_time, status FROM orders WHERE id = ?').get(orderId);
  let n = null;
  const range = o && o.status !== 'cancelled' && o.pickup_date && o.pickup_time ? numberRange(o.pickup_time, o.pickup_date) : null;
  if (range) {
    const taken = new Set(db.prepare(`
      SELECT slot_number FROM orders
      WHERE pickup_date = ? AND slot_number BETWEEN ? AND ? AND status != 'cancelled' AND id != ?`)
      .all(o.pickup_date, range.first, range.last, o.id).map((r) => r.slot_number));
    for (let i = range.first; i <= range.last; i++) if (!taken.has(i)) { n = i; break; }
  }
  db.prepare('UPDATE orders SET slot_number = ? WHERE id = ?').run(n, orderId);
  return n;
}

/** Number any orders that don't have a pickup number yet (e.g. after upgrading), oldest first. */
function backfillSlotNumbers(db) {
  const ids = db.prepare(`
    SELECT id FROM orders WHERE slot_number IS NULL AND pickup_date IS NOT NULL AND pickup_time IS NOT NULL
      AND status != 'cancelled' ORDER BY id`).all();
  for (const { id } of ids) assignSlotNumber(db, id);
  return ids.length;
}

/** Why a customer can't pick this date/time, or null if it's fine. */
function pickupProblem(date, time, hours) {
  const h = hoursOn(date, hours);
  const nice = (t) => { const [hh, mm] = t.split(':').map(Number); return `${((hh + 11) % 12) + 1}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`; };
  if (!h) return `Sorry, we're closed on ${DAY_NAMES[weekday(date)]}s. Please choose another day.`;
  if (time) {
    const start = toMin(slotStart(time, hours.slot_minutes));
    if (start < toMin(h.open) || start + hours.slot_minutes > toMin(h.close)) {
      return `On ${DAY_NAMES[weekday(date)]}s pickup is between ${nice(h.open)} and ${nice(h.close)}. Please choose another time.`;
    }
  }
  return null;
}

// The shop's calendar date for a moment (the computer running the program is in the shop's time zone).
const localDay = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const noticeText = (m) => (m === 60 ? 'an hour' : m % 60 === 0 ? `${m / 60} hours` : m > 60 ? `${Math.round(m / 6) / 10} hours` : `${m} minutes`);

/**
 * Online orders need notice: no days in the past, and for today only slots that start at least
 * hours.lead_minutes from now (time to cut and pack the order). Why not, or null if it's fine.
 * Without a time ("any time"), today is fine as long as a slot is still left after the notice.
 */
function noticeProblem(date, time, hours, now = new Date()) {
  const today = localDay(now);
  if (date < today) return 'That date has already passed. Please choose another day.';
  if (date > today) return null;
  const lead = hours.lead_minutes || 0;
  const earliest = now.getHours() * 60 + now.getMinutes() + lead;
  const step = hours.slot_minutes;
  if (time) {
    if (toMin(slotStart(time, step)) >= earliest) return null;
    return lead ? `That time is too soon — we need ${noticeText(lead)} to prepare an order. Please choose a later time or another day.`
      : 'That time has already passed. Please choose a later time.';
  }
  const h = hoursOn(date, hours);
  if (h && earliest + step > toMin(h.close)) return "It's too late to order for pickup today. Please choose another day.";
  return null;
}

module.exports = { slotsFor, slotCount, slotStart, configure, assignSlotNumber, backfillSlotNumbers, numberRange, hoursOn, pickupProblem,
  noticeProblem, localDay };
