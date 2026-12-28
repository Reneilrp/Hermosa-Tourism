#!/usr/bin/env node
/**
 * VintaGo (Hermosa Tourism System) — Multi-Device Visual UI & UX Atlas Generator
 *
 * Captures live Desktop (1440x900), iOS iPhone (390x844), and Android (360x800) screenshots
 * across all 7 product chapters & 4 role workspaces, then compiles:
 *   - docs/ui-ux-atlas/shots/*.jpg
 *   - docs/ui-ux-atlas/atlas_manifest.json
 *   - docs/ui-ux-atlas/atlas.html
 *   - docs/VintaGo_Complete_UI_UX_Atlas.md
 *   - docs/VintaGo_Complete_UI_UX_Atlas.pdf
 *
 * Usage: pnpm docs:capture
 */

import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DOCS_DIR = path.join(ROOT, 'docs');
const ATLAS_DIR = path.join(DOCS_DIR, 'ui-ux-atlas');
const SHOTS_DIR = path.join(ATLAS_DIR, 'shots');

const API_URL = process.env.VINTAGO_CAPTURE_API_URL || 'http://localhost:4000';
const WEB_URL = process.env.VINTAGO_CAPTURE_WEB_URL || 'http://localhost:3000';

const DEVICES = {
  desktop: {
    key: 'desktop',
    label: 'Desktop (1440×900)',
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 1,
    isMobile: false,
    hasTouch: false,
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
  ios: {
    key: 'ios',
    label: 'Phone iOS (390×844)',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1',
  },
  android: {
    key: 'android',
    label: 'Phone Android (360×800)',
    viewport: { width: 360, height: 800 },
    deviceScaleFactor: 2,
    isMobile: true,
    hasTouch: true,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  },
};

function findChromiumExecutable() {
  if (process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH) {
    return process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH;
  }
  const cacheDir = path.join(os.homedir(), '.cache', 'ms-playwright');
  if (fs.existsSync(cacheDir)) {
    const dirs = fs.readdirSync(cacheDir).filter((d) => d.startsWith('chromium-')).sort().reverse();
    for (const d of dirs) {
      const candidate = path.join(cacheDir, d, 'chrome-linux64', 'chrome');
      if (fs.existsSync(candidate)) return candidate;
      const alt = path.join(cacheDir, d, 'chrome-linux', 'chrome');
      if (fs.existsSync(alt)) return alt;
    }
  }
  return undefined;
}

function loadDotEnv() {
  const envPath = path.join(ROOT, '.env');
  const env = { ...process.env };
  if (fs.existsSync(envPath)) {
    for (const line of fs.readFileSync(envPath, 'utf-8').split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/);
      if (!m) continue;
      let val = m[2].trim();
      if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
        val = val.slice(1, -1);
      }
      if (!env[m[1]]) env[m[1]] = val;
    }
  }
  return env;
}

async function isReachable(url) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

async function waitForUrl(url, label, timeoutMs = 30000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await isReachable(url)) return;
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error(`Timed out waiting for ${label} at ${url}`);
}

async function ensureServersRunning() {
  const env = loadDotEnv();
  const children = [];

  if (!(await isReachable(`${API_URL}/api/v1/health`))) {
    console.log('Starting VintaGo Fastify API (:4000)...');
    const api = spawn('node', [path.join(ROOT, 'apps/api/dist/index.js')], {
      cwd: ROOT,
      env,
      stdio: 'ignore',
    });
    children.push(api);
    await waitForUrl(`${API_URL}/api/v1/health`, 'API');
  }

  if (!(await isReachable(`${WEB_URL}/explore`))) {
    console.log('Starting VintaGo Next.js PWA (:3000)...');
    const web = spawn('pnpm', ['--filter', '@vintago/web', 'exec', 'next', 'start', '-p', '3000'], {
      cwd: ROOT,
      env,
      stdio: 'ignore',
    });
    children.push(web);
    await waitForUrl(`${WEB_URL}/explore`, 'Web PWA');
  }

  return () => {
    for (const c of children) {
      try {
        c.kill('SIGTERM');
      } catch {}
    }
  };
}

