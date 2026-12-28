# VintaGo (Hermosa Tourism System) — Mobile-First PWA & TypeScript Monorepo Design

**Date:** 2026-12-28  
**Status:** Draft (Pending User Approval)  
**Reference Architecture:** PaddleBook (`/home/pheinz/paddlebook`)  
**Scope:** Full-project architecture migration from split Laravel 11 + Vite React + Expo React Native stack to a unified, zero-install Mobile-First Progressive Web App (PWA) monorepo while preserving the legacy stack cleanly in Git and locally.

---

## 1. Intent & Why

Tourists arriving in Zamboanga City (airport, seaport, hotels, heritage sites, or scanning DOT/City Tourism QR standees) want instant access to verified Halal dining, mosques, prayer times, Qibla direction, and accredited tour packages. Requiring a 50–90 MB native app download creates severe drop-off on roaming/patchy mobile data, and shipping a native iOS app via Expo requires a paid Apple Developer account, macOS/EAS builds, and App Store review delays.

Rebuilding VintaGo on the **PaddleBook TypeScript Monorepo + Mobile-First PWA** architecture solves four problems at once:
1. **Zero-Install Tourist Access (iOS, Android, iPad, Desktop):** Tourists scan a QR code or open a link and use VintaGo in 1–2 seconds on iPhone Safari, Android Chrome, or desktop browsers—with optional Home-Screen PWA installation.
2. **Single Unified Multi-Role UI:** Replaces duplicate `frontend/Web` and `frontend/Mobile` codebases with one responsive `AppShell` serving **Tourists/Guests, MSME Merchants, Accredited Tour Guides, and LGU/DOT/NCMF Admins**.
3. **Production Security & Data Integrity:** Closes all critical audit gaps identified in the legacy prototype (unauthenticated `/api/v1/*` mutations, hardcoded client-side admin login, client-spoofable `payment_status: "paid"`, unthrottled Gemini AI calls, static prayer times, local-only Merchant/Guide state, and SQLite concurrency limits).
4. **Proven Cross-Platform Ergonomics:** Directly adopts PaddleBook's live-verified desktop, tablet, iOS (`390×844`), and Android (`360×800`) engineering guardrails.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Legacy Preservation First:** Safely archive all current Laravel + Vite + Expo code (including uncommitted AI Concierge, Web landing assets, mobile submodule updates, and the Hermosa Ideathon 2026 proposal `.docx`) into a dedicated backup branch + tag and keep it runnable locally in a sibling worktree before modifying the active working tree.
- **Full Functional Parity + Audit Remediation:** Port 100% of VintaGo's domain features (27 regional POIs across 7 provinces in Region IX & BARMM, 4-tier Halal taxonomy, RA 9593 statutory promotion gate, MSME self-declaration → auto-POI + certificate pipeline, 3 tour packages, accredited guides, Gemini AI Concierge with 3 personas, Qibla compass, trilingual `en`/`ms`/`ar` + `PHP`/`MYR`/`USD`, offline sync bundle) while fixing every critical/high gap from the Dec 2026 audit.
- **100% Guest-First Discovery:** Unauthenticated visitors can browse POIs, open the interactive Mapbox city map, check dynamic prayer times & Qibla bearing, ask the AI Concierge, browse tour packages, and submit MSME self-declarations without creating an account.
- **Multi-Device Verified UX:** Zero horizontal overflow across Desktop (`1440×900`, `1366×768`), Tablet (`820×1180`), Phone iOS (`390×844`), and Phone Android (`360×800`) in Light and Dark modes, adhering strictly to the official **VintaGo Brand Palette** (`GEMINI.md`) and WCAG AA (`>= 4.5:1`) contrast.

### Non-Goals (v1)
- Native iOS/Android App Store binaries (Expo native app is archived on the legacy branch).
- Maritime ferry/port scheduling & ticketing (previously decommissioned in the legacy schema; maritime labels will be removed cleanly from health checks and translations).
- Automated real-time credit card / PayMongo payout settlement in v1. Like PaddleBook, v1 uses **manual QR Ph / GCash / Maya / LandBank SOA receipt upload + Treasury/Admin verification** (with a clean webhook-ready payment interface for future gateway integration).
- Mandatory Redis/BullMQ infrastructure in v1 (kept optional via `REDIS_URL` so a 1 GB–2 GB VPS stays lean).

### Anti-Goals (Hard Failure Conditions)
- **No client-side authentication bypasses or hardcoded demo passwords** embedded in browser bundles.
- **No client-spoofable payment confirmation** (clients can never pass `payment_status: "paid"`).
- **No Service Worker caching of `/api/*`, `/login`, `/merchant`, `/guide`, `/admin`, or query-string URLs** (prevents PII/session leaks across shared devices).
- **No generic gray/AI-slop styling** — must faithfully use VintaGo's Santa Cruz Pink Sand, City Hall Crimson, Midnight Heritage Indigo, Vinta Sun Gold, Merloquet Turquoise, and Halal Tier tokens.
- **No bare `"Loading..."` text screens** — every loading route uses layout-matched skeleton primitives.

---

## 3. Approaches Considered & Selected Architecture

