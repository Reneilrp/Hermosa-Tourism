# Project Architecture & Tech Stack: Hermosa-Tourism-System (VintaGo v2)

> **Notice for Coding Agents:** This file is the authoritative architectural blueprint for this codebase. Before proposing, adding, or modifying features, adhere to the technologies, patterns, and boundaries declared below.

---

## 1. Core Technology Stack

| Layer | Technology | Details |
|---|---|---|
| **Monorepo & Package Manager** | pnpm Workspaces (v10) + TypeScript 5 | 3 packages: `@vintago/shared`, `@vintago/api`, `@vintago/web` |
| **Unified Frontend (Mobile + Desktop)** | Next.js 15 (App Router) + React 19 PWA | Tailwind CSS v4, Mapbox GL JS, `jsqr`, `qrcode.react`, `recharts`, `lucide-react`, Service Worker (`public/sw.js`), Web App Manifest (`start_url: "/explore"`) |
| **UI System Policy** | Bespoke VintaGo Design System | Official VintaGo tokens (`#BF1F46`, `#FFF0F8`, `#FFDEF6`, `#433458`, `#FECB00`, `#69EBFE`) in `apps/web/src/app/globals.css`; mobile-first thumb-zone ergonomics, safe-area insets, RTL Arabic support (`en`, `ms`, `ar`) |
| **Backend API** | Fastify 5 (TypeScript) | Versioned REST API under `/api/v1/*`, `@fastify/jwt`, `@fastify/rate-limit`, `@fastify/helmet`, `@fastify/cors`, Google OAuth 2.0 + PKCE |
| **Database & ORM** | PostgreSQL 16 + Prisma 6 | 15 relational models & 14 enums in `apps/api/prisma/schema.prisma`, deterministic seeder (`29` Region IX/BARMM POIs, `3` tour packages, `4` DOT-IX guides) |
| **AI Integration** | Google Gemini 2.5 Flash | Grounded against live PostgreSQL POI catalog (`POST /api/v1/concierge`), with deterministic offline & API-keyless fallback |
| **Reverse Proxy & Hosting** | Nginx + Certbot TLS + `systemd` | 1 GB–2 GB VPS profile (`deploy/nginx/vintago.conf`, optional `deploy/Caddyfile.optional`, 60s public edge `proxy_cache`, `Permissions-Policy` for camera/GPS/compass, daily `pg_dump` backup) |
| **Testing** | Vitest 3 | Unit, API integration, security/RBAC, and PWA foundation tests across all 3 packages |

---

## 2. Architecture & Directory Boundaries
- `packages/shared/src/` — Single source of truth for Zod schemas, Halal tier constants, Haversine & Qibla math, dynamic MWL astronomical prayer times + Umm al-Qura Hijri dates, and server-authoritative package pricing.
- `apps/api/src/` — Fastify 5 server, Prisma client, HMAC-SHA256 voucher signing (`lib/voucher.ts`), raster-only signed uploads (`lib/uploads.ts`), Google OAuth + PKCE (`lib/googleOAuth.ts`), zero-dependency Resend/dev-log mailer (`lib/mailer.ts`), and domain routes in `src/routes/v1/`.
- `apps/web/src/` — Next.js 15 App Router PWA serving all four roles (`Tourist`, `Merchant`, `Tour Guide`, `Admin`) from one codebase:
  - Public Tourist routes: `/`, `/explore`, `/map`, `/places/[id]`, `/qibla`, `/concierge`, `/packages`, `/packages/[code]`, `/passes`, `/passes/[ref]`, `/saved`, `/msme/register`, `/msme/claim`, `/login`, `/profile`.
  - Role-gated Portals: `/merchant` (1:many Merchant Hub), `/guide` (DOT-IX QR Camera Check-In Cockpit), `/admin` (LGU/DOT/NCMF RA 9593 Command Center).
- `deploy/` — Production Nginx, optional Caddy, `systemd` memory-capped services, VPS provisioning, and automated database backup scripts.
- **Legacy Backup Reference:** The previous split Laravel 11 + Vite React + Expo React Native stack is preserved intact on git branch `backup/legacy-laravel-expo-stack` (tag `v1-legacy-laravel-expo`) and sibling worktree `/home/pheinz/Hermosa-Tourism-Legacy`.

---

## 3. Core Architectural Invariants for Autonomous Agents
1. **Zero-Install Guest-First Discovery:** Discovery, Map, Qibla, AI Concierge, Tour Inquiry, and MSME Self-Declaration must remain guest-accessible; writing reviews (`POST /api/v1/pois/:id/reviews`) requires authentication.
2. **Server-Authoritative Pricing & Manual v1 Payments:** Active payment channels in v1 are `gcash`, `maya`, and `landbank_soa` (`₱0` platform fee); `card` is reserved in Prisma for v2 and rejected by Zod in v1. Never trust client-supplied totals or `paymentStatus`.
3. **RA 9593 Statutory Gate:** `PUT /api/v1/admin/pois/:id/promotion` must reject promoted/featured placement with `422 RA_9593_COMPLIANCE_ERROR` whenever neither a DOT Accreditation Number nor an LGU Mayor's Business Permit is present.
4. **Offline & Privacy Safety:** `apps/web/public/sw.js` must never cache `/api/`, `/login`, `/merchant`, `/guide`, `/admin`, or query-string URLs. SWR and offline voucher caches must remain user-scoped and purge immediately on sign-out.
5. **Uploads Security:** Only raster images (JPEG/PNG/WebP/GIF) are accepted (`.svg` blocked); private folders (`proofs`, `certificates`) require JWT authentication and must never be statically exposed via Nginx.
