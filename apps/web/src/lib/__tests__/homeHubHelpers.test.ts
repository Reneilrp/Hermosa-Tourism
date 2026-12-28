import { describe, expect, it } from 'vitest';
import {
  buildHomeHubShelves,
  isPoiOpenNow,
  matchesHubCategory,
  selectActiveConfirmedPass,
} from '../homeHubHelpers';
import type { OfflinePoiSummary, OfflineTourPass } from '../offlineSync';

const MOCK_POIS: OfflinePoiSummary[] = [
  {
    id: 'p1',
    customId: 'poi-bistro',
    slug: 'bistro',
    name: 'Baitul Maal Halal Bistro',
    category: 'dining',
    tier: 'tier1',
    region: 'Region IX',
    province: 'Zamboanga City',
    cityMunicipality: 'Zamboanga City',
    latitude: 6.912,
    longitude: 122.073,
    address: 'Mayor Jaldon St',
    priceRange: '₱₱',
    rating: 4.8,
    reviewCount: 120,
    isPromoted: true,
    promotionTier: 'featured',
    ra9593Compliant: true,
    isOpen: true,
    isJumuahBreak: false,
  },
  {
    id: 'p2',
    customId: 'poi-shrine',
    slug: 'fort-pilar',
    name: 'Fort Pilar Marian Shrine',
    category: 'church',
    tier: 'tier4',
    region: 'Region IX',
    province: 'Zamboanga City',
    cityMunicipality: 'Zamboanga City',
    latitude: 6.9005,
    longitude: 122.0825,
    address: 'Valderrosa St',
    priceRange: 'Free',
    rating: 5.0,
    reviewCount: 615,
    isPromoted: false,
    ra9593Compliant: false,
    isOpen: true,
    isJumuahBreak: false,
  },
  {
    id: 'p3',
    customId: 'poi-mosque-near',
    slug: 'baliwasan',
    name: 'Masjid Baliwasan',
    category: 'worship',
    tier: 'tier1',
    region: 'Region IX',
    province: 'Zamboanga City',
    cityMunicipality: 'Zamboanga City',
    latitude: 6.915,
    longitude: 122.061,
    address: 'Normal Road',
    priceRange: 'Free',
    rating: 4.9,
    reviewCount: 310,
    isOpen: true,
    isJumuahBreak: false,
  },
  {
    id: 'p4',
    customId: 'poi-satti-closed',
    slug: 'satti-break',
    name: 'Ymmij Satti Haus',
    category: 'dining',
    tier: 'tier2',
    region: 'Region IX',
    province: 'Zamboanga City',
    cityMunicipality: 'Zamboanga City',
    latitude: 6.906,
    longitude: 122.076,
    address: 'Pilar St',
    priceRange: '₱',
    rating: 4.9,
    reviewCount: 220,
    isOpen: true,
    isJumuahBreak: true,
  },
  {
    id: 'p5',
    customId: 'poi-basilan-market',
    slug: 'basilan-souk',
    name: 'Isabela Barter Souk',
    category: 'market',
    tier: 'tier2',
    region: 'BARMM',
    province: 'Basilan',
    cityMunicipality: 'Isabela City',
    latitude: 6.704,
    longitude: 121.971,
    address: 'Sunrise St',
    priceRange: '₱',
    rating: 4.7,
    reviewCount: 80,
    isOpen: true,
    isJumuahBreak: false,
  },
];

describe('VintaGo Home Hub Helpers', () => {
  it('maps hub category slugs (mosques, heritage, markets, dining) cleanly onto POI categories', () => {
    expect(matchesHubCategory('worship', 'mosques')).toBe(true);
    expect(matchesHubCategory('church', 'heritage')).toBe(true);
    expect(matchesHubCategory('cultural', 'heritage')).toBe(true);
    expect(matchesHubCategory('dining', 'heritage')).toBe(false);
    expect(matchesHubCategory('market', 'markets')).toBe(true);
    expect(matchesHubCategory('dining', 'dining')).toBe(true);
    expect(matchesHubCategory('dining', 'all')).toBe(true);
  });

  it('respects live Merchant isOpen and Friday Jumuah break in isPoiOpenNow', () => {
    expect(isPoiOpenNow({ isOpen: true, isJumuahBreak: false })).toBe(true);
    expect(isPoiOpenNow({ isOpen: false, isJumuahBreak: false })).toBe(false);
    expect(isPoiOpenNow({ isOpen: true, isJumuahBreak: true })).toBe(false);
    expect(isPoiOpenNow({})).toBe(true);
  });

  it('builds all 4 curated Home Hub shelves respecting province, openNow, popularity score, and proximity', () => {
    const shelves = buildHomeHubShelves(MOCK_POIS, {
      province: 'Zamboanga City',
      openNow: false,
      lat: 6.9147,
      lng: 122.06,
    });

    // Basilan POI excluded by Zamboanga City province context
    expect(shelves.popular.some((p) => p.province === 'Basilan')).toBe(false);
    // Featured shelf surfaces RA 9593 promoted POI first
    expect(shelves.featured[0]?.customId).toBe('poi-bistro');
    // Popularity score rating * ln(reviews + 1) ranks Fort Pilar (5.0, 615) #1
    expect(shelves.popular[0]?.customId).toBe('poi-shrine');
    // Certified Halal Dining includes Tier 1-2 dining with open venue ahead of Jumu'ah break
    expect(shelves.certifiedDining.map((p) => p.customId)).toEqual(['poi-bistro', 'poi-satti-closed']);
    // Nearest Mosques includes worship spots sorted by proximity
    expect(shelves.nearestMosques[0]?.customId).toBe('poi-mosque-near');

    // Open Now filter hides Jumu'ah break eatery
    const openOnly = buildHomeHubShelves(MOCK_POIS, {
      province: 'all',
      openNow: true,
      lat: 6.9147,
      lng: 122.06,
    });
    expect(openOnly.certifiedDining.map((p) => p.customId)).toEqual(['poi-bistro']);
  });

  it('selects the active confirmed QR voucher for the top Home Hub banner', () => {
    const passes: OfflineTourPass[] = [
      {
        bookingReference: 'PKG-2026-9122',
        voucherCode: null,
        qrCodePayload: null,
        packageTitle: 'Flexible Tour Pass',
        travelDate: '2027-01-04T00:00:00Z',
        paxCount: 4,
        status: 'pending',
        paymentStatus: 'pending_verification',
        leadTouristName: 'Tariq',
      },
      {
        bookingReference: 'PKG-2026-8849',
        voucherCode: 'VOUCH-PKG-2026-8849',
        qrCodePayload: 'VINTAGO://VOUCHER/PKG-2026-8849/abc123',
        packageTitle: 'Guided Tour Package (All-Inclusive)',
        travelDate: '2026-12-31T00:00:00Z',
        paxCount: 2,
        status: 'confirmed',
        paymentStatus: 'paid',
        leadTouristName: 'Nurul',
      },
    ];

    const active = selectActiveConfirmedPass(passes);
    expect(active?.bookingReference).toBe('PKG-2026-8849');
  });
});
