# VintaGo (Hermosa Tourism System) — Complete Visual UI & UX Atlas

> **Generated:** 2026-12-28  
> **Branch / Commit:** `75a6650`  
> **Coverage:** **39** Major & Minor UI Views · **88** Live Screenshots across Desktop (`1440×900`), Phone iOS (`390×844`), and Phone Android (`360×800`)  
> **Regenerate After Any UI Change:** Run `pnpm docs:capture`

## Chapters

| Chapter | UI Views | Scope |
| :--- | :-: | :--- |
| **Ch 1 · Global Shell, Overlays, Dark Mode & Arabic RTL** | 6 | Command Palette (⌘K / Ctrl+K), Mobile "More" Bottom Sheet Drawer & BIMP-EAGA Controls, Optimistic Favorite Toast + Gold Undo Pill (Clears Glassy Dock), PWA Install Sheet (iOS Safari Add-to-Home-Screen Guide)… |
| **Ch 2 · Landing, Auth & Public Discovery** | 9 | Editorial Zamboanga Landing Page, Editorial Landing Page, Home Hub, Home Hub (Signed-In Tourist)… |
| **Ch 3 · Place Detail, Qibla Compass, AI Concierge & Saved Pack** | 6 | Place Detail, Place Detail, Qibla Compass & Dynamic MWL Astronomical Prayer Schedule, VintaGo AI Concierge… |
| **Ch 4 · Tour Packages, Treasury Checkout & Offline QR Vouchers** | 6 | Official Tour Packages Catalog, Comparison Matrix & DOT-IX Guides, Package A Detail, Prayer Timeline & Treasury Manual Checkout, My Digital Tour Vouchers Wallet & Guest Link Recovery, Official Digital Boarding Pass (PKG-2026-8849)… |
| **Ch 5 · MSME Halal Self-Declaration & Merchant Partner Hub** | 5 | Public MSME Halal Self-Declaration Form (Zero Login), Approved MSME Single-Use Claim Token Portal, Merchant Hub, Merchant Hub… |
| **Ch 6 · Accredited DOT-IX Tour Guide Field Cockpit** | 1 | DOT-IX Tour Guide Cockpit |
| **Ch 7 · LGU / DOT-IX / NCMF Admin Governance Command Center** | 6 | Admin Overview, Admin POIs & Statutory RA 9593 Promotion Gate, Admin MSME Halal Approval Queue, Admin Bookings & Manual Treasury Payment Verification… |

## Ch 1 · Global Shell, Overlays, Dark Mode & Arabic RTL

*Cross-device AppShell navigation, ⌘K Command Palette, Mobile More drawer, Undo Toast, Dark Mode, iOS Install Sheet, and Arabic RTL.*

### 1. Command Palette (⌘K / Ctrl+K) — Live Search & Quick Jump

- **Route / Trigger:** `/explore (⌘K)`
- **Role Context:** `guest`
- **What it does:** Global search & quick-jump palette filtering all 29 verified Region IX & BARMM POIs and portal shortcuts.
- **UX Reference Note:** Supports keyboard ↑/↓/Enter navigation on Desktop and one-tap search trigger in the Mobile capsule header.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/global-cmdk__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/global-cmdk__ios.jpg) |

### 2. Mobile "More" Bottom Sheet Drawer & BIMP-EAGA Controls

- **Route / Trigger:** `Mobile Dock → More`
- **Role Context:** `guest`
- **What it does:** Thumb-zone bottom sheet housing Qibla, My Vouchers, Saved, MSME Registration, EN/MY/AR language switcher, PHP/MYR/USD currency, and Dark Mode.
- **UX Reference Note:** Keeps the floating bottom dock focused on the top 5 high-frequency tourist destinations with ≥48px touch targets.

| Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: |
| ![Phone iOS (390×844)](./ui-ux-atlas/shots/global-mobile-more__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/global-mobile-more__android.jpg) |

### 3. Optimistic Favorite Toast + Gold Undo Pill (Clears Glassy Dock)

