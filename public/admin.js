'use strict';

const $ = (s) => document.querySelector(s);
const MONEY = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (c) => `${c < 0 ? '−' : ''}$${MONEY.format(Math.abs(c || 0) / 100)}`;
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// ---- Line icons (same drawing style as the tab icons). ICON.print etc. are ready-made <svg> strings. ----
const svgI = (body) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICON = {
  print: svgI('<path d="M7 8V3.5h10V8"/><rect x="3" y="8" width="18" height="9" rx="2"/><path d="M7 13.5h10v7H7z"/>'),
  search: svgI('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
  cash: svgI('<rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/><path d="M6 9.5v.01M18 14.5v.01"/>'),
  card: svgI('<rect x="2.5" y="5" width="19" height="14" rx="2.2"/><path d="M2.5 10h19M6.5 15h4"/>'),
  download: svgI('<path d="M12 4v11"/><path d="m7.5 11 4.5 4.5 4.5-4.5"/><path d="M5 20h14"/>'),
  upload: svgI('<path d="M12 20V9"/><path d="m7.5 13 4.5-4.5 4.5 4.5"/><path d="M5 4h14"/>'),
  store: svgI('<path d="M4.5 8.5h15l-1.2 11.5H5.7z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>'),
  refresh: svgI('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v5h-5"/>'),
  logout: svgI('<path d="M9.5 4H6a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3.5"/><path d="m15.5 16.5 4.5-4.5-4.5-4.5M20 12H9"/>'),
  expand: svgI('<path d="M8.5 3.5h-3a2 2 0 0 0-2 2v3M20.5 8.5v-3a2 2 0 0 0-2-2h-3M3.5 15.5v3a2 2 0 0 0 2 2h3M15.5 20.5h3a2 2 0 0 0 2-2v-3"/>'),
  user: svgI('<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>'),
  list: svgI('<path d="M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.01M4.5 12h.01M4.5 17.5h.01"/>'),
  calendar: svgI('<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 10h17M8 3v4M16 3v4"/>'),
  holiday: svgI('<rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path fill="currentColor" stroke="none" d="m12 11.6 1.2 2.4 2.6.38-1.9 1.85.45 2.6L12 17.6l-2.35 1.23.45-2.6-1.9-1.85 2.6-.38z"/>'),
  prep: svgI('<rect x="5" y="4.5" width="14" height="16.5" rx="2"/><path d="M9 3h6v3H9z"/><path d="m8.5 12 1.5 1.5L13 10.5M8.5 17h7"/>'),
  table: svgI('<rect x="3.5" y="4.5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M3.5 14.5h17M9 4.5v15"/>'),
  scissors: svgI('<circle cx="6" cy="6.5" r="2.5"/><circle cx="6" cy="17.5" r="2.5"/><path d="M8.2 8 20 18M8.2 16 20 6"/>'),
  sliders: svgI('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>'),
  chevL: svgI('<path d="m14.5 6-6 6 6 6"/>'),
  chevR: svgI('<path d="m9.5 6 6 6-6 6"/>'),
  x: svgI('<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>'),
  box: svgI('<path d="M3.5 7.5 12 3.5l8.5 4v9L12 20.5l-8.5-4z"/><path d="M3.5 7.5 12 11.5l8.5-4M12 11.5v9"/>'),
  pencil: svgI('<path d="M4 20h4L19 9a2.83 2.83 0 0 0-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  note: svgI('<path d="M6 3.5h8.5L19 8v12.5H6z"/><path d="M14 3.5v5h5M9 13h7M9 16.5h5"/>'),
  pin: svgI('<path d="M12 21s-6.5-5.5-6.5-11a6.5 6.5 0 0 1 13 0c0 5.5-6.5 11-6.5 11z"/><circle cx="12" cy="10" r="2.4"/>'),
  scale: svgI('<path d="M12 4v16M8 20h8M5 7.5h14"/><path d="M5 7.5 2.5 13.5a2.7 2.7 0 0 0 5 0zM19 7.5l-2.5 6a2.7 2.7 0 0 0 5 0z"/>'),
  truck: svgI('<path d="M2.5 6h11v10.5h-11zM13.5 9.5h4.2l2.8 3.2v3.8h-7"/><circle cx="6.5" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>'),
  cart: svgI('<path d="M3 4h2.2l2.3 10.5h10.3l2.2-7.5H6.3"/><circle cx="9.5" cy="19" r="1.4"/><circle cx="17" cy="19" r="1.4"/>'),
  warn: svgI('<path d="M10.3 4.3 2.6 18a2 2 0 0 0 1.7 3h15.4a2 2 0 0 0 1.7-3L13.7 4.3a2 2 0 0 0-3.4 0z"/><path d="M12 9.5v4.5M12 17.2v.01"/>'),
  phone: svgI('<path d="M5 4h3.5l1.8 4.5-2.3 1.4a11 11 0 0 0 6.1 6.1l1.4-2.3 4.5 1.8V19a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>'),
  mail: svgI('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3.5 6.5 8.5 6.5 8.5-6.5"/>'),
  clock: svgI('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  lock: svgI('<rect x="4.5" y="10.5" width="15" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>'),
  undo: svgI('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  copy: svgI('<rect x="8.5" y="8.5" width="12" height="12" rx="2"/><path d="M15.5 8.5v-3a2 2 0 0 0-2-2h-8a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/>'),
  save: svgI('<path d="M5 3.5h11l3.5 3.5v13.5h-15z"/><path d="M8 3.5v5h7v-5M8 20.5v-6h8v6"/>'),
  play: svgI('<path fill="currentColor" d="M8 5.8v12.4l9.8-6.2z"/>'),
  check: svgI('<path d="m5 12.5 4.5 4.5L19 7.5"/>'),
  help: svgI('<circle cx="12" cy="12" r="9"/><path d="M9.6 9.4a2.5 2.5 0 0 1 4.85.85c0 1.7-2.45 2.05-2.45 3.6M12 17.2v.01"/>'),
  info: svgI('<circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.8v.01"/>'),
  trash: svgI('<path d="M4 7h16M9.5 7V4.5h5V7M6 7l1 13h10l1-13M10 11v5.5M14 11v5.5"/>'),
  chart: svgI('<path d="M4 20h16M7 20V11M12 20V5M17 20v-6"/>'),
  collapse: svgI('<path d="M8.5 3.5v3a2 2 0 0 1-2 2h-3M20.5 8.5h-3a2 2 0 0 1-2-2v-3M3.5 15.5h3a2 2 0 0 1 2 2v3M15.5 20.5v-3a2 2 0 0 1 2-2h3"/>'),
  cards: svgI('<rect x="3" y="8" width="13" height="12" rx="2"/><path d="M7 5h11a3 3 0 0 1 3 3v9"/>'),
};
// Static buttons and menu items in the page: <button data-ic="print">Print</button> gets its icon here.
document.querySelectorAll('[data-ic]').forEach((el) => el.insertAdjacentHTML('afterbegin', ICON[el.dataset.ic] || ''));

// ---- Message boxes in the program's own style (instead of the browser's grey "127.0.0.1 says…" pop-ups) ----
//   await uiConfirm('text', { title, ok: 'Delete order', cancel: 'Keep it', tone: 'danger' }) → true / false
//   uiAlert('text', { title })   ·   uiCopy('text', link) shows the link with a Copy button
// Lines starting with "•" become a list; a blank line starts a new paragraph.
const UI_TONE = { question: 'help', warn: 'warn', danger: 'trash', money: 'cash', info: 'info' };
function uiBox({ title = '', text = '', tone = 'info', ok = 'OK', cancel = null, value = null }) {
  return new Promise((resolve) => {
    const blocks = String(text).trim().split(/\n\s*\n/).map((para) => {
      const lines = para.split('\n');
      const items = lines.filter((l) => l.trim().startsWith('•'));
      const rest = lines.filter((l) => !l.trim().startsWith('•'));
      return (rest.length ? `<p>${rest.map(esc).join('<br>')}</p>` : '')
        + (items.length ? `<ul>${items.map((l) => `<li>${esc(l.trim().replace(/^•\s*/, ''))}</li>`).join('')}</ul>` : '');
    }).join('');
    const d = document.createElement('dialog');
    d.className = `ui-box tone-${tone}`;
    d.innerHTML = `<div class="ub-ic">${ICON[UI_TONE[tone]] || ICON.info}</div>
      <div class="ub-main">${title ? `<h3>${esc(title)}</h3>` : ''}<div class="ub-text">${blocks}</div>
        ${value != null ? `<div class="ub-copy"><input readonly value="${esc(value)}" aria-label="Link"><button type="button" class="secondary small" data-ub-copy>${ICON.copy}Copy</button></div>` : ''}
        <div class="ub-btns">${cancel ? `<button type="button" class="secondary" data-ub="0">${esc(cancel)}</button>` : ''}<button type="button" class="${tone === 'danger' ? 'btn-danger' : ''}" data-ub="1">${esc(ok)}</button></div>
      </div>`;
    document.body.append(d);
    const done = (v) => { if (d.open) d.close(); d.remove(); resolve(v); };
    d.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-ub]');
      if (b) return done(b.dataset.ub === '1');
      const c = e.target.closest('[data-ub-copy]');
      if (c) {
        const input = d.querySelector('.ub-copy input');
        try { await navigator.clipboard.writeText(input.value); c.innerHTML = `${ICON.check}Copied`; }
        catch { input.select(); }
      }
    });
    d.addEventListener('cancel', (e) => { e.preventDefault(); done(false); });   // Esc = Cancel
    d.showModal();
    (d.querySelector(tone === 'danger' && cancel ? '[data-ub="0"]' : '[data-ub="1"]')).focus();   // a delete starts on the safe button
    d.querySelector('.ub-copy input')?.select();
  });
}
const uiAlert = (text, o = {}) => uiBox({ tone: 'warn', ...o, text });
const uiConfirm = (text, o = {}) => uiBox({ tone: 'question', cancel: 'Cancel', ...o, text });
const uiCopy = (text, value, o = {}) => uiBox({ tone: 'info', ok: 'Done', ...o, text, value });

// A short note at the bottom of the screen after an action, with Undo when it can be undone.
let snackTimer;
function snack(html, { undo = null, ms = 6000 } = {}) {
  let el = document.getElementById('snack');
  if (!el) { el = document.createElement('div'); el.id = 'snack'; el.className = 'snack'; el.setAttribute('role', 'status'); document.body.append(el); }
  el.innerHTML = `<span class="sn-text">${html}</span>${undo ? '<button type="button" class="sn-undo">Undo</button>' : ''}<button type="button" class="sn-x" aria-label="Close">${ICON.x}</button>`;
  el.classList.add('show');
  const hide = () => el.classList.remove('show');
  el.querySelector('.sn-x').onclick = hide;
  if (undo) el.querySelector('.sn-undo').onclick = () => { hide(); undo(); };
  clearTimeout(snackTimer);
  snackTimer = setTimeout(hide, ms);
}
// Phone numbers as people write them: "+15713886456", "5713886456" and "571 388 6456" all show as (571) 388-6456.
// Anything that isn't a US number is shown as it was typed.
// Names typed all in capitals or all in small letters ("KYLE T YODER", "adam bing") show as Kyle T Yoder, Adam Bing.
// Names already written with capitals (DeCristofaro, McDonald) are shown exactly as typed. Only the display changes.
function fmtName(n) {
  const s = String(n ?? '').trim();
  if (!/\p{L}/u.test(s) || s.includes('@') || (s !== s.toUpperCase() && s !== s.toLowerCase())) return s;
  return s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase());
}
function fmtPhone(p) {
  const raw = String(p ?? '').trim();
  const d = raw.replace(/\D/g, '');
  const ten = d.length === 11 && d[0] === '1' ? d.slice(1) : d.length === 10 ? d : null;
  return ten && !/[a-z]/i.test(raw) ? `(${ten.slice(0, 3)}) ${ten.slice(3, 6)}-${ten.slice(6)}` : raw;
}
const STATUSES = { new: 'New', preparing: 'Preparing', ready: 'Ready', picked_up: 'Picked up / Delivered', cancelled: 'Cancelled' };
const when = (s) => s ? new Date(s.replace(' ', 'T') + 'Z').toLocaleDateString([], { dateStyle: 'medium' }) : '—';
const day = (s) => s ? new Date(s + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) : '';
const badge = (st) => `<span class="badge ${st}">${STATUSES[st] || st}</span>`;
// Website options for an item: [2 × 3 lb packs] [✓ Crack & tie] [Dry-aged: no] [Thickness 1.5"], then special requests.
// Website questions that say nothing on their own ("Options", "Select Variety"): the chip shows just the answer.
const GENERIC_Q = /^(options?|select( an?)?( option| variety| type)?|variety|type|choose( one| an option)?|choice)$/i;
function optionChips(it, { print = false } = {}) {
  const opts = Array.isArray(it.options) ? it.options : [];
  if (!opts.length) return '';
  const chips = [];
  const notes = [];
  for (const o of opts) {
    const q = esc(o.question || o.label);
    if (o.kind === 'size') {
      const per = parseFloat(o.value);
      const n = it.unit === 'lb' && per ? Math.round(it.quantity / per) : 1;
      if (n > 1) chips.push(`<span class="opt opt-size" title="${q}">${n} × ${esc(o.value)} packs</span>`);
    } else if (o.kind === 'yes') {
      chips.push(`<span class="opt opt-yes" title="${q}: ${esc(o.value)}">${print ? '☑' : '✓'} ${esc(o.label)}</span>`);
    } else if (o.kind === 'no') {
      chips.push(`<span class="opt opt-no" title="${q}: ${esc(o.value)}">${esc(o.label)}: no</span>`);
    } else if (o.kind === 'note') {
      notes.push(`<span class="opt-note" title="${q}">✂ ${esc(o.value)}</span>`);
    } else if (/^as[- ]?is\b/i.test(o.value)) {
      chips.push(`<span class="opt opt-no" title="${q}: ${esc(o.value)}">${esc(o.value)}</span>`);   // "As-is": nothing to do, so it stays quiet
    } else if (GENERIC_Q.test(o.label)) {
      chips.push(`<span class="opt opt-choice" title="${q}"><b>${esc(o.value)}</b></span>`);         // "Options: Spatchcock" → "Spatchcock"
    } else {
      chips.push(`<span class="opt opt-choice" title="${q}">${esc(o.label)}: <b>${esc(o.value)}</b></span>`);
    }
  }
  return `<span class="opts">${chips.join('')}</span>${notes.join('')}`;
}
const cutOrOptions = (it, opts) => (Array.isArray(it.options) && it.options.length
  ? optionChips(it, opts) : it.cut_instructions ? `<span class="cut">✂ ${esc(it.cut_instructions)}</span>` : '');

// What the customer pays in total: items + tax + payment fee + delivery (weighed, once weighed).
const orderTotal = (o) => (o.weigh ? o.weigh.actual_cents : o.total_cents);
let taxLabel = 'Tax';

// Payment label for an order: 💳 Paid · 💵 Pay at pickup · Owes $x · ↩ Refund $x · 💵 Paid in store
function paid(o) {
  if (o.status === 'cancelled') return '';
  const w = o.weigh;
  const state = w ? w.pay_state : (o.payment_status === 'paid' ? 'paid' : 'pay_at_pickup');
  const amt = w ? money(Math.abs(w.outstanding_cents)) : '';
  const label = {
    on_hold: [`${ICON.card}Card on hold`, 'hold', 'Card held at checkout — charge the final amount after weighing'],
    paid: [`${ICON.card}Paid`, 'paid', 'Paid online'],
    paid_in_store: [`${ICON.cash}Paid in store`, 'paid', 'Paid at the counter'],
    pay_at_pickup: [`${ICON.cash}Pay at pickup`, 'due', 'Not paid yet — collect at pickup'],
    owes: [`Owes ${amt}`, 'owe', 'Customer still owes this after weighing'],
    refund_due: [`${ICON.undo}Refund ${amt}`, 'refund', 'Customer is owed this back after weighing'],
  }[state];
  return label ? `<span class="badge pay-${label[1]}" title="${label[2]}">${label[0]}</span>` : '';
}
const qty = (it) => it.unit === 'lb' ? `${it.quantity} lb` : `${it.quantity}`;
// Priced at the scale: sold by the pound, or with no price yet (a holiday prime rib by the rib, a turkey by size).
const byScale = (it) => it.unit === 'lb' || Boolean(it.by_scale) || !it.unit_price_cents;
const todayISO = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
const SOURCES = { online: 'Online', manual: 'Entered by staff', import: 'Imported from Excel' };
const clock = (t) => { if (!t) return ''; const [h, m] = t.split(':').map(Number); return new Date(2000, 0, 1, h, m).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }); };
// The order number everyone uses ("number 47") — shown big on tickets and the prep board.
// The number staff call out. Orders with a pickup slot use their pickup number for that day
// (slot 1 = #1-10, slot 2 = #11-20…); others use their permanent order number, shown with an outline.
const pickupNo = (o) => (o.slot_number != null ? o.slot_number : o.id);
const num = (o, size = '') => {
  const long = String(o.slot_number != null ? o.slot_number : o.id).length >= 4 ? ' long' : '';   // 4–5 digits: a size smaller so it fits
  return o.slot_number != null
    ? `<span class="onum ${size}${long}" title="Pickup number for ${o.pickup_date ? day(o.pickup_date) : 'the day'} (order ${o.id})">${o.slot_number}</span>`
    : `<span class="onum plain ${size}${long}" title="Order number (no pickup number)">${o.id}</span>`;
};
const orderRefTxt = (o) => (o.slot_number != null ? `Order ${o.id}` : '');
// ---- Half-hour pickup slots ----
let pickupHours = { open: '10:00', close: '18:00', slot_minutes: 30 };
const toMin = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const hhmm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
// The slot a pickup time falls in: "10:47" → "10:30" (for 30-minute slots)
const slotStart = (t) => (t ? hhmm(Math.floor(toMin(t) / pickupHours.slot_minutes) * pickupHours.slot_minutes) : null);
// Pickup numbers belonging to a slot: first slot #1-10, second #11-20…
function slotRange(start) {
  if (!start) return '';
  const idx = (toMin(start) - toMin(pickupHours.open)) / pickupHours.slot_minutes;
  if (idx < 0 || toMin(start) + pickupHours.slot_minutes > toMin(pickupHours.close)) return '';
  const size = pickupHours.slot_max > 0 ? pickupHours.slot_max : 10;
  return `#${idx * size + 1}–${idx * size + size}`;
}
const slotLabel = (start) => (start ? `${clock(start)} – ${clock(hhmm(toMin(start) + pickupHours.slot_minutes))}` : 'No pickup time');
function slotList() {
  const out = [];
  for (let m = toMin(pickupHours.open); m + pickupHours.slot_minutes <= toMin(pickupHours.close); m += pickupHours.slot_minutes) out.push(hhmm(m));
  return out;
}
function fillSlotSelects() {
  const opts = slotList().map((s) => `<option value="${s}">${slotLabel(s)}</option>`).join('');
  $('#n-time').innerHTML = `<option value="">Any time</option>${opts}`;
  $('#t-slot').innerHTML = `<option value="">All day</option>${opts}<option value="none">No pickup time set</option>`;
}
fillSlotSelects();
fetch('/api/settings').then((r) => r.json()).then((s) => {
  if (s.pickup) { pickupHours = s.pickup; fillSlotSelects(); }
  if (s.tax?.label) taxLabel = s.tax.label;
  // The demo copy (demo-real-orders): a DEMO tag in the header, so no one mistakes it for the real program.
  if (s.demo && !document.getElementById('demo-tag')) {
    $('header.top h1').insertAdjacentHTML('beforeend', ` <span id="demo-tag" class="demo-tag" title="${esc(s.demo)}">Demo</span>`);
    document.title = `DEMO · ${document.title}`;
  }
}).catch(() => {});

// "Today 3:30 PM", "Tomorrow", "Tue, Dec 1" — with overdue / today highlighting.
function due(o) {
  if (!o.pickup_date) return { text: o.fulfillment === 'delivery' ? 'Delivery — no date' : 'No pickup date', cls: 'none' };
  const today = todayISO();
  const tmr = new Date(Date.now() + 864e5 - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const label = o.pickup_date === today ? 'Today' : o.pickup_date === tmr ? 'Tomorrow'
    : new Date(o.pickup_date + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  const verb = o.fulfillment === 'delivery' ? 'Deliver' : 'Pickup';
  return {
    text: `${verb} ${label}${o.pickup_time ? ` · ${clock(o.pickup_time)}` : ''}`,
    cls: o.pickup_date < today ? 'late' : o.pickup_date === today ? 'today' : '',
  };
}

class AuthError extends Error {}

// A thin bar along the top while the program is waiting on the computer (only if it takes a moment).
let busyCount = 0, busyTimer;
function busy(on) {
  busyCount = Math.max(0, busyCount + (on ? 1 : -1));
  let bar = document.getElementById('busy-bar');
  if (!bar) { bar = document.createElement('div'); bar.id = 'busy-bar'; document.body.append(bar); }
  clearTimeout(busyTimer);
  if (busyCount) busyTimer = setTimeout(() => bar.classList.add('on'), 250);
  else bar.classList.remove('on');
}
async function api(url, opts = {}) {
  busy(true);
  let res;
  try { res = await fetch(url, { credentials: 'same-origin', ...opts }); } finally { busy(false); }
  if (res.status === 401) { showLogin(); throw new AuthError('Please log in'); }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || res.statusText);
  return data;
}
const jsonOpts = (method, body) => ({ method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
const showError = (el, msg) => { el.textContent = msg || ''; el.classList.toggle('hidden', !msg); };

// ================= Login =================
function showLogin() {
  for (const id of ['#app', '#more-menu', '#new-order-btn', '#alerts']) $(id).classList.add('hidden');
  stopLive();
  $('#view-login').classList.remove('hidden');
  $('#password').focus();
}
function showApp() {
  $('#view-login').classList.add('hidden');
  for (const id of ['#app', '#more-menu', '#new-order-btn']) $(id).classList.remove('hidden');
  updateAlertsButton();
  startLive();
  refreshCounts();
}
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showError($('#login-error'), '');
  const res = await fetch('/api/admin/login', jsonOpts('POST', { password: $('#password').value })).catch(() => null);
  if (!res || !res.ok) {
    showError($('#login-error'), res ? (await res.json().catch(() => ({}))).error || 'Could not log in' : 'Could not reach the server.');
    return;
  }
  $('#password').value = '';
  showApp();
  route();
});
$('#logout').addEventListener('click', async () => {
  await fetch('/api/admin/logout', { method: 'POST' }).catch(() => {});
  showLogin();
});

// ================= Views & routing =================
const VIEWS = ['board', 'counter', 'connections', 'customers', 'orders', 'slots', 'totals', 'new', 'import'];
function show(view, tab = view) {
  for (const v of VIEWS) $(`#view-${v}`).classList.toggle('hidden', v !== view);
  document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.view === tab));
}
document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => {
  location.hash = b.dataset.view === 'board' ? '' : b.dataset.view;
}));
document.addEventListener('click', (e) => {
  const go = e.target.closest('[data-goto]');
  if (go) location.hash = go.dataset.goto === 'board' ? '' : go.dataset.goto;
});

let stayInSales = false;   // set by More → Sales report, so the Prep list tab otherwise always opens as the prep list
async function route({ quiet = false } = {}) {
  const h = location.hash.slice(1);
  const m = h.match(/^customer\/(\d+)$/);
  try {
    if (h === '') { show('board'); await loadBoard(); }
    else if (h === 'online') { location.hash = ''; }                       // online orders now live on the Prep board
    else if (h === 'connections') { show('connections'); await loadConnections(); }
    else if (h === 'totals-sales') { setTab('sales'); stayInSales = true; location.hash = 'totals'; }
    else if (m || h === 'customers') {
      show('customers');
      await loadCustomers();
      if (m) await loadCustomer(m[1], { quiet }); else clearCustomer();
    } else if (h === 'orders') { show('orders'); await loadOrders(); }
    else if (h === 'totals') { if (!quiet && !stayInSales) { if (tPrefs.tab === 'sales') setTab('day'); if (tPrefs.tab === 'day') cuttingDay(); }; stayInSales = false; show('totals'); await loadTotals(); }
    else if (h === 'slots' || h === 'daycards') {
      // Same day picker; "Pickup slots" shows the slot overview, "Order cards" shows the day's prep-board cards by slot.
      const cards = h === 'daycards';
      show('slots', h);
      $('#view-slots').classList.toggle('cards-mode', cards);
      $('#sl-heading').textContent = cards ? 'Order cards' : 'Pickup slots';
      await loadSlots();
    }
    else if (h === 'counter') { show('counter'); await loadCounter(); }
    else if (h.startsWith('new')) { show('new'); if (!quiet) startNewOrder(new URLSearchParams(h.split('?')[1]).get('customer')); }
    else if (h === 'import') { show('import'); }
    else { location.hash = ''; }
    showLoadError('');
  } catch (err) {
    if (err instanceof AuthError) return;
    console.error(err);
    showLoadError(err.message);
  }
}
// Never leave a screen silently blank: say what went wrong and the usual fix.
function showLoadError(msg) {
  let box = $('#load-error');
  if (!box) {
    box = document.createElement('div');
    box.id = 'load-error';
    box.className = 'error load-error';
    $('#app').prepend(box);
  }
  box.classList.toggle('hidden', !msg);
  if (msg) {
    box.innerHTML = `<b>This screen couldn't load</b> (${esc(msg)}).
      If you just updated the program, it needs a restart: Start menu → <b>Stop Butcher Shop Orders</b>
      (or close the black window), then open it again.`;
  }
}
window.addEventListener('hashchange', () => route());
$('#refresh').addEventListener('click', () => route({ quiet: true }));

// ================= Customers =================
let customers = [];
let selectedId = null;
let searchTimer;

async function loadCustomers() {
  const q = $('#search').value.trim();
  customers = await api(`/api/admin/customers?q=${encodeURIComponent(q)}`);
  $('#customers-empty').classList.toggle('hidden', customers.length > 0 || q !== '');
  $('#customer-count').textContent = q
    ? `${customers.length} match${customers.length === 1 ? '' : 'es'} for "${q}"`
    : `${customers.length} customer${customers.length === 1 ? '' : 's'}`;
  $('#customer-list').innerHTML = customers.map((c) => `
    <li><a href="#customer/${c.id}" class="${String(c.id) === String(selectedId) ? 'selected' : ''}">
      <span class="c-name">${esc(fmtName(c.name))}${c.open_orders ? ` <span class="badge new">${c.open_orders} open</span>` : ''}</span>
      <span class="c-meta">${esc(c.phone ? fmtPhone(c.phone) : c.email || '')}</span>
      <span class="c-meta">${c.order_count} order${c.order_count === 1 ? '' : 's'} · last ${when(c.last_order_at)}</span>
    </a></li>`).join('') || (q ? `<li class="cl-none"><b>No customer matches "${esc(q)}"</b><span class="muted">Try part of the name, the phone number or an item they ordered.</span></li>` : '');
}
$('#search').addEventListener('input', () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadCustomers().catch(() => {}), 200);
});