| Approach | Summary | Trade-Offs | Verdict |
|---|---|---|---|
| **Option A: Upgrade Vite Web + Keep Laravel 11 API** | Turn `frontend/Web` into a mobile-first Vite SPA PWA backed by existing Laravel 11 + SQLite. | Fastest short-term demo; avoids backend rewrite. However, keeps dual PHP+JS runtimes, no SSR/OpenGraph SEO for tourism sharing, no shared Zod types, and still requires building Sanctum auth, RBAC, Postgres migration, and Merchant/Guide endpoints in PHP from scratch. | Rejected — lower long-term cohesion and cannot reuse PaddleBook's TS/Next/Fastify stack directly. |
| **Option B (Selected): PaddleBook-Aligned TypeScript Monorepo (`pnpm`)** | `apps/web` (Next.js 15 PWA + React 19 + Tailwind 4) + `apps/api` (Fastify 5 + Prisma 6 + PostgreSQL 16) + `packages/shared` (Zod + geo/prayer math). Optional Redis. | Upfront porting cost for 7 controllers and seeders, plus 2 Node services on VPS (~480–560 MB combined cap). In return: 100% shared TypeScript contracts, SSR/SEO for shareable Zamboanga listings, direct reuse of PaddleBook's 13 cross-platform iOS/Android/Desktop guardrails, production JWT/RBAC, and single-ecosystem operations. | **Selected** (aligns with user's explicit preference for the PaddleBook tech stack). |
| **Option C: Next.js 15 PWA + Keep Laravel 11 API** | Next.js 15 frontend talking to existing Laravel 11 PHP backend. | Splits validation/types across PHP + TypeScript and requires running PHP-FPM + Node.js Next.js + DB on one VPS (highest ops complexity). | Rejected — worst operational overhead of both worlds. |

---

## 4. Legacy Backup & Local Preservation Strategy *(Agent Call)*

Before creating or modifying any monorepo files on the active development branch:
1. **Commit & Tag Legacy Snapshot:**
   - Commit the pending `frontend/Mobile` submodule changes inside `frontend/Mobile` (on its own backup branch `backup/legacy-expo-mobile`).
   - In the root repo, create branch `backup/legacy-laravel-expo-stack` from current `HEAD`, commit all uncommitted root changes (`ConciergeController.php`, `FloatingBotWidget.jsx`, `LandingPage.jsx`, `ARCHITECTURE.md`, `docs/Hermosa_Ideathon_2026_Startup_Solution_Proposal.docx`, public images, updated submodule pointer), and create an annotated Git tag `v1-legacy-laravel-expo`.
2. **Keep Legacy Runnable Locally Without Polluting the New Workspace:**
   - Attach a local Git worktree at `../Hermosa-Tourism-Legacy` checked out to `backup/legacy-laravel-expo-stack`.
   - This keeps the entire old Laravel + Vite + Expo stack locally inspectable and runnable side-by-side while the new monorepo stays 100% clean (no dead PHP/Expo files interfering with `pnpm`, `tsc`, Docker, or code search).
3. **New Development Branch:**
   - Build the new monorepo on branch `feat/vintago-pwa-monorepo` (preserving `docs/Hermosa_Ideathon_2026_Startup_Solution_Proposal.docx`, `GEMINI.md`, and `docs/superpowers/` specs in the repo).

---

## 5. Monorepo Topology & Tech Stack

```text
Hermosa-Tourism-System/
├── apps/
│   ├── api/                 # @vintago/api — Fastify 5, Prisma 6, PostgreSQL 16, Vitest
│   │   ├── prisma/          # schema.prisma, migrations/, seed.ts (all 29 POIs, packages, guides, roles)
│   │   └── src/             # server.ts, plugins/ (auth, rbac, rate-limit, helmet), routes/v1/, services/
│   └── web/                 # @vintago/web — Next.js 15 App Router, React 19, Tailwind CSS v4, PWA
│       ├── public/          # manifest.webmanifest, sw.js, icons (192/512/apple-touch), Zamboanga images
│       └── src/             # app/ (routes), components/ (AppShell, maps, features, ui), lib/ (api, swrCache, offlineSync, platform, i18n)
├── packages/
│   └── shared/              # @vintago/shared — Zod schemas, Haversine, Qibla azimuth, astronomical prayer calc, currency & Halal tier constants
├── deploy/                  # nginx/vintago.conf, Caddyfile.optional, systemd units, setup-vps.sh, backup.sh
├── docs/                    # Proposal DOCX, superpowers specs & plans, visual QA documentation
├── docker-compose.yml       # Local PostgreSQL 16 (+ optional MinIO/Redis profiles)
├── pnpm-workspace.yaml
└── tsconfig.base.json
```

### Runtime & Infrastructure Decisions *(Agent Calls)*
- **Node 22 + pnpm 10 + TypeScript 5.7 + Vitest 3** across `packages/shared`, `apps/api`, and `apps/web`.
- **PostgreSQL 16** as the sole required database (no SQLite in production; Prisma handles migrations and seeding).
- **Redis Optional (Disabled by Default in v1):** `@fastify/rate-limit` runs in-memory by default on a single VPS and auto-switches to Redis only when `REDIS_URL` is configured. Saves ~64 MB RAM and removes an extra daemon on 1 GB VMs.
- **Reverse Proxy — Nginx + Certbot as Primary (`deploy/nginx/vintago.conf`):**
  - Chosen for lowest steady RAM (~10–15 MB vs ~35–55 MB for Caddy on 1 GB VMs) and native `proxy_cache` edge micro-caching (60s cache on public `GET /api/v1/pois` and `GET /api/v1/sync/bundle`) to absorb viral Hermosa Festival traffic spikes without hitting Node/PostgreSQL.
  - Enforces TLS 1.2/1.3 via Certbot systemd timer, HSTS, `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Permissions-Policy: "camera=(self), geolocation=(self), gyroscope=(self), magnetometer=(self), microphone=()"`, gzip compression, `client_max_body_size 12m`, direct `alias` serving for public POI/merchant uploads, and `proxy_pass` to `127.0.0.1:4000` (`/api/*`, `/health`) and `127.0.0.1:3000` (Next.js PWA).
  - A drop-in `deploy/Caddyfile.optional` will also be provided if deploying on a dedicated 2 GB+ VM where zero-ops automatic HTTPS + HTTP/3 + Zstd is preferred.
