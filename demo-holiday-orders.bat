@echo off
title DEMO - fake holiday orders
cd /d "%~dp0"
echo.
echo  DEMO: this adds FAKE holiday phone orders (Christmas and Thanksgiving) to the orders
echo  program, so you can see the holiday Summary, prep list and counter filled in.
echo  Open the program first. To delete them again:  demo-holiday-orders.bat --remove
echo.
node scripts\demo-holiday-orders.js %*
pause