function clearCustomer() {
  selectedId = null;
  $('#customer-detail').classList.add('hidden');
  $('#customer-placeholder').classList.remove('hidden');
  $('#view-customers').classList.remove('has-selection');
  document.querySelectorAll('#customer-list a.selected').forEach((a) => a.classList.remove('selected'));
}

function statusSelect(order) {
  return `<select class="status" data-order="${order.id}" aria-label="Status for order ${order.id}">
    ${Object.entries(STATUSES).map(([k, v]) => `<option value="${k}" ${k === order.status ? 'selected' : ''}>${v}</option>`).join('')}
  </select>`;
}

function renderOrder(o) {
  const meta = [
    orderRefTxt(o),
    `Ordered ${when(o.created_at)}`,
    o.pickup_date ? `${o.fulfillment === 'delivery' ? 'Delivery' : 'Pickup'} ${day(o.pickup_date)}${o.pickup_time ? ` ${clock(o.pickup_time)}` : ''}` : (o.fulfillment === 'delivery' ? 'Delivery' : ''),
    SOURCES[o.source] || '',
  ].filter(Boolean).join(' · ');
  return `
  <div class="order" id="order-${o.id}">
    <div class="order-head">
      <div class="order-title">${num(o)}<div>${badge(o.status)} ${paid(o)}<div class="muted">${meta}</div></div></div>
      <div class="order-actions">${statusSelect(o)}<button type="button" class="secondary small" data-print="${o.id}">${ICON.print}Ticket</button></div>
    </div>
    ${o.delivery_address ? `<p class="notes"><b class="muted">Deliver to:</b> ${esc(o.delivery_address)}</p>` : ''}
    ${o.notes ? `<p class="notes"><b class="muted">Notes:</b> ${esc(o.notes)}</p>` : ''}
    <table class="stack items">
      <thead><tr><th>Item</th><th class="num">Qty</th><th class="num">Price</th><th>Cut instructions</th><th class="num">Total</th></tr></thead>
      <tbody>
        ${o.items.map((it) => `<tr>
          <td class="primary">${esc(it.product_name)}</td>
          <td data-label="Qty" class="num">${qty(it)}${it.actual_quantity != null ? `<div class="w-actual">${ICON.scale}${it.actual_quantity}${it.unit === 'lb' ? ' lb' : ''}</div>` : ''}</td>
          <td data-label="Price" class="num">${money(it.unit_price_cents)}${it.unit === 'lb' ? '/lb' : ''}</td>
          <td data-label="Cut" class="${it.cut_instructions || it.options?.length ? 'cut-cell' : 'hide-mobile'}">${cutOrOptions(it) || '<span class="muted">—</span>'}</td>
          <td data-label="Total" class="num">${money(it.line_total_cents)}${it.actual_line_total_cents != null && it.actual_line_total_cents !== it.line_total_cents ? `<div class="w-actual">${ICON.scale}${money(it.actual_line_total_cents)}</div>` : ''}</td>
        </tr>`).join('')}
      </tbody>
    </table>
    <div class="order-total"><span>Order total</span><b>${money(orderTotal(o))}</b></div>
    ${weighBar(o, { detail: true })}
    <div class="order-foot">
      ${o.order_ref ? `<details class="o-ref"><summary>Payment reference</summary><code>${esc(o.order_ref)}</code></details>` : '<span></span>'}
      <button type="button" class="link danger small" data-delete="${o.id}">Delete order</button>
    </div>
  </div>`;
}

// ---- One click to an order: it opens in a pop-up right where you are (any order link). ----
let dialogOrderId = null;
function renderOrderDialog(o) {
  $('#od-name').textContent = fmtName(o.customer_name || '');
  $('#od-phone').innerHTML = o.customer_phone ? `<a href="tel:${esc(o.customer_phone)}">${esc(fmtPhone(o.customer_phone))}</a>` : '';
  $('#od-customer').href = `#customer/${o.customer_id}`;
  $('#od-body').innerHTML = renderOrder(o);
}
async function openOrder(id) {
  dialogOrderId = Number(id);
  const o = await api(`/api/admin/orders/${id}`);
  renderOrderDialog(o);
  if (!$('#order-dialog').open) $('#order-dialog').showModal();
}
const closeOrder = () => { if ($('#order-dialog').open) $('#order-dialog').close(); dialogOrderId = null; };
$('#od-close').addEventListener('click', closeOrder);
$('#od-customer').addEventListener('click', closeOrder);
$('#order-dialog').addEventListener('close', () => { dialogOrderId = null; });
$('#order-dialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) closeOrder(); });   // click outside
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-open-order], [data-focus-order]');
  if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;   // Ctrl-click still opens the customer's page
  e.preventDefault();
  document.querySelectorAll('details.orders-pop[open]').forEach((d) => { d.open = false; });
  openOrder(a.dataset.openOrder || a.dataset.focusOrder).catch((err) => { if (!(err instanceof AuthError)) uiAlert(`Could not open the order: ${err.message}`); });
});
// Keep the pop-up current when the order changes (status, payment, weights, live updates).
async function refreshOrderDialog(o) {
  if (!dialogOrderId || !$('#order-dialog').open) return;
  if (o && o.id === dialogOrderId) { renderOrderDialog(o); return; }
  if (!o) renderOrderDialog(await api(`/api/admin/orders/${dialogOrderId}`));
}

let focusOrder = null;   // set when a "1 order" link is clicked; the customer page scrolls to it
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-focus-order]');
  if (a) focusOrder = Number(a.dataset.focusOrder);
  // close any open order list when clicking elsewhere
  document.querySelectorAll('details.orders-pop[open]').forEach((d) => { if (!d.contains(e.target) || a) d.open = false; });
});

// An "N orders" list opens over the page, under its link, or above it when there's no room below,
// so it's never hidden inside the box it sits in.
function placePop(d) {
  const pop = d.querySelector('.pop');
  pop.classList.remove('placed');
  const s = d.querySelector('summary').getBoundingClientRect();
  const w = pop.offsetWidth, h = pop.offsetHeight, vw = window.innerWidth, vh = window.innerHeight;
  let y = s.bottom + 4;
  if (y + h > vh - 8) y = s.top - 4 - h;
  pop.style.top = `${Math.max(8, Math.min(y, vh - h - 8))}px`;
  pop.style.left = `${Math.max(8, Math.min(s.right - w, vw - w - 8))}px`;
  pop.classList.add('placed');
}
document.addEventListener('toggle', (e) => {
  if (e.target instanceof Element && e.target.matches('details.orders-pop') && e.target.open) placePop(e.target);
}, true);
// It stays where it opened, so close it when the page scrolls or the window changes size.
const closePops = (e) => {
  if (e?.target instanceof Element && e.target.closest('.pop')) return;
  document.querySelectorAll('details.orders-pop[open]').forEach((d) => { d.open = false; });
};
window.addEventListener('scroll', closePops, true);
window.addEventListener('resize', closePops);

async function loadCustomer(id, { quiet = false } = {}) {
  selectedId = id;
  $('#view-customers').classList.add('has-selection');
  $('#customer-placeholder').classList.add('hidden');
  $('#customer-detail').classList.remove('hidden');
  document.querySelectorAll('#customer-list a').forEach((a) => a.classList.toggle('selected', a.getAttribute('href') === `#customer/${id}`));
  if (!quiet) { $('#customer-head').innerHTML = '<p class="muted">Loading…</p>'; $('#customer-orders').innerHTML = ''; }

  let c;
  try { c = await api(`/api/admin/customers/${id}`); }
  catch (err) { if (!(err instanceof AuthError)) $('#customer-head').textContent = err.message; return; }
  const live = c.orders.filter((o) => o.status !== 'cancelled');
  const spent = live.reduce((s, o) => s + (o.weigh ? o.weigh.actual_cents : o.total_cents), 0);
  const received = live.reduce((s, o) => s + (o.weigh?.received_cents || 0), 0);
  const owes = live.reduce((s, o) => s + Math.max(0, o.weigh?.outstanding_cents || 0), 0);
  const refundDue = live.reduce((s, o) => s + Math.max(0, -(o.weigh?.outstanding_cents || 0)), 0);
  const open = c.orders.filter((o) => ['new', 'preparing', 'ready'].includes(o.status)).length;
  $('#customer-head').innerHTML = `
    <h2>${esc(fmtName(c.name))}</h2>
    <div class="contact">
      ${c.phone ? `<a href="tel:${esc(c.phone)}">${ICON.phone}${esc(fmtPhone(c.phone))}</a>` : ''}
      ${c.email ? `<a href="mailto:${esc(c.email)}">${ICON.mail}${esc(c.email)}</a>` : ''}
      ${!c.phone && !c.email ? '<span class="muted">No phone or email on file</span>' : ''}
    </div>
    <div class="stats">
      <div class="stat"><div class="v">${c.orders.length}</div><div class="l">Orders</div></div>
      <div class="stat"><div class="v">${open}</div><div class="l">Open</div></div>
      <div class="stat"><div class="v">${money(spent)}</div><div class="l">Total spent</div></div>
      <div class="stat"><div class="v">${money(received)}</div><div class="l">Paid so far</div></div>
      ${owes ? `<div class="stat stat-owe"><div class="v">${money(owes)}</div><div class="l">Still to pay</div></div>` : ''}
      ${refundDue ? `<div class="stat stat-refund"><div class="v">${money(refundDue)}</div><div class="l">Refund due</div></div>` : ''}
      <div class="stat"><div class="v">${when(c.orders.map((o) => o.created_at).sort()[0] || c.created_at)}</div><div class="l">Customer since</div></div>
    </div>`;
  $('#customer-orders').innerHTML = c.orders.length ? c.orders.map(renderOrder).join('') : '<p class="muted">No orders.</p>';
  if (focusOrder) {
    const el = document.getElementById(`order-${focusOrder}`);
    focusOrder = null;
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.classList.add('flash'); setTimeout(() => el.classList.remove('flash'), 2500); }
  }
}

$('#back').addEventListener('click', () => { location.hash = 'customers'; });
$('#add-for-customer').addEventListener('click', () => { location.hash = `new?customer=${selectedId}`; });

// Status changes and deletes (customer page and all-orders list)
document.addEventListener('change', async (e) => {
  if (!e.target.matches('select.status')) return;
  const sel = e.target;
  sel.disabled = true;
  try {
    const o = await api(`/api/admin/orders/${sel.dataset.order}`, jsonOpts('PATCH', { status: sel.value }));
    const b = sel.closest('.order, tr, .ticket')?.querySelector('.badge');
    if (b) b.outerHTML = badge(o.status);
    refreshCounts();
    refreshOrderDialog(o).catch(() => {});
    if (location.hash === '#orders') loadOrders().catch(() => {});
    if (location.hash === '#slots' || location.hash === '#daycards') loadSlots().catch(() => {});
    if (location.hash === '' ) loadBoard().catch(() => {});
  } catch (err) { if (!(err instanceof AuthError)) uiAlert(`Could not update: ${err.message}`); }
  finally { sel.disabled = false; }
});
document.addEventListener('click', async (e) => {
  const btn = e.target.closest('[data-delete]');
  if (!btn) return;
  if (!(await uiConfirm('The order and everything on it is removed for good. This can\'t be undone.', { title: `Delete order #${btn.dataset.delete}?`, ok: 'Delete order', cancel: 'Keep it', tone: 'danger' }))) return;
  try {
    await api(`/api/admin/orders/${btn.dataset.delete}`, { method: 'DELETE' });
    closeOrder();
    route({ quiet: true });
  } catch (err) { if (!(err instanceof AuthError)) uiAlert(`Could not delete: ${err.message}`); }
});

// ================= Orders: organize by customer / item / pickup day / order =================
const prefs = (() => { try { return JSON.parse(localStorage.getItem('orders-view') || '{}'); } catch { return {}; } })();
const savePrefs = () => { try { localStorage.setItem('orders-view', JSON.stringify(prefs)); } catch { /* ignore */ } };
prefs.group ||= 'customer';
$('#f-show').innerHTML += Object.entries(STATUSES).map(([k, v]) => `<option value="${k}">Only: ${v}</option>`).join('');
for (const [id, key] of [['#f-show', 'show'], ['#f-when', 'when'], ['#f-source', 'source']]) {
  if (prefs[key] && [...$(id).options].some((o) => o.value === prefs[key])) $(id).value = prefs[key];
}
let browseOrders = [];

function setGroup(g) {
  prefs.group = g; savePrefs();
  document.querySelectorAll('#group-by [data-group]').forEach((b) => {
    b.classList.toggle('active', b.dataset.group === g);
    b.setAttribute('aria-checked', b.dataset.group === g);
  });
}
setGroup(prefs.group);
$('#group-by').addEventListener('click', (e) => {
  const b = e.target.closest('[data-group]');
  if (b) { setGroup(b.dataset.group); renderBrowse(); }
});

function browseParams() {
  const p = new URLSearchParams({ show: $('#f-show').value, q: $('#order-search').value.trim() });
  if ($('#f-source').value) p.set('source', $('#f-source').value);
  const t = todayISO();
  const plus = (n) => new Date(Date.parse(t + 'T12:00') + n * 864e5).toISOString().slice(0, 10);
  switch ($('#f-when').value) {
    case 'overdue': p.set('to', plus(-1)); break;
    case 'today': p.set('from', t); p.set('to', t); break;
    case 'tomorrow': p.set('from', plus(1)); p.set('to', plus(1)); break;
    case 'week': p.set('from', t); p.set('to', plus(6)); break;
    case 'nodate': p.set('nodate', '1'); break;
    default:
  }
  return p;
}

async function loadOrders() {
  browseOrders = await api(`/api/admin/orders/browse?${browseParams()}`);
  renderBrowse();
}
for (const [id, key] of [['#f-show', 'show'], ['#f-when', 'when'], ['#f-source', 'source']]) {
  $(id).addEventListener('change', () => { prefs[key] = $(id).value; savePrefs(); loadOrders().catch(() => {}); });
}
let orderSearchTimer;
$('#order-search').addEventListener('input', () => {
  clearTimeout(orderSearchTimer);
  orderSearchTimer = setTimeout(() => loadOrders().catch(() => {}), 200);
});

// Total amount of an item across orders, e.g. "48.5 lb + 2"
function totalQty(lines) {
  const sum = { lb: 0, each: 0 };
  for (const l of lines) sum[l.unit === 'lb' ? 'lb' : 'each'] += l.quantity;
  const r = (n) => Math.round(n * 100) / 100;
  return [sum.lb ? `${r(sum.lb)} lb` : '', sum.each ? `${r(sum.each)}${sum.lb ? ' each' : ''}` : ''].filter(Boolean).join(' + ');
}
const statusCell = (o, print) => (print ? (STATUSES[o.status] || o.status) : statusSelect(o));
const dueCell = (o) => { const d = due(o); return `<span class="due-txt ${d.cls}">${esc(d.text)}</span>`; };
const custLink = (o, print) => (print ? esc(fmtName(o.customer_name)) : `<a href="#customer/${o.customer_id}">${esc(fmtName(o.customer_name))}</a>`);
const itemsInline = (o) => o.items.map((it) =>
  `<span class="iline${it.packed ? ' packed' : ''}"><b>${esc(qty(it))}</b> ${esc(it.product_name)}${it.options?.length ? ` ${optionChips(it)}` : it.cut_instructions ? ` <span class="cut-inline">✂ ${esc(it.cut_instructions)}</span>` : ''}</span>`).join('');

function groupHtml(title, sub, body, cls = '') {
  return `<section class="group ${cls}"><header class="group-head"><div class="g-title">${title}</div><div class="g-sub">${sub}</div></header>${body}</section>`;
}

function renderByCustomer(orders, print) {
  const groups = new Map();
  for (const o of orders) {
    if (!groups.has(o.customer_id)) groups.set(o.customer_id, []);
    groups.get(o.customer_id).push(o);
  }
  return [...groups.values()]
    .sort((a, b) => a[0].customer_name.localeCompare(b[0].customer_name, undefined, { sensitivity: 'base' }))
    .map((list) => {
      const c = list[0];
      const total = list.reduce((s, o) => s + orderTotal(o), 0);
      return groupHtml(
        `${custLink(c, print)}${c.customer_phone ? ` <span class="muted">${esc(fmtPhone(c.customer_phone))}</span>` : ''}`,
        `${list.length} order${list.length === 1 ? '' : 's'} · ${money(total)}`,
        `<table class="stack gtable"><tbody>${list.map((o) => `<tr>
          <td class="primary w-num">${num(o)}</td>
          <td data-label="Items" class="items-col">${itemsInline(o)}${o.notes ? `<div class="g-note">${ICON.note}${esc(o.notes)}</div>` : ''}</td>
          <td data-label="Pickup" class="w-due">${dueCell(o)} ${paid(o)}</td>
          <td data-label="Total" class="num w-money">${money(orderTotal(o))}</td>
          <td data-label="Status" class="w-status">${statusCell(o, print)}</td></tr>`).join('')}</tbody></table>`);
    }).join('');
}

function renderByItem(orders, print) {
  const q = $('#order-search').value.trim().toLowerCase();
  const groups = new Map();
  for (const o of orders) {
    for (const it of o.items) {
      const key = it.product_name.trim().toLowerCase();
      if (!groups.has(key)) groups.set(key, { name: it.product_name.trim(), lines: [] });
      groups.get(key).lines.push({ ...it, order: o });
    }
  }
  let list = [...groups.values()];
  // Searching for an item ("brisket") shows just that item, not everything else on those orders.
  if (q && list.some((g) => g.name.toLowerCase().includes(q))) list = list.filter((g) => g.name.toLowerCase().includes(q));
  return list
    .sort((a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }))
    .map((g) => {
      const packed = g.lines.filter((l) => l.packed).length;
      return groupHtml(
        `${esc(g.name)} <span class="g-total">${esc(totalQty(g.lines))}</span>`,
        `${g.lines.length} order${g.lines.length === 1 ? '' : 's'}${packed ? ` · ${packed} packed` : ''}`,
        `<table class="stack gtable"><tbody>${g.lines.map((l) => `<tr class="${l.packed ? 'packed' : ''}">
          <td class="primary w-num">${print ? '<span class="pbox">☐</span>' : `<input type="checkbox" data-item="${l.id}" ${l.packed ? 'checked' : ''} aria-label="Packed">`} ${num(l.order)}</td>
          <td data-label="Qty" class="w-qty"><b>${esc(qty(l))}</b></td>
          <td data-label="Customer" class="w-cust">${custLink(l.order, print)}</td>
          <td data-label="Cut" class="items-col">${l.cut_instructions ? `<span class="cut-inline">✂ ${esc(l.cut_instructions)}</span>` : '<span class="muted">—</span>'}</td>
          <td data-label="Pickup" class="w-due">${dueCell(l.order)}</td>
          <td data-label="Status" class="w-status">${print ? STATUSES[l.order.status] : badge(l.order.status)}</td></tr>`).join('')}</tbody></table>`);
    }).join('');
}

function dayKey(o) {
  if (!o.pickup_date) return { key: 'zzzz', label: 'No pickup date' };
  const t = todayISO();
  if (o.pickup_date < t && ['new', 'preparing', 'ready'].includes(o.status)) return { key: '0000', label: 'Overdue', cls: 'late' };
  const d = due({ ...o, pickup_time: null });
  const label = new Date(o.pickup_date + 'T00:00').toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
  const prefix = o.pickup_date === t ? 'Today · ' : d.text.includes('Tomorrow') ? 'Tomorrow · ' : '';
  return { key: o.pickup_date, label: prefix + label, cls: o.pickup_date === t ? 'today' : '' };
}

// Sort a day's orders by pickup time and put a heading row before each half-hour slot.
function withSlotRows(list, skip) {
  const sorted = [...list].sort((a, b) => (a.pickup_time || '99') .localeCompare(b.pickup_time || '99') || a.id - b.id);
  if (skip) return sorted;
  const out = [];
  let current;
  for (const o of sorted) {
    const s = slotStart(o.pickup_time) || 'none';
    if (s !== current) {
      current = s;
      const range = s !== 'none' && slotRange(s) ? ` · ${slotRange(s)}` : '';
      out.push({ slotRow: true, label: slotLabel(s === 'none' ? null : s) + range, count: sorted.filter((x) => (slotStart(x.pickup_time) || 'none') === s).length });
    }
    out.push(o);
  }
  return out;
}

function renderByDay(orders, print) {
  const groups = new Map();
  for (const o of orders) {
    const k = dayKey(o);
    if (!groups.has(k.key)) groups.set(k.key, { ...k, list: [] });
    groups.get(k.key).list.push(o);
  }
  return [...groups.values()].sort((a, b) => a.key.localeCompare(b.key)).map((g) => groupHtml(
    `<span class="${g.cls || ''}">${esc(g.label)}</span>`,
    `${g.list.length} order${g.list.length === 1 ? '' : 's'}`,
    `<table class="stack gtable"><tbody>${withSlotRows(g.list, g.key === '0000').map((o) => o.slotRow ? `<tr class="slot-row"><td colspan="6">${ICON.clock}${esc(o.label)} <span class="muted">· ${o.count} order${o.count === 1 ? '' : 's'}</span></td></tr>` : `<tr>
      <td class="primary w-num">${num(o)}</td>
      <td data-label="Time" class="w-time">${o.pickup_time ? clock(o.pickup_time) : '<span class="muted">—</span>'}${g.key === '0000' ? `<div class="muted">${new Date(o.pickup_date + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })}</div>` : ''}</td>
      <td data-label="Customer" class="w-cust">${custLink(o, print)}${o.customer_phone ? `<div class="muted">${esc(fmtPhone(o.customer_phone))}</div>` : ''}</td>
      <td data-label="Items" class="items-col">${itemsInline(o)}</td>
      <td data-label="Total" class="num w-money">${money(orderTotal(o))} ${paid(o)}</td>
      <td data-label="Status" class="w-status">${statusCell(o, print)}</td></tr>`).join('')}</tbody></table>`, g.cls)).join('');
}

function renderByOrder(orders, print) {
  const sorted = [...orders].sort((a, b) => b.id - a.id);
  return `<table class="stack gtable flat">
    <thead><tr><th>#</th><th>Customer</th><th>Items</th><th>Pickup</th><th class="num">Total</th><th>Status</th></tr></thead>
    <tbody>${sorted.map((o) => `<tr>
      <td class="primary w-num">${num(o)}<span class="mobile-only"> · ${custLink(o, print)}</span></td>
      <td data-label="Customer" class="w-cust hide-mobile">${custLink(o, print)}<div class="muted">${esc(o.customer_phone ? fmtPhone(o.customer_phone) : o.customer_email || '')}</div></td>
      <td data-label="Items" class="items-col">${itemsInline(o)}</td>
      <td data-label="Pickup" class="w-due">${dueCell(o)}</td>
      <td data-label="Total" class="num w-money">${money(orderTotal(o))} ${paid(o)}</td>
      <td data-label="Status" class="w-status">${statusCell(o, print)}</td></tr>`).join('')}</tbody></table>`;
}

const RENDER = { customer: renderByCustomer, item: renderByItem, day: renderByDay, order: renderByOrder };

function filtersText() {
  const parts = [$('#f-show').selectedOptions[0].text, $('#f-when').selectedOptions[0].text];
  if ($('#f-source').value) parts.push($('#f-source').selectedOptions[0].text);
  if ($('#order-search').value.trim()) parts.push(`matching "${$('#order-search').value.trim()}"`);
  return parts.join(' · ');
}

function renderBrowse() {
  const list = browseOrders;
  const total = list.reduce((s, o) => s + orderTotal(o), 0);
  const customers = new Set(list.map((o) => o.customer_id)).size;
  $('#orders-summary').textContent = list.length
    ? `${list.length} order${list.length === 1 ? '' : 's'} · ${customers} customer${customers === 1 ? '' : 's'} · ${money(total)} — ${filtersText()}`
    : '';
  $('#orders-empty').classList.toggle('hidden', list.length > 0);
  $('#orders-out').className = `browse by-${prefs.group}`;
  $('#orders-out').innerHTML = list.length ? RENDER[prefs.group](list, false) : '';
}

$('#print-list').addEventListener('click', () => {
  const names = { customer: 'by customer', item: 'by item (cut list)', day: 'by pickup day', order: 'by order number' };
  $('#print-area').innerHTML = `
    <div class="pl">
      <h1>Orders ${names[prefs.group]}</h1>
      <p class="pl-meta">${esc(filtersText())} · ${browseOrders.length} orders · printed ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
      <div class="browse by-${prefs.group}">${RENDER[prefs.group](browseOrders, true)}</div>
    </div>`;
  window.print();
});

// ================= Pickup slots =================
$('#sl-date').value = todayISO();
const shiftDay = (iso, n) => new Date(Date.parse(iso + 'T12:00:00') + n * 864e5).toISOString().slice(0, 10);

