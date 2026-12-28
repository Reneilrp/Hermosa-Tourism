import { describe, expect, it } from 'vitest';
import {
  calculateQiblaBearing,
  cardinalDirection,
  computeDailyPrayers,
  computeMultiDayPrayers,
  computePackageBookingTotals,
  convertCurrency,
  HALAL_TIERS,
  haversineDistanceKm,
  isSafeAssetUrl,
  packageInquireSchema,
  promotePoiSchema,
  VINTAGO_PALETTE,
} from '../index.js';

describe('@vintago/shared geo & Qibla math', () => {
  it('computes accurate Haversine distance in Zamboanga City', () => {
    expect(haversineDistanceKm(6.9147, 122.06, 6.9147, 122.06)).toBe(0);
    // WMSU Main Campus to Fort Pilar Shrine (~2.7-2.9 km)
    const dist = haversineDistanceKm(6.9147, 122.06, 6.9006, 122.0811);
    expect(dist).toBeGreaterThan(2.5);
    expect(dist).toBeLessThan(3.2);
  });

  it('computes forward azimuth bearing from Zamboanga City to Makkah (~291° WNW)', () => {
    const bearing = calculateQiblaBearing(6.9147, 122.06);
    expect(bearing).toBeGreaterThan(290);
    expect(bearing).toBeLessThan(292.5);
    expect(cardinalDirection(bearing)).toBe('WNW');
  });
});

describe('@vintago/shared dynamic MWL astronomical prayers', () => {
  it('calculates seasonally distinct timings for June vs December solstices and dynamic Hijri date', () => {
    const june = computeDailyPrayers(new Date('2026-06-21T03:00:00+08:00'), 6.9147, 122.06);
    const dec = computeDailyPrayers(new Date('2026-12-21T03:00:00+08:00'), 6.9147, 122.06);

    expect(june.timings.sunrise).not.toBe(dec.timings.sunrise);
    expect(june.timings.maghrib).not.toBe(dec.timings.maghrib);
    expect(june.timings.fajr < june.timings.sunrise).toBe(true);
    expect(june.timings.sunrise < june.timings.dhuhr).toBe(true);
    expect(june.timings.dhuhr < june.timings.asr).toBe(true);
    expect(june.timings.asr < june.timings.maghrib).toBe(true);
    expect(june.timings.maghrib < june.timings.isha).toBe(true);
    expect(june.date.hijri).not.toBe('14 Safar 1448 AH');
    expect(june.date.hijri.length).toBeGreaterThan(5);
    expect(june.nextPrayer.name).toBe('Fajr');
  });

  it('generates 7-day rolling schedules for offline sync bundles', () => {
    const week = computeMultiDayPrayers(new Date('2026-12-28T08:00:00+08:00'), 7);
    expect(week).toHaveLength(7);
    expect(week[0].date.iso).not.toBe(week[6].date.iso);
  });
});

describe('@vintago/shared booking pricing, currency & RA 9593 schemas', () => {
  it('computes ₱0 gateway fee for manual v1 channels and formats PHP/MYR/USD', () => {
    const totals = computePackageBookingTotals(6500, 2, 'gcash');
    expect(totals).toEqual({
      basePrice: 13000,
      gatewayFee: 0,
      totalAmountPaid: 13000,
    });
    expect(convertCurrency(6500, 'PHP').formatted).toContain('₱');
    expect(convertCurrency(6500, 'MYR').formatted).toContain('RM');
    expect(convertCurrency(6500, 'USD').formatted).toContain('$');
  });

  it('rejects card channel, zero pax, and forbids client-spoofed paymentStatus on packageInquireSchema', () => {
    const badCard = packageInquireSchema.safeParse({
      packageCode: 'package_a',
      userName: 'Ahmad',
      userEmail: 'ahmad@example.com',
      userPhone: '+60123456789',
      paxCount: 2,
      paymentChannel: 'card',
    });
    expect(badCard.success).toBe(false);

    const zeroPax = packageInquireSchema.safeParse({
      packageCode: 'package_a',
      userName: 'Ahmad',
      userEmail: 'ahmad@example.com',
      userPhone: '+60123456789',
      paxCount: 0,
      paymentChannel: 'gcash',
    });
    expect(zeroPax.success).toBe(false);

    const spoofAttempt = packageInquireSchema.parse({
      packageCode: 'package_a',
      userName: 'Ahmad',
      userEmail: 'ahmad@example.com',
      userPhone: '+60123456789',
      paxCount: 2,
      paymentChannel: 'landbank_soa',
      paymentStatus: 'paid',
      basePrice: 1,
    } as Record<string, unknown>);
    expect('paymentStatus' in spoofAttempt).toBe(false);
    expect('basePrice' in spoofAttempt).toBe(false);
  });

  it('trims whitespace-only permits in promotePoiSchema so RA 9593 cannot be bypassed', () => {
    const parsed = promotePoiSchema.parse({
      isPromoted: true,
      promotionTier: 'featured',
      accreditationNumber: '   ',
      mayorsPermitNumber: '\t  ',
    });
    expect(parsed.accreditationNumber).toBe('');
    expect(parsed.mayorsPermitNumber).toBe('');
    expect(VINTAGO_PALETTE.vintaCrimson).toBe('#BF1F46');
  });

  it('rejects unsafe javascript:/data: asset URLs and ensures WCAG AA >= 4.5:1 HalalBadge colors', () => {
    expect(isSafeAssetUrl('javascript:alert(1)')).toBe(false);
    expect(isSafeAssetUrl('data:text/html,<script>alert(1)</script>')).toBe(false);
    expect(isSafeAssetUrl('/images/fort-pilar.jpg')).toBe(true);
    expect(isSafeAssetUrl('/api/v1/uploads/local/proofs/receipt.png')).toBe(true);
    expect(isSafeAssetUrl('https://vintago.ph/api/v1/uploads/local/pois/a.webp')).toBe(true);

    const luminance = (hex: string) => {
      const rgb = [hex.slice(1, 3), hex.slice(3, 5), hex.slice(5, 7)].map((c) => {
        const v = parseInt(c, 16) / 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * rgb[0] + 0.7152 * rgb[1] + 0.0722 * rgb[2];
    };
    const contrast = (fg: string, bg: string) => {
      const [l1, l2] = [luminance(fg), luminance(bg)].sort((a, b) => b - a);
      return (l1 + 0.05) / (l2 + 0.05);
    };

    for (const tier of Object.values(HALAL_TIERS)) {
      expect(contrast(tier.color, tier.bg)).toBeGreaterThanOrEqual(4.5);
    }
  });
});