async function loginRole(email, password) {
  const res = await fetch(`${API_URL}/api/v1/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    throw new Error(`Failed to login ${email}: HTTP ${res.status}`);
  }
  const json = await res.json();
  return json.data; // { token, user }
}

async function settlePage(page, extraMs = 550) {
  await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready.catch(() => {});
    }
    await Promise.all(
      Array.from(document.images).map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.addEventListener('load', resolve, { once: true });
              img.addEventListener('error', resolve, { once: true });
              setTimeout(resolve, 2500);
            })
      )
    );
  });
  await page.waitForTimeout(extraMs);
}

function getCommitShort() {
  try {
    return execSync('git rev-parse --short HEAD', { cwd: ROOT, encoding: 'utf-8' }).trim();
  } catch {
    return 'local';
  }
}

function escapeHtml(s) {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const CHAPTERS = [
  {
    id: 'ch1',
    title: 'Ch 1 · Global Shell, Overlays, Dark Mode & Arabic RTL',
    subtitle: 'Cross-device AppShell navigation, ⌘K Command Palette, Mobile More drawer, Undo Toast, Dark Mode, iOS Install Sheet, and Arabic RTL.',
  },
  {
    id: 'ch2',
    title: 'Ch 2 · Landing, Auth & Public Discovery',
    subtitle: 'Zero-install Editorial Showcase, Tourist Discovery Grid, 4-tier Halal filters, Mapbox GL Explorer, and Split-Screen Email + Google OAuth.',
  },
  {
    id: 'ch3',
    title: 'Ch 3 · Place Detail, Qibla Compass, AI Concierge & Saved Pack',
    subtitle: 'Photo-first POI pages with Menu & Supplier Traceability, Interfaith Shrines, Dynamic MWL Prayers + Qibla Compass, Grounded AI Concierge, and Offline Bundle.',
  },
  {
    id: 'ch4',
    title: 'Ch 4 · Tour Packages, Treasury Checkout & Offline QR Vouchers',
    subtitle: 'Official DOT-IX Packages A/B/C, ₱0-surcharge GCash/Maya/LandBank SOA manual verification, Offline QR Pass Wallet, White-Plate QR Modal, and Traveler Profile.',
  },
  {
    id: 'ch5',
    title: 'Ch 5 · MSME Halal Self-Declaration & Merchant Partner Hub',
    subtitle: 'Guest-accessible MSME onboarding, single-use claim token flow, and 1:many Merchant Hub with Live Open / Jumu\'ah Break toggles, Menu & Supplier CRUD.',
  },
  {
    id: 'ch6',
    title: 'Ch 6 · Accredited DOT-IX Tour Guide Field Cockpit',
    subtitle: 'Assigned passenger manifest, live checked-in headcount progress bar, and HMAC QR Camera Scanner with iOS Safari photo-decode & manual ref fallbacks.',
  },
  {
    id: 'ch7',
    title: 'Ch 7 · LGU / DOT-IX / NCMF Admin Governance Command Center',
    subtitle: 'Executive KPIs + Recharts breakdown, Statutory RA 9593 Promotion Gate, MSME Approval Queue, Manual Treasury Proof Verification, Settings, and Audit Logs.',
  },
];

const VIEWS = [
  // CH 1: Global Shell & Overlays
  {
    id: 'global-cmdk',
    chapter: 'ch1',
    kind: 'minor',
    title: 'Command Palette (⌘K / Ctrl+K) — Live Search & Quick Jump',
    route: '/explore (⌘K)',
    what: 'Global search & quick-jump palette filtering all 29 verified Region IX & BARMM POIs and portal shortcuts.',
    uxNote: 'Supports keyboard ↑/↓/Enter navigation on Desktop and one-tap search trigger in the Mobile capsule header.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/explore',
    action: async (page, dev) => {
      if (dev === 'desktop') {
        await page.getByLabel('Open quick search').click();
      } else {
        await page.getByLabel('Search places').click();
      }
      await page.waitForTimeout(300);
      await page.locator('input[placeholder*="Search"]').last().fill('satti');
      await page.waitForTimeout(300);
    },
  },
  {
    id: 'global-mobile-more',
    chapter: 'ch1',
    kind: 'minor',
    title: 'Mobile "More" Bottom Sheet Drawer & BIMP-EAGA Controls',
    route: 'Mobile Dock → More',
    what: 'Thumb-zone bottom sheet housing Qibla, My Vouchers, Saved, MSME Registration, EN/MY/AR language switcher, PHP/MYR/USD currency, and Dark Mode.',
    uxNote: 'Keeps the floating bottom dock focused on the top 5 high-frequency tourist destinations with ≥48px touch targets.',
    role: 'guest',
    devices: ['ios', 'android'],
    url: '/explore',
    action: async (page) => {
      await page.getByLabel('More menu').click();
      await page.waitForTimeout(350);
    },
  },
  {
    id: 'global-toast-undo',
    chapter: 'ch1',
    kind: 'minor',
    title: 'Optimistic Favorite Toast + Gold Undo Pill (Clears Glassy Dock)',
    route: '/explore (Heart Tap)',
    what: 'Instant optimistic save feedback with one-tap Undo pill rendered cleanly above the floating mobile dock.',
    uxNote: 'Toast z-[45] stays above the bottom dock without ever covering z-50 modals or bottom sheets.',
    role: 'guest',
    devices: ['ios'],
    url: '/explore',
    action: async (page) => {
      await page.locator('button[aria-label^="Save "]').first().click();
      await page.waitForTimeout(300);
    },
  },
  {
    id: 'global-install-sheet',
    chapter: 'ch1',
    kind: 'minor',
    title: 'PWA Install Sheet (iOS Safari Add-to-Home-Screen Guide)',
    route: 'Mobile Header → Install',
    what: 'Platform-aware install prompt showing step-by-step Safari Share → Add to Home Screen instructions on iPhone.',
    uxNote: 'Zero App Store friction while giving tourists an offline-capable Home Screen icon.',
    role: 'guest',
    devices: ['ios'],
    url: '/explore',
    action: async (page) => {
      const btn = page.getByLabel('Install app');
      if (await btn.isVisible()) {
        await btn.click();
        await page.waitForTimeout(300);
      }
    },
  },
  {
    id: 'global-dark-explore',
    chapter: 'ch1',
    kind: 'major',
    title: 'Dark Mode — Tourist Discovery (#150F1E Midnight Canvas)',
    route: '/explore (Dark Theme)',
    what: 'Deep heritage indigo dark mode preserving WCAG AA contrast across Halal badges, ratings, and cards.',
    uxNote: 'High-contrast crimson/gold accents stay legible in low-light evening dining & mosque visits.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/explore',
    prefs: { theme: 'dark' },
  },
  {
    id: 'global-arabic-rtl',
    chapter: 'ch1',
    kind: 'major',
    title: 'Arabic RTL Localization (العربية · dir="rtl")',
    route: '/explore (Locale: ar)',
    what: 'Full right-to-left Arabic interface tailored for Middle Eastern and Muslim international travelers.',
    uxNote: 'Switches document dir="rtl" and lang="ar" live without reload.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/explore',
    prefs: { locale: 'ar' },
  },

  // CH 2: Landing, Auth & Public Discovery
  {
    id: 'pub-landing',
    chapter: 'ch2',
    kind: 'major',
    title: 'Editorial Zamboanga Landing Page — Above the Fold',
    route: '/',
    what: 'Zero-install public showcase featuring authentic Zamboanga photography, regional metrics, and instant entry CTAs.',
    uxNote: 'Auto-redirects signed-in Merchants, Guides, and Admins directly into their operational workspace.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/',
  },
  {
    id: 'pub-landing-scroll',
    chapter: 'ch2',
    kind: 'minor',
    title: 'Editorial Landing Page — Feature Pillars & Heritage Showcase',
    route: '/ (Scrolled)',
    what: 'Lower editorial showcase highlighting 4-tier Halal trust, offline Qibla, cashless packages, and MSME onboarding.',
    uxNote: 'Balanced whitespace and photo-first card rhythm on desktop.',
    role: 'guest',
    devices: ['desktop'],
    url: '/',
    action: async (page) => {
      await page.evaluate(() => window.scrollTo(0, 760));
      await page.waitForTimeout(350);
    },
  },
  {
    id: 'pub-explore',
    chapter: 'ch2',
    kind: 'major',
    title: 'Home Hub — 6-Tile Quick Grid, Province Switcher & Curated Shelves',
    route: '/explore',
    what: 'GCash/Grab-style PWA start_url Home Hub with Province switcher, 1-tap Open Now toggle, 6-tile quick-category grid, 4 horizontal snap-scroll shelves, and mid-feed AI Concierge banner.',
    uxNote: 'Cuts scrolling friction for returning tourists while staying 100% offline-capable from the cached regional bundle.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/explore',
  },
  {
    id: 'pub-explore-active-pass',
    chapter: 'ch2',
    kind: 'minor',
    title: 'Home Hub (Signed-In Tourist) — Floating Active QR Pass Strip',
    route: '/explore (Confirmed Booking)',
    what: 'Surfaces a high-contrast Confirmed QR Pass strip right above the 6-tile grid when the tourist has an upcoming paid voucher (PKG-2026-8849).',
    uxNote: 'Mirrors Grab/airline trip strips so active vouchers are 1 tap away.',
    role: 'tourist',
    devices: ['ios'],
    url: '/explore',
  },
  {
    id: 'pub-explore-mosques',
    chapter: 'ch2',
    kind: 'minor',
    title: 'Dedicated Category View — Mosques & Prayer Spaces',
    route: '/explore?category=mosques',
    what: 'Focused vertical directory with ← Home return button, live next prayer time subtitle, and mosque-specific filter chips (Nearest, Wudu & Female Hall, Air-Cooled).',
    uxNote: 'URL-param driven so browser Back, deep links, and offline navigation work cleanly.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/explore?category=mosques',
  },
  {
    id: 'pub-explore-filtered',
    chapter: 'ch2',
    kind: 'minor',
    title: 'Discovery — Live Search Filter ("satti")',
    route: '/explore (Search)',
    what: 'Instant client-side filtering across cuisine, name, address, and province with live proximity distances.',
    uxNote: 'Shows clear result counts and one-tap Reset Filters when empty.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/explore',
    action: async (page) => {
      await page.locator('input[type="search"]').fill('satti');
      await page.waitForTimeout(300);
    },
  },
  {
    id: 'pub-map',
    chapter: 'ch2',
    kind: 'major',
    title: 'Interactive Full-Viewport Mapbox Explorer',
    route: '/map',
    what: 'Full-viewport geospatial directory with category pills, Halal color-coded markers, and quick-inspect detail card.',
    uxNote: 'Gracefully renders map pins with `mapbox-gl.css` loaded and safe-area controls.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/map',
    extraWait: 4500,
  },
  {
    id: 'pub-login',
    chapter: 'ch2',
    kind: 'major',
    title: 'Sign In — Split-Screen Auth + Google OAuth 2.0 PKCE',
    route: '/login',
    what: 'PaddleBook Pattern A authentication: pinned Zamboanga visual showcase on Desktop, clean mobile canvas with Continue with Google.',
    uxNote: 'Displays explicit iOS Standalone OAuth notice when launched from Home Screen.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/login',
  },
  {
    id: 'pub-register',
    chapter: 'ch2',
    kind: 'minor',
    title: 'Create Account — Tourist or Merchant Registration Tab',
    route: '/login (Register Tab)',
    what: 'Self-service registration allowing travelers or MSME merchants to join with email/password or Google OAuth.',
    uxNote: 'Enforces minimum 8-character password and 16px mobile inputs to prevent iOS zoom.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/login',
    action: async (page) => {
      await page.getByRole('button', { name: /Create one/i }).first().click();
      await page.waitForTimeout(250);
    },
  },

  // CH 3: Place Detail, Qibla, AI Concierge, Saved
  {
    id: 'place-halal-bistro',
    chapter: 'ch3',
    kind: 'major',
    title: 'Place Detail — Baitul Maal Halal Bistro (Menu, Suppliers & Thumb Dock)',
    route: '/places/poi-bay-tal-mal',
    what: 'Photo-first venue detail displaying NCMF verification, wudu amenities, live merchant dishes, Halal meat supplier traceability, and sticky mobile CTA dock.',
    uxNote: 'Sticky bottom dock replaces mobile nav tabs so Directions, Call, Save, and Share sit right in the thumb zone.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/places/poi-bay-tal-mal',
  },
  {
    id: 'place-fort-pilar',
    chapter: 'ch3',
    kind: 'major',
    title: 'Place Detail — Fort Pilar Marian Shrine (Interfaith Heritage)',
    route: '/places/poi-fort-pilar-shrine',
    what: 'Dedicated Catholic heritage shrine listing with daily Mass schedules, candle devotion details, and DOT-IX tour cross-links.',
    uxNote: 'Honors Zamboanga City\'s inclusive Muslim-Christian multicultural identity.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/places/poi-fort-pilar-shrine',
  },
  {
    id: 'tourist-qibla',
    chapter: 'ch3',
    kind: 'major',
    title: 'Qibla Compass & Dynamic MWL Astronomical Prayer Schedule',
    route: '/qibla',
    what: 'Offline-capable solar-declination prayer times, Umm al-Qura Hijri calendar, interactive SVG Qibla dial (291.5° WNW), and nearest mosques.',
    uxNote: 'Includes iOS 13+ "Enable Live Sensor Compass" permission gesture and Android absolute-heading stabilization.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/qibla',
  },
  {
    id: 'tourist-concierge-halal',
    chapter: 'ch3',
    kind: 'major',
    title: 'VintaGo AI Concierge — Prayer-Aligned Halal Trail Result',
    route: '/concierge',
    what: 'Grounded AI travel planner generating clickable verified POI stop cards and DOT-IX package recommendations.',
    uxNote: 'Every stop validates against the PostgreSQL POI catalog and degrades cleanly to offline cached planning.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/concierge',
    action: async (page) => {
      await page.getByRole('button', { name: /Plan a 1-day prayer-aligned Halal/i }).click();
      await page.waitForTimeout(900);
    },
  },
  {
    id: 'tourist-concierge-pilgrim',
    chapter: 'ch3',
    kind: 'minor',
    title: 'VintaGo AI Concierge — Christian Pilgrim Persona',
    route: '/concierge (Christian Pilgrim)',
    what: 'Switching traveler persona tailors prompts, Mass schedules, and shrine picks (Fort Pilar Shrine & Metropolitan Cathedral).',
    uxNote: 'One-tap persona switcher persists in user preferences.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/concierge',
    action: async (page) => {
      await page.getByRole('button', { name: /Christian Pilgrim/i }).click();
      await page.waitForTimeout(200);
      await page.getByRole('button', { name: /Fort Pilar Marian Shrine/i }).click();
      await page.waitForTimeout(900);
    },
  },
  {
    id: 'tourist-saved',
    chapter: 'ch3',
    kind: 'major',
    title: 'Saved Places, 1-Tap Offline Pack & Coast Guard Hotlines',
    route: '/saved',
    what: 'Personal shortlist paired with 1-tap offline bundle synchronization and cached DOT-IX / Coast Guard emergency contacts.',
    uxNote: 'Ready for island trips across Sta. Cruz Island, Basilan, Sulu, and Tawi-Tawi.',
    role: 'guest',
    devices: ['desktop', 'ios'],
    url: '/saved',
  },

  // CH 4: Packages, Checkout & Offline QR Vouchers
  {
    id: 'pkg-catalog',
    chapter: 'ch4',
    kind: 'major',
    title: 'Official Tour Packages Catalog, Comparison Matrix & DOT-IX Guides',
    route: '/packages',
    what: 'Side-by-side Package A/B/C catalog with PHP/MYR/USD pricing, prayer-aligned badges, and accredited guide roster.',
    uxNote: 'Highlights ₱0 platform surcharge on manual GCash, Maya, and LandBank SOA settlements.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/packages',
  },
  {
    id: 'pkg-detail-checkout',
    chapter: 'ch4',
    kind: 'major',
    title: 'Package A Detail, Prayer Timeline & Treasury Manual Checkout',
    route: '/packages/package_a',
    what: 'Full itinerary timeline, official Zamboanga Tourism Treasury GCash/Maya/LandBank details, and receipt upload with live progress bar.',
    uxNote: 'Non-spoofable server pricing; active v1 channels strictly exclude card.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/packages/package_a',
  },
  {
    id: 'passes-wallet',
    chapter: 'ch4',
    kind: 'major',
    title: 'My Digital Tour Vouchers Wallet & Guest Link Recovery',
    route: '/passes',
    what: 'Offline-persisted confirmed and pending vouchers synced to the signed-in tourist account plus email magic-link recovery.',
    uxNote: 'Purges user & guest vouchers immediately on sign-out for shared-device safety.',
    role: 'tourist',
    devices: ['desktop', 'ios', 'android'],
    url: '/passes',
  },
  {
    id: 'passes-detail',
    chapter: 'ch4',
    kind: 'major',
    title: 'Official Digital Boarding Pass (PKG-2026-8849)',
    route: '/passes/PKG-2026-8849',
    what: 'HMAC-SHA256 verified QR voucher with assembly time, assigned DOT-IX guide contact, financial breakdown, and zero on-site cash notice.',
    uxNote: 'Accessible by owner session or reusable guest magic-link capability token.',
    role: 'tourist',
    devices: ['desktop', 'ios'],
    url: '/passes/PKG-2026-8849',
  },
  {
    id: 'passes-qr-modal',
    chapter: 'ch4',
    kind: 'minor',
    title: 'Enlarged White-Plate QR Modal (Dark Mode Verified)',
    route: '/passes/PKG-2026-8849 → Enlarge QR',
    what: 'Full-contrast white QR scanning plate rendered cleanly even when Dark Mode is enabled, with px-10 close-button clearance.',
    uxNote: 'Works 100% offline at remote piers and assembly points.',
    role: 'tourist',
    devices: ['ios', 'android'],
    url: '/passes/PKG-2026-8849',
    prefs: { theme: 'dark' },
    action: async (page) => {
      await page.getByRole('button', { name: /Enlarge QR Code/i }).click();
      await page.waitForTimeout(300);
    },
  },
  {
    id: 'tourist-profile',
    chapter: 'ch4',
    kind: 'minor',
    title: 'Traveler Profile & BIMP-EAGA Preferences',
    route: '/profile',
    what: 'Account editor for full name, phone, nationality, persona, language (EN/MY/AR), currency (PHP/MYR/USD), and theme.',
    uxNote: 'Hydrates async user profile fields cleanly on direct navigation.',
    role: 'tourist',
    devices: ['desktop', 'ios'],
    url: '/profile',
  },

  // CH 5: MSME Onboarding & Merchant Hub
  {
    id: 'msme-register',
    chapter: 'ch5',
    kind: 'major',
    title: 'Public MSME Halal Self-Declaration Form (Zero Login)',
    route: '/msme/register',
    what: 'Frictionless digital declaration capturing province, target Halal tier, meat supplier, pork/alcohol-free attestation, and storefront photo.',
    uxNote: 'Enables neighborhood Zamboanga Satti and Tiula Itum eateries to apply in under 3 minutes.',
    role: 'guest',
    devices: ['desktop', 'ios', 'android'],
    url: '/msme/register',
  },
  {
    id: 'msme-claim',
    chapter: 'ch5',
    kind: 'minor',
    title: 'Approved MSME Single-Use Claim Token Portal',
    route: '/msme/claim',
    what: 'Secure claim screen linking an approved guest MSME POI to the owner\'s account and upgrading them to Merchant role atomically.',
    uxNote: 'Race-safe single-use token prevents replay or takeover.',
    role: 'tourist',
    devices: ['desktop', 'ios'],
    url: '/msme/claim',
  },
  {
    id: 'merchant-overview',
    chapter: 'ch5',
    kind: 'major',
    title: 'Merchant Hub — Live Open / Jumu\'ah Friday Break Controls',
    route: '/merchant',
    what: '1:many establishment cockpit for Baitul Maal Native Halal Bistro with one-tap Open/Closed and Jumu\'ah Prayer Break toggles.',
    uxNote: 'Status updates publish immediately to tourist discovery and place detail screens.',
    role: 'merchant',
    devices: ['desktop', 'ios', 'android'],
    url: '/merchant',
  },
  {
    id: 'merchant-menu',
    chapter: 'ch5',
    kind: 'minor',
    title: 'Merchant Hub — Signature Menu CRUD, Availability & Inline Delete',
    route: '/merchant (Menu Tab)',
    what: 'Manage dishes, prices, Available/Sold-Out status, and two-step InlineConfirmDelete without accidental removals.',
    uxNote: 'Menu changes sync straight to the public POI detail page.',
    role: 'merchant',
    devices: ['desktop', 'ios'],
    url: '/merchant',
    action: async (page) => {
      await page.getByRole('button', { name: /^Menu /i }).click();
      await page.waitForTimeout(250);
    },
  },
  {
    id: 'merchant-suppliers',
    chapter: 'ch5',
    kind: 'minor',
    title: 'Merchant Hub — Halal Supplier Traceability Log',
    route: '/merchant (Halal Suppliers Tab)',
    what: 'Disclose NCMF/NMIS-certified beef and poultry suppliers for transparent Muslim traveler trust.',
    uxNote: 'Displayed publicly in the Place Detail traceability audit block.',
    role: 'merchant',
    devices: ['desktop', 'ios'],
    url: '/merchant',
    action: async (page) => {
      await page.getByRole('button', { name: /^Halal Suppliers/i }).click();
      await page.waitForTimeout(250);
    },
  },

  // CH 6: Tour Guide Cockpit
  {
    id: 'guide-cockpit',
    chapter: 'ch6',
    kind: 'major',
    title: 'DOT-IX Tour Guide Cockpit — Manifest & HMAC QR Scanner',
    route: '/guide',
    what: 'Accredited guide manifest with live checked-in pax progress bar, live camera jsQR scanner, iOS Safari photo-capture fallback, and manual ref check-in.',
    uxNote: 'Enforces cryptographic HMAC-SHA256 verification and strict assigned-guide booking scoping.',
    role: 'guide',
    devices: ['desktop', 'ios', 'android'],
    url: '/guide',
  },

  // CH 7: LGU / DOT / NCMF Admin Command Center
  {
    id: 'admin-overview',
    chapter: 'ch7',
    kind: 'major',
    title: 'Admin Overview — Regional KPIs, Recharts Tier Breakdown & Exports',
    route: '/admin',
    what: 'Executive Zamboanga City Tourism & NCMF governance dashboard with live KPI cards, Halal tier chart, and CSV/JSON registry export.',
    uxNote: 'CSV exports neutralize spreadsheet formula injection cleanly.',
    role: 'admin',
    devices: ['desktop', 'ios', 'android'],
    url: '/admin',
  },
  {
    id: 'admin-ra9593',
    chapter: 'ch7',
    kind: 'major',
    title: 'Admin POIs & Statutory RA 9593 Promotion Gate',
    route: '/admin (POIs & RA 9593)',
    what: 'Full active/inactive registry with inline RA 9593 promotion modal requiring DOT Accreditation or Mayor\'s Permit before featuring any POI.',
    uxNote: 'Programmatic HTTP 422 gate blocks non-compliant promotion attempts.',
    role: 'admin',
    devices: ['desktop', 'ios'],
    url: '/admin',
    action: async (page, dev) => {
      if (dev !== 'desktop') {
        await page.getByLabel('Open governance sections menu').click();
        await page.waitForTimeout(250);
      }
      await page.getByRole('button', { name: /^POIs & RA 9593/i }).click();
      await page.waitForTimeout(300);
      await page.getByRole('button', { name: /RA 9593 \/ Promote/i }).first().click();
      await page.waitForTimeout(250);
    },
  },
  {
    id: 'admin-msme',
    chapter: 'ch7',
    kind: 'major',
    title: 'Admin MSME Halal Approval Queue',
    route: '/admin (MSME Queue)',
    what: 'Review incoming MSME Halal self-declarations; one-click approval auto-publishes a verified POI, issues a cert, and reveals a one-time claim token.',
    uxNote: 'Rejecting a previously approved app automatically deactivates its POI and revokes the claim token.',
    role: 'admin',
    devices: ['desktop', 'ios'],
    url: '/admin',
    action: async (page, dev) => {
      if (dev !== 'desktop') {
        await page.getByLabel('Open governance sections menu').click();
        await page.waitForTimeout(250);
      }
      await page.getByRole('button', { name: /^MSME Queue/i }).click();
      await page.waitForTimeout(300);
    },
  },
  {
    id: 'admin-bookings',
    chapter: 'ch7',
    kind: 'major',
    title: 'Admin Bookings & Manual Treasury Payment Verification',
    route: '/admin (Bookings Tab)',
    what: 'Inspect private GCash/Maya/LandBank receipt images (JWT+RBAC gated) and approve payment to issue signed QR vouchers.',
    uxNote: 'Guards against rejecting already-paid bookings.',
    role: 'admin',
    devices: ['desktop', 'ios'],
    url: '/admin',
    action: async (page, dev) => {
      if (dev !== 'desktop') {
        await page.getByLabel('Open governance sections menu').click();
        await page.waitForTimeout(250);
      }
      await page.getByRole('button', { name: /^Bookings/i }).click();
      await page.waitForTimeout(300);
    },
  },
  {
    id: 'admin-treasury',
    chapter: 'ch7',
    kind: 'minor',
    title: 'Admin Treasury Receiving Accounts & QR Ph Upload',
    route: '/admin (Treasury Tab)',
    what: 'Live configuration of official GCash, Maya, LandBank SOA details, hotline, and QR Ph image shown on tourist checkout pages.',
    uxNote: 'Stored in the PlatformSetting singleton with immediate propagation.',
    role: 'admin',
    devices: ['desktop', 'ios'],
    url: '/admin',
    action: async (page, dev) => {
      if (dev !== 'desktop') {
        await page.getByLabel('Open governance sections menu').click();
        await page.waitForTimeout(250);
      }
      await page.getByRole('button', { name: /^Treasury/i }).click();
      await page.waitForTimeout(300);
    },
  },
  {
    id: 'admin-audit',
    chapter: 'ch7',
    kind: 'minor',
    title: 'Admin Governance Audit Log',
    route: '/admin (Audit Log Tab)',
    what: 'Chronological accountability ledger of POI creation, RA 9593 promotions, MSME approvals, Treasury verifications, and Guide QR check-ins.',
    uxNote: 'Supports LGU and DOT Region IX institutional compliance reviews.',
    role: 'admin',
    devices: ['desktop', 'ios'],
    url: '/admin',
    action: async (page, dev) => {
      if (dev !== 'desktop') {
        await page.getByLabel('Open governance sections menu').click();
        await page.waitForTimeout(250);
      }
      await page.getByRole('button', { name: /^Audit Log/i }).click();
      await page.waitForTimeout(300);
    },
  },
];

function buildMarkdown(manifest) {
  const lines = [];
  lines.push('# VintaGo (Hermosa Tourism System) — Complete Visual UI & UX Atlas');
  lines.push('');
  lines.push(`> **Generated:** ${manifest.generatedAt}  `);
  lines.push(`> **Branch / Commit:** \`${manifest.commit}\`  `);
  lines.push(`> **Coverage:** **${manifest.totalViews}** Major & Minor UI Views · **${manifest.totalShots}** Live Screenshots across Desktop (\`1440×900\`), Phone iOS (\`390×844\`), and Phone Android (\`360×800\`)  `);
  lines.push('> **Regenerate After Any UI Change:** Run `pnpm docs:capture`');
  lines.push('');
  lines.push('## Chapters');
  lines.push('');
  lines.push('| Chapter | UI Views | Scope |');
  lines.push('| :--- | :-: | :--- |');
  for (const ch of manifest.chapters) {
    const chViews = manifest.views.filter((v) => v.chapter === ch.id);
    const preview = chViews.slice(0, 4).map((v) => v.title.split('—')[0].trim()).join(', ');
    lines.push(`| **${ch.title}** | ${chViews.length} | ${preview}${chViews.length > 4 ? '…' : ''} |`);
  }
  lines.push('');

  for (const ch of manifest.chapters) {
    lines.push(`## ${ch.title}`);
    lines.push('');
    lines.push(`*${ch.subtitle}*`);
    lines.push('');
    const chViews = manifest.views.filter((v) => v.chapter === ch.id);
    chViews.forEach((v, idx) => {
      lines.push(`### ${idx + 1}. ${v.title}`);
      lines.push('');
      lines.push(`- **Route / Trigger:** \`${v.route}\``);
      lines.push(`- **Role Context:** \`${v.role}\``);
      lines.push(`- **What it does:** ${v.what}`);
      lines.push(`- **UX Reference Note:** ${v.uxNote}`);
      lines.push('');
      if (v.shots.length === 1) {
        const s = v.shots[0];
        lines.push(`![${s.label}](./ui-ux-atlas/shots/${s.file})`);
      } else {
        const headers = v.shots.map((s) => s.label).join(' | ');
        const aligns = v.shots.map(() => ':---:').join(' | ');
        const imgs = v.shots.map((s) => `![${s.label}](./ui-ux-atlas/shots/${s.file})`).join(' | ');
        lines.push(`| ${headers} |`);
        lines.push(`| ${aligns} |`);
        lines.push(`| ${imgs} |`);
      }
      lines.push('');
    });
  }
  return lines.join('\n');
}

