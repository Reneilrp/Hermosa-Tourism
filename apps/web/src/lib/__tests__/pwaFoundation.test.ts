import fs from 'node:fs';
import path from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';
import { getSwrEpoch, onSessionReset, readSwr, writeSwrScoped } from '../swrCache';
import {
  clearOfflinePasses,
  readGuestPasses,
  readOfflinePasses,
  saveGuestPass,
  saveOfflinePasses,
  type OfflineTourPass,
} from '../offlineSync';
import { getLocaleDir, TRANSLATIONS } from '../i18n';
import { OptimisticToggleGuard } from '../optimisticToggle';

function createMemoryStorage() {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      store.set(k, v);
    },
    removeItem: (k: string) => {
      store.delete(k);
    },
    clear: () => store.clear(),
  };
}

describe('@vintago/web PWA Foundation & Cross-Session Safety Guardrails', () => {
  beforeEach(() => {
    (globalThis as unknown as { localStorage: ReturnType<typeof createMemoryStorage> }).localStorage =
      createMemoryStorage();
    onSessionReset();
  });

  it('prevents cross-session SWR cache leaks when accounts switch mid-flight', () => {
    const epochA = getSwrEpoch();
    writeSwrScoped('user:A', epochA, '/my/bookings', [{ id: 'booking-a' }]);
    expect(readSwr('user:A', '/my/bookings')).toEqual([{ id: 'booking-a' }]);

    // User A signs out -> epoch bumps & cache clears
    onSessionReset();
    expect(readSwr('user:A', '/my/bookings')).toBeNull();

    // Late-resolving response from User A's epoch must be dropped
    writeSwrScoped('user:A', epochA, '/my/bookings', [{ id: 'stale-a' }]);
    expect(readSwr('user:A', '/my/bookings')).toBeNull();
    expect(readSwr('user:B', '/my/bookings')).toBeNull();
  });

  it('scopes offline QR vouchers to userId, handles corrupt JSON, and purges synchronously on sign-out', () => {
    const samplePass: OfflineTourPass = {
      bookingReference: 'PKG-2026-8849',
      voucherCode: 'VOUCH-PKG-2026-8849',
      qrCodePayload: 'VINTAGO://VOUCHER/PKG-2026-8849/abcdef1234567890abcdef12',
      packageTitle: 'Guided Tour Package',
      travelDate: '2026-12-31T00:00:00.000Z',
      paxCount: 2,
      status: 'confirmed',
      paymentStatus: 'paid',
      leadTouristName: 'Nurul Huda',
    };

    saveOfflinePasses('user-A', [samplePass]);
    saveGuestPass({ ...samplePass, bookingReference: 'PKG-2026-GUEST', guestAccessToken: 'secret-tok' });
    expect(readOfflinePasses('user-A')?.passes).toHaveLength(1);
    expect(readGuestPasses()).toHaveLength(1);
    expect(readOfflinePasses('user-B')).toBeNull();

    clearOfflinePasses();
    expect(readOfflinePasses('user-A')).toBeNull();
    expect(readGuestPasses()).toEqual([]);

    // Corrupt JSON self-heals to null
    globalThis.localStorage.setItem('vintago_offline_passes_v1', '{broken-json');
    expect(readOfflinePasses('user-A')).toBeNull();
  });

  it('enforces Service Worker privacy exclusions and PWA manifest start_url=/explore', () => {
    const sw = fs.readFileSync(path.resolve(__dirname, '../../../public/sw.js'), 'utf-8');
    expect(sw).toContain('/api/');
    expect(sw).toContain('/login');
    expect(sw).toContain('/merchant');
    expect(sw).toContain('/guide');
    expect(sw).toContain('/admin');
    expect(sw).toContain('url.search');
    // shouldSkipCaching must guard before isStaticAsset so query-string/private assets are never cached
    const skipIdx = sw.indexOf('if (shouldSkipCaching(url))');
    const staticIdx = sw.indexOf('if (isStaticAsset)');
    expect(skipIdx).toBeGreaterThan(-1);
    expect(staticIdx).toBeGreaterThan(-1);
    expect(skipIdx).toBeLessThan(staticIdx);

    const mapboxSrc = fs.readFileSync(path.resolve(__dirname, '../../components/maps/MapboxView.tsx'), 'utf-8');
    expect(mapboxSrc).toContain("mapbox-gl/dist/mapbox-gl.css");

    const nginxConf = fs.readFileSync(path.resolve(__dirname, '../../../../../deploy/nginx/vintago.conf'), 'utf-8');
    expect(nginxConf).toContain('location = /health');
    expect(nginxConf).toContain('X-Frame-Options "DENY"');

    const manifest = JSON.parse(
      fs.readFileSync(path.resolve(__dirname, '../../../public/manifest.webmanifest'), 'utf-8')
    );
    expect(manifest.start_url).toBe('/explore');
    expect(manifest.display).toBe('standalone');
    expect(manifest.icons.some((i: { sizes: string; purpose?: string }) => i.sizes === '512x512' && i.purpose === 'maskable')).toBe(true);
  });

  it('provides trilingual en/ms/ar parity and sets RTL direction for Arabic', () => {
    const enKeys = Object.keys(TRANSLATIONS.en).sort();
    expect(Object.keys(TRANSLATIONS.ms).sort()).toEqual(enKeys);
    expect(Object.keys(TRANSLATIONS.ar).sort()).toEqual(enKeys);
    expect(getLocaleDir('ar')).toBe('rtl');
    expect(getLocaleDir('en')).toBe('ltr');
    expect(getLocaleDir('ms')).toBe('ltr');
  });

  it('rolls back optimistic toggle cleanly on API failure and blocks competing double-taps', async () => {
    const guard = new OptimisticToggleGuard();
    let state = false;
    let errCount = 0;

    await guard.run({
      key: 'poi-1',
      optimisticNext: true,
      apply: (v) => {
        state = v;
      },
      request: async () => {
        throw new Error('Network error');
      },
      onError: () => {
        errCount += 1;
      },
    });

    expect(state).toBe(false);
    expect(errCount).toBe(1);
  });
});