- **File Uploads:** Mirrors PaddleBook's hardened local/S3 raster-only pipeline (`image/jpeg`, `image/png`, `image/webp`; strictly rejects `.svg` to prevent stored XSS). Public POI/dish images are served via Nginx static alias with immutable cache headers; sensitive files (`payment_proofs`, `halal_certificates`, `permits`) are served exclusively through authenticated API routes with `Cache-Control: private` and `X-Content-Type-Options: nosniff`.
- **Merchant-to-POI Ownership (`1:many`) & Role Provisioning:**
  - `User.role` is a single scalar (`tourist | merchant | guide | admin`). Any logged-in `merchant`, `guide`, or `admin` can browse public tourist screens seamlessly via a **"View as Tourist / Return to [Portal]"** link in the shell (no multi-role schema complexity).
  - Public registration (`/login?mode=register`) supports `tourist` and `merchant` sign-up (PaddleBook Pattern A). Admins manage `guide` and `admin` accounts and role assignments via `/api/v1/admin/users` and `/api/v1/admin/guides`.
  - One `merchant` user can own 1 or more `Poi` listings (`Poi.ownerUserId` non-unique). Merchant routes accept `:poiId` (`/api/v1/merchant/pois/:poiId/...`, auto-selecting the single POI in UI when a merchant owns one, or showing a branch switcher when owning multiple). Admins manage any POI through `/api/v1/admin/pois/:id/*` rather than `/merchant/*`.
  - **MSME Approval & Claim Flow:** When an Admin approves an `MsmeApplication`, if `applicantUserId` is present, that user is automatically promoted from `tourist` → `merchant` and assigned as `createdPoi.ownerUserId`. If the applicant was an unauthenticated guest, approval generates a single-use `claimTokenHash` (emailed via the mailer adapter and shown once in the Admin approval banner) so the owner can claim the POI into a `merchant` account at `/msme/claim?token=...`.