let slotOrders = [];   // this day's orders as prep-board cards, under the slot overview
async function loadSlots() {
  const date = $('#sl-date').value || todayISO();
  loadSlotDays(date).catch(() => {});
  const [d, cards] = await Promise.all([api(`/api/admin/slots?date=${date}`),
    api(`/api/admin/orders/browse?show=all&from=${date}&to=${date}`).catch(() => [])]);
  slotOrders = cards.filter((o) => o.status !== 'cancelled');
  renderSlotCards();
  const t = todayISO();
  const rel = date === t ? 'Today · ' : date === shiftDay(t, 1) ? 'Tomorrow · ' : '';
  $('#sl-title').textContent = `${rel}${new Date(date + 'T00:00').toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' })}`
    + (d.closed ? ' · Closed' : d.close && d.close !== pickupHours.close ? ` · open until ${clock(d.close)}` : '');
  const used = d.slots.filter((s) => s.count);
  const busiest = used.reduce((m, s) => (s.count > (m?.count || 0) ? s : m), null);
  $('#sl-stats').innerHTML = `
    <div class="stat"><div class="v">${d.total}</div><div class="l">Orders this day</div></div>
    <div class="stat"><div class="v">${d.slots.filter((s) => s.full).length}</div><div class="l">Full slots</div></div>
    <div class="stat"><div class="v">${d.max || '∞'}</div><div class="l">Max per slot (online)</div></div>
    ${busiest ? `<div class="stat"><div class="v">${clock(busiest.start)}</div><div class="l">Busiest slot (${busiest.count})</div></div>` : ''}`;
  const emptyDay = !d.total && !d.closed && !d.no_time.length;
  $('#view-slots').classList.toggle('empty-day', emptyDay);
  const slotsHtml = (d.closed ? `<div class="slot-closed">${ICON.lock}Closed on ${esc(d.day)}s. Customers can't book pickups this day.${d.total ? ' Orders staff booked anyway are shown below.' : ''}</div>` : '') + d.slots.map((s) => {
    const pct = s.max ? Math.min(100, Math.round((s.count / s.max) * 100)) : 0;
    const level = s.full ? 'full' : pct >= 70 ? 'busy' : s.count ? 'some' : 'empty';
    return `<div class="slot-card ${level}">
      <div class="slot-head"><b>${clock(s.start)} – ${clock(s.end)}${s.numbers ? ` <span class="slot-range">#${s.numbers.first}–${s.numbers.last}${s.full ? ' <span class="slot-fullpill">Full</span>' : ''}</span>` : s.full ? ' <span class="slot-fullpill">Full</span>' : ''}</b>
        <span class="slot-count">${s.count}${s.max ? ` / ${s.max}` : ''}</span></div>
      ${s.max ? `<div class="slot-bar"><span style="width:${pct}%"></span></div>` : ''}
      ${s.orders.length ? `<ul class="slot-orders">${s.orders.map((o) => `<li class="${o.status === 'picked_up' ? 'sl-done' : ''}"><span class="sl-who"><a href="#customer/${o.customer_id}" data-open-order="${o.id}">${num(o)} ${esc(fmtName(o.customer_name))}</a>
        <span class="sl-meta"><span class="muted">${o.item_count} item${o.item_count === 1 ? '' : 's'}</span>${paid(slotOrders.find((x) => x.id === o.id) || o)}</span></span>${pickupBtn(o)}</li>`).join('')}</ul>`
        : '<p class="muted slot-free">No orders</p>'}
    </div>`;
  }).join('');
  // A day with no orders: one friendly line instead of a wall of empty slots (they're still there to look at).
  const first = d.slots[0], last = d.slots[d.slots.length - 1];
  $('#sl-grid').innerHTML = emptyDay
    ? `<div class="empty-state"><span class="es-ic">${ICON.calendar}</span><b>No pickups booked ${rel ? rel.replace(' · ', '').toLowerCase() : `on ${new Date(date + 'T00:00').toLocaleDateString([], { weekday: 'long' })}`} yet</b>
        <p class="muted">${first ? `All ${d.slots.length} half-hour slots from ${clock(first.start)} to ${clock(last.end)} are open${d.max ? `, up to ${d.max} online orders each` : ''}.` : ''}</p>
        ${d.slots.length ? '<details class="es-more"><summary>Show the slots</summary><div class="slot-grid">' + slotsHtml + '</div></details>' : ''}</div>`
    : slotsHtml;
  // Orders with a day but no time: deliveries (they go out in their window), then pickups with no time set.
  const noTimeGroup = (title, list) => (list.length ? `<section class="group"><header class="group-head"><div class="g-title">${title}</div>
    <div class="g-sub">${list.length} order${list.length === 1 ? '' : 's'}</div></header>
    <ul class="slot-orders" style="padding:10px 14px">${list.map((o) => `<li class="${o.status === 'picked_up' ? 'sl-done' : ''}"><span class="sl-who"><a href="#customer/${o.customer_id}" data-open-order="${o.id}">${num(o)} ${esc(fmtName(o.customer_name))}</a></span>${pickupBtn(o)}</li>`).join('')}</ul></section>` : '');
  $('#sl-notime').innerHTML = noTimeGroup(`${ICON.truck}Deliveries`, d.no_time.filter((o) => o.fulfillment === 'delivery'))
    + noTimeGroup('No pickup time set', d.no_time.filter((o) => o.fulfillment !== 'delivery'));
}

// The status tag is the button: click it (New / Preparing / Ready) when the customer picks up.
// Picked-up orders turn grey-green with a "✓ Picked up" tag and an Undo. Money is checked like at the counter.
function pickupBtn(o) {
  if (o.status === 'cancelled') return ` ${badge('cancelled')}`;
  if (o.status === 'picked_up') return ` <span class="sl-end"><span class="badge picked_up sl-picked">✓ Picked up</span><button type="button" class="link small sl-undo" data-sl-pickup="${o.id}" data-undo="1">Undo</button></span>`;
  return ` <span class="sl-end"><button type="button" class="badge ${o.status} sl-status" data-sl-pickup="${o.id}" title="Click when the customer picks it up">${STATUSES[o.status] || o.status}</button></span>`;
}
$('#view-slots').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-sl-pickup]');
  if (!b) return;
  const id = Number(b.dataset.slPickup);
  if (b.dataset.undo) {
    b.disabled = true;
    try { await api(`/api/admin/orders/${id}`, jsonOpts('PATCH', { status: 'ready' })); }
    catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); }
    await loadSlots().catch(() => {}); refreshCounts(); return;
  }
  b.disabled = true;
  try {
    const o = await api(`/api/admin/orders/${id}`);
    const w = o.weigh || {};
    const st = w.pending_link ? 'link' : w.pay_state;
    const who = `#${pickupNo(o)} ${fmtName(o.customer_name)}`;
    let collect = false;
    if (o.charge_error || ['refund_due', 'link', 'on_hold'].includes(st) || (st === 'owes' && w.paid_online)) {
      const why = o.charge_error ? `the card charge failed (${o.charge_error})`
        : st === 'on_hold' ? 'the card is only on hold. Enter the scale prices and mark it Ready to charge the card'
        : st === 'refund_due' ? 'a refund is owed to the customer'
        : st === 'link' ? 'a payment link is still waiting to be paid'
        : 'more is owed on the card';
      await uiAlert(`Can't hand it over yet: ${why}. Settle it in the order first.`, { title: who, ok: 'Open the order' });
      b.disabled = false; openOrder(id); return;
    }
    const unweighed = w.items_to_weigh && !w.all_weighed ? w.items_to_weigh - w.items_weighed : 0;
    if (w.outstanding_cents > 0) {
      if (!(await uiConfirm(`${unweighed ? `${unweighed} item${unweighed === 1 ? '' : 's'} still without a scale price, so this is an estimate.\n\n` : ''}Collect the money, then hand the order over.`, { title: `${who} owes ${money(w.outstanding_cents)}`, ok: `Collected ${money(w.outstanding_cents)} · picked up`, tone: 'money' }))) { b.disabled = false; return; }
      collect = true;
    } else if (!(await uiConfirm('Paid in full. Hand the order over and mark it picked up.', { title: who, ok: 'Picked up' }))) { b.disabled = false; return; }
    if (collect) await api(`/api/admin/orders/${id}/settle`, jsonOpts('POST', { action: 'collected' }));
    const res = await api(`/api/admin/orders/${id}`, jsonOpts('PATCH', { status: 'picked_up' }));
    if (res.charge_error) uiAlert(res.charge_error, { title: `${who}: the card charge didn't go through` });
  } catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); }
  await loadSlots().catch(() => {}); refreshCounts();
});
for (const [id, fn] of [['#sl-prev', () => shiftDay($('#sl-date').value || todayISO(), -1)], ['#sl-next', () => shiftDay($('#sl-date').value || todayISO(), 1)],
  ['#sl-today', () => todayISO()], ['#sl-tomorrow', () => shiftDay(todayISO(), 1)]]) {
  $(id).addEventListener('click', () => { $('#sl-date').value = fn(); loadSlots().catch(() => {}); });
}
$('#sl-date').addEventListener('change', () => loadSlots().catch(() => {}));

// The same cards as the prep board (tick items, scale price, Start / Ready / Picked up), grouped by time slot.
function renderSlotCards() {
  if (!slotOrders.length) {
    $('#sl-cards').innerHTML = `<div class="empty-state"><span class="es-ic">${ICON.cards}</span><b>No orders for this day yet</b>
      <p class="muted">This day's orders show here as cards, by pickup time.</p></div>`;
    return;
  }
  const groups = new Map();
  for (const o of slotOrders) {
    const k = o.pickup_time ? slotStart(o.pickup_time) : o.fulfillment === 'delivery' ? 'delivery' : '';
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(o);
  }
  const keys = [...groups.keys()].sort((a, b) => (a || '99').localeCompare(b || '99'));
  const done = slotOrders.filter((o) => o.status === 'picked_up').length;
  $('#sl-cards').innerHTML = `<h3 class="slc-title">${slotOrders.length} order${slotOrders.length === 1 ? '' : 's'} <small class="muted">${done ? `${done} picked up` : ''}</small></h3>
    <div class="slc-list">${keys.map((k) => {
      const list = groups.get(k).sort((a, b) => (a.slot_number ?? 1e9) - (b.slot_number ?? 1e9));
      return `<section class="slc-slot"><div class="slot-divider">${k === 'delivery' ? `${ICON.truck}Deliveries` : esc(k ? slotLabel(k) : 'No pickup time')}${k && k !== 'delivery' && slotRange(k) ? ` · ${slotRange(k)}` : ''}
        <span class="muted">· ${list.length} order${list.length === 1 ? '' : 's'}</span></div>
        <div class="slc-grid">${list.map((o) => ticketCard(o)).join('')}</div></section>`;
    }).join('')}</div>`;
}

// Day buttons with order counts (today + the next 6 days), so busy days are easy to find.
async function loadSlotDays(selected) {
  const t = todayISO();
  const days = await api(`/api/admin/slots/days?from=${t}&days=7`);
  $('#sl-days').innerHTML = days.map((d) => {
    const label = d.date === t ? 'Today' : d.date === shiftDay(t, 1) ? 'Tomorrow'
      : new Date(d.date + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    return `<button type="button" class="day-chip ${d.date === selected ? 'active' : ''} ${d.closed ? 'closed' : ''} ${d.count ? 'has' : ''}" data-day="${d.date}">
      <span class="dc-label">${label}</span><span class="dc-count">${d.closed && !d.count ? 'Closed' : `${d.count} order${d.count === 1 ? '' : 's'}`}</span></button>`;
  }).join('');
}
$('#sl-days').addEventListener('click', (e) => {
  const b = e.target.closest('[data-day]');
  if (b) { $('#sl-date').value = b.dataset.day; loadSlots().catch(() => {}); }
});

// ================= Item totals (prep list & sales) =================
const tPrefs = (() => { try { return JSON.parse(localStorage.getItem('totals-view') || '{}'); } catch { return {}; } })();
const saveT = () => { try { localStorage.setItem('totals-view', JSON.stringify(tPrefs)); } catch { /* ignore */ } };
tPrefs.mode ||= 'prep';
tPrefs.source_prep ??= tPrefs.source ?? '';
// Phone orders now live in the program too, so the prep list shows every order unless someone chooses otherwise.
if (!tPrefs.allOrders) { tPrefs.source_prep = ''; tPrefs.allOrders = true; saveT(); }
tPrefs.source_sales ??= '';
delete tPrefs.source;
let prepDay = null;   // a day picked with the day buttons (prep list)
let prepHoliday = null;   // a holiday picked with the holiday buttons (prep list)
let holidays = [];
const RANGES = {
  prep: [['tomorrow', 'Pickup tomorrow'], ['today', 'Pickup today'], ['next2', 'Today + tomorrow'], ['week', 'Next 7 days'], ['custom', 'Pick dates…']],
  sales: [['today', 'Today'], ['yesterday', 'Yesterday'], ['last7', 'Last 7 days'], ['thismonth', 'This month'], ['lastmonth', 'Last month'],
    ['last30', 'Last 30 days'], ['year', 'This year'], ['all', 'All time'], ['custom', 'Pick dates…']],
};
let totalsData = null;

const isoLocal = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const addDays = (n) => isoLocal(new Date(Date.now() + n * 864e5));
function rangeDates(key) {
  const now = new Date();
  switch (key) {
    case 'today': return [addDays(0), addDays(0)];
    case 'tomorrow': return [addDays(1), addDays(1)];
    case 'yesterday': return [addDays(-1), addDays(-1)];
    case 'next2': return [addDays(0), addDays(1)];
    case 'week': return [addDays(0), addDays(6)];
    case 'last7': return [addDays(-6), addDays(0)];
    case 'last30': return [addDays(-29), addDays(0)];
    case 'thismonth': return [isoLocal(new Date(now.getFullYear(), now.getMonth(), 1)), addDays(0)];
    case 'lastmonth': return [isoLocal(new Date(now.getFullYear(), now.getMonth() - 1, 1)), isoLocal(new Date(now.getFullYear(), now.getMonth(), 0))];
    case 'year': return [isoLocal(new Date(now.getFullYear(), 0, 1)), addDays(0)];
    case 'all': return ['', ''];
    default: return [$('#t-from').value, $('#t-to').value];
  }
}

function setMode(mode) {
  tPrefs.mode = mode;
  $('#t-range').innerHTML = RANGES[mode].map(([k, v]) => `<option value="${k}">${v}</option>`).join('');
  const saved = tPrefs[`range_${mode}`];
  $('#t-range').value = RANGES[mode].some(([k]) => k === saved) ? saved : RANGES[mode][0][0];
  $('#t-show').value = tPrefs[`show_${mode}`] || 'all';
  $('#t-source').value = tPrefs[`source_${mode}`] ?? '';
  prepDay = null;
}
// Three tabs, each with only what it needs: 🔪 Prep list (pickup days), 🎄 Holidays, 💵 Sales (by order date).
const TAB_NAMES = { day: 'Prep list', holiday: 'Holidays', sales: 'Sales report' };
function setTab(tab) {
  tPrefs.tab = tab;
  setMode(tab === 'sales' ? 'sales' : 'prep');
  saveT();
  $('#t-heading').textContent = TAB_NAMES[tab];
  document.querySelectorAll('#t-tabs [data-tab]').forEach((b) => {
    b.classList.toggle('active', b.dataset.tab === tab); b.setAttribute('aria-selected', b.dataset.tab === tab);
  });
  $('#t-days').classList.toggle('hidden', tab !== 'day');
  $('#t-holidays').classList.toggle('hidden', tab !== 'holiday');
  $('#t-holdays').classList.toggle('hidden', tab !== 'holiday');
  $('#t-stock').classList.toggle('hidden', tab !== 'holiday');
  $('#t-range').classList.toggle('hidden', tab !== 'sales');
  $('#t-picklists').classList.toggle('hidden', tab !== 'holiday');
  document.querySelector('#t-group [data-group="summary"]').classList.toggle('hidden', tab !== 'holiday');
  document.querySelector('#t-group [data-group="review"]').classList.toggle('hidden', tab !== 'holiday');
  document.querySelector('.t-fslot').classList.toggle('hidden', tab === 'sales');
  setGroupBy(tPrefs[`group_${tab}`] || (tab === 'holiday' ? 'summary' : 'item'));
  updateCustom();
}
// The day the butcher is cutting for: mornings today's pickups, afternoons tomorrow's (until a day is picked).
let dayChosen = false;
function cuttingDay() {
  if (dayChosen) return;
  prepDay = null;
  $('#t-range').value = new Date().getHours() < 13 ? 'today' : 'tomorrow';
}
function updateCustom() {
  const custom = tPrefs.tab !== 'holiday' && $('#t-range').value === 'custom';
  $('#t-custom').classList.toggle('hidden', !custom || !!prepDay);
  if (custom && !$('#t-from').value) {
    const [f, t] = tPrefs.mode === 'prep' ? [addDays(1), addDays(1)] : [addDays(-6), addDays(0)];
    $('#t-from').value = f; $('#t-to').value = t;
  }
}
tPrefs.group ||= 'item';
function setGroupBy(g) {
  if ((g === 'summary' || g === 'review') && tPrefs.tab !== 'holiday') g = 'item';
  tPrefs.group = g; tPrefs[`group_${tPrefs.tab}`] = g; saveT();
  document.querySelectorAll('#t-group [data-group]').forEach((b) => {
    b.classList.toggle('active', b.dataset.group === g); b.setAttribute('aria-checked', b.dataset.group === g);
  });
  $('#t-cut').classList.toggle('hidden', g !== 'cut');
  document.querySelector('.t-fsource').classList.toggle('hidden', g === 'summary');   // the Summary always counts every order
  // The review always looks at every order of the holiday: no filters; and pick lists belong to the prep side.
  $('#t-filters').classList.toggle('hidden', g === 'review');
  $('#t-picklists').classList.toggle('hidden', tPrefs.tab !== 'holiday' || g === 'review');
  $('#view-totals').classList.toggle('review-mode', g === 'review');
  updateFilterCount();
}
// ⚙ Filters: how many are on, so nothing is hidden by surprise.
function updateFilterCount() {
  const n = [tPrefs.tab !== 'sales' && $('#t-slot').value, tPrefs.group !== 'summary' && $('#t-source').value, $('#t-show').value !== 'all']
    .filter(Boolean).length;
  $('#t-fcount').textContent = n ? ` · ${n}` : '';
  $('#t-filters').classList.toggle('on', n > 0);
}
$('#t-group').addEventListener('click', (e) => {
  const b = e.target.closest('[data-group]');
  if (!b) return;
  setGroupBy(b.dataset.group);
  if (b.dataset.group === 'summary' || b.dataset.group === 'review') loadTotals().catch(() => {});
  else if (totalsData) renderTotals();
});
$('#t-cut').addEventListener('change', () => { if (totalsData) renderTotals(); });
$('#t-tabs').addEventListener('click', (e) => {
  const b = e.target.closest('[data-tab]');
  if (!b || b.dataset.tab === tPrefs.tab) return;
  setTab(b.dataset.tab);
  if (b.dataset.tab === 'day') cuttingDay();
  loadTotals().catch(() => {});
});
$('#t-range').addEventListener('change', () => { prepDay = null; tPrefs[`range_${tPrefs.mode}`] = $('#t-range').value; saveT(); updateCustom(); loadTotals().catch(() => {}); });
$('#t-show').addEventListener('change', () => { tPrefs[`show_${tPrefs.mode}`] = $('#t-show').value; saveT(); updateFilterCount(); loadTotals().catch(() => {}); });
$('#t-slot').addEventListener('change', () => { updateFilterCount(); loadTotals().catch(() => {}); });
$('#t-source').addEventListener('change', () => { tPrefs[`source_${tPrefs.mode}`] = $('#t-source').value; saveT(); updateFilterCount(); loadTotals().catch(() => {}); });
document.addEventListener('click', (e) => { const f = $('#t-filters'); if (f.open && !f.contains(e.target)) f.open = false; });
setTab(tPrefs.tab === 'holiday' ? 'holiday' : 'day');
cuttingDay();
// Prep list tab: tap a pickup day; or "Next 7 days"; or "Pick dates…".
$('#t-days').addEventListener('click', (e) => {
  const r = e.target.closest('[data-range]');
  const b = e.target.closest('[data-day]');
  if (!r && !b) return;
  dayChosen = true;
  if (r) { prepDay = null; $('#t-range').value = r.dataset.range; }
  else { prepDay = b.dataset.day; $('#t-range').value = 'custom'; $('#t-from').value = prepDay; $('#t-to').value = prepDay; }
  updateCustom(); loadTotals().catch(() => {});
});
// Holiday buttons: everything due over a whole holiday rush (e.g. Thanksgiving Sun–Wed).
const shortDay = (s) => new Date(s + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
// Holidays tab: which holiday (Easter / Thanksgiving / Christmas…) and which year, then all its days or one of them.
let holDay = null;   // one pickup day of the holiday, or null = all of them
const holKind = (h) => h.name.replace(/\b(19|20)\d{2}\b/g, '').replace(/\s+/g, ' ').trim() || h.name;
const holKindKey = (h) => holKind(h).toLowerCase().replace(/[^a-z]/g, '') || h.key;
const nextHoliday = () => holidays.filter((h) => h.to >= todayISO()).sort((a, b) => a.from.localeCompare(b.from))[0] || holidays.at(-1) || null;
const ordersTxt = (n) => `${n} order${n === 1 ? '' : 's'}`;
function renderHolidays() {
  if (!prepHoliday) prepHoliday = nextHoliday();
  if (!prepHoliday) {
    $('#t-holidays').innerHTML = `<span class="muted">No holidays yet.</span> <button type="button" class="link small" id="hol-edit">${ICON.pencil}Add one</button>`;
    return;
  }
  const kinds = new Map();
  for (const h of holidays) {
    if (!kinds.has(holKindKey(h))) kinds.set(holKindKey(h), { label: holKind(h), list: [] });
    kinds.get(holKindKey(h)).list.push(h);
  }
  const order = [...kinds.entries()].sort((a, b) => a[1].list[0].from.slice(5).localeCompare(b[1].list[0].from.slice(5)));
  const years = kinds.get(holKindKey(prepHoliday)).list.sort((a, b) => a.from.localeCompare(b.from)).slice(-4);
  const h = prepHoliday;
  const tag = nextHoliday()?.key === h.key ? ' <span class="hg-tag">Next</span>' : h.to < todayISO() ? ' <span class="muted">· done</span>' : '';
  $('#t-holidays').innerHTML = `
    <div class="seg" role="radiogroup" aria-label="Holiday">${order.map(([k, v]) => `<button type="button" role="radio" data-hkind="${esc(k)}"
      class="${k === holKindKey(h) ? 'active' : ''}" aria-checked="${k === holKindKey(h)}">${esc(v.label)}</button>`).join('')}</div>
    <div class="seg seg-sm" role="radiogroup" aria-label="Year">${years.map((x) => `<button type="button" role="radio" data-hol="${esc(x.key)}"
      class="${x.key === h.key ? 'active' : ''}" aria-checked="${x.key === h.key}">${x.from.slice(0, 4)}</button>`).join('')}</div>
    <span class="hol-when"><b>${esc(shortDay(h.from))} – ${esc(shortDay(h.to))}</b> · ${ordersTxt(h.orders)}${tag}</span>
    <button type="button" class="link small" id="hol-edit">${ICON.pencil}Edit holidays</button>`;
}
async function loadHolidays() {
  if (tPrefs.tab !== 'holiday') return;
  holidays = await api('/api/admin/holidays');   // counts every order, phone and website
  if (prepHoliday) prepHoliday = holidays.find((h) => h.key === prepHoliday.key) || null;
  renderHolidays();
}
// The holiday's own days, each with its orders: "All days" or one day (its prep list, pick lists…).
async function loadHolidayDays() {
  const h = prepHoliday;
  if (tPrefs.tab !== 'holiday' || !h) { $('#t-holdays').innerHTML = ''; return; }
  const n = Math.round((Date.parse(h.to) - Date.parse(h.from)) / 864e5) + 1;
  const days = await api(`/api/admin/slots/days?from=${h.from}&days=${Math.min(n, 31)}`);
  $('#t-holdays').innerHTML = `<button type="button" class="day-chip ${!holDay ? 'active' : ''} has" data-hday="">
      <span class="dc-label">All days</span><span class="dc-count">${ordersTxt(h.orders)}</span></button>`
    + days.map((d) => `<button type="button" class="day-chip ${holDay === d.date ? 'active' : ''} ${d.count ? 'has' : ''}" data-hday="${d.date}">
      <span class="dc-label">${esc(shortDay(d.date))}</span><span class="dc-count">${ordersTxt(d.count)}</span></button>`).join('');
}
$('#t-holidays').addEventListener('click', (e) => {
  if (e.target.closest('#hol-edit')) { openHolidayEditor(); return; }
  const kind = e.target.closest('[data-hkind]');
  const year = e.target.closest('[data-hol]');
  if (kind) {
    // The same year of that holiday if there is one, otherwise its next one (or the latest).
    const list = holidays.filter((h) => holKindKey(h) === kind.dataset.hkind).sort((a, b) => a.from.localeCompare(b.from));
    const y = prepHoliday?.from.slice(0, 4);
    prepHoliday = list.find((h) => h.from.startsWith(y)) || list.find((h) => h.to >= todayISO()) || list.at(-1);
  } else if (year) {
    prepHoliday = holidays.find((h) => h.key === year.dataset.hol);
  } else return;
  holDay = null;
  renderHolidays();
  loadTotals().catch(() => {});
});
$('#t-holdays').addEventListener('click', (e) => {
  const b = e.target.closest('[data-hday]');
  if (!b) return;
  holDay = b.dataset.hday || null;
  loadTotals().catch(() => {});
});
// Holiday editor
const holRow = (h = {}) => `<div class="hol-row" data-key="${esc(h.key || '')}">
  <input class="hol-name" placeholder="Name, e.g. 🐣 Easter" maxlength="40" value="${esc(h.name || '')}" aria-label="Holiday name">
  <input type="date" class="hol-from" value="${esc(h.from || '')}" aria-label="First pickup day"><span class="hol-to-label muted">to</span>
  <input type="date" class="hol-to" value="${esc(h.to || '')}" aria-label="Last pickup day">
  <button type="button" class="link small hol-del" title="Remove" aria-label="Remove">${ICON.x}</button></div>`;
function openHolidayEditor() {
  $('#hol-rows').innerHTML = holidays.map(holRow).join('');
  $('#hol-error').classList.add('hidden');
  $('#hol-dialog').showModal();
}
$('#hol-add').addEventListener('click', () => { $('#hol-rows').insertAdjacentHTML('beforeend', holRow()); $('#hol-rows .hol-row:last-child .hol-name').focus(); });
$('#hol-rows').addEventListener('click', (e) => { if (e.target.closest('.hol-del')) e.target.closest('.hol-row').remove(); });
$('#hol-cancel').addEventListener('click', () => $('#hol-dialog').close());
$('#hol-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const list = [...document.querySelectorAll('#hol-rows .hol-row')].map((r) => ({
    key: r.dataset.key || undefined, name: r.querySelector('.hol-name').value, from: r.querySelector('.hol-from').value, to: r.querySelector('.hol-to').value,
  })).filter((h) => h.name.trim() || h.from || h.to);
  try {
    holidays = await api('/api/admin/holidays', jsonOpts('PUT', { holidays: list }));
    $('#hol-dialog').close();
    if (prepHoliday) prepHoliday = holidays.find((h) => h.key === prepHoliday.key) || null;
    holDay = null;
    renderHolidays(); loadTotals().catch(() => {});
  } catch (err) {
    if (err instanceof AuthError) return;
    $('#hol-error').textContent = err.message; $('#hol-error').classList.remove('hidden');
  }
});
// Orders per pickup day inside a multi-day list (e.g. a holiday); tap a day to see just that day.
const pickOneDay = (e) => {
  const b = e.target.closest('[data-day]');
  if (!b) return;
  if (tPrefs.tab === 'holiday') { holDay = b.dataset.day; loadTotals().catch(() => {}); return; }
  dayChosen = true;
  prepDay = b.dataset.day;
  $('#t-range').value = 'custom'; $('#t-from').value = prepDay; $('#t-to').value = prepDay;
  updateCustom(); loadTotals().catch(() => {});
};
$('#t-byday').addEventListener('click', pickOneDay);
$('#t-daygrid').addEventListener('click', pickOneDay);