- **Route / Trigger:** `/explore (Heart Tap)`
- **Role Context:** `guest`
- **What it does:** Instant optimistic save feedback with one-tap Undo pill rendered cleanly above the floating mobile dock.
- **UX Reference Note:** Toast z-[45] stays above the bottom dock without ever covering z-50 modals or bottom sheets.

![Phone iOS (390×844)](./ui-ux-atlas/shots/global-toast-undo__ios.jpg)

### 4. PWA Install Sheet (iOS Safari Add-to-Home-Screen Guide)

- **Route / Trigger:** `Mobile Header → Install`
- **Role Context:** `guest`
- **What it does:** Platform-aware install prompt showing step-by-step Safari Share → Add to Home Screen instructions on iPhone.
- **UX Reference Note:** Zero App Store friction while giving tourists an offline-capable Home Screen icon.

![Phone iOS (390×844)](./ui-ux-atlas/shots/global-install-sheet__ios.jpg)

### 5. Dark Mode — Tourist Discovery (#150F1E Midnight Canvas)

- **Route / Trigger:** `/explore (Dark Theme)`
- **Role Context:** `guest`
- **What it does:** Deep heritage indigo dark mode preserving WCAG AA contrast across Halal badges, ratings, and cards.
- **UX Reference Note:** High-contrast crimson/gold accents stay legible in low-light evening dining & mosque visits.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/global-dark-explore__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/global-dark-explore__ios.jpg) |

### 6. Arabic RTL Localization (العربية · dir="rtl")

- **Route / Trigger:** `/explore (Locale: ar)`
- **Role Context:** `guest`
- **What it does:** Full right-to-left Arabic interface tailored for Middle Eastern and Muslim international travelers.
- **UX Reference Note:** Switches document dir="rtl" and lang="ar" live without reload.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/global-arabic-rtl__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/global-arabic-rtl__ios.jpg) |

## Ch 2 · Landing, Auth & Public Discovery

*Zero-install Editorial Showcase, Tourist Discovery Grid, 4-tier Halal filters, Mapbox GL Explorer, and Split-Screen Email + Google OAuth.*

### 1. Editorial Zamboanga Landing Page — Above the Fold

- **Route / Trigger:** `/`
- **Role Context:** `guest`
- **What it does:** Zero-install public showcase featuring authentic Zamboanga photography, regional metrics, and instant entry CTAs.
- **UX Reference Note:** Auto-redirects signed-in Merchants, Guides, and Admins directly into their operational workspace.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pub-landing__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pub-landing__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/pub-landing__android.jpg) |

### 2. Editorial Landing Page — Feature Pillars & Heritage Showcase

- **Route / Trigger:** `/ (Scrolled)`
- **Role Context:** `guest`
- **What it does:** Lower editorial showcase highlighting 4-tier Halal trust, offline Qibla, cashless packages, and MSME onboarding.
- **UX Reference Note:** Balanced whitespace and photo-first card rhythm on desktop.

![Desktop (1440×900)](./ui-ux-atlas/shots/pub-landing-scroll__desktop.jpg)

### 3. Home Hub — 6-Tile Quick Grid, Province Switcher & Curated Shelves

- **Route / Trigger:** `/explore`
- **Role Context:** `guest`
- **What it does:** GCash/Grab-style PWA start_url Home Hub with Province switcher, 1-tap Open Now toggle, 6-tile quick-category grid, 4 horizontal snap-scroll shelves, and mid-feed AI Concierge banner.
- **UX Reference Note:** Cuts scrolling friction for returning tourists while staying 100% offline-capable from the cached regional bundle.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pub-explore__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pub-explore__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/pub-explore__android.jpg) |

### 4. Home Hub (Signed-In Tourist) — Floating Active QR Pass Strip

- **Route / Trigger:** `/explore (Confirmed Booking)`
- **Role Context:** `tourist`
- **What it does:** Surfaces a high-contrast Confirmed QR Pass strip right above the 6-tile grid when the tourist has an upcoming paid voucher (PKG-2026-8849).
- **UX Reference Note:** Mirrors Grab/airline trip strips so active vouchers are 1 tap away.

