@echo off
title ZCOER Virtual Labs - Real Browser Navigation Crawler and Sync
cd /d "%~dp0"

set "NO_SERVER=0"
for %%A in (%*) do (
  if /i "%%~A"=="--no-server" set "NO_SERVER=1"
  if /i "%%~A"=="--verify" set "NO_SERVER=1"
)

echo ============================================================
echo   ZCOER Virtual Labs - Browser Page-by-Page Scraper ^& Mirror
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERR] Node.js 20+ is required to run the browser crawler.
  if "%NO_SERVER%"=="0" pause
  exit /b 1
)

if not exist "node_modules" (
  echo [1/5] Installing required Node dependencies...
  call npm install --omit=dev
  if errorlevel 1 (
    echo [ERR] npm install failed.
    if "%NO_SERVER%"=="0" pause
    exit /b 1
  )
)

echo [2/5] Launching browser to navigate IITB Virtual Labs pages one by one...
call node scripts\browser-crawl-iitb.js %*
if errorlevel 1 (
  echo [WARN] Live browser crawl encountered an issue; syncing with HTTP/offline catalog...
  call node scripts\scrape-iitb-catalog.js
)

echo [3/5] Downloading IITB webpages, 306 lab portals ^& 2,750+ experiment pages to PC...
call node scripts\download-all-vlabs-pages.js
if errorlevel 1 (
  echo [WARN] Offline mirror update hit an issue; keeping existing offline-mirror bundle...
)

echo [4/5] Rebuilding offline PC cache pack, SQLite DB ^& Firebase dist...
call node scripts\build-firebase.js
if errorlevel 1 (
  echo [ERR] Firebase/PC bundle build failed.
  if "%NO_SERVER%"=="0" pause
  exit /b 1
)

if "%NO_SERVER%"=="1" (
  echo [OK] Browser crawl, offline mirror ^& dist bundle ready.
  exit /b 0
)

echo [5/5] Opening ZCOER Virtual Labs ^& /developer Governance Console...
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
