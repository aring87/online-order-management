@echo off
title Butcher Shop Orders - DEMO with the store's real orders
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo  Node.js is not installed on this computer. Install the "LTS" version from https://nodejs.org first.
  echo.
  pause
  exit /b 1
)
node scripts\deps-ok.js
if errorlevel 1 (
  echo  Installing what the program needs, please wait...
  call npm install --omit=dev --no-audit --no-fund
)
node --no-warnings scripts\demo-real-orders.js %1
pause