![Phone iOS (390×844)](./ui-ux-atlas/shots/pub-explore-active-pass__ios.jpg)

### 5. Dedicated Category View — Mosques & Prayer Spaces

- **Route / Trigger:** `/explore?category=mosques`
- **Role Context:** `guest`
- **What it does:** Focused vertical directory with ← Home return button, live next prayer time subtitle, and mosque-specific filter chips (Nearest, Wudu & Female Hall, Air-Cooled).
- **UX Reference Note:** URL-param driven so browser Back, deep links, and offline navigation work cleanly.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pub-explore-mosques__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pub-explore-mosques__ios.jpg) |

### 6. Discovery — Live Search Filter ("satti")

- **Route / Trigger:** `/explore (Search)`
- **Role Context:** `guest`
- **What it does:** Instant client-side filtering across cuisine, name, address, and province with live proximity distances.
- **UX Reference Note:** Shows clear result counts and one-tap Reset Filters when empty.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pub-explore-filtered__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pub-explore-filtered__ios.jpg) |

### 7. Interactive Full-Viewport Mapbox Explorer

- **Route / Trigger:** `/map`
- **Role Context:** `guest`
- **What it does:** Full-viewport geospatial directory with category pills, Halal color-coded markers, and quick-inspect detail card.
- **UX Reference Note:** Gracefully renders map pins with `mapbox-gl.css` loaded and safe-area controls.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pub-map__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pub-map__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/pub-map__android.jpg) |

### 8. Sign In — Split-Screen Auth + Google OAuth 2.0 PKCE

- **Route / Trigger:** `/login`
- **Role Context:** `guest`
- **What it does:** PaddleBook Pattern A authentication: pinned Zamboanga visual showcase on Desktop, clean mobile canvas with Continue with Google.
- **UX Reference Note:** Displays explicit iOS Standalone OAuth notice when launched from Home Screen.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pub-login__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pub-login__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/pub-login__android.jpg) |

### 9. Create Account — Tourist or Merchant Registration Tab

- **Route / Trigger:** `/login (Register Tab)`
- **Role Context:** `guest`
- **What it does:** Self-service registration allowing travelers or MSME merchants to join with email/password or Google OAuth.
- **UX Reference Note:** Enforces minimum 8-character password and 16px mobile inputs to prevent iOS zoom.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pub-register__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pub-register__ios.jpg) |

## Ch 3 · Place Detail, Qibla Compass, AI Concierge & Saved Pack

*Photo-first POI pages with Menu & Supplier Traceability, Interfaith Shrines, Dynamic MWL Prayers + Qibla Compass, Grounded AI Concierge, and Offline Bundle.*

### 1. Place Detail — Baitul Maal Halal Bistro (Menu, Suppliers & Thumb Dock)

- **Route / Trigger:** `/places/poi-bay-tal-mal`
- **Role Context:** `guest`
- **What it does:** Photo-first venue detail displaying NCMF verification, wudu amenities, live merchant dishes, Halal meat supplier traceability, and sticky mobile CTA dock.
- **UX Reference Note:** Sticky bottom dock replaces mobile nav tabs so Directions, Call, Save, and Share sit right in the thumb zone.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/place-halal-bistro__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/place-halal-bistro__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/place-halal-bistro__android.jpg) |

### 2. Place Detail — Fort Pilar Marian Shrine (Interfaith Heritage)

- **Route / Trigger:** `/places/poi-fort-pilar-shrine`
- **Role Context:** `guest`
- **What it does:** Dedicated Catholic heritage shrine listing with daily Mass schedules, candle devotion details, and DOT-IX tour cross-links.
- **UX Reference Note:** Honors Zamboanga City's inclusive Muslim-Christian multicultural identity.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/place-fort-pilar__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/place-fort-pilar__ios.jpg) |

### 3. Qibla Compass & Dynamic MWL Astronomical Prayer Schedule

