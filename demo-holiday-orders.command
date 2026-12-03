#!/bin/bash
# Double-click on a Mac to add FAKE holiday orders. (First time: right-click → Open.)
cd "$(dirname "$0")" || exit 1
echo ""
echo "  DEMO: this adds FAKE holiday phone orders (Christmas and Thanksgiving), so you can"
echo "  see the holiday Summary, prep list and counter filled in. Open the program first."
echo "  To delete them again, run in Terminal:  node scripts/demo-holiday-orders.js --remove"
echo ""
if ! command -v node >/dev/null 2>&1; then
  echo "  Node.js is not installed. Download the LTS version from https://nodejs.org"
  read -r -p "Press Enter to close."; exit 1
fi
node scripts/demo-holiday-orders.js "$@"
read -r -p "Press Enter to close."
