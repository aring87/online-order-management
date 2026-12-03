'use strict';

// Holiday pickup windows (Thanksgiving, Christmas, and any the shop adds), so the prep list can
// total everything due over a whole holiday rush in one tap.
// Easter, Thanksgiving and Christmas are filled in automatically for last year, this year and next year;
// the shop can change their dates, delete them or add its own (Easter, New Year's…).

const { getSetting, setSetting } = require('./db');

const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const isDate = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

// US Thanksgiving: the 4th Thursday of November (day of the month).
function thanksgivingDay(y) {
  const firstDow = new Date(Date.UTC(y, 10, 1)).getUTCDay();
  return 1 + ((4 - firstDow + 7) % 7) + 21;
}

// Easter Sunday (Gregorian calendar, the "anonymous" method): [month 0-11, day].
function easterSunday(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return [Math.floor(n / 31) - 1, (n % 31) + 1];
}

// Default windows: the pickup days before the holiday (Easter: Thursday–Saturday, like the shop's Easter sheets).
function builtIns(y) {
  const t = thanksgivingDay(y);
  const [em, ed] = easterSunday(y);
  return [
    { key: `easter-${y}`, name: `🐣 Easter ${y}`, from: iso(y, em, ed - 3), to: iso(y, em, ed - 1) },
    { key: `thanksgiving-${y}`, name: `🦃 Thanksgiving ${y}`, from: iso(y, 10, t - 4), to: iso(y, 10, t - 1) },
    { key: `christmas-${y}`, name: `🎄 Christmas ${y}`, from: iso(y, 11, 19), to: iso(y, 11, 24) },
  ];
}

const readJson = (db, key) => { try { return JSON.parse(getSetting(db, key) || '[]'); } catch { return []; } };

function listHolidays(db, today = new Date()) {
  const list = readJson(db, 'holidays');
  const seeded = new Set(readJson(db, 'holidays_seeded'));
  const y = today.getFullYear();
  let added = false;
  for (const yr of [y - 1, y, y + 1]) {
    for (const h of builtIns(yr)) {
      if (seeded.has(h.key)) continue;           // already added once (maybe edited or deleted since)
      seeded.add(h.key);
      if (!list.some((x) => x.key === h.key)) list.push(h);
      added = true;
    }
  }
  if (added) {
    setSetting(db, 'holidays', JSON.stringify(list));
    setSetting(db, 'holidays_seeded', JSON.stringify([...seeded]));
  }
  return list.sort((a, b) => a.from.localeCompare(b.from));
}

class HolidayError extends Error {}

function saveHolidays(db, input) {
  if (!Array.isArray(input)) throw new HolidayError('holidays must be a list');
  if (input.length > 100) throw new HolidayError('Too many holidays');
  const keys = new Set();
  const list = input.map((h, i) => {
    const name = String(h?.name ?? '').trim().slice(0, 40);
    if (!name) throw new HolidayError(`Holiday ${i + 1} needs a name`);
    if (!isDate(h.from) || !isDate(h.to)) throw new HolidayError(`${name}: pick the first and last pickup day`);
    const [from, to] = h.from <= h.to ? [h.from, h.to] : [h.to, h.from];
    if (Date.parse(to) - Date.parse(from) > 31 * 864e5) throw new HolidayError(`${name}: a holiday can be at most a month long`);
    let key = typeof h.key === 'string' && /^[\w-]{1,40}$/.test(h.key) ? h.key : '';
    if (!key || keys.has(key)) key = `custom-${Date.now().toString(36)}-${i}`;
    keys.add(key);
    return { key, name, from, to };
  });
  setSetting(db, 'holidays', JSON.stringify(list));
  return list.sort((a, b) => a.from.localeCompare(b.from));
}

module.exports = { listHolidays, saveHolidays, HolidayError, thanksgivingDay, builtIns };