- **Route / Trigger:** `/qibla`
- **Role Context:** `guest`
- **What it does:** Offline-capable solar-declination prayer times, Umm al-Qura Hijri calendar, interactive SVG Qibla dial (291.5° WNW), and nearest mosques.
- **UX Reference Note:** Includes iOS 13+ "Enable Live Sensor Compass" permission gesture and Android absolute-heading stabilization.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/tourist-qibla__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/tourist-qibla__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/tourist-qibla__android.jpg) |

### 4. VintaGo AI Concierge — Prayer-Aligned Halal Trail Result

- **Route / Trigger:** `/concierge`
- **Role Context:** `guest`
- **What it does:** Grounded AI travel planner generating clickable verified POI stop cards and DOT-IX package recommendations.
- **UX Reference Note:** Every stop validates against the PostgreSQL POI catalog and degrades cleanly to offline cached planning.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/tourist-concierge-halal__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/tourist-concierge-halal__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/tourist-concierge-halal__android.jpg) |

### 5. VintaGo AI Concierge — Christian Pilgrim Persona

- **Route / Trigger:** `/concierge (Christian Pilgrim)`
- **Role Context:** `guest`
- **What it does:** Switching traveler persona tailors prompts, Mass schedules, and shrine picks (Fort Pilar Shrine & Metropolitan Cathedral).
- **UX Reference Note:** One-tap persona switcher persists in user preferences.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/tourist-concierge-pilgrim__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/tourist-concierge-pilgrim__ios.jpg) |

### 6. Saved Places, 1-Tap Offline Pack & Coast Guard Hotlines

- **Route / Trigger:** `/saved`
- **Role Context:** `guest`
- **What it does:** Personal shortlist paired with 1-tap offline bundle synchronization and cached DOT-IX / Coast Guard emergency contacts.
- **UX Reference Note:** Ready for island trips across Sta. Cruz Island, Basilan, Sulu, and Tawi-Tawi.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/tourist-saved__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/tourist-saved__ios.jpg) |

## Ch 4 · Tour Packages, Treasury Checkout & Offline QR Vouchers

*Official DOT-IX Packages A/B/C, ₱0-surcharge GCash/Maya/LandBank SOA manual verification, Offline QR Pass Wallet, White-Plate QR Modal, and Traveler Profile.*

### 1. Official Tour Packages Catalog, Comparison Matrix & DOT-IX Guides

- **Route / Trigger:** `/packages`
- **Role Context:** `guest`
- **What it does:** Side-by-side Package A/B/C catalog with PHP/MYR/USD pricing, prayer-aligned badges, and accredited guide roster.
- **UX Reference Note:** Highlights ₱0 platform surcharge on manual GCash, Maya, and LandBank SOA settlements.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pkg-catalog__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pkg-catalog__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/pkg-catalog__android.jpg) |

### 2. Package A Detail, Prayer Timeline & Treasury Manual Checkout

- **Route / Trigger:** `/packages/package_a`
- **Role Context:** `guest`
- **What it does:** Full itinerary timeline, official Zamboanga Tourism Treasury GCash/Maya/LandBank details, and receipt upload with live progress bar.
- **UX Reference Note:** Non-spoofable server pricing; active v1 channels strictly exclude card.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/pkg-detail-checkout__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/pkg-detail-checkout__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/pkg-detail-checkout__android.jpg) |

### 3. My Digital Tour Vouchers Wallet & Guest Link Recovery

- **Route / Trigger:** `/passes`
- **Role Context:** `tourist`
- **What it does:** Offline-persisted confirmed and pending vouchers synced to the signed-in tourist account plus email magic-link recovery.
- **UX Reference Note:** Purges user & guest vouchers immediately on sign-out for shared-device safety.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/passes-wallet__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/passes-wallet__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/passes-wallet__android.jpg) |

### 4. Official Digital Boarding Pass (PKG-2026-8849)

- **Route / Trigger:** `/passes/PKG-2026-8849`
- **Role Context:** `tourist`
- **What it does:** HMAC-SHA256 verified QR voucher with assembly time, assigned DOT-IX guide contact, financial breakdown, and zero on-site cash notice.
- **UX Reference Note:** Accessible by owner session or reusable guest magic-link capability token.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/passes-detail__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/passes-detail__ios.jpg) |

