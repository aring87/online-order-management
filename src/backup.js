'use strict';

// Automatic backups of the orders file. While the program runs it saves a copy for each day
// (orders-2026-12-03.db), refreshed every hour, so a dead computer loses at most an hour of orders.
// Copies older than keepDays are removed. Point BACKUP_DIR at a USB stick or a cloud folder
// (OneDrive, Google Drive, Dropbox) so the copies aren't on the same disk as the orders.

const fs = require('node:fs');
const path = require('node:path');

const NAME = /^orders-(\d{4}-\d{2}-\d{2})\.db$/;
const localDay = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);

function createBackups(db, { dir, keepDays = 30, everyMinutes = 60, onThisComputer = false, now = () => new Date(), log = console } = {}) {
  const status = { dir, on_this_computer: onThisComputer, keep_days: keepDays, last_at: null, last_file: null, error: null, count: 0 };
  let timer = null;

  const list = () => {
    try { return fs.readdirSync(dir).filter((f) => NAME.test(f)).sort(); } catch { return []; }
  };

  // Keep today and the keepDays − 1 days before it.
  function prune(t) {
    const oldest = localDay(new Date(t - (keepDays - 1) * 864e5));
    for (const f of list()) {
      if (f.match(NAME)[1] < oldest) fs.rmSync(path.join(dir, f), { force: true });
    }
  }

  function backupNow() {
    const t = now();
    try {
      fs.mkdirSync(dir, { recursive: true });
      const file = path.join(dir, `orders-${localDay(t)}.db`);
      const tmp = `${file}.part`;
      fs.rmSync(tmp, { force: true });
      // VACUUM INTO writes a complete, consistent copy even while orders are coming in.
      db.exec(`VACUUM INTO '${tmp.replace(/'/g, "''")}'`);
      fs.renameSync(tmp, file);
      prune(t);
      Object.assign(status, { last_at: t.toISOString(), last_file: file, error: null });
    } catch (err) {
      status.error = err.message;
      log.error(`  Backup to ${dir} failed: ${err.message}`);
    }
    status.count = list().length;
    return status;
  }

  return {
    status,
    backupNow,
    start() {
      backupNow();
      timer = setInterval(backupNow, everyMinutes * 6e4);
      timer.unref?.();
    },
    stop() { clearInterval(timer); timer = null; },
  };
}

module.exports = { createBackups };
