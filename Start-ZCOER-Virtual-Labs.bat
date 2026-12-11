@echo off
title ZCOER Virtual Labs — PC Launcher
cd /d "%~dp0"

echo ============================================================
echo   ZCOER Virtual Labs (PC Offline-Ready Mode)
echo ============================================================
echo.

netstat -ano | findstr ":8780 " | findstr "LISTENING" >nul
if %errorlevel%==0 (
  echo Server is already running on http://localhost:8780
  start "" "http://localhost:8780/"
  exit /b 0
)

where node >nul 2>&1
if errorlevel 1 (
  echo Node.js is not installed. Opening offline HTML directly...
  start "" "%CD%\index.html"
  exit /b 0
)

if not exist "node_modules" (
  echo Installing required packages for first-time setup...
  call npm install --omit=dev
)

if not exist "data\zcoer-vlabs.db" (
  call node scripts\setup-offline.js
)

echo Starting local PC server on http://localhost:8780 ...
start "" cmd /c "timeout /t 2 >nul & start http://localhost:8780/"
echo Keep this window open while using ZCOER Virtual Labs. Press Ctrl+C to stop.
echo.
node server\index.js
pause