### 5. Enlarged White-Plate QR Modal (Dark Mode Verified)

- **Route / Trigger:** `/passes/PKG-2026-8849 → Enlarge QR`
- **Role Context:** `tourist`
- **What it does:** Full-contrast white QR scanning plate rendered cleanly even when Dark Mode is enabled, with px-10 close-button clearance.
- **UX Reference Note:** Works 100% offline at remote piers and assembly points.

| Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: |
| ![Phone iOS (390×844)](./ui-ux-atlas/shots/passes-qr-modal__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/passes-qr-modal__android.jpg) |

### 6. Traveler Profile & BIMP-EAGA Preferences

- **Route / Trigger:** `/profile`
- **Role Context:** `tourist`
- **What it does:** Account editor for full name, phone, nationality, persona, language (EN/MY/AR), currency (PHP/MYR/USD), and theme.
- **UX Reference Note:** Hydrates async user profile fields cleanly on direct navigation.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/tourist-profile__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/tourist-profile__ios.jpg) |

## Ch 5 · MSME Halal Self-Declaration & Merchant Partner Hub

*Guest-accessible MSME onboarding, single-use claim token flow, and 1:many Merchant Hub with Live Open / Jumu'ah Break toggles, Menu & Supplier CRUD.*

### 1. Public MSME Halal Self-Declaration Form (Zero Login)

- **Route / Trigger:** `/msme/register`
- **Role Context:** `guest`
- **What it does:** Frictionless digital declaration capturing province, target Halal tier, meat supplier, pork/alcohol-free attestation, and storefront photo.
- **UX Reference Note:** Enables neighborhood Zamboanga Satti and Tiula Itum eateries to apply in under 3 minutes.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/msme-register__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/msme-register__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/msme-register__android.jpg) |

### 2. Approved MSME Single-Use Claim Token Portal

- **Route / Trigger:** `/msme/claim`
- **Role Context:** `tourist`
- **What it does:** Secure claim screen linking an approved guest MSME POI to the owner's account and upgrading them to Merchant role atomically.
- **UX Reference Note:** Race-safe single-use token prevents replay or takeover.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/msme-claim__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/msme-claim__ios.jpg) |

### 3. Merchant Hub — Live Open / Jumu'ah Friday Break Controls

- **Route / Trigger:** `/merchant`
- **Role Context:** `merchant`
- **What it does:** 1:many establishment cockpit for Baitul Maal Native Halal Bistro with one-tap Open/Closed and Jumu'ah Prayer Break toggles.
- **UX Reference Note:** Status updates publish immediately to tourist discovery and place detail screens.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/merchant-overview__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/merchant-overview__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/merchant-overview__android.jpg) |

### 4. Merchant Hub — Signature Menu CRUD, Availability & Inline Delete

- **Route / Trigger:** `/merchant (Menu Tab)`
- **Role Context:** `merchant`
- **What it does:** Manage dishes, prices, Available/Sold-Out status, and two-step InlineConfirmDelete without accidental removals.
- **UX Reference Note:** Menu changes sync straight to the public POI detail page.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/merchant-menu__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/merchant-menu__ios.jpg) |

### 5. Merchant Hub — Halal Supplier Traceability Log

- **Route / Trigger:** `/merchant (Halal Suppliers Tab)`
- **Role Context:** `merchant`
- **What it does:** Disclose NCMF/NMIS-certified beef and poultry suppliers for transparent Muslim traveler trust.
- **UX Reference Note:** Displayed publicly in the Place Detail traceability audit block.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/merchant-suppliers__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/merchant-suppliers__ios.jpg) |

## Ch 6 · Accredited DOT-IX Tour Guide Field Cockpit

*Assigned passenger manifest, live checked-in headcount progress bar, and HMAC QR Camera Scanner with iOS Safari photo-decode & manual ref fallbacks.*

