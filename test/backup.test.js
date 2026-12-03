'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { openDb } = require('../src/db');
const { createBackups } = require('../src/backup');

const tmpDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'orders-backup-'));
const quiet = { error() {} };

test('backups: one copy per day, refreshed during the day, old days removed', () => {
  const root = tmpDir();
  try {
    const db = openDb(path.join(root, 'orders.db'));
    const dir = path.join(root, 'backups');
    let clock = new Date(2026, 11, 1, 9, 0);
    const b = createBackups(db, { dir, keepDays: 3, now: () => clock, log: quiet });

    const customers = (file) => {
      const copy = new DatabaseSync(file, { readOnly: true });
      try { return copy.prepare('SELECT COUNT(*) AS n FROM customers').get().n; } finally { copy.close(); }
    };
    const add = (name) => db.prepare('INSERT INTO customers (name) VALUES (?)').run(name);

    add('First');
    let st = b.backupNow();
    assert.equal(st.error, null);
    assert.equal(path.basename(st.last_file), 'orders-2026-12-01.db');
    assert.equal(customers(st.last_file), 1);

    // Later the same day: the same file, now with the new customer in it.
    add('Second');
    clock = new Date(2026, 11, 1, 10, 0);
    st = b.backupNow();
    assert.equal(path.basename(st.last_file), 'orders-2026-12-01.db');
    assert.equal(customers(st.last_file), 2);

    // Four days later with keepDays = 3, only the last three days are kept.
    for (const day of [2, 3, 4]) { clock = new Date(2026, 11, day, 9, 0); b.backupNow(); }
    assert.deepEqual(fs.readdirSync(dir).sort(), ['orders-2026-12-02.db', 'orders-2026-12-03.db', 'orders-2026-12-04.db']);
    assert.equal(b.status.count, 3);
    db.close();
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test("backups: a folder that can't be written reports the problem instead of crashing", () => {
  const root = tmpDir();
  try {
    const db = openDb(path.join(root, 'orders.db'));
    const notAFolder = path.join(root, 'file.txt');
    fs.writeFileSync(notAFolder, 'x');
    const st = createBackups(db, { dir: notAFolder, log: quiet }).backupNow();
    assert.ok(st.error);
    assert.equal(st.last_at, null);
    db.close();
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