async function loadPrepDays(from, to) {
  if (tPrefs.tab !== 'day') return;
  const t = todayISO();
  const p = new URLSearchParams({ from: t, days: 7 });
  if ($('#t-source').value) p.set('source', $('#t-source').value);
  const days = await api(`/api/admin/slots/days?${p}`);
  const one = from && from === to ? from : null;
  $('#t-days').innerHTML = days.map((d) => {
    const label = d.date === t ? 'Today' : d.date === shiftDay(t, 1) ? 'Tomorrow'
      : new Date(d.date + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
    return `<button type="button" class="day-chip ${d.date === one ? 'active' : ''} ${d.closed ? 'closed' : ''} ${d.count ? 'has' : ''}" data-day="${d.date}">
      <span class="dc-label">${label}</span><span class="dc-count">${d.closed && !d.count ? 'Closed' : `${d.count} order${d.count === 1 ? '' : 's'}`}</span></button>`;
  }).join('') + `<button type="button" class="day-chip range ${$('#t-range').value === 'week' ? 'active' : ''}" data-range="week">
      <span class="dc-label">Next 7 days</span><span class="dc-count">${days.reduce((n, d) => n + d.count, 0)} orders</span></button>
    <button type="button" class="day-chip range ${$('#t-range').value === 'custom' && !one ? 'active' : ''}" data-range="custom">
      <span class="dc-label">${ICON.calendar}Pick dates</span><span class="dc-count">any days</span></button>`;
}
for (const id of ['#t-from', '#t-to']) $(id).addEventListener('change', () => loadTotals().catch(() => {}));

// "N orders" → a link to the order (one) or a small list of them (several). Plain text when printing.
function ordersLink(n, refs, print) {
  const text = `${n} order${n === 1 ? '' : 's'}`;
  if (print || !Array.isArray(refs) || !refs.length) return text;
  const link = (r) => `<a href="#customer/${r.customer_id}" data-focus-order="${r.id}">#${r.number} ${esc(r.name)}${r.pickup_date ? ` <span class="muted">· ${esc(day(r.pickup_date))}</span>` : ''}</a>`;
  if (refs.length === 1) return `<a class="ord-link" href="#customer/${refs[0].customer_id}" data-focus-order="${refs[0].id}" title="#${refs[0].number} ${esc(refs[0].name)}">${text}</a>`;
  return `<details class="orders-pop"><summary class="ord-link">${text}</summary><div class="pop">${refs.map(link).join('')}</div></details>`;
}

const fmtQty = (lb, each) => [lb ? `${lb} lb` : '', each ? `${each}${lb ? ' each' : ''}` : ''].filter(Boolean).join(' + ') || '0';
const dLong = (s) => new Date(s + 'T00:00').toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
// The pickup (or order) days shown: the holiday (or one of its days), else the chosen days.
function currentRange() {
  if (tPrefs.tab === 'holiday') return prepHoliday ? (holDay ? [holDay, holDay] : [prepHoliday.from, prepHoliday.to]) : [null, null];
  return rangeDates($('#t-range').value);
}
function totalsTitle() {
  const [from, to] = currentRange();
  if (tPrefs.group === 'review' && tPrefs.tab === 'holiday') {
    return `${prepHoliday ? prepHoliday.name : 'Holiday'} · season review · ${from === to ? dLong(from) : `${day(from)} – ${day(to)}`} · every order, phone + website`;
  }
  const what = tPrefs.tab === 'holiday' ? (prepHoliday ? prepHoliday.name : 'Holidays') : tPrefs.mode === 'prep' ? 'Prep list' : 'Sales';
  const when = !from && !to ? 'all time' : from === to ? (tPrefs.mode === 'prep' ? `pickup ${dLong(from)}` : dLong(from))
    : `${tPrefs.mode === 'prep' ? 'pickup ' : ''}${day(from)} – ${day(to)}`;
  const slot = tPrefs.mode === 'prep' && $('#t-slot').value ? ` · ${$('#t-slot').selectedOptions[0].text}` : '';
  const cutF = tPrefs.group === 'cut' ? ` · by cut${$('#t-cut').value ? `: ${$('#t-cut').value}` : ''}` : '';
  return `${what} · ${when}${slot}${cutF} · ${tPrefs.group === 'summary' && tPrefs.mode === 'prep' ? 'All orders (phone + website)' : $('#t-source').selectedOptions[0].text}${$('#t-show').value !== 'all' ? ` · ${$('#t-show').selectedOptions[0].text}` : ''}`;
}

// The Summary's request: every order (phone + website), and last year's same holiday beside it (whole holiday only).
function summaryParams(p) {
  const q = new URLSearchParams([...p].filter(([k]) => k !== 'source'));
  const h = prepHoliday;
  if (tPrefs.tab === 'holiday' && h && !holDay) {
    const prev = holidays.find((x) => holKindKey(x) === holKindKey(h) && Number(x.from.slice(0, 4)) === Number(h.from.slice(0, 4)) - 1);
    if (prev) { q.set('cfrom', prev.from); q.set('cto', prev.to); }
  }
  return q;
}
let totalsSeq = 0;
async function loadTotals() {
  if (tPrefs.tab === 'holiday' && !holidays.length) await loadHolidays().catch(() => {});
  const [from, to] = currentRange();
  const p = new URLSearchParams({ basis: tPrefs.mode === 'prep' ? 'pickup' : 'order', show: $('#t-show').value });
  if (from) p.set('from', from);
  if (to) p.set('to', to);
  if ($('#t-source').value) p.set('source', $('#t-source').value);
  const slot = tPrefs.mode === 'prep' ? $('#t-slot').value : '';
  if (slot === 'none') p.set('notime', '1');
  else if (slot) { p.set('time_from', slot); p.set('time_to', hhmm(toMin(slot) + pickupHours.slot_minutes)); }
  const wantSummary = tPrefs.group === 'summary' && tPrefs.mode === 'prep' && from && to;
  const seq = ++totalsSeq;   // tapping quickly (a holiday, then Summary) starts two loads: only the newest counts
  const wantReview = tPrefs.group === 'review' && tPrefs.tab === 'holiday' && from && to;
  const [items, summary, review] = await Promise.all([api(`/api/admin/reports/items?${p}`),
    // Like the holiday sheets' Summary: always phone and website orders together (the source filter doesn't apply).
    wantSummary ? api(`/api/admin/reports/holiday-summary?${summaryParams(p)}`).catch(() => null) : null,
    wantReview ? loadReview(from, to).catch(() => null) : null,
    loadPrepDays(from, to).catch(() => {}), loadHolidays().catch(() => {})]);
  await Promise.all([loadHolidayDays().catch(() => {}), loadStock().catch(() => {})]);
  if (seq !== totalsSeq) return;
  totalsData = items;
  summaryData = summary;
  reviewData = review;
  renderTotals();
}

// "in 2 × 8 lb, 2 × 6 lb packs": how the pounds for a cut are split into packages.
const packsNote = (packs) => (packs?.length ? ` <span class="t-packs">in ${packs.map(esc).join(', ')} packs</span>` : '');
function totalsHtml(data, print) {
  const sales = tPrefs.mode === 'sales';
  const cats = [...new Set(data.items.map((i) => i.category))];
  return cats.map((cat) => {
    const items = data.items.filter((i) => i.category === cat);
    const catQty = fmtQty(Math.round(items.reduce((s, i) => s + i.lb, 0) * 100) / 100, items.reduce((s, i) => s + i.each, 0));
    return `<section class="group t-cat">
      <header class="group-head"><div class="g-title">${esc(cat)} <span class="g-total">${esc(catQty)}</span></div>
        <div class="g-sub">${items.length} item${items.length === 1 ? '' : 's'}${sales ? ` · ${money(items.reduce((s, i) => s + i.revenue_cents, 0))}` : ''}</div></header>
      <table class="t-table"><tbody>${items.map((it) => {
        const special = it.cuts.filter((c) => c.cut);
        const rows = it.cuts.length > 1 || special.length ? it.cuts.map((c) => `<tr class="t-cut">
            <td class="t-check">${print ? '☐' : ''}</td>
            <td class="t-name">${c.cut ? `<span class="cut-inline">✂ ${esc(c.cut)}</span>` : '<span class="muted">no special cut</span>'}${packsNote(c.packs)}</td>
            <td class="t-qty">${esc(fmtQty(c.lb, c.each))}</td>
            <td class="t-orders muted">${ordersLink(c.orders, c.order_refs, print)}</td>
            ${sales ? '<td></td>' : ''}</tr>`).join('') : '';
        return `<tr class="t-item">
            <td class="t-check">${print && !rows ? '☐' : ''}</td>
            <td class="t-name"><b>${esc(it.name)}</b>${rows ? '' : packsNote(it.cuts[0]?.packs)}${!print && !sales && it.packed_lines ? ` <span class="muted t-packed">${it.packed_lines}/${it.lines} packed</span>` : ''}</td>
            <td class="t-qty"><b>${esc(fmtQty(it.lb, it.each))}</b></td>
            <td class="t-orders">${ordersLink(it.orders, it.order_refs, print)}</td>
            ${sales ? `<td class="t-money">${money(it.revenue_cents)}</td>` : ''}</tr>${rows}`;
      }).join('')}</tbody></table></section>`;
  }).join('');
}

// ✂ By cut: each cut / option (Spatchcock, ✓ Crack & tie, Thickness: 1.5"…) with the items that need it.
const cutCount = (n) => `× ${n}`;   // "× 5" = five pieces / packages to cut
function cutsShown(d) {
  const pick = $('#t-cut').value;
  return pick ? d.by_cut.filter((c) => c.cut === pick) : d.by_cut;
}
function byCutHtml(d, print) {
  return cutsShown(d).map((c) => {
    const rows = c.kind === 'request'
      ? c.notes.map((n) => `<tr class="t-item">
          <td class="t-check">${print ? '☐' : ''}</td>
          <td class="t-name"><b>${esc(n.item)}</b> ${print ? `<span class="muted">#${n.number}</span>` : `<a class="ord-link" href="#customer/${n.customer_id}" data-focus-order="${n.order_id}">#${n.number}</a>`}<div class="opt-note">✂ ${esc(n.note)}</div></td>
          <td class="t-qty"><b>${esc(fmtQty(n.unit === 'lb' ? n.qty : 0, n.unit === 'lb' ? 0 : n.qty))}</b></td>
          <td class="t-orders">${print ? '1 order' : `<a class="ord-link" href="#customer/${n.customer_id}" data-focus-order="${n.order_id}">1 order</a>`}</td></tr>`).join('')
      : c.items.map((i) => `<tr class="t-item">
          <td class="t-check">${print ? '☐' : ''}</td>
          <td class="t-name"><b>${esc(i.name)}</b></td>
          <td class="t-qty"><b>${cutCount(i.count)}</b>${i.lb ? ` <span class="t-weight">${esc(i.lb)} lb</span>` : ''}</td>
          <td class="t-orders">${ordersLink(i.orders, i.order_refs, print)}</td></tr>`).join('');
    const title = c.kind === 'cut' && !c.cut.startsWith('✓') ? `✂ ${esc(c.cut)}` : esc(c.cut);
    // How many to cut for this cut (and the pounds they add up to). Special requests are just listed.
    const total = c.kind === 'request' ? esc(fmtQty(c.lb, c.each)) : `${cutCount(c.count)}${c.lb ? ` <small>${esc(c.lb)} lb</small>` : ''}`;
    return `<section class="group t-cat cut-${c.kind}">
      <header class="group-head"><div class="g-title">${title} <span class="g-total">${total}</span></div>
        <div class="g-sub">${c.orders} order${c.orders === 1 ? '' : 's'}</div></header>
      <table class="t-table"><tbody>${rows}</tbody></table></section>`;
  }).join('');
}

// 📅 Day by day: for a list that covers several pickup days (a holiday, the next 7 days), one row per
// item (or per cut in the By cut view) and one column per day, with a total column.
function dayGridData(d) {
  const days = d.by_day || [];
  if (tPrefs.mode !== 'prep' || days.length < 2) return null;
  const keys = days.map((x) => x.date || '');
  if (tPrefs.group === 'cut') {
    return { days, kind: 'cut', foot: false, rows: cutsShown(d).filter((c) => c.kind !== 'request')
      .map((c) => ({ label: c.kind === 'cut' && !c.cut.startsWith('✓') ? `✂ ${c.cut}` : c.cut, cells: keys.map((k) => c.days?.[k] || null), total: c })) };
  }
  return { days, kind: 'item', foot: true, rows: d.items.map((it) => ({ label: it.name, category: it.category, cells: keys.map((k) => it.days?.[k] || null), total: it })) };
}
// The amount in one cell, as plain text (Excel) or HTML (screen / print).
const dayAmountText = (kind, v) => (!v ? '' : kind === 'cut' ? `${v.count}${v.lb ? ` (${v.lb} lb)` : ''}` : fmtQty(v.lb, v.each));
const dayAmountHtml = (kind, v) => (!v ? '<span class="muted">–</span>'
  : kind === 'cut' ? `<b>${cutCount(v.count)}</b>${v.lb ? ` <span class="t-weight">${esc(v.lb)} lb</span>` : ''}` : `<b>${esc(fmtQty(v.lb, v.each))}</b>`);
function dayGridHtml(d, print) {
  const g = dayGridData(d);
  if (!g || !g.rows.length) return '';
  const head = g.days.map((x) => `<th class="dg-day">${!x.date ? 'No date'
    : print ? esc(shortDay(x.date)) : `<button type="button" class="link" data-day="${x.date}" title="Show just this day">${esc(shortDay(x.date))}</button>`}
    <small>${x.orders} order${x.orders === 1 ? '' : 's'}</small></th>`).join('');
  const span = g.days.length + 2;
  let lastCat = null;
  const body = g.rows.map((r) => {
    const cat = r.category !== lastCat && g.kind === 'item' ? `<tr class="dg-cat"><th colspan="${span}">${esc(r.category)}</th></tr>` : '';
    lastCat = r.category;
    return `${cat}<tr><th scope="row">${esc(r.label)}</th>${r.cells.map((v) => `<td>${dayAmountHtml(g.kind, v)}</td>`).join('')}
      <td class="dg-total">${dayAmountHtml(g.kind, r.total)}</td></tr>`;
  }).join('');
  const foot = g.foot ? `<tfoot><tr><th scope="row">All items</th>${g.days.map((x) => `<td>${esc(fmtQty(x.lb, x.each))}</td>`).join('')}
    <td class="dg-total">${esc(fmtQty(d.totals.lb, d.totals.each))}</td></tr></tfoot>` : '';
  return `<section class="dg"><h3 class="dg-title">${ICON.calendar}Day by day</h3><div class="dg-wrap"><table class="daygrid">
    <thead><tr><th>${g.kind === 'cut' ? 'Cut' : 'Item'}</th>${head}<th class="dg-total">Total</th></tr></thead>
    <tbody>${body}</tbody>${foot}</table></div></section>`;
}

function renderTotals() {
  const d = totalsData;
  // Fill the cut picker with the cuts in this list (keep the choice if it's still there).
  const picked = $('#t-cut').value;
  $('#t-cut').innerHTML = '<option value="">All cuts</option>' + d.by_cut.filter((c) => c.kind === 'cut')
    .map((c) => `<option value="${esc(c.cut)}">${esc(c.cut)} (${c.count}${c.lb ? ` · ${c.lb} lb` : ''})</option>`).join('')
    + (d.by_cut.some((c) => c.kind === 'request') ? '<option value="Special requests">Special requests</option>' : '');
  if ([...$('#t-cut').options].some((o) => o.value === picked)) $('#t-cut').value = picked;
  $('#t-title').textContent = totalsTitle();
  const multiDay = tPrefs.tab === 'day' && (d.by_day || []).length > 1;
  $('#t-byday').classList.toggle('hidden', !multiDay);
  $('#t-byday').innerHTML = multiDay ? `<span class="hol-label">Per day</span>${d.by_day.map((x) => x.date
    ? `<button type="button" class="byday-chip" data-day="${x.date}"><b>${esc(shortDay(x.date))}</b> ${x.orders} order${x.orders === 1 ? '' : 's'} · ${esc(fmtQty(x.lb, x.each))}</button>`
    : `<span class="byday-chip">No date: ${x.orders} order${x.orders === 1 ? '' : 's'}</span>`).join('')}` : '';
  // (On the Summary, last year's lines still show when nothing is ordered yet this year.)
  $('#t-empty').classList.toggle('hidden', d.items.length > 0 || (tPrefs.group === 'summary' && tPrefs.tab === 'holiday' && summaryData?.groups.length > 0));
  const summary = tPrefs.group === 'summary' && tPrefs.tab === 'holiday';
  const grid = summary ? '' : dayGridHtml(d, false);
  $('#t-daygrid').innerHTML = grid;
  $('#t-daygrid').classList.toggle('hidden', !grid);
  $('#t-stats').innerHTML = d.items.length ? `
    ${d.totals.lb ? `<div class="stat"><div class="v">${d.totals.lb} lb</div><div class="l">Sold by the pound</div></div>` : ''}
    ${d.totals.each ? `<div class="stat"><div class="v">${d.totals.each}</div><div class="l">${d.totals.lb ? 'Pieces (sold each)' : 'Pieces'}</div></div>` : ''}
    <div class="stat"><div class="v">${d.totals.items}</div><div class="l">Different items</div></div>
    <div class="stat"><div class="v">${d.totals.orders}</div><div class="l">Orders</div></div>
    ${tPrefs.mode === 'sales' ? `<div class="stat"><div class="v">${money(d.totals.revenue_cents)}</div><div class="l">Sales (est.)</div></div>` : ''}` : '';
  $('#t-out').innerHTML = summary ? summaryHtml(summaryData, false) : tPrefs.group === 'cut' ? byCutHtml(d, false) : totalsHtml(d, false);
  if (tPrefs.group === 'review' && tPrefs.tab === 'holiday') {
    // The season review has its own numbers and layout.
    $('#t-stats').innerHTML = '';
    $('#t-daygrid').classList.add('hidden');
    $('#t-empty').classList.add('hidden');
    $('#t-out').innerHTML = reviewHtml(reviewData, false);
  }
  fitDayGrids();
}

// ================= Season review (Holidays → Review) =================
// After a holiday rush (or during it): how it went against last year, whether every dollar is settled,
// and the orders that still need a look — each one opens with a click. Prints, and exports to Excel.
let reviewData = null;
function lastYearOf(h) {
  if (!h) return null;
  const key = h.key.replace(/(\d{4})$/, (y) => String(Number(y) - 1));
  return key !== h.key ? holidays.find((x) => x.key === key) || null : null;
}
async function loadReview(from, to) {
  const last = !holDay ? lastYearOf(prepHoliday) : null;
  const get = (f, t) => api(`/api/admin/orders/browse?show=all&from=${f}&to=${t}`);
  const [orders, lastOrders] = await Promise.all([get(from, to), last ? get(last.from, last.to).catch(() => null) : null]);
  return { from, to, orders, last, lastOrders };
}
const doneAdj = (o, kind) => o.weigh.adjustments.filter((a) => a.status === 'done' && a.kind === kind).reduce((s, a) => s + a.amount_cents, 0);
const lineFinal = (i) => i.actual_line_total_cents ?? i.line_total_cents;
function seasonNumbers(orders) {
  const live = orders.filter((o) => o.status !== 'cancelled');
  const sum = (f) => live.reduce((s, o) => s + (f(o) || 0), 0);
  return {
    live, cancelled: orders.filter((o) => o.status === 'cancelled'),
    orders: live.length,
    customers: new Set(live.map((o) => o.customer_id)).size,
    sales: sum((o) => o.weigh.actual_cents),
    estimated: sum((o) => o.weigh.estimated_cents),
    website: live.filter((o) => o.source === 'online').length,
    phone: live.filter((o) => o.source === 'manual').length,
    imported: live.filter((o) => o.source === 'import').length,
    paidOnline: sum((o) => o.weigh.paid_online_cents),
    collected: sum((o) => doneAdj(o, 'collected')),
    charged: sum((o) => doneAdj(o, 'charge')),
    refunded: sum((o) => o.weigh.refunded_cents),
    waived: sum((o) => doneAdj(o, 'waive')),
    received: sum((o) => o.weigh.received_cents),
  };
}
// What still needs a look before the season is closed out. Orders brought in from the holiday sheets
// had their money handled on paper, so they're counted in sales but not money-checked.
function seasonChecks(live) {
  const today = todayISO();
  const tracked = (o) => o.source !== 'import';
  const passed = (o) => o.pickup_date && o.pickup_date < today;
  const owed = (o) => Math.max(0, o.weigh.outstanding_cents);
  return [
    { title: 'Never marked picked up', tone: 'warn', amt: (o) => o.weigh.actual_cents,
      hint: 'The pickup day has passed. Picked up? Mark it picked up. A no-show? Call them, or cancel it.',
      list: live.filter((o) => passed(o) && ['new', 'preparing', 'ready'].includes(o.status)) },
    { title: 'Card charge failed', tone: 'danger', amt: owed, hint: 'Open the order to charge it again, or record how it was paid.',
      list: live.filter((o) => o.charge_error) },
    { title: 'Card on hold, not charged yet', tone: 'danger', amt: (o) => o.weigh.hold_cents,
      hint: 'Mark it Ready (or Charge now) before the hold runs out, or the money is lost.',
      list: live.filter((o) => o.weigh.on_hold && (passed(o) || (o.weigh.hold_charge_by && o.weigh.hold_charge_by <= shiftDay(today, 1)))) },
    { title: 'Picked up, no payment recorded', tone: 'warn', amt: owed, hint: 'Paid at the counter? Open the order and mark it paid, or waive it.',
      list: live.filter((o) => tracked(o) && o.status === 'picked_up' && o.weigh.pay_state === 'pay_at_pickup') },
    { title: 'Still owes a balance', tone: 'warn', amt: owed, hint: 'The weighed price came to more than they paid.',
      list: live.filter((o) => tracked(o) && o.weigh.pay_state === 'owes' && !o.weigh.pending_link && !o.charge_error) },
    { title: 'Payment link not paid yet', tone: 'warn', amt: (o) => o.weigh.pending_link.amount_cents, hint: 'Send the link again, or record it as paid another way.',
      list: live.filter((o) => o.weigh.pending_link) },
    { title: 'Refund owed to the customer', tone: 'warn', amt: (o) => -o.weigh.outstanding_cents, hint: 'The weighed price came to less than they paid.',
      list: live.filter((o) => tracked(o) && o.weigh.pay_state === 'refund_due') },
  ].filter((c) => c.list.length);
}
function rvDelta(now, then, isMoney = false) {
  if (!then) return '';
  const pct = Math.round(((now - then) / then) * 100);
  return `<span class="rv-delta ${pct > 0 ? 'up' : pct < 0 ? 'down' : ''}">${pct > 0 ? '▲' : pct < 0 ? '▼' : '='} ${Math.abs(pct)}%</span>
    <span class="muted">vs ${isMoney ? money(then) : then.toLocaleString()} last year</span>`;
}
// Best sellers: by final sales, with how much and how many orders (and last year's sales for the same item).
function bestSellers(live, limit = 12) {
  const m = new Map();
  for (const o of live) for (const i of o.items) {
    const k = i.product_name.trim();
    const e = m.get(k) || { name: k, lb: 0, each: 0, orders: new Set(), sales: 0 };
    if (i.unit === 'lb') e.lb += Number(i.actual_quantity ?? i.quantity) || 0; else e.each += Number(i.quantity) || 0;
    e.orders.add(o.id); e.sales += lineFinal(i) || 0;
    m.set(k, e);
  }
  return [...m.values()].sort((a, b) => b.sales - a.sales || b.orders.size - a.orders.size).slice(0, limit)
    .map((e) => ({ ...e, lb: Math.round(e.lb * 100) / 100, orders: e.orders.size }));
}
function reviewHtml(r, print = false) {
  if (!r) return '';
  const n = seasonNumbers(r.orders);
  const l = r.lastOrders ? seasonNumbers(r.lastOrders) : null;
  if (!n.orders && !n.cancelled.length) {
    return `<div class="empty-state"><span class="es-ic">${ICON.chart}</span><b>No orders for ${esc(prepHoliday?.name || 'this holiday')} yet</b>
      <p class="muted">The review fills in as orders come in: sales, money still to settle, and how it compares with last year.</p></div>`;
  }
  const link = (o) => (print ? `${num(o)} ${esc(fmtName(o.customer_name))}` : `<a href="#customer/${o.customer_id}" data-open-order="${o.id}">${num(o)} ${esc(fmtName(o.customer_name))}</a>`);
  const lastIds = new Set((l?.live || []).map((o) => o.customer_id));
  const back = l ? new Set(n.live.filter((o) => lastIds.has(o.customer_id)).map((o) => o.customer_id)).size : null;
  const avg = n.orders ? Math.round(n.sales / n.orders) : 0;
  const lavg = l?.orders ? Math.round(l.sales / l.orders) : 0;
  const kpi = (v, label, sub) => `<div class="rv-kpi"><div class="rv-l">${label}</div><div class="rv-v">${v}</div><div class="rv-sub">${sub || '&nbsp;'}</div></div>`;
  const kpis = `<div class="rv-kpis">
    ${kpi(n.orders.toLocaleString(), 'Orders', l ? rvDelta(n.orders, l.orders) : '')}
    ${kpi(money(n.sales), 'Sales', l ? rvDelta(n.sales, l.sales, true) : '<span class="muted">after weighing</span>')}
    ${kpi(money(avg), 'Average order', l ? rvDelta(avg, lavg, true) : '')}
    ${kpi(n.customers.toLocaleString(), 'Customers', back != null ? `<span class="muted"><b>${back}</b> also ordered last year</span>` : '')}
  </div>`;

  const checks = seasonChecks(n.live);
  const toCheck = checks.reduce((s, c) => s + c.list.length, 0);
  const row = (label, v, cls = '') => `<tr class="${cls}"><td>${label}</td><td class="num">${v}</td></tr>`;
  const diff = n.sales - n.estimated;
  const moneyCard = `<section class="rv-card">
    <h3 class="rv-h">${ICON.cash}Money check</h3>
    <table class="rv-money">
      ${row('Ordered (estimated)', money(n.estimated))}
      ${row('After weighing (final)', `${money(n.sales)}${diff ? ` <span class="muted">(${diff > 0 ? '+' : '−'}${money(Math.abs(diff))})</span>` : ''}`)}
      ${row('Paid online by card', money(n.paidOnline))}
      ${n.collected ? row('Paid at the counter', money(n.collected)) : ''}
      ${n.charged ? row('Extra charged after weighing', money(n.charged)) : ''}
      ${n.refunded ? row('Refunded', `−${money(n.refunded)}`) : ''}
      ${n.waived ? row('Waived (let go)', money(n.waived)) : ''}
      ${row('Received', money(n.received), 'rv-total')}
    </table>
    <div class="rv-status ${toCheck ? 'warn' : 'ok'}">${toCheck ? `${ICON.warn}<span><b>${toCheck} order${toCheck === 1 ? '' : 's'} to check</b> — listed below.</span>`
      : `${ICON.check}<span><b>Everything is settled.</b> Every order is picked up and paid.</span>`}</div>
    ${n.imported ? `<p class="rv-note muted">${n.imported} order${n.imported === 1 ? '' : 's'} came from the holiday sheets. Their money was handled on paper, so they count in sales but aren't checked here.</p>` : ''}
  </section>`;

  const parts = [['Website', n.website, 'web'], ['Phone & in-store', n.phone, 'phone'], ['Holiday sheets', n.imported, 'sheet']].filter(([, v]) => v);
  const days = [...new Set(n.live.concat(n.cancelled).map((o) => o.pickup_date).filter(Boolean))].sort();
  const lastDays = l ? [...new Set(l.live.map((o) => o.pickup_date).filter(Boolean))].sort() : [];
  const busiest = days.map((d) => [d, n.live.filter((o) => o.pickup_date === d).length]).sort((a, b) => b[1] - a[1])[0];
  const mixCard = `<section class="rv-card">
    <h3 class="rv-h">${ICON.store}Where the orders came from</h3>
    <div class="rv-bar">${parts.map(([t, v, c]) => `<span class="rv-seg ${c}" style="flex:${v}" title="${t}: ${v}"></span>`).join('')}</div>
    <div class="rv-legend">${parts.map(([t, v, c]) => `<div><i class="rv-dot ${c}"></i>${t}<b>${v.toLocaleString()}</b><span class="muted">${Math.round((v / n.orders) * 100)}%</span></div>`).join('')}</div>
    <div class="rv-facts">
      ${busiest ? `<div><span class="muted">Busiest day</span><b>${esc(shortDay(busiest[0]))} · ${busiest[1]} orders</b></div>` : ''}
      <div><span class="muted">Cancelled</span><b>${n.cancelled.length}${n.cancelled.length ? ` · ${money(n.cancelled.reduce((s, o) => s + o.weigh.estimated_cents, 0))}` : ''}</b></div>
      ${l ? `<div><span class="muted">Last year</span><b>${esc(r.last.name)} · ${l.orders} orders</b></div>` : '<div><span class="muted">Last year</span><b>No orders on record</b></div>'}
    </div>
  </section>`;

  const checksHtml = checks.length ? `<section class="rv-section">
    <h3 class="rv-h">${ICON.warn}Needs a look <span class="rv-count">${toCheck}</span></h3>
    <div class="rv-checks">${checks.map((c) => `<div class="rv-check tone-${c.tone}">
      <header><b>${esc(c.title)}</b><span class="rv-count">${c.list.length}</span><span class="rv-sum">${money(c.list.reduce((s, o) => s + (c.amt(o) || 0), 0))}</span></header>
      <p class="muted">${esc(c.hint)}</p>
      <ul>${c.list.map((o) => `<li><span class="rv-who">${link(o)}</span><span class="muted">${o.pickup_date ? esc(shortDay(o.pickup_date)) : 'No date'}${o.customer_phone ? ` · ${esc(fmtPhone(o.customer_phone))}` : ''}</span><b class="num">${money(c.amt(o) || 0)}</b></li>`).join('')}</ul>
    </div>`).join('')}</div></section>` : '';

  const dayRows = days.map((d, i) => {
    const list = n.live.filter((o) => o.pickup_date === d);
    const ld = lastDays[i] ? l.live.filter((o) => o.pickup_date === lastDays[i]).length : null;
    return `<tr><th scope="row">${esc(shortDay(d))}</th><td>${list.length}</td>
      <td>${list.filter((o) => o.status === 'picked_up').length}</td>
      <td>${n.cancelled.filter((o) => o.pickup_date === d).length || '–'}</td><td class="num">${money(list.reduce((s, o) => s + o.weigh.actual_cents, 0))}</td>
      ${l ? `<td class="muted" ${ld != null ? `title="${esc(dLong(lastDays[i]))}"` : ''}>${ld != null ? ld : '–'}</td>` : ''}</tr>`;
  }).join('');
  const daysCard = `<section class="rv-card rv-wide">
    <h3 class="rv-h">${ICON.calendar}Day by day</h3>
    <div class="rv-scroll"><table class="rv-table"><thead><tr><th>Day</th><th>Orders</th><th>Picked up</th><th>Cancelled</th><th class="num">Sales</th>${l ? '<th title="Orders on the same day of last year\'s holiday">Last year</th>' : ''}</tr></thead>
      <tbody>${dayRows}</tbody>
      <tfoot><tr><th scope="row">All days</th><td>${n.orders}</td><td>${n.live.filter((o) => o.status === 'picked_up').length}</td>
        <td>${n.cancelled.length || '–'}</td><td class="num">${money(n.sales)}</td>${l ? `<td class="muted">${l.orders}</td>` : ''}</tr></tfoot></table></div>
  </section>`;

  const best = bestSellers(n.live);
  const lastBest = l ? new Map(bestSellers(l.live, 1000).map((e) => [e.name.toLowerCase(), e])) : null;
  const bestCard = `<section class="rv-card rv-wide">
    <h3 class="rv-h">${ICON.list}Best sellers</h3>
    <div class="rv-scroll"><table class="rv-table"><thead><tr><th>Item</th><th>Sold</th><th>Orders</th><th class="num">Sales</th>${l ? '<th class="num">Last year</th>' : ''}</tr></thead>
      <tbody>${best.map((e) => {
        const ly = lastBest?.get(e.name.toLowerCase());
        return `<tr><th scope="row">${esc(e.name)}</th><td>${esc(fmtQty(e.lb, e.each))}</td><td>${e.orders}</td><td class="num">${money(e.sales)}</td>
          ${l ? `<td class="num muted">${ly ? money(ly.sales) : '–'}</td>` : ''}</tr>`;
      }).join('')}</tbody></table></div>
  </section>`;

  const cancelled = n.cancelled.length ? `<details class="rv-cancel" ${print ? 'open' : ''}><summary>${n.cancelled.length} cancelled order${n.cancelled.length === 1 ? '' : 's'}</summary>
    <ul>${n.cancelled.map((o) => `<li><span class="rv-who">${link(o)}</span><span class="muted">${o.pickup_date ? esc(shortDay(o.pickup_date)) : 'No date'}</span><b class="num">${money(o.weigh.estimated_cents)}</b></li>`).join('')}</ul></details>` : '';

  return `<div class="review">${kpis}<div class="rv-grid">${moneyCard}${mixCard}</div>${checksHtml}<div class="rv-grid">${daysCard}${bestCard}</div>${cancelled}</div>`;
}
// Excel: one row per order with every money column, for the books.
function reviewCsv(r) {
  const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const d = (c) => (c / 100).toFixed(2);
  const src = { online: 'Website', manual: 'Phone / in store', import: 'Holiday sheets' };
  const pay = { paid: 'Paid online', paid_in_store: 'Paid in store', pay_at_pickup: 'Not paid', owes: 'Owes', refund_due: 'Refund owed', on_hold: 'Card on hold', settled: 'Settled', cancelled: 'Cancelled' };
  const lines = [['Order', 'Pickup #', 'Pickup day', 'Time', 'Customer', 'Phone', 'Email', 'From', 'Status', 'Items',
    'Estimated ($)', 'Final ($)', 'Paid online ($)', 'Paid at counter ($)', 'Extra charged ($)', 'Refunded ($)', 'Received ($)', 'Balance ($)', 'Payment']];
  for (const o of r.orders) {
    lines.push([o.id, o.slot_number ?? '', o.pickup_date || '', o.pickup_time ? clock(o.pickup_time) : '', o.customer_name, fmtPhone(o.customer_phone || ''), o.customer_email || '',
      src[o.source] || o.source, STATUSES[o.status] || o.status, o.items.map((i) => `${qty(i)} ${i.product_name}`).join('; '),
      d(o.weigh.estimated_cents), d(o.weigh.actual_cents), d(o.weigh.paid_online_cents), d(doneAdj(o, 'collected')), d(doneAdj(o, 'charge')),
      d(o.weigh.refunded_cents), d(o.weigh.received_cents), d(o.status === 'cancelled' ? 0 : o.weigh.outstanding_cents), pay[o.weigh.pay_state] || o.weigh.pay_state]);
  }
  return lines.map((l) => l.map(cell).join(',')).join('\r\n');
}

// ---- 📦 Holiday stock: "we have 250 ribs, 12 turkeys…" and what's left after every order (website + phone). ----
let stockData = null;
async function loadStock() {
  const h = prepHoliday;
  if (tPrefs.tab !== 'holiday' || !h) { stockData = null; $('#t-stock').innerHTML = ''; return; }
  stockData = await api(`/api/admin/holidays/${encodeURIComponent(h.key)}/stock`);
  renderStock();
}
const stockUnit = (it, n) => (it.unit === 'each' ? '' : it.unit === 'lb' ? ' lb' : ` ${n === 1 ? it.unit.replace(/s$/, '') : it.unit}`);
const fmtN = (n) => (Math.round(n * 10) / 10).toLocaleString();
// Sold out / almost gone / plenty: left ≤ 0, or at most a tenth (and at least 2) left.
const stockState = (r) => (r.left <= 0 ? 'out' : r.left <= Math.max(2, r.have * 0.1) ? 'low' : 'ok');
function stockLines() {
  if (!stockData) return [];
  const out = [];
  for (const it of stockData.items) {
    if (it.have != null) out.push({ ...it, title: it.name, it });
    for (const c of it.choices) if (c.have != null) out.push({ ...c, title: `${it.name} — ${c.label}`, it });
  }
  return out;
}
function renderStock() {
  const el = $('#t-stock');
  if (!stockData) { el.innerHTML = ''; return; }
  const lines = stockLines();
  const past = stockData.holiday.to < todayISO();
  if (!lines.length) {
    el.innerHTML = `<div class="stock-empty"><span>${ICON.box}<b>Only have so many of something?</b> Type how many you have (ribs, turkeys by size, pies…)
      and see what's left as website and phone orders come in.</span><button type="button" class="secondary small" data-stock-edit>Set amounts</button></div>`;
    return;
  }
  const rank = { out: 0, low: 1, ok: 2 };
  lines.sort((a, b) => rank[stockState(a)] - rank[stockState(b)] || (a.left / (a.have || 1)) - (b.left / (b.have || 1)));
  const outN = lines.filter((l) => stockState(l) === 'out').length;
  const lowN = lines.filter((l) => stockState(l) === 'low').length;
  el.innerHTML = `<section class="stock">
    <header class="stock-head"><div><b>${ICON.box}Stock — what's left</b> <span class="muted">${esc(stockData.holiday.name)} · every order, website + phone${past ? '' : ' · updates as orders come in'}</span></div>
      <div class="stock-sum">${outN ? `<span class="st-pill out">${outN} sold out</span>` : ''}${lowN ? `<span class="st-pill low">${lowN} almost gone</span>` : ''}
      <button type="button" class="secondary small" data-stock-edit>${ICON.pencil}Set amounts</button></div></header>
    <div class="stock-grid">${lines.map((l) => {
      const st = stockState(l);
      const pct = l.have > 0 ? Math.min(100, (l.ordered / l.have) * 100) : 100;
      const leftTxt = l.left < 0 ? `Over by ${fmtN(-l.left)}` : st === 'out' ? 'Sold out' : `${fmtN(l.left)}${stockUnit(l.it, l.left)} left`;
      return `<div class="st-card ${st}">
        <div class="st-top"><span class="st-name">${esc(l.title)}</span><span class="st-left">${esc(leftTxt)}</span></div>
        <div class="st-bar"><span style="width:${pct}%"></span></div>
        <div class="st-meta"><b>${fmtN(l.ordered)}</b> of ${fmtN(l.have)}${esc(stockUnit(l.it, l.have))} ordered
          <span class="muted">${[l.online ? `website ${fmtN(l.online)}` : '', l.phone ? `phone ${fmtN(l.phone)}` : ''].filter(Boolean).map(t => ` · ${t}`).join('')}</span></div>
      </div>`;
    }).join('')}</div>
  </section>`;
}
$('#t-stock').addEventListener('click', (e) => { if (e.target.closest('[data-stock-edit]')) openStockEditor(); });

function openStockEditor() {
  if (!stockData) return;
  const d = stockData;
  $('#st-title').innerHTML = `${ICON.box}How many do you have? — ${esc(d.holiday.name)}`;
  const input = (key, have, label) => `<input type="number" min="0" step="any" inputmode="decimal" class="st-in" data-stock-key="${esc(key)}" value="${have ?? ''}" placeholder="no limit" aria-label="${esc(label)}: how many you have">`;
  const cats = [...new Set(d.items.map((i) => i.category))];
  $('#st-rows').innerHTML = cats.map((cat) => `<div class="st-cat">${esc(cat)}</div>${d.items.filter((i) => i.category === cat).map((it) => {
    const unit = it.unit === 'each' ? '' : it.unit;
    const subs = it.choices.length ? `<details class="st-subs" ${it.choices.some((c) => c.have != null) ? 'open' : ''}>
        <summary>By ${esc((it.split || 'choice').replace(/\s*\(.*\)/, '').toLowerCase())}</summary>
        ${it.choices.map((c) => `<div class="st-row st-sub"><span class="st-label">${esc(c.label)}</span>${input(c.key, c.have, `${it.name} ${c.label}`)}
          <span class="st-ord">${c.ordered ? `${fmtN(c.ordered)} ordered` : '<span class="muted">none yet</span>'}</span></div>`).join('')}</details>` : '';
    return `<div class="st-item"><div class="st-row"><span class="st-label"><b>${esc(it.name)}</b>${unit ? ` <span class="muted">(${esc(unit)})</span>` : ''}</span>
      ${input(it.key, it.have, it.name)}<span class="st-ord">${it.ordered ? `${fmtN(it.ordered)}${esc(stockUnit(it, it.ordered))} ordered` : '<span class="muted">none yet</span>'}</span></div>${subs}</div>`;
  }).join('')}`).join('');
  showError($('#st-error'), '');
  $('#stock-dialog').showModal();
}
$('#st-cancel').addEventListener('click', () => $('#stock-dialog').close());
$('#stock-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const stock = {};
  document.querySelectorAll('#st-rows [data-stock-key]').forEach((i) => { if (i.value.trim() !== '') stock[i.dataset.stockKey] = Number(i.value); });
  $('#st-save').disabled = true;
  try {
    stockData = await api(`/api/admin/holidays/${encodeURIComponent(stockData.holiday.key)}/stock`, jsonOpts('PUT', { stock }));
    $('#stock-dialog').close();
    renderStock();
  } catch (err) { if (!(err instanceof AuthError)) showError($('#st-error'), err.message); }
  finally { $('#st-save').disabled = false; }
});

// 📋 Summary: like the Summary tab on the holiday sheets. Every holiday item by pickup day (Prime Rib in
// ribs, Filet Roast Whole / Half, turkeys by size and seasoned…), phone and website orders together.
let summaryData = null;
function summaryHtml(s, print) {
  if (!s) return '<p class="muted empty">Choose the pickup days (tap a holiday above, or pick dates) to see the Summary.</p>';
  if (!s.groups.length) return '';
  const xs = s.extras || [];   // Crack & tie, Seasoned, Spatchcock…
  const num = (v, unit) => (v ? `${v}${unit === 'lb' ? ' lb' : ''}` : print ? '' : '<span class="muted">–</span>');
  const last = s.compare ? s.compare.from.slice(0, 4) : null;   // last year's same holiday, beside this year's
  const head = `<h3 class="dg-title">${ICON.table}Summary <small class="muted">${s.orders} order${s.orders === 1 ? '' : 's'}${s.to >= todayISO() ? ' so far' : ''}${last ? ` · last year ${s.compare.orders} orders` : ''} · phone and website together</small></h3>`;

  // 1) The whole holiday at a glance: how much of everything, per day — for ordering meat.
  let grid = '';
  if (s.days.length > 1) {
    const span = s.days.length + 2 + xs.length + (last ? 1 : 0);
    const body = s.groups.map((g) => `<tr class="dg-cat"><th colspan="${span}">${esc(g.category)}</th></tr>${g.rows.map((r) => `<tr>
        <th scope="row">${esc(r.label)}</th>${s.days.map((d) => `<td>${num(r.days[d], r.unit)}</td>`).join('')}
        <td class="dg-total"><b>${num(r.total, r.unit)}</b></td>${xs.map((x) => `<td class="dg-extra">${num(r.extras?.[x]?.total)}</td>`).join('')}${last ? `<td class="dg-last">${num(r.last, r.unit)}</td>` : ''}</tr>`).join('')}`).join('');
    grid = `<section class="dg sumgrid"><h4 class="cs-sub">All ${s.days.length} days — totals</h4>
      <div class="dg-wrap"><table class="daygrid"><thead><tr><th>Item</th>${s.days.map((d) => `<th class="dg-day">${esc(shortDay(d))}<small>${s.day_orders?.[d] || 0} orders</small></th>`).join('')}<th class="dg-total">Total</th>${xs.map((x) => `<th class="dg-extra">${esc(x)}</th>`).join('')}${last ? `<th class="dg-last">Last year<small>${last}</small></th>` : ''}</tr></thead>
      <tbody>${body}</tbody></table></div></section>`;
  }

  // 2) A cut sheet per pickup day — what to cut that day, the way the back works.
  const sheets = s.days.filter((d) => s.groups.some((g) => g.rows.some((r) => r.days[d]))).map((d) => cutSheetHtml(s, d, print)).join('');
  return `${head}${grid}${sheets ? `${s.days.length > 1 ? `<h4 class="cs-sub">${ICON.scissors}Cut sheets — one per day</h4>` : ''}<div class="cs-list">${sheets}</div>` : ''}`;
}

// One day's cut sheet: rib roasts by size with Crack & tie and Regular side by side (no subtracting),
// then everything else grouped by meat, with any extras (seasoned, spatchcock…) beside it.
function cutSheetHtml(s, d, print) {
  const rows = s.groups.flatMap((g) => g.rows.map((r) => ({ ...r, category: g.category })));
  const xs = s.extras || [];
  const ct = xs.find((x) => /crack/i.test(x));
  // Rib roasts: rows keyed "<item>:size:<ribs>"
  const roasts = new Map();
  for (const r of rows) {
    const m = r.key?.match(/^(.*):size:(\d+)$/);
    if (!m || !r.days[d]) continue;
    const name = r.label.split(' — ')[0];
    if (!roasts.has(m[1])) roasts.set(m[1], { name, sizes: [] });
    roasts.get(m[1]).sizes.push({ ribs: Number(m[2]), n: r.days[d], ct: ct ? r.extras?.[ct]?.days[d] || 0 : 0 });
  }
  const ribTables = [...roasts.values()].map((x) => {
    const sizes = x.sizes.sort((a, b) => a.ribs - b.ribs);
    const t = sizes.reduce((acc, z) => ({ n: acc.n + z.n, ct: acc.ct + z.ct, ribs: acc.ribs + z.n * z.ribs }), { n: 0, ct: 0, ribs: 0 });
    const cell = (v, cls = '') => `<td class="${cls}">${v || (print ? '' : '<span class="muted">–</span>')}</td>`;
    return `<div class="cs-block cs-rib">
      <h5>${esc(x.name)} <small>${t.ribs} ribs · ${t.n} roast${t.n === 1 ? '' : 's'}</small></h5>
      <table class="cs-table"><thead><tr><th>Size</th><th>Roasts</th>${ct ? '<th class="cs-ct">Crack &amp; tie</th><th>Regular</th>' : ''}</tr></thead>
      <tbody>${sizes.map((z) => `<tr><th scope="row">${z.ribs} rib${z.ribs === 1 ? '' : 's'}</th>${cell(`<b>${z.n}</b>`)}${ct ? `${cell(z.ct, 'cs-ct')}${cell(z.n - z.ct)}` : ''}</tr>`).join('')}</tbody>
      <tfoot><tr><th scope="row">Total</th><td><b>${t.n}</b></td>${ct ? `<td class="cs-ct"><b>${t.ct}</b></td><td><b>${t.n - t.ct}</b></td>` : ''}</tr></tfoot></table></div>`;
  }).join('');
  // Everything else that day (skip the rib-roast lines shown above and their rib totals).
  const ribKeys = [...roasts.keys()];
  const rest = rows.filter((r) => r.days[d] && !/:size:\d+$/.test(r.key || '') && !ribKeys.some((k) => (r.key || '').startsWith(`${k}:`)));
  const cats = [...new Set(rest.map((r) => r.category))];
  const otherXs = xs.filter((x) => x !== ct || !ribKeys.length);
  const lists = cats.map((c) => `<div class="cs-block"><h5>${esc(c)}</h5><table class="cs-table cs-items"><tbody>${rest.filter((r) => r.category === c).map((r) => {
    const extras = otherXs.map((x) => (r.extras?.[x]?.days[d] ? `<span class="cs-x">${esc(x)} ${r.extras[x].days[d]}</span>` : '')).join('');
    return `<tr><th scope="row">${esc(r.label)}${extras ? ` ${extras}` : ''}</th><td><b>${r.days[d]}${r.unit === 'lb' ? ' lb' : ''}</b></td></tr>`;
  }).join('')}</tbody></table></div>`).join('');
  const orders = s.day_orders?.[d] || 0;
  return `<section class="cs">
    <header class="cs-head"><span class="cs-day">${esc(dLong(d))}</span><span class="cs-orders">${orders} order${orders === 1 ? '' : 's'}</span>${ct && ribKeys.length ? `<span class="cs-ctall">Crack &amp; tie: <b>${[...roasts.values()].reduce((n, x) => n + x.sizes.reduce((m, z) => m + z.ct, 0), 0)}</b></span>` : ''}</header>
    <div class="cs-body">${ribTables ? `<div class="cs-col cs-col-rib">${ribTables}</div>` : ''}<div class="cs-col">${lists}</div></div>
  </section>`;
}

$('#t-print').addEventListener('click', () => {
  if (!totalsData) return;
  if (tPrefs.group === 'review' && reviewData) {
    $('#print-area').innerHTML = `<div class="pl pl-review"><h1>${esc(totalsTitle())}</h1>
      <p class="pl-meta">Printed ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>${reviewHtml(reviewData, true)}</div>`;
    window.print();
    return;
  }
  $('#print-area').innerHTML = `<div class="pl">
    <h1>${esc(totalsTitle())}</h1>
    <p class="pl-meta">${totalsData.totals.orders} orders · ${totalsData.totals.lb} lb + ${totalsData.totals.each} pieces · printed ${new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}</p>
    ${tPrefs.group === 'summary' ? summaryHtml(summaryData, true) : `${dayGridHtml(totalsData, true)}
    ${tPrefs.group === 'cut' ? byCutHtml(totalsData, true) : totalsHtml(totalsData, true)}`}</div>`;
  window.print();
});

// 🖨 Pick lists: like the printed tabs of the holiday sheets. A page per item with every customer, their choices,
// pickup day, initials, a box to tick when it's picked up, and the item's totals by day.
// "Prime Rib Roast (ribs)" → "Ribs", "Filet Roast — Whole" → "Whole", "Prime Rib Roast · Crack & tie" → "Crack & tie".
function pickTotalLabel(label, name) {
  const rest = label.startsWith(name) ? label.slice(name.length).replace(/^\s*[—·]\s*/, '').trim() : label;
  if (!rest) return 'All';
  const inner = rest.match(/^\((.*)\)$/);
  const t = inner ? inner[1] : rest;
  return t.charAt(0).toUpperCase() + t.slice(1);
}
async function printPickLists() {
  const [from, to] = currentRange();
  if (!from || !to) return;
  const p = new URLSearchParams({ from, to, show: $('#t-show').value });   // every order, phone and website
  const d = await api(`/api/admin/reports/holiday-picklists?${p}`);
  if (!d.lists.length) { uiAlert('No holiday items for these days yet.', { tone: 'info' }); return; }
  const title = totalsTitle();
  const printed = new Date().toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' });
  const page = (l) => `<section class="pk">
    <div class="pk-head"><span>${esc(title)}</span><span>As of ${esc(printed)}</span></div>
    <h2>${esc(l.name)}${l.hint ? ` <small>${esc(l.hint)}</small>` : ''}</h2>
    <table class="pk-t"><thead><tr><th></th><th>#</th><th>Name</th><th>Phone</th><th>Order</th><th>Pick up</th><th>Taken by</th><th>Notes</th></tr></thead>
    <tbody>${l.entries.map((e) => `<tr class="${e.picked_up ? 'done' : ''}"><td class="pk-box">${e.picked_up ? '☑' : '☐'}</td><td>${e.number}</td>
      <td><b>${esc(e.name)}</b>${e.online ? ' <small>(website)</small>' : ''}</td><td>${esc(fmtPhone(e.phone))}</td>
      <td><b>${e.qty > 1 ? `${e.qty} × ` : ''}${esc(e.choices || '—')}</b></td><td>${esc(shortDay(e.date))}${e.time ? ` ${esc(clock(e.time))}` : ''}</td>
      <td>${esc(e.taken_by)}</td><td>${esc(e.note)}</td></tr>`).join('')}</tbody></table>
    <table class="pk-tot"><thead><tr><th>Totals</th>${d.days.map((x) => `<th>${esc(shortDay(x))}</th>`).join('')}<th>Total</th></tr></thead>
    <tbody>${l.totals.map((t) => `<tr><th>${esc(pickTotalLabel(t.label, l.name))}</th>${d.days.map((x) => `<td>${t.days[x] ? `${t.days[x]}${t.unit === 'lb' ? ' lb' : ''}` : ''}</td>`).join('')}
      <td><b>${t.total}${t.unit === 'lb' ? ' lb' : ''}</b></td></tr>`).join('')}</tbody></table>
  </section>`;
  $('#print-area').innerHTML = `<div class="pl pks">${d.lists.map(page).join('')}</div>`;
  window.print();
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#t-picklists')) printPickLists().catch((err) => { if (!(err instanceof AuthError)) uiAlert(err.message); });
});

$('#t-csv').addEventListener('click', () => {
  if (tPrefs.group === 'review' && reviewData) {
    const blob = new Blob(['\ufeff' + reviewCsv(reviewData)], { type: 'text/csv;charset=utf-8' });
    const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: `${(prepHoliday?.name || 'holiday').replace(/[^\w ]+/g, '').trim().replace(/\s+/g, '-')}-review.csv` });
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    return;
  }
  if (!totalsData) return;
  const cell = (v) => { const s = String(v ?? ''); return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const lines = [['Meat', 'Item', 'Cut', 'Pounds', 'Pieces', 'Orders', 'Sales ($)']];
  if (tPrefs.group === 'summary' && summaryData) {
    const last = summaryData.compare ? [`Last year (${summaryData.compare.from.slice(0, 4)})`] : [];
    const xs = summaryData.extras || [];
    // Each extra per day too: "Sat, Dec 19 · Crack & tie"
    const xDays = xs.flatMap((x) => summaryData.days.map((d) => [x, d]));
    lines.splice(0, 1, ['', 'Item', ...summaryData.days.map(shortDay), 'Total', ...xs, ...xDays.map(([x, d]) => `${shortDay(d)} · ${x}`), ...last]);
    for (const g of summaryData.groups) {
      for (const r of g.rows) lines.push([g.category, r.label, ...summaryData.days.map((d) => r.days[d] || 0), r.total, ...xs.map((x) => r.extras?.[x]?.total || 0),
        ...xDays.map(([x, d]) => r.extras?.[x]?.days[d] || 0), ...(last.length ? [r.last] : [])]);
    }
  } else if (tPrefs.group === 'cut') {
    lines.splice(0, 1, ['Cut', 'Item', 'How many', 'Pounds', 'Pieces', 'Orders', 'Request']);
    for (const c of cutsShown(totalsData)) {
      if (c.kind === 'request') for (const n of c.notes) lines.push([c.cut, n.item, '', n.unit === 'lb' ? n.qty : '', n.unit === 'lb' ? '' : n.qty, 1, n.note]);
      else for (const i of c.items) lines.push([c.cut, i.name, i.count, i.lb, i.each, i.orders, '']);
    }
  } else for (const it of totalsData.items) {
    lines.push([it.category, it.name, 'ALL', it.lb, it.each, it.orders, (it.revenue_cents / 100).toFixed(2)]);
    if (it.cuts.length > 1 || it.cuts.some((c) => c.cut)) {
      for (const c of it.cuts) {
        lines.push([it.category, it.name, `${c.cut || '(no special cut)'}${c.packs?.length ? ` (in ${c.packs.join(', ')} packs)` : ''}`, c.lb, c.each, c.orders, '']);
      }
    }
  }
  const g = tPrefs.group === 'summary' ? null : dayGridData(totalsData);
  if (g && g.rows.length) {
    lines.push([], ['Day by day'], [g.kind === 'cut' ? 'Cut' : 'Item', ...g.days.map((x) => (x.date ? shortDay(x.date) : 'No date')), 'Total']);
    for (const r of g.rows) lines.push([r.label, ...r.cells.map((v) => dayAmountText(g.kind, v)), dayAmountText(g.kind, r.total)]);
    if (g.foot) lines.push(['All items', ...g.days.map((x) => fmtQty(x.lb, x.each)), fmtQty(totalsData.totals.lb, totalsData.totals.each)]);
  }
  const csv = '﻿' + [[totalsTitle()], [], ...lines].map((l) => l.map(cell).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  a.download = `${tPrefs.mode === 'prep' ? 'prep-list' : 'sales'}-${todayISO()}.csv`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

// ================= New order =================
let products = [];
$('#n-status').innerHTML = Object.entries(STATUSES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('');

async function startNewOrder(customerId) {
  $('#new-form').reset();
  fillSlotSelects();
  nSlots = {};
  showError($('#new-error'), '');
  $('#n-match').classList.add('hidden');
  $('#n-date').value = todayISO();
  $('#n-items').innerHTML = '';
  $('#n-address-field').classList.add('hidden');
  addItemRow();
  heLines = [];
  renderHeLines();
  try { $('#n-by').value = localStorage.getItem('taken-by') || ''; } catch { /* ignore */ }
  setupHoliday().catch(() => {});
  try {
    if (!products.length) products = await api('/api/products');
    $('#product-names').innerHTML = products.map((p) => `<option value="${esc(p.name)}"></option>`).join('');
    const all = await api('/api/admin/customers');
    customers = all;
    $('#customer-names').innerHTML = all.map((c) => `<option value="${esc(c.name)}">${esc(c.phone ? fmtPhone(c.phone) : c.email || '')}</option>`).join('');
    if (customerId) {
      const c = all.find((x) => String(x.id) === String(customerId));
      if (c) { $('#n-name').value = c.name; $('#n-phone').value = c.phone || ''; $('#n-email').value = c.email || ''; showMatch(c); }
    }
  } catch (err) { if (!(err instanceof AuthError)) console.error(err); }
  $('#n-name').focus();
}

function showMatch(c) {
  $('#n-match').innerHTML = c ? `✓ Existing customer — this order will be added to <b>${esc(fmtName(c.name))}</b>'s history.` : '';
  $('#n-match').classList.toggle('hidden', !c);
}
$('#n-name').addEventListener('change', () => {
  const name = $('#n-name').value.trim().toLowerCase();
  const c = customers.find((x) => x.name.toLowerCase() === name);
  if (c) {
    if (!$('#n-phone').value) $('#n-phone').value = c.phone || '';
    if (!$('#n-email').value) $('#n-email').value = c.email || '';
  }
  showMatch(c);
});
// Show how full each slot is for the chosen pickup day (staff can still book a full slot).
let nSlots = {};
let nClosed = null;
async function refreshNewOrderSlots() {
  const date = $('#n-pickup').value;
  nSlots = {};
  nClosed = null;
  const chosen = $('#n-time').value;
  if (!date) { fillSlotSelects(); $('#n-time').value = chosen; return; }
  const d = await api(`/api/admin/slots?date=${date}`).catch(() => null);
  if (!d) return;
  for (const s of d.slots) nSlots[s.start] = s;
  if (d.closed) {
    // Closed day (e.g. Monday): staff can still book it for a special arrangement, after a warning.
    nClosed = d.day;
    fillSlotSelects();
    $('#n-time').value = chosen;
    return;
  }
  $('#n-time').innerHTML = '<option value="">Any time</option>' + d.slots.map((s) =>
    `<option value="${s.start}">${slotLabel(s.start)} — ${s.count}${s.max ? `/${s.max}` : ''} orders${s.full ? ' · FULL' : ''}</option>`).join('');
  $('#n-time').value = chosen;
}
$('#n-pickup').addEventListener('change', () => refreshNewOrderSlots());

$('#n-fulfillment').addEventListener('change', (e) => $('#n-address-field').classList.toggle('hidden', e.target.value !== 'delivery'));

function addItemRow() {
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td data-label="Item"><input class="i-name" list="product-names" placeholder="e.g. Ribeye Steak" aria-label="Item"></td>
    <td data-label="Qty"><input class="i-qty" type="number" min="0" step="any" value="1" aria-label="Quantity"></td>
    <td data-label="Unit"><select class="i-unit" aria-label="Unit"><option value="lb">lb</option><option value="each">each</option></select></td>
    <td data-label="Price ($)"><input class="i-price" type="number" min="0" step="0.01" placeholder="0.00" aria-label="Price per unit"></td>
    <td data-label="Cut"><input class="i-cut" placeholder="optional" aria-label="Cut instructions"></td>
    <td data-label="Total" class="num i-total">$0.00</td>
    <td><button type="button" class="link danger i-remove" aria-label="Remove item">${ICON.x}</button></td>`;
  $('#n-items').appendChild(tr);
  tr.querySelector('.i-name').focus();
}
$('#n-add-item').addEventListener('click', addItemRow);
$('#n-items').addEventListener('click', (e) => {
  if (!e.target.matches('.i-remove')) return;
  e.target.closest('tr').remove();
  if (!$('#n-items').children.length) addItemRow();
  updateNewTotal();
});
$('#n-items').addEventListener('change', (e) => {
  if (!e.target.matches('.i-name')) return;
  // Fill in price & unit from the product list.
  const p = products.find((x) => x.name.toLowerCase() === e.target.value.trim().toLowerCase());
  const tr = e.target.closest('tr');
  if (p) {
    tr.querySelector('.i-unit').value = p.unit;
    if (!tr.querySelector('.i-price').value) tr.querySelector('.i-price').value = (p.price_cents / 100).toFixed(2);
  }
  updateNewTotal();
});
$('#n-items').addEventListener('input', updateNewTotal);

function newOrderItems() {
  return [...$('#n-items').children].map((tr) => ({
    name: tr.querySelector('.i-name').value.trim(),
    quantity: Number(tr.querySelector('.i-qty').value),
    unit: tr.querySelector('.i-unit').value,
    unit_price_cents: Math.round(Number(tr.querySelector('.i-price').value || 0) * 100),
    cut_instructions: tr.querySelector('.i-cut').value.trim(),
    tr,
  }));
}
function updateNewTotal() {
  let total = 0;
  for (const it of newOrderItems()) {
    const line = Math.round((it.quantity || 0) * it.unit_price_cents);
    it.tr.querySelector('.i-total').textContent = money(line);
    if (it.name) total += line;
  }
  for (const it of heItems()) total += it.quantity * it.unit_price_cents;
  const noEstimate = heLines.some((l) => !hePrice(l));
  const estimate = heLines.some((l) => l.m.scale && hePrice(l));
  $('#n-total').textContent = `${estimate ? '≈ ' : ''}${money(total)}${noEstimate ? ' + scale prices' : estimate ? ' (until weighed)' : ''}`;
}

// ================= Holiday items (phone orders) =================
// The holiday sheets as a menu: tap Prime Rib, then 5 (ribs) and Crack & tie; tap a pickup day.
let holidayMenuData = null;
let heLines = [];      // { id, m: menu item, qty, picks: { field: value }, note, tried }
let heSeq = 0;
const YESNO = [{ v: 'Yes' }, { v: 'No' }];
// The estimate for meat priced at the scale (same rules as src/holiday-menu.js estimateCents): 5 ribs ≈ $412.
function estimateCents(m, picks = {}) {
  const e = m?.est;
  if (!e) return 0;
  const part = (spec, fallback) => {
    if (spec == null) return fallback;
    if (typeof spec === 'number') return spec;
    const [field, rule] = Object.entries(spec)[0];
    const v = picks[field] ?? (rule && typeof rule === 'object' ? ('No' in rule ? 'No' : '*' in rule ? '*' : null) : null);
    if (v == null || v === '') return null;
    if (rule === 'range') { const [a, b] = String(v).split('-').map(Number); return b ? (a + b) / 2 : a || null; }
    if (typeof rule === 'number') return Number(v) * rule || null;
    return rule[v] ?? null;
  };
  const [a, b] = e.each != null ? [part(e.each), part(e.times, 1)] : [part(e.lb), part(e.perLb)];
  return a == null || b == null ? 0 : Math.round(a * b);
}
const hePrice = (l) => {
  if (l.m.scale) return estimateCents(l.m, l.picks);   // meat: an estimate until the scale price is typed
  for (const f of l.m.fields || []) {
    const c = (f.choices || []).find((x) => x.v === l.picks[f.key]);
    if (c?.price != null) return c.price;
  }
  return l.m.price || 0;
};
const heMissingField = (l) => (l.m.fields || []).find((f) => f.required && !l.picks[f.key]);
function heItems() {
  return heLines.map((l) => ({
    name: l.m.name, quantity: l.qty, unit: 'each', unit_price_cents: hePrice(l), by_scale: Boolean(l.m.scale), cut_instructions: '',
    options: [
      ...(l.m.fields || []).filter((f) => l.picks[f.key]).map((f) => (f.kind === 'yesno'
        ? { label: f.label, value: l.picks[f.key], kind: l.picks[f.key] === 'Yes' ? 'yes' : 'no' }
        : { label: f.label, value: String(l.picks[f.key]), kind: 'choice' })),
      ...(l.note.trim() ? [{ label: 'Special requests', value: l.note.trim(), kind: 'note' }] : []),
    ],
  }));
}
let heStock = null;   // the coming holiday's stock: what's left of each item (website + phone orders so far)
const heStockRow = (key) => {
  if (!heStock) return null;
  for (const it of heStock.items) { if (it.key === key) return { ...it, it }; for (const c of it.choices) if (c.key === key) return { ...c, it }; }
  return null;
};
const heLeftTag = (key) => {
  const r = heStockRow(key);
  if (!r || r.have == null) return '';
  return r.left <= 0 ? ' <small class="he-left out">sold out</small>' : ` <small class="he-left ${r.left <= Math.max(2, r.have * 0.1) ? 'low' : ''}">${fmtN(r.left)}${esc(stockUnit(r.it, r.left))} left</small>`;
};
// How much of the stock this order would take: ribs (roasts × ribs) or pieces, for the item and its size.
function heNeeds() {
  const need = new Map();
  const add = (k, n) => need.set(k, (need.get(k) || 0) + n);
  for (const l of heLines) {
    const it = heStock?.items.find((x) => x.key === l.m.key);
    if (!it) continue;
    if (it.sum_key) { const v = Number(l.picks[it.sum_key]); if (v > 0) add(it.key, v * l.qty); continue; }
    add(it.key, l.qty);
    if (it.split_key && l.picks[it.split_key]) add(`${it.key}|${l.picks[it.split_key]}`, l.qty);
  }
  return need;
}
async function loadHeStock(key) {
  heStock = await api(`/api/admin/holidays/${encodeURIComponent(key)}/stock`).catch(() => null);
  document.querySelectorAll('[data-he-add]').forEach((b) => {
    const r = heStockRow(b.dataset.heAdd);
    b.classList.toggle('sold-out', Boolean(r && r.have != null && r.left <= 0));
    b.innerHTML = `${esc(holidayMenuData.find((m) => m.key === b.dataset.heAdd)?.name || '')}${heLeftTag(b.dataset.heAdd)}`;
  });
  if (heLines.length) renderHeLines();
}
async function setupHoliday() {
  if (!holidayMenuData) holidayMenuData = await api('/api/admin/holiday-menu');
  const hols = await api('/api/admin/holidays');
  // The holiday coming up (or on now): its pickup days become buttons.
  const today = todayISO();
  const h = hols.find((x) => x.to >= today && x.from <= addDays(45));
  $('#n-holiday').classList.toggle('hidden', !h);
  if (!h) return;
  $('#he-title').textContent = `${h.name} items`;
  const days = [];
  for (let d = h.from < today ? today : h.from; d <= h.to; d = shiftDay(d, 1)) days.push(d);
  $('#he-days').innerHTML = `<span class="lbl">Pickup day</span>${days.map((d) => `<button type="button" class="he-day" data-he-day="${d}">${
    esc(new Date(d + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' }))}</button>`).join('')}`;
  const cats = [...new Set(holidayMenuData.map((m) => m.category))];
  $('#he-menu').innerHTML = cats.map((c) => `<div class="he-cat"><span class="he-cat-name">${esc(c)}</span>${
    holidayMenuData.filter((m) => m.category === c).map((m) => `<button type="button" class="he-item" data-he-add="${m.key}">${esc(m.name)}</button>`).join('')}</div>`).join('');
  markHeDay();
  heStock = null;
  loadHeStock(h.key).catch(() => {});
}
const markHeDay = () => document.querySelectorAll('[data-he-day]').forEach((b) => b.classList.toggle('on', b.dataset.heDay === $('#n-pickup').value));
function heLineHtml(l) {
  const price = hePrice(l);
  const each = `${money(price)}${l.qty > 1 ? ` × ${l.qty} = ${money(price * l.qty)}` : ''}`;
  const priceTxt = l.m.scale ? (price ? `≈ ${each} · priced at the scale` : 'priced at the scale') : price ? each : 'price at pickup';
  return `<div class="he-line" data-line="${l.id}">
    <div class="he-lhead"><b>${esc(l.m.name)}</b><span class="muted he-price">${priceTxt}${l.m.hint ? ` · ${esc(l.m.hint)}` : ''}</span>
      <span class="he-qty"><button type="button" data-he-q="-1" aria-label="One less">−</button><b>${l.qty}</b><button type="button" data-he-q="1" aria-label="One more">＋</button></span>
      <button type="button" class="link danger" data-he-remove aria-label="Remove ${esc(l.m.name)}">${ICON.x}</button></div>
    ${(l.m.fields || []).map((f) => {
      const other = f.kind === 'count' && l.picks[f.key] && !f.choices.some((c) => c.v === l.picks[f.key]) ? l.picks[f.key] : '';
      return `<div class="he-field ${l.tried && f.required && !l.picks[f.key] ? 'missing' : ''}"><span class="he-flabel">${esc(f.label)}</span>${
        (f.kind === 'yesno' ? YESNO : f.choices).map((c) => `<button type="button" class="he-chip ${l.picks[f.key] === c.v ? 'on' : ''}" data-he-field="${f.key}" data-he-val="${esc(c.v)}">${esc(c.v)}${f.kind === 'choice' ? heLeftTag(`${l.m.key}|${c.v}`) : ''}</button>`).join('')}${
        f.kind === 'count' ? `<input type="number" class="he-other" min="1" step="1" data-he-other="${f.key}" placeholder="other" value="${esc(other)}" aria-label="${esc(f.label)}: another number">` : ''}</div>`;
    }).join('')}
    <input class="he-note" data-he-note placeholder="Note for this item (optional)" value="${esc(l.note)}" aria-label="Note for ${esc(l.m.name)}">
  </div>`;
}
function renderHeLines() {
  $('#he-lines').innerHTML = heLines.map(heLineHtml).join('');
  $('#n-items-title').textContent = heLines.length ? 'Other items' : 'Items';
  updateNewTotal();
}
const heLineOf = (el) => heLines.find((l) => String(l.id) === el.closest('[data-line]')?.dataset.line);
$('#n-holiday').addEventListener('click', (e) => {
  const day = e.target.closest('[data-he-day]');
  if (day) {
    $('#n-pickup').value = day.dataset.heDay;
    markHeDay();
    refreshNewOrderSlots();
    return;
  }
  const add = e.target.closest('[data-he-add]');
  if (add) {
    const m = holidayMenuData.find((x) => x.key === add.dataset.heAdd);
    heLines.push({ id: ++heSeq, m, qty: 1, picks: {}, note: '', tried: false });
    renderHeLines();
    $('#he-lines').lastElementChild?.scrollIntoView({ block: 'nearest' });
    return;
  }
  const l = heLineOf(e.target);
  if (!l) return;
  const chip = e.target.closest('[data-he-field]');
  if (chip) {
    const f = chip.dataset.heField;
    l.picks[f] = l.picks[f] === chip.dataset.heVal ? undefined : chip.dataset.heVal;   // tap again to undo
  } else if (e.target.closest('[data-he-q]')) {
    l.qty = Math.max(1, Math.min(99, l.qty + Number(e.target.closest('[data-he-q]').dataset.heQ)));
  } else if (e.target.closest('[data-he-remove]')) {
    heLines = heLines.filter((x) => x !== l);
  } else return;
  renderHeLines();
});
$('#n-holiday').addEventListener('input', (e) => {
  const l = heLineOf(e.target);
  if (!l) return;
  if (e.target.matches('[data-he-note]')) l.note = e.target.value;
  if (e.target.matches('[data-he-other]')) {
    const n = Math.round(Number(e.target.value));
    l.picks[e.target.dataset.heOther] = n > 0 ? String(n) : undefined;
    e.target.closest('.he-field').querySelectorAll('.he-chip').forEach((b) => b.classList.toggle('on', b.dataset.heVal === l.picks[e.target.dataset.heOther]));
  }
});
$('#n-pickup').addEventListener('change', markHeDay);

$('#new-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  showError($('#new-error'), '');
  const missing = heLines.find(heMissingField);
  if (missing) {
    for (const l of heLines) l.tried = true;
    renderHeLines();
    $('#he-lines .he-field.missing')?.scrollIntoView({ block: 'center' });
    return showError($('#new-error'), `${missing.m.name}: choose the ${heMissingField(missing).label.toLowerCase()}.`);
  }
  const items = [...heItems(), ...newOrderItems().filter((it) => it.name).map(({ tr, ...it }) => it)];
  if (!items.length) return showError($('#new-error'), 'Add at least one item.');
  // Holiday stock: say so before taking more than is left.
  const short = [...heNeeds()].map(([k, n]) => ({ r: heStockRow(k), n })).filter(({ r, n }) => r && r.have != null && n > r.left);
  if (short.length && !(await uiConfirm(`${short.map(({ r, n }) => `• ${r.it.name}${r.key.includes('|') ? ` — ${r.label}` : ''}: ${r.left <= 0 ? 'sold out' : `only ${fmtN(r.left)}${stockUnit(r.it, r.left)} left`} (this order: ${fmtN(n)})`).join('\n')}`, { title: 'Not enough left', ok: 'Take the order anyway', cancel: 'Go back', tone: 'warn' }))) return;
  const by = $('#n-by').value.trim().toUpperCase();
  try { localStorage.setItem('taken-by', by); } catch { /* ignore */ }
  if (nClosed && !(await uiConfirm(`The shop is normally closed on ${nClosed}s.`, { title: 'Book a pickup on a closed day?', ok: 'Book it anyway', cancel: 'Go back', tone: 'warn' }))) return;
  const slot = nSlots[$('#n-time').value];
  if (slot?.full && !(await uiConfirm(`The ${slotLabel(slot.start)} slot already has ${slot.count} orders (the most is ${slot.max}).`, { title: 'That pickup time is full', ok: 'Add it anyway', cancel: 'Pick another time', tone: 'warn' }))) return;
  const btn = e.submitter || $('#new-form button[type=submit]');
  btn.disabled = true;
  try {
    const o = await api('/api/admin/orders', jsonOpts('POST', {
      name: $('#n-name').value, phone: $('#n-phone').value, email: $('#n-email').value,
      order_date: $('#n-date').value, pickup_date: $('#n-pickup').value, pickup_time: $('#n-time').value, status: $('#n-status').value,
      fulfillment: $('#n-fulfillment').value, delivery_address: $('#n-address').value, notes: $('#n-notes').value,
      taken_by: by, items,
    }));
    location.hash = `customer/${o.customer_id}`;
  } catch (err) {
    if (!(err instanceof AuthError)) showError($('#new-error'), err.message);
    window.scrollTo(0, 0);
  } finally { btn.disabled = false; }
});

// ================= Import from Excel =================
let fields = [];
let sheet = null;   // { headers, rows, mapping, sheets, sheet }
let importFile = null;

function importStep(n) {
  for (const i of [1, 2, 3]) $(`#import-step${i}`).classList.toggle('hidden', i !== n);
}

async function previewFile(file, sheetName) {
  showError($('#import-error'), '');
  importFile = file;
  $('#file-drop span').innerHTML = `Reading <b>${esc(file.name)}</b>…`;
  try {
    if (!fields.length) fields = await api('/api/admin/import/fields');
    const qs = new URLSearchParams({ filename: file.name, sheet: sheetName || '' });
    sheet = await api(`/api/admin/import/preview?${qs}`, {
      method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file,
    });
  } catch (err) {
    if (!(err instanceof AuthError)) showError($('#import-error'), err.message);
    $('#file-drop span').innerHTML = '<b>Click to choose a file</b> or drag it here';
    $('#import-file').value = '';
    return;
  }
  $('#file-drop span').innerHTML = '<b>Click to choose a file</b> or drag it here';
  renderMapping();
  importStep(2);
}

function renderMapping() {
  $('#import-file-info').textContent = `${importFile.name}${sheet.sheet ? ` — sheet "${sheet.sheet}"` : ''}${sheet.kind === 'holiday-sheets' ? '' : ` · ${sheet.rows.length} rows`}`;
  $('#sheet-field').classList.toggle('hidden', (sheet.sheets || []).length < 2);
  $('#import-sheet').innerHTML = (sheet.sheets || []).map((s) => `<option ${s === sheet.sheet ? 'selected' : ''}>${esc(s)}</option>`).join('');
  const colOptions = (sel) => `<option value="">— not in sheet —</option>` +
    sheet.headers.map((h, i) => `<option value="${i}" ${String(sel) === String(i) ? 'selected' : ''}>${esc(h)}</option>`).join('');
  $('#mapping').innerHTML = fields.map((f) => `
    <label class="map-row ${sheet.mapping[f.key] != null ? 'mapped' : ''}">
      <span>${esc(f.label)}${['customer_name', 'product'].includes(f.key) ? ' *' : ''}</span>
      <select data-field="${f.key}">${colOptions(sheet.mapping[f.key])}</select>
    </label>`).join('');
  $('#import-rowcount').textContent = sheet.rows.length;
  // The website store's own order export, or the shop's holiday workbook: nothing to match up.
  const ecwid = sheet.kind === 'ecwid';
  const book = sheet.kind === 'holiday-sheets';
  document.querySelectorAll('#import-step2 .imp-map').forEach((el) => el.classList.toggle('hidden', ecwid || book));
  $('#import-ecwid').classList.toggle('hidden', !ecwid && !book);
  $('#import-holiday-field').classList.toggle('hidden', !book);
  $('#import-ecwid').innerHTML = ecwid ? `${ICON.store}<b>The website store's order export:</b> ${sheet.orders.toLocaleString()} orders.
    They come in like website orders do: items with their choices (sizes, crack &amp; tie…), pickup days and times, paid or not.
    Past orders are marked picked up. An order already in the program is skipped, so it's never counted twice, even once the store is connected.`
    : book ? `${ICON.holiday}<b>A holiday order workbook:</b> ${sheet.count} rows on ${sheet.tabs.length} tabs (${esc(sheet.tabs.slice(0, 6).join(', '))}${sheet.tabs.length > 6 ? '…' : ''}),
    pickup days ${esc(sheet.days.join(', ') || '—')}. Each customer's rows on all the tabs become one order per pickup day, with the same items
    and choices as the holiday menu.${sheet.online ? ` The ${sheet.online} "O … ONLINE" rows are skipped: website orders come from the store's own export.` : ''}` : '';
  $('#import-go').innerHTML = ecwid ? `Import ${sheet.orders.toLocaleString()} orders` : book ? `Import ${sheet.count} rows`
    : `Import <span id="import-rowcount">${sheet.rows.length}</span> rows`;
  if (book) {
    api('/api/admin/holidays').then((hols) => {
      // Guess the holiday from the file name ("2025 - Christmas - 4 day…").
      const f = importFile.name.toLowerCase();
      const guess = hols.find((h) => f.includes(h.from.slice(0, 4)) && f.includes(h.name.replace(/[^a-z ]/gi, '').trim().split(' ')[0].toLowerCase()));
      $('#import-holiday').innerHTML = '<option value="">Choose…</option>' + hols.map((h) => `<option value="${esc(h.key)}" ${guess?.key === h.key ? 'selected' : ''}>${esc(h.name)} · ${esc(shortDay(h.from))} – ${esc(shortDay(h.to))}</option>`).join('');
    }).catch(() => {});
  }
  if (!ecwid && !book) renderPreview();
}

function cellDisplay(v) {
  if (typeof v === 'string' && /^1899-12-3\dT\d\d:\d\d/.test(v)) return clock(v.slice(11, 16));   // an Excel time
  if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T00:00:00/.test(v)) return v.slice(0, 10);
  return v;
}
function renderPreview() {
  const mappedCols = new Map(Object.entries(sheet.mapping).filter(([, v]) => v !== '' && v != null).map(([k, v]) => [Number(v), k]));
  const label = (k) => fields.find((f) => f.key === k)?.label;
  $('#import-preview').innerHTML = `
    <thead><tr>${sheet.headers.map((h, i) => `<th class="${mappedCols.has(i) ? 'mapped' : 'unmapped'}">${esc(h)}${mappedCols.has(i) ? `<div class="maps-to">→ ${esc(label(mappedCols.get(i)))}</div>` : '<div class="maps-to">not imported</div>'}</th>`).join('')}</tr></thead>
    <tbody>${sheet.rows.slice(0, 8).map((r) => `<tr>${r.map((v, i) => `<td class="${mappedCols.has(i) ? '' : 'unmapped'}">${esc(cellDisplay(v))}</td>`).join('')}</tr>`).join('')}</tbody>`;
}

$('#mapping').addEventListener('change', (e) => {
  const f = e.target.dataset.field;
  if (!f) return;
  if (e.target.value === '') delete sheet.mapping[f]; else sheet.mapping[f] = Number(e.target.value);
  e.target.closest('.map-row').classList.toggle('mapped', e.target.value !== '');
  renderPreview();
});
$('#import-sheet').addEventListener('change', (e) => previewFile(importFile, e.target.value));
$('#import-file').addEventListener('change', (e) => { if (e.target.files[0]) previewFile(e.target.files[0]); });
const drop = $('#file-drop');
['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
drop.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files[0]) previewFile(e.dataTransfer.files[0]); });

function resetImport() {
  sheet = null; importFile = null;
  $('#import-file').value = '';
  showError($('#import-error'), '');
  showError($('#import-error2'), '');
  importStep(1);
}
$('#import-cancel').addEventListener('click', resetImport);
$('#import-again').addEventListener('click', resetImport);

$('#import-go').addEventListener('click', async () => {
  showError($('#import-error2'), '');
  const btn = $('#import-go');
  btn.disabled = true;
  btn.firstChild.textContent = 'Importing… ';
  try {
    if (sheet.kind === 'holiday-sheets' && !$('#import-holiday').value) throw new Error('Choose which holiday this workbook is for.');
    const r = await api('/api/admin/import', jsonOpts('POST', sheet.kind === 'holiday-sheets'
      ? { kind: sheet.kind, book: sheet.book, holiday: $('#import-holiday').value }
      : { headers: sheet.headers, rows: sheet.rows, mapping: sheet.mapping, status: $('#import-status').value }));
    const parts = [
      `<b>${r.orders_created}</b> order${r.orders_created === 1 ? '' : 's'} imported (${r.items_created} items)`,
      `<b>${r.customers_created}</b> new customer${r.customers_created === 1 ? '' : 's'}`,
    ];
    if (r.duplicates) parts.push(`${r.duplicates} already imported before — skipped${r.dates_added ? ` (${r.dates_added} of them now have their delivery day)` : ''}`);
    if (r.online_skipped) parts.push(`${r.online_skipped} website rows ("O … ONLINE") skipped: they come from the store's export`);
    if (r.no_date) parts.push(`${r.no_date} without a pickup day on the sheet`);
    $('#import-result').innerHTML = `<h3 style="margin-top:0;color:inherit">Import finished</h3><p style="margin:0">${parts.join(' · ')}</p>`;
    $('#import-skipped').innerHTML = r.skipped.length ? `
      <h3>${r.skipped.length} row${r.skipped.length === 1 ? '' : 's'} not imported</h3>
      <table><thead><tr><th>Row</th><th>Reason</th></tr></thead><tbody>
      ${r.skipped.slice(0, 200).map((s) => `<tr><td>${s.row}</td><td>${esc(s.reason)}</td></tr>`).join('')}
      </tbody></table>` : '';
    importStep(3);
  } catch (err) {
    if (!(err instanceof AuthError)) showError($('#import-error2'), err.message);
  } finally {
    btn.disabled = false;
    if (sheet?.kind === 'ecwid') btn.textContent = `Import ${sheet.orders.toLocaleString()} orders`;
    else if (sheet?.kind === 'holiday-sheets') btn.textContent = `Import ${sheet.count} rows`;
    else btn.firstChild.textContent = 'Import ';
  }
});

// ================= Prep board =================
const NEXT = {
  new: { status: 'preparing', label: `Start${ICON.play}` },
  preparing: { status: 'ready', label: `Ready${ICON.check}` },
  ready: { status: 'picked_up', label: `Picked up${ICON.check}` },
};
let boardOrders = [];
// Which pickup days are folded on the Prep board ({ 'new|2026-12-18': false }); only what differs from the default.
const boardFold = (() => { try { return JSON.parse(localStorage.getItem('boardFold') || '{}') || {}; } catch { return {}; } })();

function itemLine(it, { checkable = false, weigh = checkable } = {}) {
  const box = checkable
    ? `<input type="checkbox" data-item="${it.id}" ${it.packed ? 'checked' : ''} aria-label="Packed: ${esc(it.product_name)}">`
    : '';
  return `<li class="${it.packed ? 'packed' : ''}"><label>${box}
    <span class="q">${esc(qty(it))}</span>
    <span class="i">${esc(it.product_name)}${cutOrOptions(it)}</span>
  </label>${weigh && byScale(it) ? weighInput(it) : ''}</li>`;
}

// "(+$1.25)" / "(−$2.10)": how far the scale price is from the estimate.
function diffChip(diff) {
  return `<span class="${diff > 0 ? 'w-up' : diff < 0 ? 'w-down' : ''}">(${diff === 0 ? 'no change' : `${diff > 0 ? '+' : '−'}${money(Math.abs(diff))}`})</span>`;
}

// ⚖ Scale price box for a by-the-pound item: type the price the scale printed, and the
// difference from the estimate is worked out from it.
function weighInput(it) {
  const act = it.actual_line_total_cents;
  return `<div class="weigh-row">${ICON.scale}$<input type="number" class="w-in" data-weigh="${it.id}" data-est="${it.line_total_cents}" min="0" step="0.01" inputmode="decimal"
      value="${act != null ? (act / 100).toFixed(2) : ''}" placeholder="scale price" aria-label="Price from the scale for ${esc(it.product_name)}">
    <span class="w-price">${it.line_total_cents ? `<span class="muted">est. ${money(it.line_total_cents)}</span>
      <span class="w-diff">${act != null ? diffChip(act - it.line_total_cents) : ''}</span>` : '<span class="muted">priced at the scale</span>'}</span>
    ${it.actual_quantity != null ? `<span class="muted">(weighed ${it.actual_quantity} lb)</span>` : ''}
  </div>`;
}

// What's left to settle after weighing, with the buttons to do it.
// Payment box: what's been paid, what's owed either way, and the buttons to settle it.
// detail = the full breakdown (customer page); otherwise compact (prep board tickets).
function weighBar(o, { detail = false } = {}) {
  const w = o.weigh;
  if (!w || o.status === 'cancelled') return '';
  const amt = money(Math.abs(w.outstanding_cents));
  const weighed = w.items_weighed > 0;
  const state = w.pending_link ? 'link' : w.pay_state;
  // On tickets, stay quiet when there's nothing to do (paid & not weighed; pay-at-pickup until it's Ready).
  if (!detail && !weighed && !w.adjustments.length
    && (state === 'paid' || ((state === 'pay_at_pickup' || state === 'on_hold') && o.status === 'new'))) return '';

  const rows = [];
  if (detail) {
    // Receipt lines, like the shop's receipt: ordered amount, and the weighed amount once weighed.
    const line = (label, est, act) => rows.push([label, weighed && act !== est ? `${money(est)} → <b>${money(act)}</b>` : money(est)]);
    line('Items', w.items_estimated_cents, w.items_actual_cents);
    if (w.tax_estimated_cents || w.tax_actual_cents) line(taxLabel, w.tax_estimated_cents, w.tax_actual_cents);
    if (w.fee_estimated_cents || w.fee_actual_cents) line('Payment fee', w.fee_estimated_cents, w.fee_actual_cents);
    if (w.delivery_cents) line('Delivery', w.delivery_cents, w.delivery_cents);
    line(`<b>Total</b>${weighed && w.items_to_weigh && !w.all_weighed ? ` (${w.items_weighed}/${w.items_to_weigh} weighed)` : ''}`, w.estimated_cents, w.actual_cents);
    const sum = (k) => w.adjustments.filter((a) => a.status === 'done' && a.kind === k).reduce((t, a) => t + a.amount_cents, 0);
    if (w.on_hold) rows.push([`${ICON.card}Card on hold (not charged yet)`, money(w.hold_cents)]);
    else if (w.paid_online && w.captured_cents != null) {
      rows.push([`${ICON.card}Charged to card`, money(w.captured_cents)]);
      if (w.released_cents) rows.push(['Hold released to customer', money(w.released_cents)]);
    } else rows.push(w.paid_online ? [`${ICON.card}Paid online (card)`, money(w.paid_online_cents)] : ['Paid online', '— (pay at pickup)']);
    if (sum('charge')) rows.push([`${ICON.card}Extra charged to card`, `+${money(sum('charge'))}`]);
    if (sum('collected')) rows.push([`${ICON.cash}Paid at the counter`, `+${money(sum('collected'))}`]);
    if (w.refunded_cents) rows.push(['Refunded', `−${money(w.refunded_cents)}`]);
    rows.push(['Received so far', `<b>${money(w.received_cents)}</b>`]);
  }
  const head = detail
    ? `<table class="pay-table">${rows.map(([k, v]) => `<tr><td>${k}</td><td class="num">${v}</td></tr>`).join('')}</table>`
    : weighed ? `<div class="wb-sum">Estimated ${money(w.estimated_cents)} → weighed <b>${money(w.actual_cents)}</b>
        ${w.items_to_weigh && !w.all_weighed ? `<span class="muted">(${w.items_weighed}/${w.items_to_weigh} weighed)</span>` : ''}</div>` : '';

  const btn = (action, label, cls = 'small') => `<button type="button" class="${cls}" data-settle="${action}" data-order="${o.id}" data-amt="${amt}">${label}</button>`;
  const body = {
    link: `<div class="wb-line wb-owe">Waiting for the customer to pay <b>${w.pending_link && money(w.pending_link.amount_cents)}</b>${w.pending_link?.demo ? ' (DEMO)' : ''}</div>
      <div class="wb-btns"><button type="button" class="small secondary" data-copy="${esc(w.pending_link?.url || '')}">${ICON.copy}Copy payment link</button>
      <button type="button" class="small secondary" data-settle="mark_paid" data-adj="${w.pending_link?.id}" data-order="${o.id}">✓ Paid</button></div>`,
    owes: w.paid_online
      ? `<div class="wb-line wb-owe">Customer owes <b>${amt}</b> more</div>
         <div class="wb-note">${ICON.card}Charged to their card automatically when you mark the order <b>Ready</b>.</div>`
      : `<div class="wb-line wb-owe">Customer owes <b>${amt}</b> more</div>
         <div class="wb-btns">${btn('collected', 'Collected at pickup', 'small secondary')}${btn('waive', 'Waive', 'small link')}</div>`,
    on_hold: (() => {
      const charge = Math.min(w.actual_cents, w.hold_cents);
      const by = w.hold_charge_by ? ` · charge by ${day(w.hold_charge_by)}` : '';
      const note = !weighed ? 'Enter the scale prices first. Nothing is charged until the order is Ready.'
        : w.actual_cents <= w.hold_cents
          ? `Final ${money(w.actual_cents)} — the other ${money(w.hold_cents - w.actual_cents)} is released to the customer automatically.`
          : `Final ${money(w.actual_cents)} is ${money(w.actual_cents - w.hold_cents)} more than the hold — the hold is charged, then the extra to the same card.`;
      return `<div class="wb-line wb-hold">${ICON.card}Card on hold: <b>${money(w.hold_cents)}</b>${by}</div>
        <div class="wb-note">${note}<br>The final ${money(weighed ? Math.max(charge, w.actual_cents) : w.hold_cents)} is charged automatically when you mark the order <b>Ready</b>.</div>`;
    })(),
    pay_at_pickup: `<div class="wb-line wb-due">${ICON.cash}Due at pickup: <b>${amt}</b>${weighed ? '' : ' <span class="muted">(estimate — enter the scale prices for the final price)</span>'}</div>
      <div class="wb-btns">${btn('collected', `${ICON.cash}Paid at pickup ${amt}`)}</div>`,
    refund_due: `<div class="wb-line wb-refund">Refund <b>${amt}</b> to the customer</div>
      <div class="wb-btns">${btn('refund', `${ICON.undo}Refund ${amt}`)}${btn('waive', 'No refund', 'small link')}</div>`,
    paid: `<div class="wb-line wb-ok">✓ Paid in full${w.adjustments.length ? ' — settled' : ''}</div>`,
    paid_in_store: '<div class="wb-line wb-ok">✓ Paid in store</div>',
    settled: '<div class="wb-line wb-ok">✓ Settled</div>',
  }[state] || '';
  // An automatic charge at "Ready" didn't go through: say why, and offer the fallbacks.
  const err = o.charge_error ? `<div class="charge-error">${ICON.warn}${esc(o.charge_error)}</div>
    <div class="wb-btns"><button type="button" class="small" data-charge-now="${o.id}">${ICON.card}Charge now</button>
    ${btn(w.on_hold ? 'captured_manually' : 'charged_manually', 'Charged in Stripe', 'small secondary')}
    ${w.on_hold ? '' : `${btn('collected', 'Collected at pickup', 'small secondary')}${btn('waive', 'Waive', 'small link')}`}</div>` : '';
  const hist = w.adjustments.filter((a) => a.status === 'done').map((a) => `<li>${{
    refund: `${ICON.undo}Refunded ${money(a.amount_cents)}`,
    charge: a.url ? `${ICON.card}Paid ${money(a.amount_cents)} by link` : `${ICON.card}Charged ${money(a.amount_cents)} extra to the card`,
    collected: `${ICON.cash}Collected ${money(a.amount_cents)} at the counter`, waive: `Waived ${money(a.amount_cents)}` }[a.kind]}${a.demo ? ' (DEMO)' : ''}
    <span class="muted">${when(a.created_at)}</span></li>`).join('');
  return `<div class="weigh-bar ${detail ? 'pay-detail' : ''}">${detail ? '<div class="pay-title">Payment</div>' : ''}${head}${err || body}${hist ? `<ul class="wb-hist">${hist}</ul>` : ''}</div>`;
}

function ticketCard(o, { online = false } = {}) {
  const d = due(o);
  const packed = o.items.filter((i) => i.packed).length;
  const next = NEXT[o.status];
  const unseen = o.source === 'online' && !o.seen_at;   // new online order: NEW ribbon until it's started
  return `
  <article class="ticket st-${o.status} ${unseen ? 'unseen' : ''}" id="ticket-${o.id}">
    ${unseen ? '<div class="ribbon">NEW</div>' : ''}
    <header>
      ${num(o, 'big')}
      <div class="who">
        <a href="#customer/${o.customer_id}" class="name">${esc(fmtName(o.customer_name))}</a>
        ${o.customer_phone ? `<a class="muted" href="tel:${esc(o.customer_phone)}">${esc(fmtPhone(o.customer_phone))}</a>` : ''}
      </div>
      <div class="due ${d.cls}">${esc(d.text)} ${paid(o)}${orderRefTxt(o) ? ` <span class="order-ref">${orderRefTxt(o)}</span>` : ''}${o.taken_by ? ` <span class="order-ref" title="Taken by">${ICON.pencil}${esc(o.taken_by)}</span>` : ''}</div>
    </header>
    ${online ? `<div class="muted small-meta">Ordered ${new Date(o.created_at.replace(' ', 'T') + 'Z').toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })} · ${badge(o.status)}</div>` : ''}
    <ul class="checklist">${o.items.map((it) => itemLine(it, { checkable: !online, weigh: !online && (o.status !== 'new' || it.actual_line_total_cents != null) })).join('')}</ul>
    ${o.notes ? `<p class="t-notes">${ICON.note}${esc(o.notes)}</p>` : ''}
    ${o.delivery_address ? `<p class="t-notes">${ICON.truck}${esc(o.delivery_address)}</p>` : ''}
    ${online ? '' : weighBar(o)}
    ${!online && (o.status === 'preparing' || o.status === 'ready') ? `<div class="t-shelf">${ICON.pin}<input data-shelf="${o.id}" value="${esc(o.shelf || '')}" maxlength="30"
      placeholder="Shelf, e.g. Cooler 2" aria-label="Shelf for order ${pickupNo(o)}"></div>` : ''}
    <footer>
      ${online
        ? `<span class="muted">${o.items.length} item${o.items.length === 1 ? '' : 's'} · ${money(orderTotal(o))}</span>`
        : `<span class="progress" title="Items packed"><span style="width:${o.items.length ? (packed / o.items.length) * 100 : 0}%"></span></span><span class="muted">${packed}/${o.items.length} packed</span>`}
      <span class="spacer"></span>
      <button type="button" class="secondary small" data-print="${o.id}" title="Print ticket" aria-label="Print ticket">${ICON.print}</button>
      ${!online && next ? `<button type="button" class="small" data-advance="${o.id}" data-to="${next.status}">${next.label}</button>` : ''}
    </footer>
  </article>`;
}

