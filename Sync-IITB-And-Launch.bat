@echo off
title ZCOER Virtual Labs - Scrape Open IITB Catalog and Launch
cd /d "%~dp0"

set "NO_SERVER=0"
for %%A in (%*) do (
  if /i "%%~A"=="--no-server" set "NO_SERVER=1"
  if /i "%%~A"=="--verify" set "NO_SERVER=1"
)

echo ============================================================
echo   ZCOER Virtual Labs - IITB Open Catalog Sync ^& Mirror
echo ============================================================
echo.

where node >nul 2>&1
if errorlevel 1 (
  echo [ERR] Node.js 20+ is required to run the catalog scraper and local server.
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

echo [2/5] Scraping open portal https://iitb.vlabs.co.in/ ...
call node scripts\scrape-iitb-catalog.js
if errorlevel 1 (
  echo [WARN] Live scrape failed; continuing with local offline bundle...
)

echo [3/5] Downloading IITB webpages, 306 lab intros ^& 2,750+ experiment pages to PC...
call node scripts\download-all-vlabs-pages.js
if errorlevel 1 (
  echo [WARN] Offline mirror update hit an issue; keeping existing offline-mirror bundle...
)

echo [4/5] Rebuilding offline PC pack, SQLite DB ^& Firebase bundle...
call node scripts\build-firebase.js
if errorlevel 1 (
  echo [ERR] Firebase/PC bundle build failed.
  if "%NO_SERVER%"=="0" pause
  exit /b 1
)

if "%NO_SERVER%"=="1" (
  echo [OK] Offline mirror, IITB catalog sync ^& dist bundle ready.
  exit /b 0
)

echo [5/5] Starting ZCOER Virtual Labs ^& opening browser...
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
