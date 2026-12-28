# VintaGo (Hermosa Tourism System) Mobile-First PWA Monorepo Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Migrate VintaGo (Hermosa Tourism System) from the split Laravel 11 + Vite React + Expo React Native prototype to a unified, zero-install Mobile-First PWA TypeScript monorepo (`pnpm`, Next.js 15, Fastify 5, Prisma 6, PostgreSQL 16) while preserving the legacy stack cleanly in a backup branch and sibling worktree.

**Architecture:** Three-package `pnpm` workspace (`packages/shared`, `apps/api`, `apps/web`) mirroring PaddleBook's proven production layout. `packages/shared` owns Zod validation schemas, Haversine distance, spherical Qibla azimuth, dynamic MWL astronomical prayer calculations, currency conversion, and booking totals; `apps/api` serves versioned `/api/v1` REST endpoints with JWT/RBAC, Google OAuth 2.0 + PKCE, RA 9593 statutory promotion gating, HMAC-SHA256 tour vouchers, raster-only uploads, and a zero-dependency Resend/dev-log mailer; `apps/web` delivers one responsive Next.js 15 PWA (`AppShell`) across Desktop, Tablet, iOS Safari (`390×844`), and Android (`360×800`) for Tourist/Guest, Merchant, Tour Guide, and LGU/NCMF Admin roles.

**Tech Stack:** Node 22+, pnpm 10, TypeScript 5.7, Next.js 15 App Router, React 19, Tailwind CSS v4, Mapbox GL JS, `jsqr`, `qrcode.react`, `recharts`, `lucide-react`, Fastify 5, Prisma 6, PostgreSQL 16, Zod, Vitest 3, Nginx + Certbot (primary) / Caddy (optional).

**Spec:** `docs/superpowers/specs/2026-12-28-vintago-pwa-architecture-design.md`

## Global Constraints

- **Legacy Preservation:** Before removing legacy `backend/` or `frontend/` from the active branch, commit all uncommitted legacy work (including `frontend/Mobile` submodule changes) onto `backup/legacy-laravel-expo-stack` + tag `v1-legacy-laravel-expo` and attach sibling worktree `../Hermosa-Tourism-Legacy`.
- **Zero-Install Guest Entry:** `/` is the Editorial Zamboanga Landing Page; `/explore` is the Tourist Discovery Feed; `/map` is the full-viewport Mapbox explorer; `manifest.webmanifest` sets `start_url: "/explore"`. Discovery, map, Qibla, AI Concierge, tour booking inquiry, and MSME self-declaration must require zero authentication.
- **VintaGo Brand Palette (`GEMINI.md`):** Light mode `#FFF0F8` canvas, `#FFFFFF` cards, `#FFDEF6` borders, `#BF1F46` primary crimson, `#433458` indigo text/headers, `#FECB00` gold accents, `#69EBFE` aqua chips; Halal tiers `#0B875B` (tier1), `#2B8A3E` (tier2), `#BF1F46` (tier3), `#0284C7` (tier4). Dark mode `#150F1E` canvas, `#21182E` cards, WCAG AA `>= 4.5:1`; QR codes always render on high-contrast white backing plates.
- **Typography:** `Plus Jakarta Sans` (body), `Sora` (headings), `Space Grotesk` (brand wordmark). Never fall back to generic Inter/Roboto defaults.
- **Security Invariants:** No hardcoded client auth; no client-spoofable `paymentStatus: "paid"`; `card` channel rejected in v1 and `gatewayFee = 0` for `gcash | maya | landbank_soa`; `.svg` uploads strictly rejected server-side and client-side; `sw.js` never caches `/api/*`, `/login`, `/merchant`, `/guide`, `/admin`, or query URLs; HMAC-SHA256 voucher tokens via `VOUCHER_SIGNING_SECRET`.
- **Cross-Platform Ergonomics:** `viewportFit: 'cover'`, `interactiveWidget: 'resizes-content'`, `100dvh` (never `100vh`), `env(safe-area-inset-bottom)`, `16px` mobile inputs, `>= 44×44px` touch targets, `touch-none` modal overlays + `overscroll-contain` bodies, `useModalBackButton` for Android, `InstallSheet` for iOS Safari vs Android, and `dir="rtl"` for Arabic (`ar`).
- **Lean VPS Resource Cap:** Redis strictly optional (`REDIS_URL`); single-host services capped at `MemoryMax=280M` each; Nginx primary reverse proxy with 60s `proxy_cache` on public `/pois` and `/sync/bundle`.
- **Seed Parity:** Preserve all 27 Region IX & BARMM POIs + add 2 Catholic Shrine POIs (`category: 'church'`), 3 Tour Packages, 4 Accredited Guides, 9+ Halal Certificates, 34 Reviews, 2 MSME Applications, Bay Tal Mal Merchant dishes/suppliers/photos, `PlatformSetting` singleton, and 4 dev-only role accounts guarded by `NODE_ENV !== 'production'`.

## Review Focus

1. **Client-Spoofed Payment & Price Tampering on `POST /api/v1/packages/inquire`:** A caller sends `{ paymentStatus: "paid", basePrice: 1, paymentChannel: "card" }`; API must reject `card` with `400`, ignore/reject tampered prices, compute `basePrice = package.pricePhp * paxCount` with `gatewayFee = 0`, and persist `paymentStatus: "unpaid"`. (Pinned in Task 6.)
2. **Cross-Merchant IDOR & Single-Use MSME Claim Replay:** Merchant A attempts to `PATCH` or `DELETE` Merchant B's POI/dish/supplier (must return `403`), or a user replays an already-claimed/expired MSME `claimToken` (must return `400`/`409`). (Pinned in Task 7.)
3. **RA 9593 Statutory Gate Bypass Attempts:** Admin sets `promotionTier: "featured"` with `isPromoted: false` (or `isPromoted: true` with whitespace-only permit strings `""` / `"   "`); API must trim strings and reject with `422 RA_9593_COMPLIANCE_ERROR` when neither DOT accreditation nor Mayor's Permit is non-empty. (Pinned in Task 7.)
4. **Google OAuth Open-Redirect & State Cookie Mismatch:** Attacker supplies `redirect=//evil.com` or tampers with `vg_google_state` cookie vs query `state`; API must sanitize redirect to `/explore` and reject mismatched state with `400`/error redirect without issuing a JWT. (Pinned in Task 4.)
5. **Cross-Session Offline Cache & SWR Leak on Account Switch / Sign-Out:** User A signs out and User B signs in (or browses offline); `swrCache` epoch increments and `offlineSync` purges user-scoped QR vouchers synchronously so User B never sees User A's bookings or passes. (Pinned in Task 8.)

---

## Task 1: Legacy Backup Branch, Sibling Worktree & Clean Monorepo Scaffold

