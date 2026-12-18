# Open-Source Attribution — ZCOER CodeSpace

ZCOER CodeSpace integrates or connects with the following upstream open-source projects.
All upstream copyrights and licenses remain intact.

1. **OpenVSCode Server** (`gitpod-io/openvscode-server`)
   - Repository: https://github.com/gitpod-io/openvscode-server
   - License: MIT
   - Role: Self-hosted browser VS Code server image (`codespace/docker-compose.yml`, `codespace/Dockerfile.toolchain`)

2. **code-server** (`coder/code-server`)
   - Repository: https://github.com/coder/code-server
   - License: MIT
   - Role: Optional self-hosted VS Code server profile (`--profile code-server`, `codercom/code-server:4.151.0`)

3. **Judge0** (`judge0/judge0`)
   - Repository: https://github.com/judge0/judge0 (Release `v1.13.1`)
   - Public API: https://ce.judge0.com/
   - License: GPL-3.0
   - Role: Sandboxed multi-language compilation & execution backend powering 40+ programming languages in ZCOER CodeSpace

4. **Piston** (`engineer-man/piston`)
   - Repository: https://github.com/engineer-man/piston
   - License: MIT
   - Role: Optional self-hosted multi-language execution engine profile (`--profile piston`, `ghcr.io/engineer-man/piston`)

5. **sql.js** (SQLite 3 compiled to WebAssembly)
   - Bundled locally under `assets/vendor/sqljs/` for instant offline SQL execution.
