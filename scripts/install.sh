#!/usr/bin/env bash
# ZCOER Virtual Labs — macOS/Linux One-Line Installer & Offline Setup
# Usage: curl -fsSL https://raw.githubusercontent.com/yuvraj-thakur-exe/zcoer-virtual-labs/main/scripts/install.sh | bash
set -euo pipefail

REPO_URL="https://github.com/yuvraj-thakur-exe/zcoer-virtual-labs.git"
TARGET_DIR="${HOME}/ZCOER-Virtual-Labs"

echo "====================================================="
echo " ZCOER Virtual Labs - One-Line PC Offline Installer"
echo "====================================================="

command -v git >/dev/null 2>&1 || { echo "Error: git is required."; exit 1; }
command -v node >/dev/null 2>&1 || { echo "Error: Node.js (>=20) is required."; exit 1; }

if [ -d "${TARGET_DIR}/.git" ]; then
  echo "[*] Updating existing installation in ${TARGET_DIR}..."
  cd "${TARGET_DIR}"
  git pull --ff-only
else
  echo "[*] Cloning ZCOER Virtual Labs offline suite into ${TARGET_DIR}..."
  git clone --depth 1 "${REPO_URL}" "${TARGET_DIR}"
  cd "${TARGET_DIR}"
fi

echo "[*] Installing packages & initializing offline SQLite database..."
npm install --omit=dev
npm run setup

echo ""
echo "[OK] Ready! Run anytime: cd \"${TARGET_DIR}\" && npm start"
echo "[*] Opening http://localhost:8780 ..."
if command -v xdg-open >/dev/null 2>&1; then (sleep 2 && xdg-open http://localhost:8780/) & fi
if command -v open >/dev/null 2>&1; then (sleep 2 && open http://localhost:8780/) & fi
npm start