**Files:**
- Backup branch: `backup/legacy-laravel-expo-stack` + tag `v1-legacy-laravel-expo` + worktree `../Hermosa-Tourism-Legacy`
- Active branch: `feat/vintago-pwa-monorepo`
- Create: `pnpm-workspace.yaml`, `package.json`, `tsconfig.base.json`, `.env.example`, `docker-compose.yml`
- Modify: `.gitignore`
- Copy assets: `frontend/Web/public/*` → `apps/web/public/images/` (authentic Zamboanga photography)
- Remove from active branch (preserved on backup branch): `backend/`, `frontend/`, `hermosa-system-showcase.html`

**Interfaces:**
- Produces: Clean `pnpm` workspace root (`packages/*`, `apps/*`), shared TypeScript base config (`tsconfig.base.json`), authentic local Zamboanga image assets under `apps/web/public/images/`, and local `.env` (git-ignored) populated with local PostgreSQL URL + existing Google OAuth and Mapbox credentials.

- [ ] **Step 1: Snapshot legacy submodule & root repo onto backup branch + tag + sibling worktree**

Commit pending changes inside `frontend/Mobile` on branch `backup/legacy-expo-mobile`. In root repo, clean deleted `frontend/Web/node_modules/` index entries, add `node_modules/` to `.gitignore`, create `backup/legacy-laravel-expo-stack`, commit all legacy files (including `ConciergeController.php`, `FloatingBotWidget.jsx`, `ARCHITECTURE.md`, `docs/`), tag `v1-legacy-laravel-expo`, and attach `git worktree add ../Hermosa-Tourism-Legacy backup/legacy-laravel-expo-stack`.

Run: `git rev-parse --verify v1-legacy-laravel-expo && ls -la ../Hermosa-Tourism-Legacy/backend/routes/api.php`
Expected: Valid commit hash and legacy `api.php` present in `../Hermosa-Tourism-Legacy`.

- [ ] **Step 2: Create `feat/vintago-pwa-monorepo`, preserve assets, and remove legacy directories from active branch**

Switch to new branch `feat/vintago-pwa-monorepo`. Copy `SadikGrandMosque.webp`, `SadikGrandMosque2.jpg`, `TaluksangayMosque.jpg`, `dish-curacha.jpg`, `dish-kahawa-sug.jpg`, `dish-satti.jpg`, `dish-tiula-itum.jpg`, `fort-pilar.jpg`, `favicon.svg`, and `frontend/Web/public/assets/*` into `apps/web/public/images/`. Remove `backend/`, `frontend/`, and `hermosa-system-showcase.html` from the working tree (keeping `GEMINI.md` and `docs/`).

- [ ] **Step 3: Create workspace root files and `.env` / `.env.example`**

