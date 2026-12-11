# ZCOER Virtual Labs — Windows One-Line Installer & Offline Setup
# Usage: irm https://raw.githubusercontent.com/yuvraj-thakur-exe/zcoer-virtual-labs/main/scripts/install.ps1 | iex
$ErrorActionPreference = "Stop"

Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host " ZCOER Virtual Labs - One-Line PC Offline Installer" -ForegroundColor Cyan
Write-Host "=====================================================" -ForegroundColor Cyan

if (-not (Get-Command git -ErrorAction SilentlyContinue)) {
  Write-Host "[!] Git not found. Installing via winget..." -ForegroundColor Yellow
  winget install --id Git.Git -e --accept-source-agreements --accept-package-agreements
}

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "[!] Node.js not found. Installing Node.js LTS via winget..." -ForegroundColor Yellow
  winget install --id OpenJS.NodeJS.LTS -e --accept-source-agreements --accept-package-agreements
  $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
}

$TargetDir = Join-Path $HOME "ZCOER-Virtual-Labs"
$RepoUrl = "https://github.com/yuvraj-thakur-exe/zcoer-virtual-labs.git"

if (Test-Path (Join-Path $TargetDir ".git")) {
  Write-Host "[*] Updating existing installation at $TargetDir ..." -ForegroundColor Green
  Set-Location $TargetDir
  git pull --ff-only
} else {
  Write-Host "[*] Cloning ZCOER Virtual Labs (all 2,770+ offline experiments) to $TargetDir ..." -ForegroundColor Green
  git clone --depth 1 $RepoUrl $TargetDir
  Set-Location $TargetDir
}

Write-Host "[*] Installing dependencies..." -ForegroundColor Green
npm install --omit=dev

Write-Host "[*] Initializing local SQLite & verifying offline bundle..." -ForegroundColor Green
npm run setup

# Create Desktop shortcut batch launcher
$DesktopDir = [Environment]::GetFolderPath("Desktop")
if (Test-Path $DesktopDir) {
  $ShortcutBat = Join-Path $DesktopDir "ZCOER Virtual Labs.bat"
  "@echo off`r`ncd /d `"$TargetDir`"`r`ncall Start-ZCOER-Virtual-Labs.bat" | Out-File -FilePath $ShortcutBat -Encoding ascii -Force
  Write-Host "[OK] Created Desktop launcher: $ShortcutBat" -ForegroundColor Green
}

Write-Host ""
Write-Host "Installation complete! Starting ZCOER Virtual Labs at http://localhost:8780 ..." -ForegroundColor Cyan
Start-Process "http://localhost:8780/"
npm start
