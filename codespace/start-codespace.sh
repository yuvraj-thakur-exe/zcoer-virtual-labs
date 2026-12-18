#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
if ! command -v docker >/dev/null 2>&1; then
  echo "Docker is not installed. Use https://zcoer-virtual-labs.web.app/ide for zero-install 40+ language coding."
  exit 1
fi
mkdir -p workspace
docker compose up -d --build zcoer-openvscode
echo "ZCOER CodeSpace (OpenVSCode Server) running at http://localhost:3000"
