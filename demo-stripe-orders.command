#!/bin/bash
# Double-click on a Mac to run the demo. (First time: right-click → Open.)
cd "$(dirname "$0")" || exit 1
echo ""
echo "  DEMO: this pretends to be Stripe telling the program 'a customer just paid'."
echo "  The orders are FAKE. Open the program first, then watch the Prep board."
echo ""
if ! command -v node >/dev/null 2>&1; then
  echo "  Node.js is not installed. Download the LTS version from https://nodejs.org"
  read -r -p "Press Enter to close."; exit 1
fi
node scripts/demo-stripe-orders.js "$@"
read -r -p "Press Enter to close."