Create `pnpm-workspace.yaml` (`packages: ["packages/*", "apps/*"]`), root `package.json` with scripts (`dev`, `build`, `typecheck`, `test`, `db:migrate`, `db:seed`), `tsconfig.base.json` (ES2022, NodeNext, strict), `docker-compose.yml` (PostgreSQL 16 + optional Redis/MinIO profiles), `.gitignore` (ignoring `node_modules`, `.env`, `.env.local`, `.next`, `dist`, `uploads`, `.superpowers`), `.env.example`, and local git-ignored `.env` + `apps/web/.env.local` (copying `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, and `NEXT_PUBLIC_MAPBOX_TOKEN` from local PaddleBook/legacy `.env` without logging values).

- [ ] **Step 4: Verify workspace configuration and commit**

Run: `pnpm --version && git status --short`
Expected: pnpm `10.x`, clean root manifest files ready, `.env` ignored by git.

```bash
git add -A
git commit -m "chore: scaffold VintaGo TypeScript pnpm monorepo and migrate local Zamboanga assets"
```

---

## Task 2: `@vintago/shared` Package — Schemas, Geo/Qibla, Dynamic Astronomical Prayers & Pricing

**Files:**
- Create: `packages/shared/package.json`, `packages/shared/tsconfig.json`, `packages/shared/vitest.config.ts`
- Create: `packages/shared/src/constants.ts`, `packages/shared/src/geo.ts`, `packages/shared/src/prayers.ts`, `packages/shared/src/pricing.ts`, `packages/shared/src/schemas.ts`, `packages/shared/src/index.ts`
- Test: `packages/shared/src/__tests__/shared.test.ts`

**Interfaces:**
- Produces:
  - Constants: `VINTAGO_PALETTE`, `HALAL_TIERS`, `REGIONS`, `PROVINCES`, `CURRENCY_RATES`, `ZAMBOANGA_DEFAULT_COORDS`
  - Geo: `haversineDistanceKm(lat1, lng1, lat2, lng2): number`, `calculateQiblaBearing(lat, lng): number`, `cardinalDirection(deg): string`
  - Prayers: `computeDailyPrayers(date: Date, lat?: number, lng?: number): DailyPrayerSchedule` (dynamic Muslim World League astronomical calculation for `Asia/Manila` UTC+8 + dynamic Umm al-Qura Hijri date + live next prayer countdown), `computeMultiDayPrayers(startDate: Date, days: number, lat?: number, lng?: number): DailyPrayerSchedule[]`
  - Pricing: `computePackageBookingTotals(pricePhp: number, paxCount: number, channel: ManualPaymentChannel): { basePrice: number; gatewayFee: number; totalAmountPaid: number }`, `convertCurrency(amountPhp: number, currency: CurrencyCode): { amount: number; formatted: string }`
  - Zod Schemas: `registerSchema`, `loginSchema`, `profileUpdateSchema`, `poiFilterSchema`, `createPoiSchema`, `promotePoiSchema`, `createReviewSchema`, `msmeRegisterSchema`, `msmeStatusSchema`, `msmeClaimSchema`, `packageInquireSchema`, `bookingProofSchema`, `bookingVerifyPaymentSchema`, `guideCheckInSchema`, `conciergeRequestSchema`, `merchantPoiPatchSchema`, `merchantDishSchema`, `merchantSupplierSchema`, `platformSettingsSchema`

- [ ] **Step 1: Initialize `packages/shared` manifest & install dependencies (`zod`, `typescript`, `vitest`)**

Create `packages/shared/package.json` (`name: "@vintago/shared"`, ESM exports pointing to `dist/index.js`), `tsconfig.json`, `vitest.config.ts`. Run `pnpm install`.

- [ ] **Step 2: Write failing tests in `packages/shared/src/__tests__/shared.test.ts`**

Test assertions covering:
1. `haversineDistanceKm(6.9147, 122.0600, 6.9061, 122.0835)` returns ~2.7–2.9 km; identical points return `0`.
2. `calculateQiblaBearing(6.9147, 122.0600)` returns ~`290.5`–`292.0` degrees (WNW toward Makkah `21.422487, 39.826206`).
3. `computeDailyPrayers(new Date('2026-06-21T03:00:00+08:00'), 6.9147, 122.0600)` vs `new Date('2026-12-21T03:00:00+08:00')` produces **different** sunrise/maghrib times (proving real astronomical computation, not hardcoded strings!), valid chronological ordering `fajr < sunrise < dhuhr < asr < maghrib < isha`, and non-empty dynamic Hijri date string (not hardcoded `'14 Safar 1448 AH'`).
4. `computePackageBookingTotals(6500, 2, 'gcash')` returns `{ basePrice: 13000, gatewayFee: 0, totalAmountPaid: 13000 }`; `packageInquireSchema` **rejects** `paymentChannel: 'card'`, `paxCount: 0`, and strips/forbids `paymentStatus`.
5. `promotePoiSchema` trims permit strings so whitespace-only permits do not pass RA 9593 checks; `convertCurrency(6500, 'MYR')` and `'USD'` format accurately.

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm --filter @vintago/shared test`
Expected: FAIL — modules not found.

- [ ] **Step 4: Implement `constants.ts`, `geo.ts`, `prayers.ts`, `pricing.ts`, `schemas.ts`, and `index.ts`**

Implement clean, zero-external-dep MWL solar-declination astronomical prayer algorithm in `prayers.ts` (standard NOAA/MWL angles: Fajr `18°`, Isha `17°`, Shafi'i Asr shadow factor `1`, timezone `+8` Asia/Manila) and Umm al-Qura Hijri formatting via `Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Manila' })`. Implement all Zod schemas and helper functions.

- [ ] **Step 5: Run tests, typecheck, and build**

Run: `pnpm --filter @vintago/shared test && pnpm --filter @vintago/shared build`
Expected: All tests PASS, `dist/` built cleanly with 0 TypeScript errors.

- [ ] **Step 6: Commit**

```bash
git add packages/shared pnpm-lock.yaml
git commit -m "feat(shared): add Zod schemas, geo/Qibla math, dynamic MWL prayer calculator, and pricing helpers"
```

---

## Task 3: `@vintago/api` Core — Prisma 6 Schema, Local PostgreSQL Migration, Seed Data (29 POIs) & Server Bootstrap

**Files:**
- Create: `apps/api/package.json`, `apps/api/tsconfig.json`, `apps/api/vitest.config.ts`
- Create: `apps/api/prisma/schema.prisma`, `apps/api/prisma/seed.ts`
- Create: `apps/api/src/lib/prisma.ts`, `apps/api/src/lib/password.ts`, `apps/api/src/lib/mailer.ts`, `apps/api/src/lib/uploads.ts`, `apps/api/src/lib/voucher.ts`
- Create: `apps/api/src/plugins/auth.ts`, `apps/api/src/server.ts`, `apps/api/src/index.ts`
- Test: `apps/api/src/__tests__/core.test.ts`

**Interfaces:**
- Consumes: `@vintago/shared`
- Produces:
  - `buildServer(opts?: { prisma?: PrismaClient; googleExchange?: GoogleOAuthExchangeFn; geminiFetcher?: typeof fetch }): Promise<FastifyInstance>`
  - `hashPassword(pw: string): Promise<string>`, `verifyPassword(pw: string, stored: string): Promise<boolean>` (Node `crypto.scrypt` + timing-safe compare)
  - `signVoucherToken(bookingRef: string): string`, `verifyVoucherToken(payload: string): { valid: boolean; bookingReference?: string }` (HMAC-SHA256 using `VOUCHER_SIGNING_SECRET`)
  - `sendTransactionalEmail(input: { to: string; subject: string; text: string; html?: string }): Promise<{ delivered: boolean; mode: 'resend' | 'dev-log' }>`
  - `validateUploadMime(mime: string, filename: string): boolean`, `saveLocalUpload(folder: UploadFolder, buffer: Buffer, mime: string): Promise<{ key: string; url: string }>`
  - Fastify decorators/hooks: `app.authenticate`, `app.requireRole(roles: UserRole[])`
  - Routes: `GET /health`, `GET /api/v1/health`, `POST /api/v1/uploads/presign`, `PUT /api/v1/uploads/local/:folder/:filename`, `GET /api/v1/uploads/local/:folder/:filename`

- [ ] **Step 1: Initialize `apps/api` package & start local user-owned PostgreSQL 16 database `vintago`**

Create `apps/api/package.json` (`fastify`, `@fastify/cors`, `@fastify/helmet`, `@fastify/jwt`, `@fastify/rate-limit`, `@prisma/client`, `prisma`, `zod`, `tsx`, `vitest`, `@vintago/shared`). Run `pnpm install`.
Ensure local PostgreSQL 16 instance is running on `localhost:5432` (using a user-owned local cluster under `~/.local/share/vintago-pgdata` if system cluster is down without sudo) with database `vintago` ready.

- [ ] **Step 2: Author `apps/api/prisma/schema.prisma` and `apps/api/prisma/seed.ts`**

Define all 15 models (`User`, `Poi`, `Amenity`, `PoiAmenity`, `HalalCertificate`, `MerchantDish`, `MerchantSupplier`, `MerchantPhoto`, `Review`, `Favorite`, `MsmeApplication`, `TourPackage`, `TourGuide`, `PackageBooking`, `AuditLog`, `PlatformSetting`) and 14 enums from Spec Section 6.
Port all 27 authentic Region IX & BARMM POIs from `../Hermosa-Tourism-Legacy/backend/database/seeders/` + add 2 authentic Zamboanga Catholic Shrine POIs (`poi-fort-pilar-shrine`, `poi-metro-cathedral`, `category: 'church'`), 3 Tour Packages (`package_a`, `package_b`, `package_c`), 4 Accredited Guides, 9+ Halal Certificates, 34 Reviews, 2 MSME Applications, Bay Tal Mal dishes/suppliers/photos, `PlatformSetting` singleton, and 4 dev-only role accounts (`admin@vintago.ph`, `merchant@vintago.ph`, `guide@vintago.ph`, `tourist@vintago.ph`, guarded by `NODE_ENV !== 'production'`).

Run: `pnpm --filter @vintago/api prisma:migrate && pnpm --filter @vintago/api prisma:seed`
Expected: Migration applies cleanly and seed logs `29 POIs, 3 packages, 4 guides, 34+ reviews`.

- [ ] **Step 3: Write failing tests in `apps/api/src/__tests__/core.test.ts`**

Test assertions:
1. `GET /api/v1/health` returns `200` with `status: 'healthy'`, `regions` covering Region IX & BARMM, and does NOT contain legacy `"Maritime"` text.
2. `signVoucherToken` + `verifyVoucherToken` validates authentic `VINTAGO://VOUCHER/<ref>/<hmac>` and rejects tampered payload or signature.
3. Upload pipeline rejects `image/svg+xml` / `.svg` with `400`, accepts `image/webp` / `image/png`, serves `proofs` only to authenticated admin/owner with `Cache-Control: private` and `X-Content-Type-Options: nosniff`, and serves public `pois` uploads with `X-Content-Type-Options: nosniff`.
4. `sendTransactionalEmail` works in `dev-log` mode when `RESEND_API_KEY` is unset.

- [ ] **Step 4: Run test to verify it fails**

Run: `pnpm --filter @vintago/api test src/__tests__/core.test.ts`
Expected: FAIL — modules not found.

- [ ] **Step 5: Implement `prisma.ts`, `password.ts`, `mailer.ts`, `uploads.ts`, `voucher.ts`, `plugins/auth.ts`, `server.ts`, `index.ts`**

