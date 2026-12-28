# Deployment & Operations

VintaGo v2 is engineered to run smoothly on a **single 1 GB–2 GB RAM Ubuntu 24.04 VPS** (e.g., `$5–$12/month` ARM64 or x64 instance) with **zero Redis requirement in v1**.

---

## 0. Git Branching Model (`Reneilrp/Hermosa-Tourism`)

| Branch / Tag | Role | Policy |
| :--- | :--- | :--- |
| **`production`** *(default)* | **Production** | Stable, tested production release branch deployed to VPS. Promote tested changes from `development` via fast-forward or PR. |
| **`development`** | **Development** | Primary active development & integration branch. Run `pnpm test && pnpm typecheck && pnpm build` before promoting to `production`. |
| **`backup/legacy-laravel-expo-stack`** & tag **`v1-legacy-laravel-expo`** | **Legacy Archive** | Frozen snapshot of the previous Laravel 11 + Vite React + Expo React Native stack (local sibling worktree `../Hermosa-Tourism-Legacy`). |

---

## 1. Production Infrastructure Files (`deploy/`)

| File | Purpose |
| :--- | :--- |
| [`deploy/nginx/vintago.conf`](../../deploy/nginx/vintago.conf) | **Primary reverse proxy.** TLS 1.2/1.3, HSTS, `X-Frame-Options: DENY`, `Permissions-Policy` (enabling `camera`, `geolocation`, `gyroscope`, `magnetometer` for QR & Qibla), `/health` probe, 60s `proxy_cache` on public `/pois` & `/sync/bundle`, GET-only public image caching, and uncached proxy for private `proofs`/`certificates`. |
| [`deploy/Caddyfile.optional`](../../deploy/Caddyfile.optional) | Optional drop-in Caddy 2 config for zero-Certbot automatic HTTPS. |
| [`deploy/vintago-api.service`](../../deploy/vintago-api.service) | `systemd` service for Fastify 5 (`API_HOST=127.0.0.1`, `API_PORT=4000`, `MemoryHigh=220M`, `MemoryMax=260M`, `--max-old-space-size=200`). |
| [`deploy/vintago-web.service`](../../deploy/vintago-web.service) | `systemd` service for Next.js 15 (`HOSTNAME=127.0.0.1`, `PORT=3000`, `MemoryHigh=240M`, `MemoryMax=280M`, `--max-old-space-size=220`). |
| [`deploy/setup-vps.sh`](../../deploy/setup-vps.sh) | Automated Ubuntu 24.04 provisioning: 2 GB swap, Node 22, pnpm 10, tuned PostgreSQL 16 (`shared_buffers=128MB`, `max_connections=40`), Nginx, Certbot, UFW firewall. |
| [`deploy/backup.sh`](../../deploy/backup.sh) | Daily compressed `pg_dump` + `uploads/` archive with 14-day retention cron. |
| [`deploy/.env.production.example`](../../deploy/.env.production.example) | Exact production env template aligned with `apps/api/src/lib/env.ts` (`DATABASE_URL`, `JWT_SECRET`, `VOUCHER_SIGNING_SECRET`, `UPLOAD_SIGNING_SECRET`, `CORS_ORIGIN`). |

---

## 2. Local Development Commands

```bash
# Install dependencies
pnpm install

# Apply Prisma migrations & seed 29 POIs, 3 packages, 4 guides, 34+ reviews
pnpm db:migrate
pnpm db:seed

# Run API (:4000) and Next.js PWA (:3000) in parallel terminals
pnpm dev:api
pnpm dev:web

# Run full verification suite (42 automated tests + typecheck + production builds)
pnpm test
pnpm typecheck
pnpm build

# Regenerate all multi-device UI screenshots + Markdown/HTML/PDF Visual Atlas
pnpm docs:capture
```

---

## 3. Seeded Development Role Accounts (`NODE_ENV !== 'production'`)

| Role | Email | Default Dev Password | Landing Workspace |
| :--- | :--- | :--- | :--- |
| **Admin (LGU/DOT/NCMF)** | `admin@vintago.ph` | `VintaGo2026!` | `/admin` |
| **Merchant (Baitul Maal)** | `merchant@vintago.ph` | `Merchant2026!` | `/merchant` |
| **Tour Guide (DOT-IX)** | `guide@vintago.ph` | `Guide2026!` | `/guide` |
| **Tourist** | `tourist@vintago.ph` | `Tourist2026!` | `/explore` & `/passes` |

*(Dev credentials exist exclusively inside `apps/api/prisma/seed.ts` and API test suites; they are never shipped to `apps/web/src` and are automatically skipped when `NODE_ENV=production`.)*