- **Transactional Email Adapter (`apps/api/src/lib/mailer.ts`):** Zero-dependency Resend HTTP adapter (`fetch('https://api.resend.com/emails')` when `RESEND_API_KEY` is set; clean structured `console.log` fallback in local dev — matching PaddleBook). Handles booking capability magic links, payment verified/rejected notices, MSME approval/claim links, and password reset tokens.
- **Receiving Payment Details (`PlatformSetting`):** Single-row `PlatformSetting` (`id = 'default'`) table in PostgreSQL storing Tourism Treasury QR Ph image key, GCash/Maya receiving account numbers, LandBank SOA instructions, and hotline — seeded from env defaults and editable in `/admin/settings` (matching PaddleBook's Admin QR Ph Settings).
- **Manual Payment Rules in v1:** Active checkout channels are `gcash | maya | landbank_soa`; `card` is kept in the Prisma enum for v2 gateway activation but rejected by v1 checkout validation and hidden in UI. `gatewayFee` is `₱0.00` for all manual direct transfers (removing the legacy simulated `2% + ₱15` surcharge).
- **Single-Host 1 GB RAM + 2 GB Swap Budget:**
  - `vintago-api.service`: `NODE_OPTIONS=--max-old-space-size=220`, `MemoryHigh=240M`, `MemoryMax=280M`
  - `vintago-web.service`: `NODE_OPTIONS=--max-old-space-size=220`, `MemoryHigh=240M`, `MemoryMax=280M`
  - `PostgreSQL 16`: `shared_buffers=128MB`, `max_connections=30`, `work_mem=2MB` (~160 MB)
  - `Nginx`: ~12 MB
  - Total steady footprint: ~650–720 MB (comfortably under 1 GB RAM with 2 GB swap safety buffer for `next build`).

---

## 6. Domain Data Model (PostgreSQL / Prisma 6)

### Core Enums
- `UserRole`: `tourist | merchant | guide | admin`
- `TravelerPersona`: `halal_tourist | christian_pilgrim | foreign_tourist`
- `LocaleCode`: `en | ms | ar`
- `CurrencyCode`: `PHP | MYR | USD`
- `PoiCategory`: `worship | church | dining | market | cultural | lodging`
- `HalalTier`: `tier1 | tier2 | tier3 | tier4`
- `PromotionTier`: `organic | featured | sponsored`
- `CertificateStatus`: `approved | under_review | expired | rejected`
- `ApplicationStatus`: `pending | approved | rejected`
- `GuideStatus`: `available | on_tour | inactive`
- `BookingStatus`: `pending | confirmed | checked_in | completed | cancelled`
- `PaymentChannel`: `gcash | maya | landbank_soa | card`
- `PaymentStatus`: `unpaid | pending_verification | paid | rejected | refunded`
- `ReviewModerationStatus`: `published | pending | hidden`

### Models & Key Constraints
1. **`User`**: `id (cuid)`, `email (unique)`, `passwordHash?`, `googleSub? (unique)`, `fullName`, `phone?`, `nationality`, `role (default tourist)`, `persona (default halal_tourist)`, `locale (default en)`, `currency (default PHP)`, `themePreference (light|dark|system)`, `isActive`, timestamps.
2. **`Poi`**: `id`, `customId (unique)`, `slug (unique)`, `name`, `category`, `tier`, `region`, `province`, `cityMunicipality`, `latitude`, `longitude`, `address`, `phone?`, `cuisine?`, `priceRange`, `operatingHours?`, `imageUrl?`, `description?`, `popularItems (Json)`, `rating (Decimal)`, `reviewCount`, `isMuslimFriendly`, `hasSeparateCooking`, `hasPrayerRoom`, `supplierName?`, `supplierLocation?`, `isOpen (Boolean, default true)`, `isJumuahBreak (Boolean, default false)`, **RA 9593 statutory fields** (`accreditationNumber?`, `mayorsPermitNumber?`, `dtiSecRegistration?`, `ra9593Compliant`, `isPromoted`, `promotionTier`, `promotionExpiresAt?`, `sponsorshipNotes?`), `ownerUserId? -> User`, `isVerified`, `isActive`, indexes on `(category, tier)`, `(region, province)`, `(latitude, longitude)`, `(ra9593Compliant, promotionTier)`.
3. **`Amenity` & `PoiAmenity`**: Normalized amenity catalog (`musalla`, `wudu`, `female_prayer_area`, `bidet`, `pork_free_kitchen`, `qibla_marked`, `nmis_halal_meat`, `wheelchair_access`, etc.) with unique `(poiId, amenityId)`.
4. **`HalalCertificate`**: `id`, `poiId -> Poi`, `certBody` (supports `NCMF Region IX`, `JAKIM`, `BPJPH/MUI`, `MUIB`, `Community Self-Declaration`), `certNumber`, `status`, `validUntil?`, `documentUrl?`, `reviewedByUserId? -> User`, timestamps.
5. **`MerchantDish`** *(closes legacy persistence gap)*: `id`, `poiId -> Poi`, `name`, `pricePhp (Decimal)`, `description?`, `imageUrl?`, `isAvailable`, `isSpecialty`, `tags (String[])`, `sortOrder`.
6. **`MerchantSupplier`** *(closes legacy persistence gap)*: `id`, `poiId -> Poi`, `supplierName`, `ingredientCategory`, `halalCertNumber?`, `location?`, `isVerified`, `verifiedAt?`.
7. **`MerchantPhoto`**: `id`, `poiId -> Poi`, `category (facade|dining|musalla|kitchen|other)`, `title`, `url`, `isCover`, `sortOrder`.
8. **`Review`**: `id`, `poiId -> Poi`, `userId -> User` (required for new user-submitted reviews; optional only for legacy migrated historical seed records), `authorName`, `rating (1..5)`, `comment`, `verifiedVisit`, `verifiedWudu`, `verifiedFemaleArea`, `dishTags (String[])`, `moderationStatus (default published)`, timestamps. Rating/count recalculated transactionally across `published` reviews on create, admin hide/unhide, or delete.
9. **`Favorite`**: `id`, `userId -> User`, `poiId -> Poi`, `@@unique([userId, poiId])`.
10. **`MsmeApplication`**: `id`, `applicationNumber (unique)`, `applicantUserId? -> User`, `businessName`, `ownerName`, `contactPhone`, `email?`, `region`, `province`, `cityMunicipality`, `address`, `latitude?`, `longitude?`, `category`, `targetTier (tier2|tier3)`, `cuisineSpecialty?`, `meatSupplierName?`, `strictlyNoPorkAlcohol`, `hasPrayerCorner`, `kitchenPracticesDescription`, `photoAttachments (String[])`, `status`, `adminNotes?`, `claimTokenHash?`, `claimExpiresAt?`, `claimedAt?`, `createdPoiId? -> Poi`.
11. **`TourPackage`**: `id`, `packageCode (unique)`, `codeLabel`, `title`, `tagline?`, `badge?`, `badgeColor`, `badgeBg`, `pricePhp (Decimal)`, `priceUnit`, `duration`, `isPrayerAligned`, `inclusions (Json)`, `inclusionsMatrix (Json)`, `prayerItinerary (Json)`, `idealFor?`, `comparisonGuide?`, `comparisonTickets?`, `comparisonMeals?`, `comparisonOffline?`, `sortOrder`, `isActive`.
12. **`TourGuide`**: `id`, `userId? (unique) -> User`, `name`, `accreditationNumber (unique)`, `languages (String[])`, `contactPhone?`, `email?`, `rating`, `tripsCompleted`, `specialties?`, `status`, `avatarUrl?`.
13. **`PackageBooking`**: `id`, `bookingReference (unique)`, `lookupTokenHash` (for secure guest voucher access without exposing sequential IDs), `tourPackageId -> TourPackage`, `userId? -> User`, `assignedGuideId? -> TourGuide`, `userName`, `userEmail`, `userPhone`, `userNationality`, `userRole`, `paxCount`, `touristRoster (Json)`, `travelDate`, `currencyPreference`, `paymentChannel`, `paymentStatus`, `paymentReference?`, `proofOfPaymentUrl?`, `basePrice`, `gatewayFee`, `totalAmountPaid`, `voucherCode? (unique)`, `voucherQrToken?` (HMAC-SHA256 signed payload using `VOUCHER_SIGNING_SECRET`), `paidAt?`, `verifiedByUserId? -> User`, `checkedInAt?`, `checkedInByGuideId? -> TourGuide`, `status`, `adminNotes?`, timestamps.
14. **`AuditLog`**: `id`, `actorUserId -> User`, `action`, `targetType`, `targetId`, `metadata (Json)`, `createdAt`. Records all admin approvals, RA 9593 promotion changes, payment verifications, and guide check-ins.
15. **`PlatformSetting`**: Singleton (`id = 'default'`) storing `qrPhImageKey?`, `gcashAccountName`, `gcashNumber`, `mayaAccountName`, `mayaNumber`, `landbankAccountName`, `landbankAccountNumber`, `landbankInstructions`, `tourismDeskHotline`, `updatedByUserId? -> User`, `updatedAt`.

---

## 7. API Contract (`/api/v1`) & Security Rules

All responses use consistent JSON envelopes (`{ success: true, data, meta? }` / `{ success: false, error, message, details? }`) validated via `@vintago/shared` Zod schemas.

### Public & Guest-Accessible Endpoints
- `GET /api/v1/health` — Returns API status, DB ping, region coverage (`Region IX`, `BARMM (ZAMBASULTA)`), timestamp. *(Maritime copy removed.)*
- `POST /api/v1/auth/register` & `POST /api/v1/auth/login` — Argon2/bcrypt password hashing, JWT issuance, rate-limited (10 req/min/IP). Optional `GET/POST /api/v1/auth/google` (OAuth 2.0 + PKCE).
- `GET /api/v1/sync/bundle` — Compressed offline snapshot containing active POIs (with amenities & active Halal cert), packages, accredited guides, 7-day dynamically computed prayer schedules for Zamboanga, and Coast Guard/DOT/LGU emergency hotlines.
- `GET /api/v1/pois` & `GET /api/v1/pois/:id` — Spatial Haversine distance sorting (`lat`, `lng`, `radius_km`), filtering (`region`, `province`, `category`, `tier`, `search`), RA 9593 promoted ordering (`sponsored` → `featured` → `organic` within radius/relevance).
- `GET /api/v1/prayers/today` — **Dynamic astronomical prayer time calculation** (Muslim World League / Zamboanga `Asia/Manila` via `@vintago/shared`), live next-prayer countdown, dynamic **Hijri date** (`Intl.DateTimeFormat('en-u-ca-islamic-umalqura')`), and exact spherical Qibla azimuth for requested `(lat, lng)`.
- `GET /api/v1/packages`, `GET /api/v1/packages/:id`, `GET /api/v1/tour-guides` — Public tour catalog & DOT-accredited guide roster.
- `POST /api/v1/concierge` — Rate-limited (15 req/min/IP). Grounded against active DB POIs & packages (including seeded `church` POIs for `christian_pilgrim`). Calls Google Gemini 2.5 Flash when `GEMINI_API_KEY` is configured; falls back cleanly to deterministic grounded planner when unset or offline.
- `POST /api/v1/msme/register` — Public MSME Halal Self-Declaration intake (rate-limited, raster photo uploads via presigned/local upload flow).
- `POST /api/v1/packages/inquire` — Creates a booking with **server-authoritative pricing** (`basePrice = package.pricePhp * paxCount`, `gatewayFee = 0` for manual v1 channels `gcash | maya | landbank_soa`, `card` rejected in v1) and **always** initializes `paymentStatus: "unpaid"` (or `"pending_verification"` if receipt proof is attached). Returns `bookingReference` + a **reusable capability `guestAccessToken`** (stored hashed in `lookupTokenHash`, valid for the booking's lifecycle across proof upload, re-upload if rejected, status polling, and voucher retrieval; emailed to `userEmail` via `mailer.ts` as a magic link `/passes/[ref]?token=...` and saved to the browser's local passes).
- `POST /api/v1/packages/bookings/recover` — Rate-limited recovery endpoint (`bookingReference` + matching `userEmail`) that re-emails a fresh magic link (and rotates `lookupTokenHash`) if a guest switches devices or clears browser storage.
- `POST /api/v1/packages/bookings/:ref/proof` — Authenticated owner OR valid reusable `guestAccessToken` submits payment channel (`gcash` / `maya` / `landbank_soa`), reference number, and raster receipt upload → transitions booking to `paymentStatus: "pending_verification"`.
- `GET /api/v1/packages/bookings/:ref/voucher` — Authenticated booking owner, assigned guide, admin, OR valid `guestAccessToken` retrieves digital tour voucher + HMAC-signed QR payload (`VINTAGO://VOUCHER/<ref>/<hmac>`).
- `GET /api/v1/settings/payment-channels` — Public read-only endpoint returning Treasury QR Ph image URL, GCash/Maya/LandBank receiving instructions, and Tourism Desk hotline from `PlatformSetting`.
- `POST /api/v1/msme/claim` — Signed-in user submits single-use `claimToken` to claim an approved guest MSME application's POI and upgrade their account to `merchant`.

### Authenticated Tourist Endpoints (`requireAuth`)
- `GET /api/v1/auth/me`, `PATCH /api/v1/auth/profile` (persona, locale, currency, theme, name, phone).
- `POST /api/v1/pois/:id/reviews` — Strictly requires authentication (`requireAuth`) to protect verified Halal dining and wudu/prayer facility trust scores from anonymous spam; publishes immediately (`moderationStatus: "published"`) and recalculates POI rating/count transactionally. Admins can still hide or restore reviews via moderation.
- `GET /api/v1/my/bookings` — Lists signed-in traveler's bookings & confirmed digital vouchers.
- `GET /api/v1/my/favorites`, `PUT /api/v1/my/favorites/:poiId`, `DELETE /api/v1/my/favorites/:poiId`.

### Merchant Hub Endpoints (`requireRole(['merchant'])`, scoped strictly to `poi.ownerUserId === user.id`)
- `GET /api/v1/merchant/pois` — Lists all POIs owned by the signed-in merchant (supports 1:many branches; single-POI merchants auto-select in UI).
- `GET /api/v1/merchant/pois/:poiId` & `PATCH /api/v1/merchant/pois/:poiId` — Live `isOpen` & `isJumuahBreak` toggles, operating hours, amenities, profile info.
- `GET/POST/PATCH/DELETE /api/v1/merchant/pois/:poiId/dishes` — Menu CRUD with availability toggle.
- `GET/POST/PATCH/DELETE /api/v1/merchant/pois/:poiId/suppliers` — Halal meat/ingredient supplier traceability CRUD.
- `GET/POST/DELETE /api/v1/merchant/pois/:poiId/photos` & `PATCH /api/v1/merchant/pois/:poiId/photos/:id/cover`.
- `POST /api/v1/merchant/pois/:poiId/certificates` — Submit/renew NCMF Halal certificate or Mayor's/DOT permit proof for admin audit.

### Tour Guide Dispatch Endpoints (`requireRole(['guide', 'admin'])`)
- `GET /api/v1/guide/manifest` — Returns bookings assigned to the guide (or all upcoming confirmed bookings for dispatch admins) with live headcount, guest roster, dietary/PWD notes, and check-in status.
- `POST /api/v1/guide/check-in` — Accepts scanned `qrPayload` (verifies HMAC-SHA256 signature) or `bookingReference`; marks `checkedInAt`, `checkedInByGuideId`, `status: "checked_in"` in PostgreSQL and logs an `AuditLog` entry.

### LGU / DOT / NCMF Admin Endpoints (`requireRole(['admin'])`)
- `GET /api/v1/admin/overview` — Real-time KPIs (verified POIs, pending MSMEs, pending payment proofs, RA 9593 compliance rate, active bookings, revenue).
- `GET/POST/PATCH/DELETE /api/v1/admin/users` & `GET/POST/PATCH/DELETE /api/v1/admin/guides` — Provision/manage `admin`, `guide`, and `merchant` accounts, link `TourGuide.userId`, and suspend/reactivate accounts.
- `POST /api/v1/admin/pois`, `PATCH /api/v1/admin/pois/:id`, `DELETE /api/v1/admin/pois/:id` (plus admin override routes for dishes/suppliers/photos on any POI).
- `PUT /api/v1/admin/pois/:id/promotion` — **Enforces RA 9593 Statutory Gate**: returns `422 RA_9593_COMPLIANCE_ERROR` if `isPromoted === true` or `promotionTier !== 'organic'` without a non-empty `accreditationNumber` (DOT) or `mayorsPermitNumber` (LGU).
- `GET /api/v1/admin/msme/applications` & `PATCH /api/v1/admin/msme/applications/:id/status` — Transactional approval auto-creates `Poi` + `HalalCertificate`, auto-promotes signed-in `applicantUserId` to `merchant` (or issues single-use `claimToken` for guest applicants), sends notification via `mailer.ts`, and writes an `AuditLog`.
- `GET /api/v1/admin/certificates` & `PATCH /api/v1/admin/certificates/:id` — Approve/reject/expire Halal certificates.
- `PUT /api/v1/admin/packages/:id` — Update package pricing, inclusions, and prayer itineraries.
- `GET /api/v1/admin/bookings`, `PATCH /api/v1/admin/bookings/:id/verify-payment` (approve → sets `paymentStatus: "paid"`, `status: "confirmed"`, mints `voucherCode` + HMAC `voucherQrToken`, auto-assigns available guide, emails magic-link voucher; reject → sets `paymentStatus: "rejected"` with reason and emails notice), `PATCH /api/v1/admin/bookings/:id/status` (reassign guide / cancel / complete).
- `GET /api/v1/admin/reviews` & `PATCH /api/v1/admin/reviews/:id` (publish / hide + transactional POI rating recalculation).
- `GET /api/v1/admin/settings` & `PATCH /api/v1/admin/settings` — Update `PlatformSetting` (Tourism Treasury QR Ph image, GCash/Maya/LandBank receiving details, hotline).
- `GET /api/v1/admin/export/registry` — CSV/JSON export of verified POIs, RA 9593 status, and Halal certificates for DOT/NCMF reporting.
- `GET /api/v1/admin/audit-logs` — Filterable governance audit trail.

---

## 8. Unified Multi-Device PWA UX & Visual Design System

### Visual Identity (Enforcing `GEMINI.md` VintaGo Design Tokens)
- **Light Mode (Default):** Canvas `#FFF0F8` (Santa Cruz Pink Sand Light), Cards `#FFFFFF` with `#FFDEF6` soft pink borders and `#433458` tinted elevation, Primary CTA `#BF1F46` (City Hall Crimson), Headings/Primary Ink `#433458` (Midnight Heritage Indigo), Star/Verified Gold `#FECB00` (Vinta Sun Gold), Coastal/Telemetry Chips `#69EBFE` (Merloquet Turquoise).
- **Halal Tier Badges:** Tier 1 Certified Halal `#0B875B`, Tier 2 Muslim-Owned `#2B8A3E`, Tier 3 Halal Options `#BF1F46`, Tier 4 Seafood/Plant-Based `#0284C7`.
- **Dark Mode (WCAG AA Verified):** Canvas `#150F1E`, Surface `#21182E`, Recessed Inputs `#120D1A`, Borders `#382A4D`, Primary Text `#F8F0FA`, Crimson Accent `#E83B64` / Gold `#FECB00`. **QR codes always render on high-contrast white backing plates even in dark mode.**
- **Typography:** `Plus Jakarta Sans` (body), `Sora` (hero/section display), `Space Grotesk` (brand wordmark) — zero generic Inter/Roboto fallback.

### Multi-Device `AppShell` & Route Map
- **Entry & PWA Start URL (User Decision):**
  - `/` is the **Zamboanga Editorial Destination Landing Page** (porting VintaGo's showcase aesthetic for web visitors, social shares, and ideathon judges, with instant CTAs into `/explore`, `/map`, `/packages`, and `/concierge`). Signed-in `merchant`, `guide`, and `admin` users visiting `/` auto-route into their role workspace (mirrors PaddleBook).
  - `/explore` is the **Tourist Discovery Feed** (cards, Halal tier pills, Region IX / BARMM province filters, search, and Map toggle). `manifest.webmanifest` sets `start_url: "/explore"` so installed Home-Screen PWAs and airport/hotel/mosque QR standees land tourists directly in live discovery in 1–2 seconds.
  - `/map` is the **Full-Viewport Interactive Mapbox Explorer** (syncs with `/explore?view=map` — right slide-in detail drawer on Desktop, swipeable bottom sheet on Mobile).
- **Desktop (`>= 1024px`):** Public routes (`/`, `/explore`, `/map`, `/places/[id]`, `/packages`, `/qibla`, `/concierge`) use a floating glassy top navigation bar (`FloatingNavTabs` with GPU `clip-path` indicator + `⌘K` Command Palette). Signed-in role portals (`/merchant/*`, `/guide/*`, `/admin/*`) use a collapsible edge-pinned left sidebar (`256px` / `76px`).
- **Tablet (`768px–1023px`) & Phone (`< 768px`, tested at iOS `390×844` and Android `360×800`):**
  - Top translucent `MobileHeader` capsule (with active prayer countdown pill + language/currency quick toggle).
  - **5-Tab Frosted Floating Bottom Dock** (pinned cleanly above `env(safe-area-inset-bottom)`):
    - *Tourist/Guest Dock*: **Explore** (`/explore`), **Map** (`/map`), **Packages** (`/packages`), **Concierge** (`/concierge`), **More** (slide-up sheet containing Qibla & Prayers, Saved Places, My Vouchers/Passes, MSME Sign-Up, Language `EN/MS/AR`, Currency `PHP/MYR/USD`, Dark Mode, Install App, and Sign In or **"Return to [Merchant / Guide / Admin] Portal"** for signed-in staff/operators).
    - *Merchant Dock*: **Hub**, **Menu**, **Certs**, **Supply**, **More**.
    - *Guide Dock*: **Manifest**, **Scan QR**, **Schedule**, **Map**, **More**.
    - *Admin Dock*: **Overview**, **POIs**, **MSME**, **Bookings**, **More**.
  - On `/places/[id]` and `/packages/[code]`, the bottom nav hides cleanly so sticky thumb-zone CTA docks (`Directions / Save / Call` or `Book Package`) own the lower 40% without double-bar collision.
  - On `/places/[id]`, unauthenticated visitors read all verified reviews freely and see a `"Sign in to write a verified review"` prompt (redirecting back after sign-in); signed-in users submit directly.

### Cross-Platform PWA & Hardware Engineering (Inherited from PaddleBook)
1. **iOS Safari & Home-Screen PWA Support:**
   - `viewportFit: 'cover'`, `appleWebApp: { capable: true, statusBarStyle: 'black-translucent', title: 'VintaGo' }`, `apple-touch-icon.png`, `100dvh` layouts, `env(safe-area-inset-bottom)` padding, `16px` input font sizes (anti-zoom), `touch-none` modal overlays with `touch-pan-y overscroll-contain` scroll bodies, and OS-aware `InstallSheet` (Safari Share → Add to Home Screen tutorial on iOS; 1-tap `beforeinstallprompt` on Android).
   - Detect iOS standalone PWA during Google OAuth to warn about `SFSafariViewController` cookie-jar isolation and offer direct email/password sign-in cleanly.
2. **Android Chrome Ergonomics:**
   - `interactiveWidget: 'resizes-content'` so soft keyboards lift bottom sheets cleanly, `useModalBackButton` hook so Android edge-swipe Back closes nested modals/drawers instead of abandoning the page, and subtle `navigator.vibrate(10)` micro-haptics.
3. **Qibla Compass on iOS & Android Web (`/qibla`):**
   - Uses `navigator.geolocation` + `@vintago/shared` spherical azimuth calculation.
   - On **iOS 13+ Safari / PWA**, renders an explicit `"Enable Live Compass"` button triggering `DeviceOrientationEvent.requestPermission()` on user gesture and reads `webkitCompassHeading`.
   - On **Android Chrome**, listens to `deviceorientationabsolute` (falling back to `deviceorientation`).
   - On Desktop or when sensors are denied, displays exact numeric bearing (`291.5° WNW`), nearest mosque directions, and a visual compass dial aligned to True North.
4. **Tour Guide Camera QR Scanner (`/guide/scan`):**
   - Uses `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })` + `jsqr` decoding, plus an iOS Safari file-input photo capture fallback (`<input type="file" accept="image/*" capture="environment">`) and manual booking-reference entry fallback so check-in never blocks at the wharf or assembly point.
5. **Offline-First Resilience (`sw.js`, `swrCache.ts`, `offlineSync.ts`):**
   - `sw.js` caches app shell, icons, and static Next.js chunks (`/_next/static/*`, `/images/*`) while **explicitly bypassing** `/api/*`, `/login`, `/merchant`, `/guide`, `/admin`, and any query URLs.
   - `swrCache.ts` provides 60-entry user-scoped LRU caching with a monotonic `sessionEpoch` reset on sign-out/account switch (zero skeleton flash on tab revisits, zero cross-user data leaks).
   - `offlineSync.ts` persists `/api/v1/sync/bundle` (POIs, Halal certs, packages, guides, 7-day prayer schedule, emergency hotlines) and the traveler's confirmed **Digital Tour Vouchers** (`vintago_offline_passes_v1`, auto-expiring 14 days, purged on sign-out) in `localStorage`. When offline, discovery, Qibla, grounded AI Concierge fallback, and high-contrast QR vouchers continue working seamlessly while payment/booking mutations lock with clear offline banners.
6. **Perceived Speed & WCAG Craft:**
   - Layout-matched `Skeleton` primitives (`PoiCardSkeleton`, `DetailSkeleton`, `TableRowsSkeleton`, `WorkspaceSkeleton`), optimistic favorites with rollback + Undo toast positioned cleanly above the floating dock, XHR byte-progress `ProgressButton` for receipt/photo uploads with client-side WebP compression, and 2-step `InlineConfirmDelete` (never unguarded 1-click delete or WCAG-failing hold-only buttons).
7. **BIMP-EAGA Localization (`en`, `ms`, `ar`):**
   - Full UI dictionary across English, Bahasa Melayu / Indonesia, and Arabic (dynamically toggling `document.documentElement.dir = 'rtl'` for Arabic), plus `PHP` / `MYR` / `USD` display conversion on packages and menus.

---

## 9. Seed Data & Parity Migration

`apps/api/prisma/seed.ts` will migrate and verify all existing domain records plus close the seeded-data gap found in the audit:
- **27 existing authentic POIs** across Region IX (Zamboanga City, Zamboanga del Norte, Zamboanga del Sur, Zamboanga Sibugay) and BARMM (Basilan, Sulu, Tawi-Tawi) — preserving exact coordinates, Halal tiers, amenities, RA 9593 permit samples, and certificates.
- **+2 newly seeded Catholic Shrine POIs** (`Fort Pilar Marian Shrine` and `Metropolitan Cathedral of the Immaculate Conception` with `category: 'church'`) so the `christian_pilgrim` AI Concierge persona resolves verified database records.
- **3 Tour Packages** (`package_a`, `package_b`, `package_c` with full `inclusionsMatrix` and `prayerItinerary`), **4 Accredited Tour Guides**, **9+ Halal Certificates**, **34 Reviews**, **2 MSME Applications**, and **3 sample Package Bookings**.
- **Merchant Hub Seed Data** attached to `Bay Tal Mal Restaurant` (`MerchantDish` items like Tiula Itum & Beef Satti, `MerchantSupplier` Halal traceability rows, `MerchantPhoto` gallery).
- **4 Dev-Only Seeded Role Accounts** (strictly guarded by `NODE_ENV !== 'production'` or explicit `--seed-demo` flag; never hardcoded in frontend source): `admin@vintago.ph`, `merchant@vintago.ph`, `guide@vintago.ph`, `tourist@vintago.ph`.

---

## 10. Decisions Made & Builder Boundaries

### User-Confirmed Decisions
- **Architecture:** PaddleBook-aligned TypeScript monorepo (`pnpm`, Next.js 15 PWA, Fastify 5, Prisma 6, PostgreSQL 16, `@vintago/shared`).
- **Entry Route IA:** Editorial Zamboanga landing page on `/`, Tourist Explorer on `/explore` (PWA `start_url: "/explore"` for QR standees & installed apps), and full-viewport interactive Mapbox view on `/map`.
- **Reviews Policy:** Sign-in required to submit reviews (immediately published; keeps verified Halal & wudu trust ratings spam-resistant while keeping discovery, map, Qibla, AI Concierge, booking inquiries, and MSME registration 100% guest-accessible).

### Engineering Calls Made (Reviewable Before Sign-Off)
1. **Legacy Preservation:** Commit all current uncommitted work (including `frontend/Mobile` submodule changes) onto `backup/legacy-laravel-expo-stack` (+ tag `v1-legacy-laravel-expo`) and check it out locally in sibling worktree `../Hermosa-Tourism-Legacy` so the active monorepo stays clean.
2. **Role Provisioning & 1:Many Merchant Ownership:** Single scalar `User.role` (`tourist | merchant | guide | admin`) with a `"View as Tourist / Return to Portal"` toggle; public registration for `tourist` & `merchant`; Admin CRUD for `users` & `guides`; `1:many` Merchant→POI ownership scoped via `/api/v1/merchant/pois/:poiId/*`; MSME approval auto-promotes signed-in applicants or issues a single-use `claimToken` for guest applicants.
3. **Database & Cache:** PostgreSQL 16 + Prisma 6; **Redis omitted as a required dependency in v1** (in-memory rate limiting on single-node VPS, optional `REDIS_URL` hook) to keep 1 GB VPS RAM comfortable.
4. **Reverse Proxy:** **Nginx + Certbot** as primary production config (`deploy/nginx/vintago.conf`, lowest RAM + 60s `proxy_cache` on public `/pois` & `/sync/bundle`), plus `deploy/Caddyfile.optional` as an alternative.
5. **Manual Payments, Receiving Settings & Email:** Active v1 checkout channels are `gcash | maya | landbank_soa` (`card` reserved in enum for v2) with `₱0` gateway fee for direct manual transfers; Treasury QR Ph / LandBank details live in a singleton `PlatformSetting` table editable in `/admin/settings`; guest bookings use a **reusable capability token** (`/passes/[ref]?token=...`) + `bookingReference + email` recovery backed by a zero-dependency Resend / dev-log `mailer.ts` adapter (matching PaddleBook).
6. **Auth Model:** Email + Password JWT (`@fastify/jwt` + RBAC) first, with Google OAuth 2.0 + PKCE wired behind optional env vars (`GOOGLE_CLIENT_ID`/`SECRET`).
7. **Left to the Builder / Implementation Plan:** Exact Vitest test file layout, granular phased task breakdown, Tailwind CSS v4 token file structure, Mapbox custom marker SVG details, and Headless Chromium multi-viewport visual QA script structure.
