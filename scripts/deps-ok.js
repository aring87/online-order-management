'use strict';
// Exits 0 when every package the program needs is installed, 1 when something is missing
// (no node_modules yet, an interrupted install, or an update that added a package).
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const missing = Object.keys(pkg.dependencies || {})
  .filter((name) => !fs.existsSync(path.join(root, 'node_modules', name, 'package.json')));
process.exit(missing.length ? 1 : 0);