async function loadBoard() {
  boardOrders = await api('/api/admin/board');
  renderBoard();
}
function renderBoard() {
  const fresh = boardOrders.filter((o) => o.source === 'online' && !o.seen_at).length;
  $('#board-new').classList.toggle('hidden', !fresh);
  $('#board-new').innerHTML = fresh ? `${ICON.cart}<span><b>${fresh} new online order${fresh === 1 ? '' : 's'}</b> — marked <span class="mini-ribbon">NEW</span> below. Press <b>Start</b> on each to begin.</span>` : '';
  const q = $('#board-search').value.trim().toLowerCase();
  const shown = boardOrders.filter((o) => !q || [String(o.id), String(o.slot_number)].includes(q.replace('#', ''))
    || o.customer_name.toLowerCase().includes(q));
  for (const col of document.querySelectorAll('.board-col')) {
    const list = shown.filter((o) => o.status === col.dataset.status);
    col.querySelector('.col-count').textContent = list.length || '';
    $(`#bs-${col.dataset.status}`).textContent = list.length || '';
    // Each pickup day is a section that folds away: today, tomorrow and anything overdue start open,
    // later days start folded (with how many orders, and how many are new). What you open or fold is remembered.
    const days = new Map();
    for (const o of list) {
      const k = o.pickup_date || '';
      if (!days.has(k)) days.set(k, []);
      days.get(k).push(o);
    }
    col.querySelector('.col-body').innerHTML = list.length ? [...days].map(([date, orders]) => {
      const key = `${col.dataset.status}|${date}`;
      const open = q || (key in boardFold ? boardFold[key] : !date || date <= shiftDay(todayISO(), 1));
      const fresh = orders.filter((o) => o.source === 'online' && !o.seen_at).length;
      let last = null;
      const tickets = orders.map((o) => {
        const sk = o.pickup_time ? slotStart(o.pickup_time) : o.fulfillment === 'delivery' ? 'delivery' : '';
        const head = sk !== last ? `<div class="slot-divider">${sk === 'delivery' ? `${ICON.truck}Deliveries` : sk ? `${esc(slotLabel(sk))}${slotRange(sk) ? ` · ${slotRange(sk)}` : ''}` : 'No pickup time'}</div>` : '';
        last = sk;
        return head + ticketCard(o);
      }).join('');
      return `<details class="bday ${date ? due({ pickup_date: date }).cls : ''}" data-fold="${esc(key)}"${open ? ' open' : ''}>
        <summary><span class="bd-day">${boardDayLabel(date)}</span><span class="bd-count">${orders.length}</span>${fresh ? `<span class="bd-new">${fresh} new</span>` : ''}</summary>
        ${tickets}</details>`;
    }).join('') : '<p class="muted col-empty">Nothing here</p>';
  }
}
// Day-by-day tables keep their day names in view while you scroll down a long list (on a computer).
// A table too wide for the screen scrolls sideways instead, which can't keep the names pinned.
function fitDayGrids() {
  for (const w of document.querySelectorAll('.dg-wrap')) {
    w.classList.remove('dg-scroll');
    const t = w.querySelector('table');
    if (t && t.scrollWidth > w.clientWidth + 1) w.classList.add('dg-scroll');
  }
}
window.addEventListener('resize', () => { if (location.hash === '#totals') fitDayGrids(); });
// Tablet or phone: the board shows one column at a time (New / Preparing / Ready), remembered on this device.
function setBoardCol(col) {
  $('#view-board').dataset.col = col;
  document.querySelectorAll('#board-switch [data-col]').forEach((b) => {
    b.classList.toggle('active', b.dataset.col === col); b.setAttribute('aria-selected', b.dataset.col === col);
  });
  try { localStorage.setItem('boardCol', col); } catch { /* not remembered */ }
}
setBoardCol((() => { try { return localStorage.getItem('boardCol') || 'new'; } catch { return 'new'; } })());
$('#board-switch').addEventListener('click', (e) => { const b = e.target.closest('[data-col]'); if (b) { setBoardCol(b.dataset.col); window.scrollTo({ top: 0 }); } });
// "Today · Tue, Dec 15", "Tomorrow · Wed, Dec 16", "Thursday, Dec 17", "Overdue · Mon, Dec 14"
function boardDayLabel(date) {
  if (!date) return 'No pickup date';
  const t = todayISO();
  const short = new Date(date + 'T00:00').toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
  if (date < t) return `Overdue · ${short}`;
  if (date === t) return `Today · ${short}`;
  if (date === shiftDay(t, 1)) return `Tomorrow · ${short}`;
  return new Date(date + 'T00:00').toLocaleDateString([], { weekday: 'long', month: 'short', day: 'numeric' });
}
for (const body of document.querySelectorAll('.board-col .col-body')) {
  body.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!d.matches?.('details.bday') || $('#board-search').value.trim()) return;   // searching opens every day; don't remember that
    const date = d.dataset.fold.split('|')[1];
    const byDefault = !date || date <= shiftDay(todayISO(), 1);
    if (d.open === byDefault) delete boardFold[d.dataset.fold]; else boardFold[d.dataset.fold] = d.open;
    for (const k of Object.keys(boardFold)) if ((k.split('|')[1] || '9') < shiftDay(todayISO(), -7)) delete boardFold[k];
    try { localStorage.setItem('boardFold', JSON.stringify(boardFold)); } catch { /* private window: just not remembered */ }
  }, true);
}
$('#board-search').addEventListener('input', renderBoard);
$('#new-order-btn').addEventListener('click', () => { location.hash = 'new'; });
// Close the ⋯ More menu after picking something, or when clicking elsewhere.
document.addEventListener('click', (e) => {
  const menu = $('#more-menu');
  if (menu.open && (!menu.contains(e.target) || e.target.closest('.menu a, .menu button'))) menu.open = false;
});
$('#board-new').addEventListener('click', async (e) => {
  if (!e.target.closest('#seen-all')) return;
  await api('/api/admin/online/seen-all', { method: 'POST' }).catch(() => {});
  refreshCounts(); loadBoard().catch(() => {});
});
$('#board-full').addEventListener('click', () => {
  if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.();
});
// The button says what it will do: "Full screen", or "Exit full screen" while in it (Esc or the tablet's back gesture also leave).
document.addEventListener('fullscreenchange', () => {
  $('#board-full').innerHTML = document.fullscreenElement ? `${ICON.collapse}Exit full screen` : `${ICON.expand}Full screen`;
});