Wire Fastify server with Helmet, CORS, Rate Limit (in-memory default, Redis only if `REDIS_URL`), JWT auth plugin, upload routes, and `/api/v1/health`.

- [ ] **Step 6: Run tests and typecheck**

Run: `pnpm --filter @vintago/api test && pnpm --filter @vintago/api typecheck`
Expected: All core tests PASS, 0 TypeScript errors.

- [ ] **Step 7: Commit**

```bash
git add apps/api
git commit -m "feat(api): add Prisma 6 schema, 29-POI regional seed, Fastify core, HMAC vouchers, and hardened uploads"
```

---

## Task 4: Auth, Google OAuth 2.0 + PKCE, User Profile & Role Provisioning API

**Files:**
- Create: `apps/api/src/lib/googleOAuth.ts`
- Create: `apps/api/src/routes/v1/auth.ts`
- Modify: `apps/api/src/server.ts` (register auth routes + `/api/auth/google/callback` alias)
- Test: `apps/api/src/__tests__/auth.test.ts`

**Interfaces:**
- Consumes: `apps/api/src/lib/password.ts`, `apps/api/src/lib/mailer.ts`, `@vintago/shared` (`registerSchema`, `loginSchema`, `profileUpdateSchema`)
- Produces:
  - `POST /api/v1/auth/register` (`tourist` | `merchant` only; rejects `admin`/`guide` escalation)
  - `POST /api/v1/auth/login`
  - `GET /api/v1/auth/me` (`requireAuth`)
  - `PATCH /api/v1/auth/profile` (`requireAuth`)
  - `GET /api/v1/auth/providers` (reports `{ googleEnabled: boolean }`)
  - `GET /api/v1/auth/google` (sets `vg_google_state` HttpOnly cookie + PKCE S256 redirect)
  - `GET /api/v1/auth/google/callback` and alias `GET /api/auth/google/callback` (verifies state cookie, exchanges code via `googleExchange`, creates/links user, redirects to `${WEB_PUBLIC_URL}/login?oauth_ticket=...` with short-lived single-use ticket so JWT never appears in URL query strings!)
  - `POST /api/v1/auth/google/exchange` (exchanges single-use ticket for `{ token, user }`)
  - `POST /api/v1/auth/forgot-password` & `POST /api/v1/auth/reset-password`

- [ ] **Step 1: Write failing tests in `apps/api/src/__tests__/auth.test.ts`**

