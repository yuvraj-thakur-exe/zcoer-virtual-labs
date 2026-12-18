# ZCOER CodeSpace — Full Self-Hosted Server Setup

> **Note:** Firebase static hosting (`https://zcoer-virtual-labs.web.app/ide`) runs the **zero-install browser CodeSpace IDE** with **43 languages** (offline JS/TS/SQLite WASM/HTML/Pyodide + fast Godbolt & Judge0 CE cloud sandboxes) without requiring Docker or servers.
>
> Use this `codespace/` folder when deploying **full Linux OpenVSCode Server / code-server / Piston / Judge0** on a college lab server, VPS, or Docker Desktop PC.

## Quick Start (OpenVSCode Server + Compilers)

```bash
cd codespace
cp .env.example .env
mkdir -p workspace
docker compose up -d --build zcoer-openvscode
```

Open `http://localhost:3000` (or connect from `https://zcoer-virtual-labs.web.app/ide` -> **View -> Connect OpenVSCode / code-server**).

## Optional Profiles

- **code-server** (MIT, port 8443): `docker compose --profile code-server up -d`
- **Piston** (MIT, port 2000): `docker compose --profile piston up -d`
- **Judge0 v1.13.1** (GPL-3.0, requires Linux cgroup v1/v2 host + Redis + PostgreSQL):
  1. Download `judge0-v1.13.1.zip` from https://github.com/judge0/judge0/releases/tag/v1.13.1
  2. Follow official deploy commands (`docker compose up -d db redis && sleep 10s && docker compose up -d`).
  3. Set `CODESPACE_JUDGE0_URL=http://<server-ip>:2358` in your `.env`.

## Security Checklist

- Containers bind strictly to `127.0.0.1` by default — put behind a reverse proxy (Caddy/Nginx + HTTPS + auth) before exposing to campus/internet.
- **Never** mount `/var/run/docker.sock` inside student workspaces.
- Keep `cpus`, `mem_limit`, `pids_limit`, and `no-new-privileges:true` enabled.
