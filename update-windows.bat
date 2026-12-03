@echo off
title Update Butcher Shop Orders
cd /d "%~dp0"
echo.
echo  Updating Butcher Shop Orders to the latest version.
echo  Your orders and settings are NOT touched (the data folder and .env stay as they are).
echo.
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\windows\update.ps1"
