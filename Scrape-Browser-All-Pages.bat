@echo off
title ZCOER Virtual Labs — Real Browser Navigation Crawler & Sync
cd /d "%~dp0"

echo ============================================================
echo   ZCOER Virtual Labs — Browser Page-by-Page Scraper ^& Launch
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERR] Node.js 20+ is required to run the browser crawler.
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

echo [2/4] Launching browser to navigate IITB Virtual Labs pages one by one...
call node scripts\browser-crawl-iitb.js %*
if errorlevel 1 (
  echo [WARN] Live browser crawl encountered an issue; syncing with HTTP/offline catalog...
  call node scripts\scrape-iitb-catalog.js
)

echo [3/4] Rebuilding offline PC cache pack, SQLite DB ^& Firebase dist...
call node scripts\build-firebase.js

echo [4/4] Opening ZCOER Virtual Labs & /developer Governance Console...
netstat -ano | findstr ":8780 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
  echo Server already listening on http://localhost:8780
  start "" "http://localhost:8780/labs"
  start "" "http://localhost:8780/zeal?tab=developer"
  exit /b 0
)

start "" cmd /c "timeout /t 2 >nul & start http://localhost:8780/labs & start http://localhost:8780/zeal?tab=developer"
echo Keep this window open while using local PC mode. Press Ctrl+C to stop.
echo.
node server\index.js
pause
