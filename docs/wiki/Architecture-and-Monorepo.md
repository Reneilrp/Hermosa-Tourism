# Architecture & Monorepo

VintaGo v2 is structured as a unified TypeScript `pnpm` workspace modeled for high-velocity iteration across **Desktop, iOS Safari, Android Chrome, and Tablet** from one codebase.

*(Legacy Laravel 11 + Vite React + Expo React Native stack is preserved intact on git branch `backup/legacy-laravel-expo-stack`, tag `v1-legacy-laravel-expo`, and sibling worktree `../Hermosa-Tourism-Legacy`.)*

---

## 1. Workspace Packages

| Package | Path | Responsibility |
| :--- | :--- | :--- |
| **`@vintago/shared`** | `packages/shared/` | Single source of truth for Zod validation schemas (`isSafeAssetUrl`, strict strip-mode checkout), WCAG AA Halal tier tokens, Haversine distance, spherical Qibla azimuth, dynamic MWL astronomical prayer times + Umm al-Qura Hijri calendar, `PHP`/`MYR`/`USD` conversion, and booking totals. |
| **`@vintago/api`** | `apps/api/` | Fastify 5 REST API under `/api/v1/*`, Prisma 6 + PostgreSQL 16, JWT/RBAC with live DB `isActive`/`role` verification, Google OAuth 2.0 + PKCE, HMAC-SHA256 voucher signing, magic-byte & ownership-gated uploads, Gemini 2.5 Flash Concierge + grounded fallback, and zero-dependency Resend/dev-log mailer. |
| **`@vintago/web`** | `apps/web/` | Next.js 15 App Router + React 19 + Tailwind CSS v4 PWA serving all 4 roles (`Tourist`, `Merchant`, `Tour Guide`, `Admin`), Mapbox GL JS, `jsqr`, `qrcode.react`, `recharts`, `manifest.webmanifest` (`start_url: "/explore"`), and privacy-hardened Service Worker (`public/sw.js`). |

---

## 2. Database Schema (15 Models · 14 Enums)

Defined in `apps/api/prisma/schema.prisma`:
- **Identity & Auth:** `User` (`tourist | merchant | guide | admin`, `persona`, `locale`, `currency`, `themePreference`, `googleSub`, `isActive`)
- **Regional Directory:** `Poi` (29 seeded across all 7 Region IX & BARMM provinces, including `church` Catholic Shrines), `Amenity`, `PoiAmenity`, `HalalCertificate`, `Review`, `Favorite`
- **MSME & Merchant Hub:** `MsmeApplication` (single-use `claimTokenHash`), `MerchantDish`, `MerchantSupplier`, `MerchantPhoto`
- **Tours, Treasury & Operations:** `TourPackage`, `TourGuide`, `PackageBooking` (reusable `lookupTokenHash`, `voucherQrToken`), `PlatformSetting` (`default` singleton), `AuditLog`

---

## 3. Authentication & Security Invariants

1. **Zero-Install Guest Entry:** `/`, `/explore`, `/map`, `/places/[id]`, `/qibla`, `/concierge`, `/packages`, `/msme/register`, and `/saved` work with zero sign-in. Writing reviews (`POST /api/v1/pois/:id/reviews`) requires authentication.
2. **Live DB Auth Verification:** `apps/api/src/plugins/auth.ts` checks `User.isActive` and live `User.role` in PostgreSQL on every authenticated request so disabled accounts lose access immediately and MSME→Merchant role upgrades apply without stale JWT delays.
3. **Google OAuth 2.0 + PKCE:**
   - Supports `/api/v1/auth/google/callback` and `/api/auth/google/callback`.
   - Enforces constant-time `vg_google_state` cookie validation, open-redirect sanitization (`sanitizeRedirectPath`), `profile.emailVerified === true` before email-linking an existing account, and a 60-second single-use `oauth_ticket` exchange (`POST /api/v1/auth/google/exchange`) so JWTs never appear in URLs.
4. **Uploads Security (`apps/api/src/lib/uploads.ts`):**
   - Rejects `.svg` / HTML / JS extensions and validates real binary magic headers (JPEG/PNG/WebP/GIF) on `PUT`.
   - Enforces folder RBAC on `POST /api/v1/uploads/presign` (`settings` = admin only; `pois`/`dishes`/`certificates` = merchant/admin; `proofs`/`msme` = guest or authenticated with rate limit).
   - Private folders (`proofs`, `certificates`) enforce ownership or admin authorization on `GET`.
5. **Cross-Session Privacy & Offline Isolation (`apps/web`):**
   - `public/sw.js` checks `shouldSkipCaching(url)` first and never caches `/api/`, `/login`, `/merchant`, `/guide`, `/admin`, `/passes`, or query-string URLs.
   - `swrCache.ts` increments a monotonic `sessionEpoch` on sign-out/switch to drop late-resolving responses from a previous user.
   - `clearAuthSession()` synchronously clears `vintago_offline_passes_v1`, `vintago_guest_passes_v1`, and `vintago_guest_favorites_v1`.

---

## 4. Brand Palette & Ergonomics

- **Light Mode Canvas:** `#FFF0F8` (Santa Cruz Pink Sand Light), `#FFFFFF` cards, `#FFDEF6` soft borders, `#BF1F46` City Hall Crimson CTA, `#433458` Midnight Heritage Indigo typography, `#FECB00` Vinta Sun Gold highlights, `#69EBFE` Merloquet Turquoise chips.
- **Dark Mode Canvas:** `#150F1E` canvas, `#21182E` surfaces; QR vouchers always render on white scanning plates.
- **Halal Tiers (WCAG AA `>= 4.5:1`):** Tier 1 `#076846` on `#E3FCEF`, Tier 2 `#1F6B2E` on `#EBFBEE`, Tier 3 `#BF1F46` on `#FFF0F8`, Tier 4 `#0369A1` on `#E0F2FE`.
- **Mobile Ergonomics:** `100dvh`, `viewportFit: 'cover'`, `interactiveWidget: 'resizes-content'`, `env(safe-area-inset-bottom)`, `16px` mobile inputs, `>= 44×44px` touch targets, `dir="rtl"` for Arabic (`ar`).