document.addEventListener('change', async (e) => {
  if (!e.target.matches('input[data-item]')) return;
  const box = e.target;
  box.closest('li, tr')?.classList.toggle('packed', box.checked);
  try {
    const o = await api(`/api/admin/items/${box.dataset.item}`, jsonOpts('PATCH', { packed: box.checked }));
    const s = slotOrders.findIndex((x) => x.id === o.id);
    if (s >= 0) { slotOrders[s] = o; renderSlotCards(); }
    const i = boardOrders.findIndex((x) => x.id === o.id);
    if (i >= 0) { boardOrders[i] = o; renderBoard(); }
    const j = browseOrders.findIndex((x) => x.id === o.id);
    if (j >= 0) { browseOrders[j] = o; renderBrowse(); }
  } catch (err) {
    box.checked = !box.checked;
    if (!(err instanceof AuthError)) uiAlert(`Could not save: ${err.message}`);
  }
});

document.addEventListener('click', async (e) => {
  const adv = e.target.closest('[data-advance]');
  if (adv) {
    const o = [...boardOrders, ...slotOrders].find((x) => String(x.id) === adv.dataset.advance);
    const unpacked = o ? o.items.filter((i) => !i.packed).length : 0;
    if (adv.dataset.to === 'ready' && unpacked && !(await uiConfirm(`${unpacked} item${unpacked === 1 ? '' : 's'} on order ${pickupNo(o || { id: adv.dataset.advance })} ${unpacked === 1 ? 'isn\'t' : 'aren\'t'} ticked as packed yet.`, { title: 'Mark it ready?', ok: 'Mark ready anyway', cancel: 'Go back', tone: 'warn' }))) return;
    adv.disabled = true;
    adv.classList.add('busy');
    const from = o?.status;
    try {
      const res = await api(`/api/admin/orders/${adv.dataset.advance}`, jsonOpts('PATCH', { status: adv.dataset.to }));
      if (location.hash === '#slots' || location.hash === '#daycards') await loadSlots(); else await loadBoard();
      refreshOrderDialog(res).catch(() => {});
      if (res.charge_error) uiAlert(res.charge_error, { title: `Order ${pickupNo(res)}: the card charge didn't go through` });
      refreshCounts();
      // Say what happened, with Undo where nothing money-related happened (Start, Picked up).
      const reload = () => (location.hash === '#slots' || location.hash === '#daycards' ? loadSlots() : loadBoard());
      const undo = from && ['preparing', 'picked_up'].includes(res.status) ? async () => {
        try {
          const back = await api(`/api/admin/orders/${res.id}`, jsonOpts('PATCH', { status: from }));
          await reload(); refreshCounts(); refreshOrderDialog(back).catch(() => {});
        } catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); }
      } : null;
      snack(`${ICON.check}<b>#${pickupNo(res)} ${esc(fmtName(res.customer_name || ''))}</b> · ${esc(STATUSES[res.status] || res.status)}`, { undo });
    } catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); adv.disabled = false; adv.classList.remove('busy'); }
  }
  const seen = e.target.closest('[data-seen]');
  if (seen) {
    await api(`/api/admin/orders/${seen.dataset.seen}/seen`, { method: 'POST' }).catch(() => {});
    refreshCounts(); loadBoard().catch(() => {});
  }
  const pr = e.target.closest('[data-print]');
  if (pr) printTicket(pr.dataset.print);
});

