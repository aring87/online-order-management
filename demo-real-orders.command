#!/bin/bash
# DEMO with the store's real orders (Mac): builds a separate demo copy and opens it at http://localhost:3001/admin
cd "$(dirname "$0")"
node scripts/deps-ok.js || npm install --omit=dev --no-audit --no-fund
node --no-warnings scripts/demo-real-orders.js "$@"