function buildHtml(manifest) {
  const tocRows = manifest.chapters
    .map((ch) => {
      const chViews = manifest.views.filter((v) => v.chapter === ch.id);
      return `
      <tr>
        <td><strong>${escapeHtml(ch.title)}</strong></td>
        <td class="num-cell"><strong>${chViews.length}</strong></td>
        <td>${escapeHtml(chViews.map((v) => v.title).join(' · '))}</td>
      </tr>`;
    })
    .join('\n');

  const chapterSections = manifest.chapters
    .map((ch) => {
      const chViews = manifest.views.filter((v) => v.chapter === ch.id);
      const cards = chViews
        .map((v, idx) => {
          const gridClass =
            v.shots.length === 3
              ? 'shots-trio'
              : v.shots.length === 2
                ? v.shots[0].device === 'desktop'
                  ? 'shots-pair'
                  : 'shots-mobiles'
                : v.shots[0].device === 'desktop'
                  ? 'shots-single-desktop'
                  : 'shots-single-mobile';

          const shotsHtml = v.shots
            .map(
              (s) => `
              <div class="shot ${s.device === 'desktop' ? 'desktop-shot' : 'mobile-shot'}">
                <div class="shot-label">${escapeHtml(s.label)}</div>
                <img src="./shots/${escapeHtml(s.file)}" alt="${escapeHtml(v.title)} — ${escapeHtml(s.label)}" />
              </div>`
            )
            .join('');

          return `
          <div class="atlas-card">
            <div class="card-head">
              <div>
                <h3>${idx + 1}. ${escapeHtml(v.title)}</h3>
                <p class="route"><code>${escapeHtml(v.route)}</code> · Role: <code>${escapeHtml(v.role)}</code></p>
              </div>
              <span class="badge ${v.kind === 'major' ? 'badge-major' : 'badge-minor'}">${escapeHtml(v.kind)}</span>
            </div>
            <p class="desc">${escapeHtml(v.what)}</p>
            <p class="ux-note"><strong>UX Reference:</strong> ${escapeHtml(v.uxNote)}</p>
            <div class="${gridClass}">${shotsHtml}</div>
          </div>`;
        })
        .join('\n');

      return `
      <div class="page-break"></div>
      <div class="chapter-banner">
        <h2>${escapeHtml(ch.title)}</h2>
        <p>${escapeHtml(ch.subtitle)}</p>
      </div>
      ${cards}`;
    })
    .join('\n');

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>VintaGo Complete Visual UI &amp; UX Atlas</title>
<style>
  * { box-sizing: border-box; }
  body { font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0F172A; margin: 0; padding: 0; background: #F8F9FA; font-size: 10px; line-height: 1.42; }
  .cover { background: linear-gradient(135deg, #1E162B 0%, #2D223B 55%, #BE123C 100%); color: #fff; padding: 54px 42px 42px; border-radius: 0 0 24px 24px; margin-bottom: 18px; }
  .eyebrow { color: #FECB00; font-size: 10px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; margin: 0 0 8px; }
  .cover h1 { font-size: 31px; line-height: 1.08; margin: 0 0 10px; font-weight: 900; }
  .cover p { font-size: 12px; color: #F1F5F9; margin: 0 0 20px; max-width: 740px; }
  .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; }
  .kpi { background: rgba(255,255,255,0.1); border: 1px solid rgba(255,255,255,0.22); border-radius: 12px; padding: 11px; }
  .kpi .num { font-size: 21px; font-weight: 900; color: #FECB00; }
  .kpi .lbl { font-size: 9px; color: #F8FAFC; margin-top: 2px; }
  .wrap { padding: 0 22px 24px; }
  h2 { font-size: 17px; color: #0F172A; margin: 12px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 8.6px; margin-bottom: 14px; background: #fff; border-radius: 10px; overflow: hidden; }
  th, td { border: 1px solid #E2E8F0; padding: 6px 8px; text-align: left; vertical-align: top; }
  th { background: #1E162B; font-weight: 800; text-transform: uppercase; font-size: 7.8px; color: #FECB00; }
  .num-cell { text-align: center; white-space: nowrap; }
  .page-break { page-break-before: always; }
  .chapter-banner { background: linear-gradient(90deg, #1E162B 0%, #2D223B 100%); color: #fff; padding: 16px 20px; border-radius: 14px; margin: 8px 0 14px; }
  .chapter-banner h2 { color: #FECB00; margin: 0 0 3px; font-size: 18px; }
  .chapter-banner p { margin: 0; color: #E2E8F0; font-size: 9.8px; }
  .atlas-card { border: 1px solid #E2E8F0; border-radius: 14px; padding: 12px; margin-bottom: 14px; page-break-inside: avoid; background: #fff; box-shadow: 0 2px 10px rgba(15,23,42,0.05); }
  .card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
  .card-head h3 { margin: 0; font-size: 12.8px; color: #0F172A; }
  .route { margin: 2px 0 0; font-size: 8.6px; color: #475569; }
  .desc { margin: 5px 0 4px; color: #334155; font-size: 9.4px; }
  .ux-note { margin: 0 0 8px; color: #076846; font-size: 8.8px; background: #ECFDF5; border: 1px solid #A7F3D0; border-radius: 8px; padding: 4px 8px; }
  .badge { display: inline-block; padding: 3px 8px; border-radius: 999px; font-size: 7.6px; font-weight: 800; text-transform: uppercase; white-space: nowrap; }
  .badge-major { background: #FFF1F2; color: #BE123C; border: 1px solid #FECDD3; }
  .badge-minor { background: #FEF3C7; color: #92400E; }
  .shots-trio { display: grid; grid-template-columns: 2.1fr 0.95fr 0.95fr; gap: 8px; align-items: start; }
  .shots-pair { display: grid; grid-template-columns: 2.35fr 1fr; gap: 10px; align-items: start; }
  .shots-mobiles { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; max-width: 520px; align-items: start; }
  .shots-single-desktop { max-width: 820px; }
  .shots-single-mobile { max-width: 260px; }
  .shot { background: #fff; border: 1px solid #E2E8F0; border-radius: 8px; overflow: hidden; }
  .shot-label { background: #F1F5F9; padding: 3px 8px; font-size: 7.6px; font-weight: 800; color: #334155; border-bottom: 1px solid #E2E8F0; }
  .shot img { width: 100%; height: auto; display: block; max-height: 360px; object-fit: contain; background: #F8FAFC; }
  .desktop-shot img { object-fit: cover; object-position: top; }
  code { background: #F1F5F9; color: #BE123C; padding: 1px 4px; border-radius: 4px; font-size: 8.2px; font-weight: 700; }
</style>
</head>
<body>
  <div class="cover">
    <p class="eyebrow">VintaGo (Hermosa Tourism System) · Multi-Device Product Reference</p>
    <h1>VintaGo Visual UI &amp; UX Atlas</h1>
    <p>Every major feature, route, modal, drawer, dark mode view, Arabic RTL view, QR voucher pass, Merchant Hub, DOT-IX Guide Scanner, and LGU/NCMF Admin Governance Console captured live across Desktop (1440×900), Phone iOS (390×844), and Phone Android (360×800).</p>
    <div class="kpis">
      <div class="kpi"><div class="num">${manifest.totalViews}</div><div class="lbl">Feature &amp; Minor UI Views</div></div>
      <div class="kpi"><div class="num">${manifest.totalShots}</div><div class="lbl">Live Screenshots (D + iOS + Android)</div></div>
      <div class="kpi"><div class="num">${manifest.chapters.length}</div><div class="lbl">Organized Chapters</div></div>
      <div class="kpi"><div class="num">${escapeHtml(manifest.commit)}</div><div class="lbl">Verified Git Commit</div></div>
    </div>
  </div>
  <div class="wrap">
    <h2>Table of Contents</h2>
    <table>
      <thead><tr><th>Chapter</th><th class="num-cell">Views</th><th>Included Features &amp; UI States</th></tr></thead>
      <tbody>${tocRows}</tbody>
    </table>
    ${chapterSections}
  </div>
</body>
</html>`;
}

async function main() {
  fs.mkdirSync(SHOTS_DIR, { recursive: true });
  const stopServers = await ensureServersRunning();

  const sessions = {
    guest: null,
    tourist: await loginRole('tourist@vintago.ph', 'Tourist2026!'),
    merchant: await loginRole('merchant@vintago.ph', 'Merchant2026!'),
    guide: await loginRole('guide@vintago.ph', 'Guide2026!'),
    admin: await loginRole('admin@vintago.ph', 'VintaGo2026!'),
  };

  const executablePath = findChromiumExecutable();
  console.log(`Launching Chromium (${executablePath || 'default'})...`);
  const browser = await chromium.launch({
    headless: true,
    executablePath,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--enable-webgl',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-unsafe-swiftshader',
    ],
  });

  const capturedViews = [];
  let totalShots = 0;

  try {
    for (const view of VIEWS) {
      const shots = [];
      for (const devKey of view.devices) {
        const dev = DEVICES[devKey];
        const context = await browser.newContext({
          viewport: dev.viewport,
          deviceScaleFactor: dev.deviceScaleFactor,
          isMobile: dev.isMobile,
          hasTouch: dev.hasTouch,
          userAgent: dev.userAgent,
          colorScheme: view.prefs?.theme === 'dark' ? 'dark' : 'light',
        });

        const session = sessions[view.role];
        const prefs = view.prefs || {};
        await context.addInitScript(
          ({ sessionData, prefData }) => {
            if (sessionData) {
              const patchedUser = prefData.theme
                ? { ...sessionData.user, themePreference: prefData.theme }
                : sessionData.user;
              window.localStorage.setItem('vintago_token_v1', sessionData.token);
              window.localStorage.setItem('vintago_user_v1', JSON.stringify(patchedUser));
            } else {
              window.localStorage.removeItem('vintago_token_v1');
              window.localStorage.removeItem('vintago_user_v1');
            }
            if (prefData.theme) {
              window.localStorage.setItem('vintago_theme_v1', prefData.theme);
            } else {
              window.localStorage.setItem('vintago_theme_v1', 'light');
            }
            if (prefData.locale) {
              window.localStorage.setItem('vintago_locale_v1', prefData.locale);
            } else {
              window.localStorage.setItem('vintago_locale_v1', 'en');
            }
          },
          { sessionData: session, prefData: prefs }
        );

        const page = await context.newPage();
        page.setDefaultTimeout(8000);
        await page.goto(`${WEB_URL}${view.url}`, { waitUntil: 'domcontentloaded', timeout: 20000 });
        await settlePage(page, view.extraWait || 500);

        if (view.action) {
          try {
            await view.action(page, devKey);
            await settlePage(page, 350);
          } catch (err) {
            console.warn(`  [warn] Action step on ${view.id} (${devKey}): ${err.message}`);
          }
        }

        const filename = `${view.id}__${devKey}.jpg`;
        const filePath = path.join(SHOTS_DIR, filename);
        await page.screenshot({ path: filePath, type: 'jpeg', quality: 86, fullPage: false });
        shots.push({ device: devKey, label: dev.label, file: filename });
        totalShots += 1;
        console.log(`  ✓ ${filename}`);
        await context.close();
      }

      capturedViews.push({
        id: view.id,
        chapter: view.chapter,
        kind: view.kind,
        title: view.title,
        route: view.route,
        role: view.role,
        what: view.what,
        uxNote: view.uxNote,
        shots,
      });
    }

    const manifest = {
      generatedAt: new Date().toISOString().slice(0, 10),
      commit: getCommitShort(),
      totalViews: capturedViews.length,
      totalShots,
      chapters: CHAPTERS,
      views: capturedViews,
    };

    fs.writeFileSync(path.join(ATLAS_DIR, 'atlas_manifest.json'), JSON.stringify(manifest, null, 2));
    fs.writeFileSync(path.join(ATLAS_DIR, 'atlas.html'), buildHtml(manifest));
    fs.writeFileSync(path.join(DOCS_DIR, 'VintaGo_Complete_UI_UX_Atlas.md'), buildMarkdown(manifest));

    // Render printable PDF directly from atlas.html via Chromium
    console.log('Rendering docs/VintaGo_Complete_UI_UX_Atlas.pdf...');
    const pdfCtx = await browser.newContext({ viewport: { width: 1200, height: 1600 } });
    const pdfPage = await pdfCtx.newPage();
    await pdfPage.goto(`file://${path.join(ATLAS_DIR, 'atlas.html')}`, { waitUntil: 'networkidle' });
    await settlePage(pdfPage, 500);
    await pdfPage.pdf({
      path: path.join(DOCS_DIR, 'VintaGo_Complete_UI_UX_Atlas.pdf'),
      format: 'A4',
      printBackground: true,
      margin: { top: '8mm', bottom: '8mm', left: '8mm', right: '8mm' },
    });
    await pdfCtx.close();

    console.log(`\nAtlas complete: ${manifest.totalViews} views · ${manifest.totalShots} live screenshots!`);
  } finally {
    await browser.close();
    stopServers();
  }
}

main().catch((err) => {
  console.error('Atlas capture failed:', err);
  process.exit(1);
});
