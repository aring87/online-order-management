'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { builtIns } = require('../src/holidays');

test('Easter pickups are the Thursday to Saturday before Easter Sunday', () => {
  const easter = (y) => builtIns(y).find((h) => h.key === `easter-${y}`);
  assert.deepEqual([easter(2024).from, easter(2024).to], ['2024-03-28', '2024-03-30']);   // Easter Sunday Mar 31
  assert.deepEqual([easter(2025).from, easter(2025).to], ['2025-04-17', '2025-04-19']);   // Apr 20
  assert.deepEqual([easter(2026).from, easter(2026).to], ['2026-04-02', '2026-04-04']);   // Apr 5
});