### 1. DOT-IX Tour Guide Cockpit — Manifest & HMAC QR Scanner

- **Route / Trigger:** `/guide`
- **Role Context:** `guide`
- **What it does:** Accredited guide manifest with live checked-in pax progress bar, live camera jsQR scanner, iOS Safari photo-capture fallback, and manual ref check-in.
- **UX Reference Note:** Enforces cryptographic HMAC-SHA256 verification and strict assigned-guide booking scoping.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/guide-cockpit__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/guide-cockpit__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/guide-cockpit__android.jpg) |

## Ch 7 · LGU / DOT-IX / NCMF Admin Governance Command Center

*Executive KPIs + Recharts breakdown, Statutory RA 9593 Promotion Gate, MSME Approval Queue, Manual Treasury Proof Verification, Settings, and Audit Logs.*

### 1. Admin Overview — Regional KPIs, Recharts Tier Breakdown & Exports

- **Route / Trigger:** `/admin`
- **Role Context:** `admin`
- **What it does:** Executive Zamboanga City Tourism & NCMF governance dashboard with live KPI cards, Halal tier chart, and CSV/JSON registry export.
- **UX Reference Note:** CSV exports neutralize spreadsheet formula injection cleanly.

| Desktop (1440×900) | Phone iOS (390×844) | Phone Android (360×800) |
| :---: | :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/admin-overview__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/admin-overview__ios.jpg) | ![Phone Android (360×800)](./ui-ux-atlas/shots/admin-overview__android.jpg) |

### 2. Admin POIs & Statutory RA 9593 Promotion Gate

- **Route / Trigger:** `/admin (POIs & RA 9593)`
- **Role Context:** `admin`
- **What it does:** Full active/inactive registry with inline RA 9593 promotion modal requiring DOT Accreditation or Mayor's Permit before featuring any POI.
- **UX Reference Note:** Programmatic HTTP 422 gate blocks non-compliant promotion attempts.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/admin-ra9593__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/admin-ra9593__ios.jpg) |

### 3. Admin MSME Halal Approval Queue

- **Route / Trigger:** `/admin (MSME Queue)`
- **Role Context:** `admin`
- **What it does:** Review incoming MSME Halal self-declarations; one-click approval auto-publishes a verified POI, issues a cert, and reveals a one-time claim token.
- **UX Reference Note:** Rejecting a previously approved app automatically deactivates its POI and revokes the claim token.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/admin-msme__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/admin-msme__ios.jpg) |

### 4. Admin Bookings & Manual Treasury Payment Verification

- **Route / Trigger:** `/admin (Bookings Tab)`
- **Role Context:** `admin`
- **What it does:** Inspect private GCash/Maya/LandBank receipt images (JWT+RBAC gated) and approve payment to issue signed QR vouchers.
- **UX Reference Note:** Guards against rejecting already-paid bookings.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/admin-bookings__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/admin-bookings__ios.jpg) |

### 5. Admin Treasury Receiving Accounts & QR Ph Upload

- **Route / Trigger:** `/admin (Treasury Tab)`
- **Role Context:** `admin`
- **What it does:** Live configuration of official GCash, Maya, LandBank SOA details, hotline, and QR Ph image shown on tourist checkout pages.
- **UX Reference Note:** Stored in the PlatformSetting singleton with immediate propagation.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/admin-treasury__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/admin-treasury__ios.jpg) |

### 6. Admin Governance Audit Log

- **Route / Trigger:** `/admin (Audit Log Tab)`
- **Role Context:** `admin`
- **What it does:** Chronological accountability ledger of POI creation, RA 9593 promotions, MSME approvals, Treasury verifications, and Guide QR check-ins.
- **UX Reference Note:** Supports LGU and DOT Region IX institutional compliance reviews.

| Desktop (1440×900) | Phone iOS (390×844) |
| :---: | :---: |
| ![Desktop (1440×900)](./ui-ux-atlas/shots/admin-audit__desktop.jpg) | ![Phone iOS (390×844)](./ui-ux-atlas/shots/admin-audit__ios.jpg) |
