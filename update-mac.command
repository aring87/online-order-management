#!/bin/bash
# Double-click to update the orders program to the latest version on a Mac.
# Your orders (the data folder) and settings (.env) are not touched.
cd "$(dirname "$0")" || exit 1
REPO=aring87/online-order-management

finish() { echo; read -r -p "  $1 Press Enter to close." _; exit "${2:-0}"; }

echo
echo "  Updating Butcher Shop Orders. Your orders and settings are not touched."
echo "  Stop the program first (close its Terminal window) if it's running."
echo

if [ -d .git ] && command -v git >/dev/null 2>&1; then
  git pull --ff-only origin main || finish "git couldn't update this folder." 1
else
  TMP=$(mktemp -d) || finish "Couldn't make a temporary folder." 1
  echo "  Downloading the latest version..."
  if curl -fsSL "https://github.com/$REPO/archive/refs/heads/main.zip" -o "$TMP/latest.zip" && unzip -q "$TMP/latest.zip" -d "$TMP"; then
    SRC=$(find "$TMP" -mindepth 1 -maxdepth 1 -type d | head -n 1)
    # The download never holds orders or settings; removed anyway so they can't overwrite this folder's.
    rm -rf "$SRC/data" "$SRC/.env" "$SRC/node_modules" "$SRC/.git"
    cp -R "$SRC"/. ./ || { rm -rf "$TMP"; finish "Copying the new files failed." 1; }
    rm -rf "$TMP"
  else
    rm -rf "$TMP"
    finish "The download didn't work. Check the internet connection." 1
  fi
fi

echo "  Installing what the new version needs..."
npm install --omit=dev --no-audit --no-fund || finish "Installing packages failed." 1
finish "Updated. Start the program again with start-mac.command."