// 📍 Shelf: where the packed order waits, so the counter finds it at once.
document.addEventListener('change', async (e) => {
  const input = e.target.closest('input[data-shelf]');
  if (!input) return;
  try { updateOrderEverywhere(await api(`/api/admin/orders/${input.dataset.shelf}`, jsonOpts('PATCH', { shelf: input.value.trim() }))); }
  catch (err) { if (!(err instanceof AuthError)) uiAlert(`Could not save the shelf: ${err.message}`); }
});

// ================= Front counter =================
// Find the order (pickup number, name or phone), see Paid or the one amount Due, hand it over.
let counterOrders = [];
const homeView = () => { try { return localStorage.getItem('home-view') || ''; } catch { return ''; } };
$('#c-home').checked = homeView() === 'counter';
$('#c-home').addEventListener('change', (e) => {
  try { if (e.target.checked) localStorage.setItem('home-view', 'counter'); else localStorage.removeItem('home-view'); } catch { /* ignore */ }
});
async function loadCounter() {
  counterOrders = await api('/api/admin/counter');
  renderCounter();
}
const digitsOf = (s) => String(s || '').replace(/\D/g, '');
function counterMatch(o, q) {
  const t = q.trim().toLowerCase().replace(/^#/, '');
  if (!t) return true;
  const d = digitsOf(t);
  const phone = d.length >= 4 && digitsOf(o.customer_phone).includes(d);
  if (/^\d+$/.test(t)) return String(o.slot_number) === t || String(o.id) === t || phone;
  return o.customer_name.toLowerCase().includes(t) || phone;
}
// "Prime Rib Roast (5 ribs, crack & tie)": what's in the bag, short.
const bagLine = (it) => {
  const o = (it.options || []).filter((x) => ['choice', 'yes'].includes(x.kind))
    .map((x) => (x.kind === 'yes' ? x.label.toLowerCase() : /^ribs$/i.test(x.label) ? `${x.value} ribs` : x.value));
  return `${it.unit === 'lb' ? `${it.quantity} lb` : it.quantity > 1 ? `${it.quantity} ×` : ''} ${it.product_name}${o.length ? ` (${o.join(', ')})` : ''}`.trim();
};
// The bag's contents at the counter: a short order reads as one line; a big one as a tidy list in columns
// (the first 8, then "+ 11 more" to open the rest), so it can be checked against the bag.
function counterItems(o) {
  if (o.items.length <= 3) return `<div class="cc-items">${o.items.map((it) => esc(bagLine(it))).join(' · ')}</div>`;
  const li = (it) => { const t = bagLine(it); const m = t.match(/^([\d.]+ (?:lb|×))\s+(.*)$/); return `<li>${m ? `<b>${esc(m[1])}</b> ${esc(m[2])}` : esc(t)}</li>`; };
  const first = o.items.slice(0, 8), rest = o.items.slice(8);
  return `<div class="cc-items"><span class="cc-n">${o.items.length} items</span><ul class="cc-list">${first.map(li).join('')}</ul>${rest.length
    ? `<details class="cc-more"><summary>+ ${rest.length} more</summary><ul class="cc-list">${rest.map(li).join('')}</ul></details>` : ''}</div>`;
}
function counterCard(o) {
  const w = o.weigh;
  const d = due(o);
  const st = w.pending_link ? 'link' : w.pay_state;
  const noPrice = w.items_to_weigh && !w.all_weighed ? w.items_to_weigh - w.items_weighed : 0;
  const amt = money(Math.max(0, w.outstanding_cents));
  let pay;
  if (o.charge_error || ['refund_due', 'link', 'on_hold'].includes(st) || (st === 'owes' && w.paid_online)) {
    pay = `<div class="cc-warn">${ICON.warn}Settle this first</div>${weighBar(o)}`;   // the usual refund / charge buttons
  } else if (w.outstanding_cents > 0) {
    pay = `<div class="cc-due">Due <b>${amt}</b></div>
      <div class="cc-ring">Ring up one line: <b>Pre-order #${pickupNo(o)} · ${amt}</b>${w.tax_actual_cents
        ? `<br><span class="muted">items ${money(w.items_actual_cents)} + ${esc(taxLabel)} ${money(w.tax_actual_cents)}</span>` : ''}</div>
      <button type="button" class="cc-btn" data-cc="paid" data-id="${o.id}">${ICON.cash}Paid ${amt} · picked up</button>`;
  } else {
    pay = `<div class="cc-paid">✓ Paid${w.paid_online ? ' online' : ''}</div>
      <button type="button" class="cc-btn" data-cc="done" data-id="${o.id}">✓ Picked up</button>`;
  }
  return `<article class="cc">
    <div class="cc-num">${num(o, 'big')}</div>
    <div class="cc-main">
      <div class="cc-name"><a href="#customer/${o.customer_id}">${esc(fmtName(o.customer_name))}</a>${o.customer_phone ? ` <span class="muted">${esc(fmtPhone(o.customer_phone))}</span>` : ''}</div>
      <div class="cc-meta"><span class="due-txt ${d.cls}">${esc(d.text)}</span>${o.shelf ? ` · <b class="cc-shelf">${ICON.pin}${esc(o.shelf)}</b>` : ''}${o.taken_by ? ` · ${ICON.pencil}${esc(o.taken_by)}` : ''}</div>
      ${counterItems(o)}
      ${noPrice ? `<div class="cc-warn">${ICON.warn}No scale price yet for ${noPrice} item${noPrice === 1 ? '' : 's'}, so the amount isn't final</div>` : ''}
    </div>
    <div class="cc-pay">${pay}</div>
  </article>`;
}
const counterRow = (o, extra = '') => `<div class="cr">${num(o)} <b>${esc(fmtName(o.customer_name))}</b>
  <span class="due-txt ${due(o).cls}">${esc(due(o).text)}</span> ${badge(o.status)}${o.status !== 'picked_up'
    ? ` <span class="muted">${o.items.filter((i) => i.packed).length}/${o.items.length} packed</span>` : ''}${extra}</div>`;
function renderCounter() {
  const q = $('#c-search').value;
  const list = counterOrders.filter((o) => counterMatch(o, q));
  const today = todayISO();
  const ready = list.filter((o) => o.status === 'ready');
  // Still being cut: today's (and late ones) — or, when searching, any day, so an early customer is found too.
  const cutting = list.filter((o) => ['new', 'preparing'].includes(o.status) && (q.trim() || !o.pickup_date || o.pickup_date <= today));
  const done = list.filter((o) => o.status === 'picked_up');
  const section = (title, n, body, cls = '') => (n ? `<section class="c-sec ${cls}"><h3>${title} <span class="c-count">${n}</span></h3>${body}</section>` : '');
  $('#c-out').innerHTML = (q.trim() && !list.length
    ? `<div class="empty-state"><span class="es-ic">${ICON.search}</span><b>No open order matches "${esc(q.trim())}"</b>
        <p class="muted">Try the pickup number, a last name or the phone number, or <a href="#orders">search all orders</a>.</p></div>` : '')
    + section('Ready for pickup', ready.length, ready.map(counterCard).join(''))
    + section('Still being cut', cutting.length, cutting.map((o) => counterRow(o)).join(''), 'c-cut')
    + section('Picked up today', done.length, done.map((o) => counterRow(o, ` <button type="button" class="link" data-cc="undo" data-id="${o.id}">Undo</button>`)).join(''), 'c-done')
    + (!q.trim() && !ready.length && !cutting.length ? `<div class="empty-state"><span class="es-ic">${ICON.check}</span><b>All caught up</b>
        <p class="muted">Nothing is waiting at the counter. Orders show here once they're marked Ready.</p></div>` : '');
}
$('#c-search').addEventListener('input', renderCounter);
// Enter with one order showing: go straight to its button.
$('#c-search').addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const btns = $('#c-out').querySelectorAll('.cc-btn');
  if (btns.length === 1) btns[0].focus();
});
$('#c-out').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-cc]');
  if (!b) return;
  // Money and hand-over: tap twice (the first tap asks), so a slip of the finger doesn't hand over the wrong order.
  if (b.dataset.cc !== 'undo' && !b.classList.contains('armed')) {
    b.dataset.label = b.innerHTML;
    b.classList.add('armed');
    b.textContent = 'Tap again to confirm';
    setTimeout(() => { if (b.isConnected && b.classList.contains('armed')) { b.classList.remove('armed'); b.innerHTML = b.dataset.label; } }, 4000);
    return;
  }
  b.disabled = true;
  const id = b.dataset.id;
  try {
    if (b.dataset.cc === 'paid') await api(`/api/admin/orders/${id}/settle`, jsonOpts('POST', { action: 'collected' }));
    await api(`/api/admin/orders/${id}`, jsonOpts('PATCH', { status: b.dataset.cc === 'undo' ? 'ready' : 'picked_up' }));
    if (b.dataset.cc !== 'undo') $('#c-search').value = '';
    await loadCounter();
    refreshCounts();
    if (b.dataset.cc !== 'undo') {
      const o = counterOrders.find((x) => String(x.id) === id) || {};
      snack(`${ICON.check}<b>${o.customer_name ? `#${pickupNo(o)} ${esc(fmtName(o.customer_name))}` : 'Order'}</b> picked up${b.dataset.cc === 'paid' ? ' · paid at the counter' : ''}`);
    }
    $('#c-search').focus();
  } catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); b.disabled = false; }
});