Test assertions (including Review Focus #4):
1. Registering as `tourist` or `merchant` succeeds (`201`) and returns `{ token, user }` without `passwordHash`; attempting `role: 'admin'` fails validation (`400`).
2. Duplicate email returns `409`; wrong password returns `401`.
3. `GET /api/v1/auth/me` and `PATCH /api/v1/auth/profile` require Bearer JWT (`401` without token) and persist `persona`, `locale`, `currency`, `themePreference`.
4. `sanitizeRedirectPath('//evil.com')` and `'https://evil.com'` return `null` (falling back to `/explore`); Google callback with mismatched `vg_google_state` cookie rejects without issuing any token/ticket.
5. Valid Google OAuth start → callback (injected mock `googleExchange`) → ticket exchange creates/links `googleSub` user and issues a valid JWT; replaying the single-use ticket fails (`401`).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @vintago/api test src/__tests__/auth.test.ts`
Expected: FAIL — routes return 404.

- [ ] **Step 3: Implement `googleOAuth.ts` and `routes/v1/auth.ts`, wire in `server.ts`**

Match PaddleBook's PKCE S256 + `HttpOnly SameSite=Lax` state cookie design + single-use in-memory OAuth ticket exchange (60s TTL) so JWTs never leak into browser history/Referer headers. Support `/api/auth/google/callback` alias for seamless reuse of existing Google Cloud Console localhost redirect URI.

- [ ] **Step 4: Run tests and typecheck**

Run: `pnpm --filter @vintago/api test && pnpm --filter @vintago/api typecheck`
Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/lib/googleOAuth.ts apps/api/src/routes/v1/auth.ts apps/api/src/server.ts apps/api/src/__tests__/auth.test.ts
git commit -m "feat(api): add JWT auth, RBAC profile settings, and Google OAuth 2.0 + PKCE"
```

---

## Task 5: Public Discovery, Dynamic Prayers, Offline Sync Bundle, Authenticated Reviews & Gemini AI Concierge API

**Files:**
- Create: `apps/api/src/routes/v1/pois.ts`, `apps/api/src/routes/v1/prayers.ts`, `apps/api/src/routes/v1/sync.ts`, `apps/api/src/routes/v1/concierge.ts`
- Modify: `apps/api/src/server.ts`
- Test: `apps/api/src/__tests__/discovery.test.ts`

**Interfaces:**
- Consumes: `@vintago/shared` (`haversineDistanceKm`, `calculateQiblaBearing`, `computeDailyPrayers`, `computeMultiDayPrayers`, `poiFilterSchema`, `createReviewSchema`, `conciergeRequestSchema`)
- Produces:
  - `GET /api/v1/pois`, `GET /api/v1/pois/:id` (includes amenities, active/all certs, dishes, suppliers, photos, published reviews)
  - `POST /api/v1/pois/:id/reviews` (`requireAuth`, immediately `published`, transactional rating recalculation)
  - `GET /api/v1/my/favorites`, `PUT /api/v1/my/favorites/:poiId`, `DELETE /api/v1/my/favorites/:poiId` (`requireAuth`)
  - `GET /api/v1/prayers/today`
  - `GET /api/v1/sync/bundle`
  - `POST /api/v1/concierge` (rate-limited 15 req/min/IP, Gemini 2.5 Flash + deterministic grounded fallback across all 3 personas)

- [ ] **Step 1: Write failing tests in `apps/api/src/__tests__/discovery.test.ts`**

Test assertions:
1. `GET /api/v1/pois?lat=6.9147&lng=122.0600` returns all 29 seeded POIs sorted ascending by `distanceKm` (with RA 9593 promoted ordering option), supports filtering by `region=BARMM`, `category=church` (returning both seeded shrines), `tier=tier1`, and `search=Satti`.
2. `POST /api/v1/pois/:id/reviews` rejects unauthenticated calls with `401`; authenticated tourist submission returns `201`, publishes immediately, and updates `poi.reviewCount` and `poi.rating` accurately.
3. Favorites `PUT`/`GET`/`DELETE` scoped to signed-in user.
4. `GET /api/v1/prayers/today?lat=6.9147&lng=122.0600` returns dynamic astronomical timings, live `nextPrayer`, `qiblaBearing` (~291°), and dynamic Hijri date.
5. `GET /api/v1/sync/bundle` returns active POIs, packages, guides, 7-day `prayerSchedule`, and Coast Guard/DOT emergency contacts.
6. `POST /api/v1/concierge` returns grounded `christian_pilgrim` stops containing real seeded `church` POIs (`Fort Pilar Marian Shrine` / `Metropolitan Cathedral`) and grounded `halal_tourist` strict Tier 1–2 stops when `GEMINI_API_KEY` is unset (fallback) AND uses Gemini JSON response when injected `geminiFetcher` succeeds.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @vintago/api test src/__tests__/discovery.test.ts`
Expected: FAIL — 404s.

- [ ] **Step 3: Implement `pois.ts`, `prayers.ts`, `sync.ts`, `concierge.ts` and register in `server.ts`**

Include `Cache-Control: public, max-age=30` on `GET /api/v1/pois` and `GET /api/v1/sync/bundle` to pair cleanly with Nginx edge caching.

- [ ] **Step 4: Run tests and typecheck**

Run: `pnpm --filter @vintago/api test && pnpm --filter @vintago/api typecheck`
Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/routes/v1/pois.ts apps/api/src/routes/v1/prayers.ts apps/api/src/routes/v1/sync.ts apps/api/src/routes/v1/concierge.ts apps/api/src/server.ts apps/api/src/__tests__/discovery.test.ts
git commit -m "feat(api): add POI discovery, auth reviews, favorites, dynamic prayers, sync bundle, and Gemini concierge"
```

---

## Task 6: Tour Packages, Guest Capability Bookings, Proof Uploads, HMAC Vouchers & Tour Guide Check-In API

**Files:**
- Create: `apps/api/src/routes/v1/packages.ts`, `apps/api/src/routes/v1/guide.ts`
- Modify: `apps/api/src/server.ts`
- Test: `apps/api/src/__tests__/bookings-and-guide.test.ts`

**Interfaces:**
- Consumes: `voucher.ts`, `mailer.ts`, `uploads.ts`, `@vintago/shared` (`packageInquireSchema`, `bookingProofSchema`, `guideCheckInSchema`, `computePackageBookingTotals`)
- Produces:
  - `GET /api/v1/packages`, `GET /api/v1/packages/:id`, `GET /api/v1/tour-guides`, `GET /api/v1/settings/payment-channels`
  - `POST /api/v1/packages/inquire` (returns `{ booking, guestAccessToken }`; emails magic link `/passes/:ref?token=...`)
  - `POST /api/v1/packages/bookings/recover` (`{ bookingReference, email }` → rotates `lookupTokenHash` & re-emails magic link)
  - `POST /api/v1/packages/bookings/:ref/proof` (auth owner OR `x-guest-token` / `token` query/body)
  - `GET /api/v1/packages/bookings/:ref/voucher` (auth owner, assigned guide, admin, OR valid `guestAccessToken`)
  - `GET /api/v1/my/bookings` (`requireAuth`)
  - `GET /api/v1/guide/manifest`, `POST /api/v1/guide/check-in` (`requireRole(['guide', 'admin'])`)

- [ ] **Step 1: Write failing tests in `apps/api/src/__tests__/bookings-and-guide.test.ts`**

Test assertions (including Review Focus #1):
1. Client sends `POST /api/v1/packages/inquire` with `{ packageCode: 'package_a', paxCount: 2, paymentChannel: 'gcash', paymentStatus: 'paid', basePrice: 1 }` → server computes `basePrice: 13000`, `gatewayFee: 0`, `totalAmountPaid: 13000`, persists `paymentStatus: 'unpaid'`, `status: 'pending'`, and returns reusable `guestAccessToken`.
2. Sending `paymentChannel: 'card'` returns `400`.
3. Guest uses `guestAccessToken` to upload proof (`POST /proof`) → `paymentStatus: 'pending_verification'`, then reuses the **same** token to poll `GET /voucher` (returns `200`), and after rejection can re-upload proof with the same token.
4. Unauthorized caller without `guestAccessToken` or owner JWT gets `403` on `/proof` and `/voucher`.
5. `POST /api/v1/guide/check-in` rejects `tourist` role (`403`), rejects forged HMAC QR payload (`400`), and for an authentic confirmed voucher persists `checkedInAt`, `checkedInByGuideId`, `status: 'checked_in'`, and creates an `AuditLog`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @vintago/api test src/__tests__/bookings-and-guide.test.ts`
Expected: FAIL — 404s.

- [ ] **Step 3: Implement `packages.ts` and `guide.ts`, register in `server.ts`**

Ensure `lookupTokenHash` uses SHA-256 + `crypto.timingSafeEqual` verification, and `/packages/bookings/recover` returns a generic `200` message even when email doesn't match (preventing booking enumeration).

- [ ] **Step 4: Run tests and typecheck**

Run: `pnpm --filter @vintago/api test && pnpm --filter @vintago/api typecheck`
Expected: All tests PASS.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/routes/v1/packages.ts apps/api/src/routes/v1/guide.ts apps/api/src/server.ts apps/api/src/__tests__/bookings-and-guide.test.ts
git commit -m "feat(api): add non-spoofable package bookings, reusable guest magic links, HMAC vouchers, and guide check-in"
```

---

## Task 7: MSME Self-Declaration, Account Claim, 1:Many Merchant Hub & LGU/NCMF Admin Governance API

**Files:**
- Create: `apps/api/src/routes/v1/msme.ts`, `apps/api/src/routes/v1/merchant.ts`, `apps/api/src/routes/v1/admin.ts`
- Modify: `apps/api/src/server.ts`
- Test: `apps/api/src/__tests__/merchant-and-admin.test.ts`

**Interfaces:**
- Consumes: `voucher.ts`, `mailer.ts`, `@vintago/shared` schemas
- Produces:
  - MSME: `POST /api/v1/msme/register`, `POST /api/v1/msme/claim` (`requireAuth`)
  - Merchant (`requireRole(['merchant'])`): `GET /api/v1/merchant/pois`, `GET/PATCH /api/v1/merchant/pois/:poiId`, CRUD `/dishes`, `/suppliers`, `/photos`, `PATCH /photos/:id/cover`, `POST /certificates`
  - Admin (`requireRole(['admin'])`): `GET /overview`, CRUD `/users`, CRUD `/guides`, CRUD `/pois`, `PUT /pois/:id/promotion` (RA 9593 gate), `GET /msme/applications`, `PATCH /msme/applications/:id/status`, `GET/PATCH /certificates`, `PUT /packages/:id`, `GET /bookings`, `PATCH /bookings/:id/verify-payment`, `PATCH /bookings/:id/status`, `GET/PATCH /reviews/:id`, `GET/PATCH /settings`, `GET /export/registry`, `GET /audit-logs`

- [ ] **Step 1: Write failing tests in `apps/api/src/__tests__/merchant-and-admin.test.ts`**

Test assertions (including Review Focus #2 and #3):
1. **RA 9593 Gate:** `PUT /api/v1/admin/pois/:id/promotion` rejects `{ isPromoted: true, accreditationNumber: '   ', mayorsPermitNumber: '' }` AND `{ isPromoted: false, promotionTier: 'featured' }` with `422` and `error: 'RA_9593_COMPLIANCE_ERROR'`; succeeds (`200`) with valid DOT accreditation or Mayor's Permit and writes an `AuditLog`.
2. **MSME Guest → Approval → Claim → Merchant CRUD:** Unauthenticated guest submits `POST /msme/register` → Admin approves → auto-creates `Poi` + `HalalCertificate` + returns single-use `claimToken` → signed-in `tourist` claims via `POST /msme/claim` → user becomes `merchant` owning that POI → replaying the same `claimToken` fails (`409`).
3. **Cross-Merchant IDOR Block:** Merchant A cannot `PATCH /merchant/pois/:merchantBPoiId` or add/delete Merchant B's dishes/suppliers (`403`).
4. **Admin Payment Verification:** Approving a `pending_verification` booking sets `paymentStatus: 'paid'`, `status: 'confirmed'`, mints `voucherCode` + verifiable HMAC `voucherQrToken`, assigns an available guide, and records an `AuditLog`.
5. **Admin Registry Export & Settings:** `GET /admin/export/registry?format=csv` returns valid CSV headers + rows; `PATCH /admin/settings` updates `PlatformSetting` reflected on public `GET /settings/payment-channels`; non-admin receives `403` on all `/admin/*` endpoints.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @vintago/api test src/__tests__/merchant-and-admin.test.ts`
Expected: FAIL — 404s.

- [ ] **Step 3: Implement `msme.ts`, `merchant.ts`, `admin.ts`, register in `server.ts`**

Use Prisma `$transaction` on MSME approval, MSME claim, payment verification, and review moderation rating recalculation.

- [ ] **Step 4: Run full API test suite and typecheck**

Run: `pnpm --filter @vintago/api test && pnpm --filter @vintago/api typecheck`
Expected: 100% of API tests PASS across all 5 test files, 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add apps/api/src/routes/v1/msme.ts apps/api/src/routes/v1/merchant.ts apps/api/src/routes/v1/admin.ts apps/api/src/server.ts apps/api/src/__tests__/merchant-and-admin.test.ts
git commit -m "feat(api): add MSME claim pipeline, 1:many Merchant Hub CRUD, and RA 9593 Admin governance"
```

---

## Task 8: `@vintago/web` PWA Foundation — Next.js 15, VintaGo Tokens, `AppShell`, Offline/SWR Libs & Auth UI

**Files:**
- Create: `apps/web/package.json`, `apps/web/tsconfig.json`, `apps/web/next.config.ts`, `apps/web/postcss.config.mjs`, `apps/web/vitest.config.ts`
- Create: `apps/web/public/manifest.webmanifest`, `apps/web/public/sw.js`, `apps/web/public/icon.svg`, `apps/web/public/icon-192.png`, `apps/web/public/icon-512.png`, `apps/web/public/apple-touch-icon.png`
- Create: `apps/web/src/app/layout.tsx`, `apps/web/src/app/globals.css`, `apps/web/src/app/loading.tsx`, `apps/web/src/app/not-found.tsx`, `apps/web/src/app/error.tsx`
- Create: `apps/web/src/lib/api.ts`, `apps/web/src/lib/platform.ts`, `apps/web/src/lib/swrCache.ts`, `apps/web/src/lib/offlineSync.ts`, `apps/web/src/lib/optimisticToggle.ts`, `apps/web/src/lib/upload.ts`, `apps/web/src/lib/useModalBackButton.ts`, `apps/web/src/lib/useOnlineStatus.ts`, `apps/web/src/lib/theme.ts`, `apps/web/src/lib/i18n.ts`
- Create: `apps/web/src/components/ui/` (`Skeleton.tsx`, `ProgressButton.tsx`, `InlineConfirmDelete.tsx`, `ToastProvider.tsx`, `HalalBadge.tsx`, `SegmentedTabs.tsx`)
- Create: `apps/web/src/components/layout/` (`AppShell.tsx`, `FloatingNavTabs.tsx`, `MobileHeader.tsx`, `InstallSheet.tsx`, `CommandPalette.tsx`, `AccountMenu.tsx`, `BrandWordmark.tsx`, `ThemeToggle.tsx`)
- Create: `apps/web/src/app/login/page.tsx`
- Test: `apps/web/src/lib/__tests__/pwaFoundation.test.ts`

**Interfaces:**
- Consumes: `@vintago/shared`, `/api/v1/auth/*`, `/api/v1/sync/bundle`
- Produces:
  - Unified `AppShell` handling Desktop top pill bar / collapsible role sidebar, Mobile translucent header + 5-tab glassy floating bottom dock + More drawer, `InstallSheet`, `CommandPalette` (`⌘K`), and `AppPreferencesContext` (locale `en|ms|ar` with `dir="rtl"`, currency `PHP|MYR|USD`, persona, auth user, online status, prayer ticker).
  - `apiFetch<T>(path, init?)`, `setAuthSession(token, user)`, `clearAuthSession()`, `readSwr`/`writeSwrScoped`, `saveOfflineBundle`/`readOfflineBundle`, `saveOfflinePasses`/`readOfflinePasses`/`clearOfflinePasses`, `uploadImage(file, folder, opts)`.

- [ ] **Step 1: Initialize `apps/web` dependencies and generate VintaGo PWA icons**

Create `apps/web/package.json` (`next`, `react`, `react-dom`, `mapbox-gl`, `jsqr`, `qrcode.react`, `recharts`, `lucide-react`, `@vintago/shared`, `tailwindcss`, `@tailwindcss/postcss`, `typescript`, `vitest`). Run `pnpm install`.
Generate crisp VintaGo branded `icon.svg`, `icon-192.png`, `icon-512.png`, `apple-touch-icon.png` (using City Hall Crimson `#BF1F46`, Midnight Indigo `#433458`, Vinta Sun Gold `#FECB00` sail/compass motif).

- [ ] **Step 2: Write failing tests in `apps/web/src/lib/__tests__/pwaFoundation.test.ts`**

Test assertions (including Review Focus #5):
1. `swrCache`: writing under `user:A`, calling `onSessionReset()`, and switching to `user:B` drops late-resolving `writeSwrScoped` from `user:A` and never returns User A's cached data to User B.
2. `offlineSync`: `saveOfflinePasses` stores passes scoped to `userId` (or `guest`), ignores expired (>14d) or corrupt JSON safely, and `clearOfflinePasses()` purges user vouchers immediately on sign-out.
3. `sw.js` static audit check: verifies `sw.js` excludes `/api/`, `/login`, `/merchant`, `/guide`, `/admin`, and query-string URLs from `CacheStorage`.
4. `manifest.webmanifest` static check: verifies `start_url === '/explore'`, `display === 'standalone'`, and `192x192` + `512x512` maskable icons.
5. `i18n`: `en`, `ms`, and `ar` dictionaries share complete keys, and `getLocaleDir('ar') === 'rtl'` while `'en'`/`'ms'` return `'ltr'`.
6. `optimisticToggle`: rolls back state and invokes error callback when API rejects, and blocks competing in-flight double-taps.

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm --filter @vintago/web test`
Expected: FAIL — modules not found.

- [ ] **Step 4: Implement PWA manifest, `sw.js`, core `lib/*`, VintaGo design tokens in `globals.css`, `ui/*`, `layout/*`, and `/login`**

Ensure `/login` follows PaddleBook Pattern A (Desktop split-screen with pinned `100dvh` Zamboanga hero + Email-first → Continue with Google + Tourist/Merchant registration; Mobile floating top capsule + clean canvas + iOS Standalone OAuth notice + `env(safe-area-inset-bottom)`). Ensure `sw.js` registers cleanly in `AppShell`.

- [ ] **Step 5: Run tests and typecheck**

Run: `pnpm --filter @vintago/web test && pnpm --filter @vintago/web typecheck`
Expected: All PWA foundation tests PASS, 0 TypeScript errors.

- [ ] **Step 6: Commit**

```bash
git add apps/web
git commit -m "feat(web): build Next.js 15 PWA shell, VintaGo tokens, offline/SWR caches, i18n, and auth UI"
```

---

## Task 9: Tourist Discovery Experience — Landing (`/`), Explorer (`/explore`), Map (`/map`), Place Detail (`/places/[id]`), Qibla (`/qibla`) & AI Concierge (`/concierge`)

**Files:**
- Create: `apps/web/src/components/maps/MapboxView.tsx`, `apps/web/src/components/maps/LazyMapboxView.tsx`
- Create: `apps/web/src/components/features/tourist/` (`LandingShowcase.tsx`, `ExploreDirectory.tsx`, `PlaceDetailView.tsx`, `QiblaCompassView.tsx`, `ConciergeView.tsx`, `FloatingConciergeButton.tsx`)
- Create: `apps/web/src/app/page.tsx`, `apps/web/src/app/explore/page.tsx`, `apps/web/src/app/map/page.tsx`, `apps/web/src/app/places/[id]/page.tsx`, `apps/web/src/app/qibla/page.tsx`, `apps/web/src/app/concierge/page.tsx`, `apps/web/src/app/saved/page.tsx`
- Test: `apps/web/src/lib/__tests__/touristFeatures.test.ts`

**Interfaces:**
- Consumes: Task 8 `AppShell`/`apiFetch`/`swrCache`/`offlineSync`/`optimisticToggle`, Task 5 APIs (`/pois`, `/prayers/today`, `/concierge`, `/my/favorites`)
- Produces: Complete guest-first Tourist PWA experience across Desktop, Tablet, iOS, and Android, including offline grounded AI Concierge fallback (`buildOfflineConciergeResponse`) and iOS 13+ `DeviceOrientationEvent.requestPermission()` Qibla compass.

- [ ] **Step 1: Write failing tests in `apps/web/src/lib/__tests__/touristFeatures.test.ts`**

Test assertions:
1. `filterAndSortPois` filters by region, province, category (`church`, `worship`, `dining`, `cultural`, `market`), tier (`tier1`..`tier4`), and search text while computing live Haversine distances offline.
2. `buildOfflineConciergeResponse` produces verified `christian_pilgrim` stops (matching `church` POIs) and strict Tier 1–2 `halal_tourist` stops from cached bundle when offline.
3. `computeCompassNeedleAngle(qiblaBearing, deviceHeading)` normalizes to `[0, 360)` and detects alignment within `±3°` across the `359°/1°` wraparound boundary.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @vintago/web test src/lib/__tests__/touristFeatures.test.ts`
Expected: FAIL — helper functions not exported yet.

- [ ] **Step 3: Implement Tourist logic helpers, Mapbox GL components, and all 7 Tourist routes**

- `/`: Editorial Zamboanga showcase using local `/images/fort-pilar.jpg`, `/images/SadikGrandMosque.webp`, `/images/TaluksangayMosque.jpg`, `/images/dish-*.jpg`, live regional KPIs, and instant CTAs (`Explore Places`, `Live Halal Map`, `Tour Packages`, `Ask VintaGo AI`); auto-redirects logged-in `merchant`/`guide`/`admin` into their workspace.
- `/explore` & `/map`: Region IX/BARMM province chips, category & 4-tier Halal filters, SWR-cached POI cards (4:3 `rounded-[20px]` photo, floating heart with optimistic toggle + Undo toast above dock, RA 9593 verified/promoted pill), Mapbox GL interactive markers with Desktop slide-in drawer & Mobile bottom sheet (graceful interactive fallback list/OSM link if Mapbox token unavailable).
- `/places/[id]`: Photo-first detail, Halal certification card, wudu/musalla/female-area amenities, persisted Merchant dishes & Halal supplier traceability section, verified reviews (sign-in redirect prompt for guests; direct submission form for signed-in users), sticky thumb-zone CTA dock (`Directions`, `Call`, `Save`, `Share`).
- `/qibla`: Live dynamic MWL prayer schedule + Hijri date + interactive SVG Qibla dial with iOS 13+ `"Enable Live Compass"` permission button (`webkitCompassHeading`), Android `deviceorientationabsolute`, and GPS bearing fallback.
- `/concierge`: 3 traveler persona chips (`Halal Traveler`, `Christian Pilgrim`, `International Explorer`), direct Q&A vs multi-day itinerary cards linking straight to `/places/[id]`, backed by `/api/v1/concierge` with automatic offline grounded fallback.

- [ ] **Step 4: Run tests and typecheck**

Run: `pnpm --filter @vintago/web test && pnpm --filter @vintago/web typecheck`
Expected: All web tests PASS, 0 TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src
git commit -m "feat(web): build Tourist PWA pages (Landing, Explore, Mapbox Map, Place Detail, Qibla, AI Concierge)"
```

---

## Task 10: Packages, Cashless Checkout, Offline Vouchers (`/packages`, `/passes`), MSME Flow & Role Workspaces (`/merchant`, `/guide`, `/admin`)

**Files:**
- Create: `apps/web/src/components/features/packages/` (`PackagesCatalog.tsx`, `PackageDetailCheckout.tsx`, `PassesWallet.tsx`, `QrPassModal.tsx`)
- Create: `apps/web/src/components/features/msme/` (`MsmeRegisterForm.tsx`, `MsmeClaimView.tsx`)
- Create: `apps/web/src/components/features/merchant/` (`MerchantHubView.tsx`)
- Create: `apps/web/src/components/features/guide/` (`GuideCockpitView.tsx`, `QrCameraScanner.tsx`)
- Create: `apps/web/src/components/features/admin/` (`AdminConsoleView.tsx`)
- Create routes:
  - `apps/web/src/app/packages/page.tsx`, `apps/web/src/app/packages/[code]/page.tsx`
  - `apps/web/src/app/passes/page.tsx`, `apps/web/src/app/passes/[ref]/page.tsx`
  - `apps/web/src/app/msme/register/page.tsx`, `apps/web/src/app/msme/claim/page.tsx`
  - `apps/web/src/app/merchant/page.tsx`, `apps/web/src/app/guide/page.tsx`, `apps/web/src/app/admin/page.tsx`, `apps/web/src/app/profile/page.tsx`
- Test: `apps/web/src/lib/__tests__/workflowsAndRoles.test.ts`

**Interfaces:**
- Consumes: Task 6 & 7 APIs, `ProgressButton`, `InlineConfirmDelete`, `offlineSync`, `qrcode.react`, `jsqr`, `recharts`
- Produces: Complete end-to-end Tourist Booking/Voucher wallet, Public MSME self-declaration + account claim, Merchant 1:many Hub, Tour Guide Camera QR Check-In Cockpit, and LGU/NCMF Admin Governance Console.

- [ ] **Step 1: Write failing tests in `apps/web/src/lib/__tests__/workflowsAndRoles.test.ts`**

Test assertions:
1. `isMutationAllowedOffline(isOnline)` disables payment proof upload, booking creation, cancellation, and admin approvals when offline while keeping Enlarge QR and Directions enabled.
2. `canAccessPortal(pathname, userRole)` enforces strict route RBAC (`/admin` requires `admin`, `/guide` requires `guide|admin`, `/merchant` requires `merchant`).
3. `formatVoucherQrSummary` extracts reference and security notice accurately and never displays `card` as an active v1 payment method.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @vintago/web test src/lib/__tests__/workflowsAndRoles.test.ts`
Expected: FAIL — helpers not defined.

- [ ] **Step 3: Implement Packages/Checkout, Offline Passes Wallet, MSME Intake/Claim, Merchant Hub, Guide Cockpit (with `jsqr` + iOS photo fallback), Admin Console, and Profile page**

- `/packages` & `/packages/[code]`: Package A/B/C comparison, prayer-aligned timeline, currency display (`PHP`/`MYR`/`USD`), inquiry form, Treasury QR Ph / GCash / Maya / LandBank SOA payment instructions from `/settings/payment-channels`, receipt upload via `ProgressButton` (WebP compression + live XHR %).
- `/passes` & `/passes/[ref]?token=...`: Confirmed & pending tour vouchers, guest recovery form (`bookingReference + email`), high-contrast white-plate `QrPassModal` (`px-10` close-button clearance matching PaddleBook fix), automatic offline pass snapshot & offline mutation lockout banner.
- `/msme/register` & `/msme/claim`: Public Halal self-declaration + one-click account claim.
- `/merchant`: Branch switcher (1:many POIs), live Open & Jumu'ah Friday break toggles, Menu CRUD (`InlineConfirmDelete`), Halal Supplier traceability CRUD, Photo gallery & Certificate upload.
- `/guide`: Accredited DOT-IX manifest, live checked-in headcount progress bar, `QrCameraScanner` (`getUserMedia` + `jsqr` + iOS Safari `<input capture="environment">` photo decode fallback + manual ref input) wired to `POST /api/v1/guide/check-in`.
- `/admin`: Tabbed LGU/DOT/NCMF Command Center (Overview KPIs + Recharts breakdown, POI & RA 9593 Promotion Manager displaying clear statutory violation feedback, MSME Approval Queue showing one-time `claimToken` for guest applicants, Certificate Audits, Bookings & Payment Proof Verification, Package Editor, Review Moderation, Users & Guides CRUD, Treasury Payment Settings, Registry CSV/JSON Export, Audit Logs).

- [ ] **Step 4: Run full web test suite, typecheck, and production Next.js build**

Run: `pnpm --filter @vintago/web test && pnpm --filter @vintago/web typecheck && pnpm --filter @vintago/web build`
Expected: All web tests PASS, 0 TypeScript errors, `next build` compiles all routes cleanly.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src
git commit -m "feat(web): build Packages checkout, offline QR Passes, MSME intake, Merchant Hub, Guide QR Cockpit, and Admin Console"
```

---

## Task 11: Production Infrastructure (`Nginx`, Optional `Caddy`, `systemd`, `backup.sh`), Updated Docs & Full-Stack Verification

**Files:**
- Create: `deploy/nginx/vintago.conf`, `deploy/Caddyfile.optional`, `deploy/vintago-api.service`, `deploy/vintago-web.service`, `deploy/setup-vps.sh`, `deploy/backup.sh`, `deploy/.env.production.example`
- Modify: `ARCHITECTURE.md`
- Update: `docs/Hermosa_Ideathon_2026_Startup_Solution_Proposal.docx` (reflecting the Zero-Install Mobile-First PWA + TypeScript Monorepo architecture)

**Interfaces:**
- Produces: Complete 1 GB–2 GB VPS deployment suite (Nginx primary with Certbot TLS, `Permissions-Policy`, 60s edge `proxy_cache` on public `/pois` & `/sync/bundle`, systemd memory caps, daily `pg_dump` backup), refreshed `ARCHITECTURE.md`, and refreshed proposal `.docx`.

- [ ] **Step 1: Create `deploy/` files**

Write `deploy/nginx/vintago.conf` (proxy cache zone `vintago_public`, HSTS, `Permissions-Policy: "camera=(self), geolocation=(self), gyroscope=(self), magnetometer=(self), microphone=()"`, `client_max_body_size 12m`, direct static `alias` for public uploads, proxy to `:4000` and `:3000`), `deploy/Caddyfile.optional`, `deploy/vintago-api.service`, `deploy/vintago-web.service` (`MemoryHigh=240M`, `MemoryMax=280M`, `NODE_OPTIONS=--max-old-space-size=220`), `deploy/setup-vps.sh` (Ubuntu 24.04 ARM64/x64, 2 GB swap, Node 22, pnpm 10, PostgreSQL 16 tuned, Nginx + Certbot), `deploy/backup.sh`, and `deploy/.env.production.example`.

- [ ] **Step 2: Update `ARCHITECTURE.md` and regenerate `docs/Hermosa_Ideathon_2026_Startup_Solution_Proposal.docx`**

Update `ARCHITECTURE.md` to declare the new monorepo stack (`Next.js 15 PWA`, `Fastify 5`, `Prisma 6`, `PostgreSQL 16`, `Nginx`, `Vitest`) and legacy backup branch reference. Regenerate the proposal `.docx` so it accurately pitches VintaGo's Zero-Install Mobile-First PWA (iOS, Android, Desktop) and hardened production architecture.

- [ ] **Step 3: Run complete workspace verification (Tests + Typecheck + Builds + Live API/Web Smoke Check)**

Run:
1. `pnpm -r test`
2. `pnpm -r typecheck`
3. `pnpm -r build`
4. Start API (`:4000`) & Next.js production server (`:3000`) briefly in-process/background and verify `GET /api/v1/health`, `GET /api/v1/pois`, `GET /api/v1/prayers/today`, `GET /api/v1/sync/bundle`, `GET /`, `GET /explore`, `GET /qibla`, `GET /manifest.webmanifest`, `GET /sw.js` all return `200`, then cleanly shut down test servers.

Expected: 0 test failures, 0 typecheck errors, all 3 packages build cleanly, all smoke HTTP endpoints return `200`.

- [ ] **Step 4: Commit**

```bash
git add deploy ARCHITECTURE.md docs/Hermosa_Ideathon_2026_Startup_Solution_Proposal.docx
git commit -m "chore(deploy): add Nginx/systemd VPS infrastructure, update ARCHITECTURE.md and Ideathon proposal"
```
