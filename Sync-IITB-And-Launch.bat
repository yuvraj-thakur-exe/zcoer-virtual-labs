@echo off
title ZCOER Virtual Labs — Scrape Open IITB Catalog & Launch
cd /d "%~dp0"

echo ============================================================
echo   ZCOER Virtual Labs — IITB Open Catalog Sync ^& Browser Launch
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERR] Node.js 20+ is required to run the catalog scraper and local server.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/4] Installing required Node dependencies...
  call npm install --omit=dev
  if errorlevel 1 (
    echo [ERR] npm install failed.
    pause
    exit /b 1
  )
)

echo [2/4] Scraping open portal https://iitb.vlabs.co.in/ ...
call node scripts\scrape-iitb-catalog.js
if errorlevel 1 (
  echo [WARN] Live scrape failed; continuing with local offline bundle...
)

echo [3/4] Rebuilding offline PC pack, SQLite DB & Firebase bundle...
call node scripts\build-firebase.js

echo [4/4] Starting ZCOER Virtual Labs & opening browser...
netstat -ano | findstr ":8780 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
  echo Server already listening on http://localhost:8780
  start "" "http://localhost:8780/labs"
  start "" "http://localhost:8780/index.html/zeal"
  exit /b 0
)

start "" cmd /c "timeout /t 2 >nul & start http://localhost:8780/labs & start http://localhost:8780/index.html/zeal"
echo Keep this window open while using local PC mode. Press Ctrl+C to stop.
echo Routes:
echo   Portal     : http://localhost:8780/
echo   Directory  : http://localhost:8780/labs
echo   Workbench  : http://localhost:8780/lab
echo   Governance : http://localhost:8780/index.html/zeal
echo   Dev API    : http://localhost:8780/api/developer/overview
echo.
node server\index.js
pause