// ================= Online orders =================
async function loadStripeStatus() {
  const st = await api('/api/admin/stripe');
  const box = $('#stripe-status');
  if (!st.enabled && st.demo) {
    box.className = 'stripe-status demo';
    box.innerHTML = `<b>${ICON.card}Stripe demo mode</b> — no real Stripe account is connected yet. To see fake <b>paid</b> orders arrive,
      double-click <code>demo-stripe-orders.bat</code> in the program folder. Paid orders marked "DEMO" are fake.
      Add a real Stripe key to the <code>.env</code> file to go live.`;
    return;
  }
  if (!st.enabled) {
    box.className = 'stripe-status off';
    box.innerHTML = `<b>Stripe not connected.</b> Paid Stripe orders can flow in here automatically — add your Stripe key to the <code>.env</code> file (see the README, "Connecting Stripe").`;
    return;
  }
  const ago = st.lastSyncAt ? `last checked ${new Date(st.lastSyncAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'checking…';
  box.className = `stripe-status ${st.lastError ? 'err' : 'on'}`;
  box.innerHTML = st.lastError
    ? `<b>Stripe problem:</b> ${esc(st.lastError)} <button type="button" class="link" id="stripe-sync">Try again</button>`
    : `<b>${ICON.card}Stripe connected</b> — paid orders appear here ${st.webhook ? 'instantly' : 'within a minute'} · ${ago}
       <button type="button" class="link" id="stripe-sync">Check Stripe now</button>`;
}
document.addEventListener('click', async (e) => {
  if (e.target.id !== 'stripe-sync') return;
  e.target.textContent = 'Checking…';
  e.target.disabled = true;
  try {
    const r = await api('/api/admin/stripe/sync', { method: 'POST' });
    if (!r.added) e.target.textContent = 'No new orders';
  } catch (err) { if (!(err instanceof AuthError)) console.warn(err); }
  setTimeout(() => loadStripeStatus().catch(() => {}), 1200);
});

async function loadEcwidStatus() {
  const st = await api('/api/admin/ecwid');
  const box = $('#ecwid-status');
  const ago = st.lastSyncAt ? `last checked ${new Date(st.lastSyncAt).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'checking…';
  if (st.enabled) {
    box.className = `stripe-status ${st.lastError ? 'err' : 'on'}`;
    box.innerHTML = st.lastError
      ? `<b>Website store problem:</b> ${esc(st.lastError)} <button type="button" class="link" id="ecwid-sync">Try again</button>`
      : `<b>${ICON.store}Website store connected</b> (Ecwid ${esc(st.store_id)}) — new orders appear here within a minute · ${ago}
         <button type="button" class="link" id="ecwid-sync">Check now</button>`;
  } else if (st.demo) {
    box.className = 'stripe-status demo';
    box.innerHTML = `<b>${ICON.store}Website store: demo mode</b> — not connected to the real Ecwid store yet. To see fake website orders arrive,
      double-click <code>demo-ecwid-orders.bat</code>. Add <code>ECWID_STORE_ID</code> and <code>ECWID_TOKEN</code> to <code>.env</code> to go live.`;
  } else {
    box.className = 'stripe-status off';
    box.innerHTML = '<b>Website store not connected.</b> Add <code>ECWID_STORE_ID</code> and <code>ECWID_TOKEN</code> to the <code>.env</code> file (see the README).';
  }
}
document.addEventListener('click', async (e) => {
  if (e.target.id !== 'ecwid-sync') return;
  e.target.textContent = 'Checking…';
  e.target.disabled = true;
  try {
    const r = await api('/api/admin/ecwid/sync', { method: 'POST' });
    if (!r.added) e.target.textContent = 'No new orders';
  } catch (err) { if (!(err instanceof AuthError)) console.warn(err); }
  setTimeout(() => loadEcwidStatus().catch(() => {}), 1200);
});

async function loadConnections() {
  await Promise.all([loadEcwidStatus(), loadStripeStatus(), loadBackupStatus(), loadNetworkStatus()]);
}
// Using it on a tablet or another computer in the shop: the address to type in, or what to do first.
async function loadNetworkStatus() {
  const st = await api('/api/admin/network');
  const box = $('#network-status');
  if (!st.password) {
    box.className = 'stripe-status off';
    box.innerHTML = `<b>${ICON.phone}Use it on a tablet or another computer</b> — first set a password: open the <code>.env</code> file in the program folder,
      put one after <code>ADMIN_PASSWORD=</code>, save, and restart the program. (Without a password it only opens on this computer, for safety.)`;
    return;
  }
  box.className = 'stripe-status on';
  box.innerHTML = st.urls.length
    ? `<b>${ICON.phone}Use it on a tablet or another computer</b> on the shop's Wi-Fi: open the web browser there and type
      ${st.urls.map((u) => `<code class="net-url">${esc(u)}</code>`).join(' or ')}, then log in with the shop password.
      <span class="muted">Tip: in the browser's menu choose "Add to Home screen" so it opens like an app. If the tablet can't connect,
      Windows Firewall may be blocking it: allow Node.js on private networks.</span>`
    : `<b>${ICON.phone}Use it on a tablet</b>: this computer isn't on a network right now. Connect it to the shop's Wi-Fi first.`;
}

// 💾 Backups: when the last copy was made and where they go.
function showBackupStatus(st) {
  const box = $('#backup-status');
  if (st.off) {
    box.className = 'stripe-status off';
    box.innerHTML = `<b>${ICON.save}Automatic backups are off.</b> Remove <code>BACKUP_DIR=off</code> from the <code>.env</code> file to turn them on.`;
    return;
  }
  const when = st.last_at ? new Date(st.last_at) : null;
  const at = when ? `${when.toDateString() === new Date().toDateString() ? 'today' : when.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${when.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}` : 'not yet';
  box.className = `stripe-status ${st.error ? 'err' : 'on'}`;
  box.innerHTML = `${st.error ? `<b>${ICON.save}Backup problem:</b> ${esc(st.error)}<br>` : `<b>${ICON.save}Backed up automatically</b> every hour · `}last copy ${at}
    · ${st.count} day${st.count === 1 ? '' : 's'} kept (up to ${st.keep_days})<br><span class="muted">Saved in <code>${esc(st.dir)}</code></span>
    <button type="button" class="link" id="backup-now">Back up now</button>${st.on_this_computer ? `
    <br><span class="muted">Tip: these copies are on this computer. So they survive if it dies, set <code>BACKUP_DIR</code> in <code>.env</code> to a cloud folder or USB stick (see the README, "Backing up").</span>` : ''}`;
}
async function loadBackupStatus() { showBackupStatus(await api('/api/admin/backup')); }
document.addEventListener('click', async (e) => {
  const b = e.target.closest('#backup-now');
  if (!b) return;
  b.disabled = true;
  b.textContent = 'Backing up…';
  try { showBackupStatus(await api('/api/admin/backup', { method: 'POST' })); }
  catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); loadBackupStatus().catch(() => {}); }
});
const orderPage = `${location.origin}/`;
$('#order-link').href = orderPage;
$('#order-link').textContent = orderPage;
$('#copy-link').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(orderPage); $('#copy-link').textContent = 'Copied ✓'; }
  catch { uiCopy('Copy this link:', orderPage); }
  setTimeout(() => { $('#copy-link').textContent = 'Copy link'; }, 2000);
});

// ================= Weighing =================
function updateOrderEverywhere(o) {
  refreshOrderDialog(o).catch(() => {});
  const sl = slotOrders.findIndex((x) => x.id === o.id);
  if (sl >= 0) { slotOrders[sl] = o; renderSlotCards(); }
  const k = counterOrders.findIndex((x) => x.id === o.id);
  if (k >= 0) { counterOrders[k] = o; renderCounter(); }
  const i = boardOrders.findIndex((x) => x.id === o.id);
  if (i >= 0) { boardOrders[i] = o; renderBoard(); }
  const j = browseOrders.findIndex((x) => x.id === o.id);
  if (j >= 0) { browseOrders[j] = o; renderBrowse(); }
  if (location.hash.startsWith('#customer/')) route({ quiet: true });
}
// Show the difference from the estimate while the price is still being typed.
document.addEventListener('input', (e) => {
  const input = e.target.closest('input[data-weigh]');
  if (!input) return;
  const diff = input.closest('.weigh-row')?.querySelector('.w-diff');
  const price = Number(input.value);
  if (diff) diff.innerHTML = input.value === '' || !Number.isFinite(price) || input.dataset.est === '0' ? '' : diffChip(Math.round(price * 100) - Number(input.dataset.est));
});
document.addEventListener('change', async (e) => {
  const input = e.target.closest('input[data-weigh]');
  if (!input) return;
  input.disabled = true;
  try {
    const o = await api(`/api/admin/items/${input.dataset.weigh}/weight`, jsonOpts('PATCH', { actual_price: input.value === '' ? null : Number(input.value) }));
    updateOrderEverywhere(o);
  } catch (err) { if (!(err instanceof AuthError)) uiAlert(`Could not save the price: ${err.message}`); input.disabled = false; }
});
document.addEventListener('click', async (e) => {
  const copy = e.target.closest('[data-copy]');
  if (copy) {
    try { await navigator.clipboard.writeText(copy.dataset.copy); copy.textContent = '✓ Copied — text or email it'; }
    catch { uiCopy('Copy this payment link and send it to the customer by text or email.', copy.dataset.copy, { title: 'Payment link' }); }
    return;
  }
  const now = e.target.closest('[data-charge-now]');
  if (now) {
    if (!(await uiConfirm('The weighed amount is charged to the card the customer paid with.', { title: 'Charge the card now?', ok: 'Charge the card', tone: 'money' }))) return;
    now.disabled = true;
    try { updateOrderEverywhere(await api(`/api/admin/orders/${now.dataset.chargeNow}/charge-now`, { method: 'POST' })); }
    catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); now.disabled = false; }
    return;
  }
  const b = e.target.closest('[data-settle]');
  if (!b) return;
  const action = b.dataset.settle;
  const ask = {
    refund: `Refund ${b.dataset.amt} to the customer's card through Stripe?`,
    charge_link: `Create a Stripe payment link for ${b.dataset.amt}? You can then copy it and send it to the customer.`,
    collected: `Mark ${b.dataset.amt} as paid at the counter?`,
    capture: `Charge ${b.dataset.amt} to the customer's card now? Anything left on the hold is released to them.`,
    charge_card: `Charge the extra ${b.dataset.amt} to the same card the customer paid with?`,
    charged_manually: `Did you already charge the extra ${b.dataset.amt} in Stripe or the shop dashboard?`,
    captured_manually: 'Did you already charge the final amount in Stripe or the shop dashboard?',
    waive: `Waive ${b.dataset.amt}? Nothing will be charged or refunded.`,
    refunded_manually: `Did you already refund ${b.dataset.amt} in Stripe or the shop dashboard?`,
    mark_paid: 'Has the customer paid the extra amount?',
  }[action];
  const okLabel = { refund: 'Refund', charge_link: 'Create link', collected: 'Mark paid', capture: 'Charge the card', charge_card: 'Charge the card',
    charged_manually: 'Yes, already charged', captured_manually: 'Yes, already charged', waive: 'Waive it', refunded_manually: 'Yes, already refunded', mark_paid: 'Yes, paid' }[action];
  if (ask && !(await uiConfirm(ask, { ok: okLabel || 'Yes', tone: 'money' }))) return;
  b.disabled = true;
  try {
    const o = await api(`/api/admin/orders/${b.dataset.order}/settle`, jsonOpts('POST', { action, adjustment_id: b.dataset.adj }));
    updateOrderEverywhere(o);
    if (action === 'charge_link' && o.weigh.pending_link) {
      try { await navigator.clipboard.writeText(o.weigh.pending_link.url); } catch { /* shown below */ }
      uiCopy('Created and copied. Send it to the customer by text or email.', o.weigh.pending_link.url, { title: 'Payment link ready' });
    }
  } catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); b.disabled = false; }
});

// ================= Printing tickets =================
async function printTicket(id) {
  let o;
  try { o = await api(`/api/admin/orders/${id}`); } catch (err) { if (!(err instanceof AuthError)) uiAlert(err.message); return; }
  const d = due(o);
  $('#print-area').innerHTML = `
    <div class="pt${o.items.length > 12 ? ' pt-many' : ''}">
      <div class="pt-top">
        <div class="pt-num"><small>${o.slot_number != null ? 'PICKUP #' : 'ORDER'}</small>${pickupNo(o)}</div>
        <div class="pt-who">
          <div class="pt-name">${esc(fmtName(o.customer_name))}</div>
          ${o.customer_phone ? `<div>${esc(fmtPhone(o.customer_phone))}</div>` : ''}
          <div class="pt-due">${esc(d.text)}</div>
          ${o.payment_status === 'paid' ? '<div class="pt-paid">PAID ONLINE</div>' : ''}
        </div>
      </div>
      <table class="pt-items${o.items.length > 12 ? ' many' : ''}">
        <thead><tr><th></th><th>Qty</th><th>Item</th><th>Cut / instructions</th><th>Scale price</th></tr></thead>
        <tbody>${o.items.map((it) => `<tr><td class="pt-box">☐</td><td class="pt-q">${esc(qty(it))}</td><td>${esc(it.product_name)}${it.sku ? ` <span class="pt-sku">SKU ${esc(it.sku)}</span>` : ''}</td><td>${it.options?.length ? optionChips(it, { print: true }) : esc(it.cut_instructions || '')}</td>
          <td class="pt-actual">${byScale(it) ? (it.actual_line_total_cents != null ? `<b>${money(it.actual_line_total_cents)}</b>` : '$ ______') : ''}</td></tr>`).join('')}</tbody>
      </table>
      ${o.notes ? `<p><b>Notes:</b> ${esc(o.notes)}</p>` : ''}
      ${o.delivery_address ? `<p><b>Deliver to:</b> ${esc(o.delivery_address)}</p>` : ''}
      ${o.weigh ? (() => {
        const w = o.weigh;
        const weighed = w.items_weighed > 0;
        const r = (label, est, act) => `<tr><td>${label}</td><td class="pt-amt">${money(weighed ? act : est)}</td></tr>`;
        return `<table class="pt-totals">
          ${r('Items', w.items_estimated_cents, w.items_actual_cents)}
          ${w.tax_estimated_cents ? r(esc(taxLabel), w.tax_estimated_cents, w.tax_actual_cents) : ''}
          ${w.fee_estimated_cents ? r('Payment fee', w.fee_estimated_cents, w.fee_actual_cents) : ''}
          ${w.delivery_cents ? r('Delivery', w.delivery_cents, w.delivery_cents) : ''}
          <tr class="pt-total"><td>${weighed ? 'Total' : 'Estimated total'}</td><td class="pt-amt">${money(weighed ? w.actual_cents : w.estimated_cents)}</td></tr>
        </table>`;
      })() : ''}
      <p class="pt-thanks"><b>Thank you for your order!</b></p>
      <p class="pt-disclaimer">Disclaimer: The initial payment is based on an estimated weight. The final total will be adjusted after the meat is weighed, and any difference will be charged accordingly.</p>
      <div class="pt-foot">
        <span>${o.items.length} item${o.items.length === 1 ? '' : 's'} · ${o.weigh?.pay_state === 'paid' ? 'paid online' : o.weigh?.pay_state === 'on_hold' ? 'card on hold' : 'pay at pickup'}</span>
        <span>${o.slot_number != null ? `Order ${o.id} · ` : ''}Ordered ${when(o.created_at)}</span>
      </div>
    </div>`;
  window.print();
}

// ================= Live updates & alerts =================
let live = null;
let fallbackTimer = null;

async function refreshCounts() {
  try {
    const c = await api('/api/admin/counts');
    $('#count-online').textContent = c.unseen_online || '';
    $('#count-open').textContent = c.open_orders || '';
    document.title = `${c.unseen_online ? `(${c.unseen_online}) ` : ''}Orders — Butcher Shop`;
  } catch { /* offline / logged out */ }
}

function refreshVisible() {
  const busy = document.activeElement?.matches('input:not([type=checkbox]):not([type=search]), select, textarea');
  const h = location.hash.slice(1);
  if (busy || h.startsWith('new') || h === 'import') return;
  route({ quiet: true });
  refreshOrderDialog(null).catch(() => {});
}

function startLive() {
  if (live || !window.EventSource) return;
  live = new EventSource('/api/admin/events');
  let timer;
  live.addEventListener('change', (e) => {
    const evt = JSON.parse(e.data || '{}');
    if (evt.type === 'online-order') announce(evt);
    refreshCounts();
    clearTimeout(timer);
    timer = setTimeout(refreshVisible, 250);   // several quick changes → one refresh
  });
  // Safety net in case the live connection drops unnoticed.
  fallbackTimer = setInterval(() => { refreshCounts(); if (!document.hidden) refreshVisible(); }, 120000);
}
function stopLive() {
  live?.close(); live = null;
  clearInterval(fallbackTimer);
}

// Sound + notification for new online orders. Browsers only allow sound after a click, hence the button.
let audioCtx = null;
const alertsOn = () => { try { return localStorage.getItem('order-alerts') === 'on'; } catch { return false; } };
function updateAlertsButton() {
  const on = alertsOn() && audioCtx;
  $('#alerts').classList.toggle('hidden', !!on);
  $('#alerts').innerHTML = `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9a6 6 0 0 1 12 0c0 6.5 2.5 8.5 2.5 8.5h-17S6 15.5 6 9"/><path d="M10.3 21a2 2 0 0 0 3.4 0"/></svg><span class="lbl">${alertsOn() ? 'Click to re-enable sound' : 'Turn on order alerts'}</span>`;
}
$('#alerts').addEventListener('click', async () => {
  audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
  await audioCtx.resume().catch(() => {});
  if (window.Notification && Notification.permission === 'default') await Notification.requestPermission().catch(() => {});
  try { localStorage.setItem('order-alerts', 'on'); } catch { /* ignore */ }
  chime();
  updateAlertsButton();
});
// After the first click anywhere, sound can play again on this page load.
document.addEventListener('click', () => {
  if (alertsOn() && !audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    updateAlertsButton();
  }
}, { once: false, capture: true });

function chime() {
  if (!audioCtx) return;
  const t = audioCtx.currentTime;
  [[880, 0], [1320, 0.18], [1760, 0.36]].forEach(([f, at]) => {
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = 'sine'; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + at);
    g.gain.exponentialRampToValueAtTime(0.3, t + at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.35);
    o.connect(g).connect(audioCtx.destination);
    o.start(t + at); o.stop(t + at + 0.4);
  });
}

let toastTimer;
function announce(evt) {
  if (alertsOn()) chime();
  const no = evt.slot_number != null ? `#${evt.slot_number}${evt.pickup_date ? ` (${day(evt.pickup_date)})` : ''}` : `#${evt.id}`;
  const text = `New online order ${no} from ${evt.name} · ${money(evt.total_cents)}`;
  const t = $('#toast');
  t.innerHTML = `<b>${ICON.cart}${esc(text)}</b><a href="#">View</a>`;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 15000);
  if (alertsOn() && window.Notification && Notification.permission === 'granted' && document.hidden) {
    const n = new Notification('New online order', { body: text, icon: '/icons/admin-icon-192.png', tag: `order-${evt.id}` });
    n.onclick = () => { window.focus(); location.hash = ''; n.close(); };
  }
}
$('#toast').addEventListener('click', () => $('#toast').classList.add('hidden'));

// ================= Start =================
fetch('/api/admin/session').then(async (r) => {
  if (!r.ok) return showLogin();
  const s = await r.json().catch(() => ({}));
  showApp();
  if (s.login === false) $('#logout').classList.add('hidden');   // no password set: nothing to log out of
  if (!location.hash && homeView() === 'counter') location.hash = 'counter';   // hashchange then shows it
  else route();
}).catch(() => {
  $('#view-login').classList.remove('hidden');
  showError($('#login-error'), 'Could not reach the server. Is the program running?');
});

// Today's date in the header ("Orders · Wednesday, December 9"), kept current past midnight.
function paintToday() {
  const el = document.getElementById('today-label');
  if (el) el.textContent = new Date().toLocaleDateString([], { weekday: 'long', month: 'long', day: 'numeric' });
}
paintToday();
setInterval(paintToday, 60 * 1000);

// Keyboard shortcuts (when you're not typing in a box): / search · N new order · 1–6 the tabs.
document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if (e.target.closest?.('input, textarea, select, [contenteditable="true"]') || document.querySelector('dialog[open]')) return;
  if ($('#app').classList.contains('hidden')) return;
  if (e.key === '/') {
    const h = location.hash.slice(1);
    const box = h === '' ? '#board-search' : h === 'counter' ? '#c-search' : h.startsWith('customer') ? '#search' : h === 'orders' ? '#order-search' : null;
    if (box) { e.preventDefault(); $(box).focus(); $(box).select(); }
  } else if (e.key === 'n' || e.key === 'N') {
    e.preventDefault(); location.hash = 'new';
  } else if (/^[1-6]$/.test(e.key)) {
    document.querySelectorAll('.tabs button')[Number(e.key) - 1]?.click();
  }
});
