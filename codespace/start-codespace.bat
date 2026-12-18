@echo off
title ZCOER CodeSpace Server (OpenVSCode + Toolchains)
echo Checking Docker Desktop...
where docker >nul 2>nul
if errorlevel 1 (
  echo [INFO] Docker is not installed on this PC.
  echo Install Docker Desktop from https://www.docker.com/products/docker-desktop/
  echo Or keep using ZCOER Virtual Labs zero-install web IDE at https://zcoer-virtual-labs.web.app/ide
  pause
  exit /b 1
)
echo Starting ZCOER CodeSpace (OpenVSCode Server on http://localhost:3000)...
cd /d "%~dp0"
if not exist workspace mkdir workspace
docker compose up -d --build zcoer-openvscode
echo Ready! Open http://localhost:3000 or click "Remote VS Code" in ZCOER CodeSpace (/ide).
pause
