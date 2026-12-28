import { describe, expect, it } from 'vitest';
import {
  buildOfflineConciergeResponse,
  computeCompassNeedleAngle,
  filterAndSortPois,
} from '../touristHelpers';
import type { OfflinePoiSummary } from '../offlineSync';

const SAMPLE_POIS: OfflinePoiSummary[] = [
  {
    id: '1',
    customId: 'poi-bay-tal-mal',
    slug: 'baitul-maal',
    name: 'Baitul Maal Native Halal Bistro',
    category: 'dining',
    tier: 'tier1',
    region: 'Region IX',
    province: 'Zamboanga City',
    cityMunicipality: 'Zamboanga City',
    latitude: 6.915,
    longitude: 122.0735,
    address: 'Mayor Jaldon St',
    cuisine: 'Tausug Tiula Itum',
    priceRange: '₱₱',
    rating: 4.9,
    reviewCount: 450,
  },
  {
    id: '2',
    customId: 'poi-fort-pilar-shrine',
    slug: 'fort-pilar-shrine',
    name: 'Fort Pilar Marian Shrine',
    category: 'church',
    tier: 'tier4',
    region: 'Region IX',
    province: 'Zamboanga City',
    cityMunicipality: 'Zamboanga City',
    latitude: 6.9006,
    longitude: 122.0811,
    address: 'Fort Pilar',
    cuisine: 'Marian Shrine Mass 6AM 12:15PM',
    priceRange: 'Free',
    rating: 4.95,
    reviewCount: 615,
  },
  {
    id: '3',
    customId: 'poi-sheik-makhdum-mosque',
    slug: 'sheik-makhdum',
    name: 'Sheik Karimul Makhdum Mosque',
    category: 'worship',
    tier: 'tier1',
    region: 'BARMM',
    province: 'Tawi-Tawi',
    cityMunicipality: 'Simunul',
    latitude: 4.8833,
    longitude: 119.8167,
    address: 'Tubig Indangan',
    cuisine: 'Oldest Mosque in the Philippines',
    priceRange: 'Free',
    rating: 5.0,
    reviewCount: 740,
  },
];

describe('@vintago/web Tourist Helpers — Offline Filtering, Concierge & Qibla Compass Math', () => {
  it('filters by region, category, tier, and search while sorting by Haversine distance', () => {
    const zcOnly = filterAndSortPois(SAMPLE_POIS, {
      region: 'Region IX',
      category: 'all',
      tier: 'all',
      province: 'all',
      search: '',
      lat: 6.9147,
      lng: 122.06,
    });
    expect(zcOnly).toHaveLength(2);
    expect(zcOnly[0].customId).toBe('poi-bay-tal-mal');

    const shrines = filterAndSortPois(SAMPLE_POIS, {
      region: 'all',
      category: 'church',
      tier: 'all',
      province: 'all',
      search: '',
      lat: 6.9147,
      lng: 122.06,
    });
    expect(shrines).toHaveLength(1);
    expect(shrines[0].customId).toBe('poi-fort-pilar-shrine');
  });

  it('produces grounded offline concierge plans for christian_pilgrim and strict halal_tourist', () => {
    const pilgrim = buildOfflineConciergeResponse(SAMPLE_POIS, {
      prompt: 'Midday Mass near Fort Pilar',
      persona: 'christian_pilgrim',
      halalStrict: false,
      days: 1,
    });
    expect(pilgrim.stops.some((s) => s.category === 'church')).toBe(true);

    const strictHalal = buildOfflineConciergeResponse(SAMPLE_POIS, {
      prompt: 'Best Halal food and mosque',
      persona: 'halal_tourist',
      halalStrict: true,
      days: 1,
    });
    expect(strictHalal.stops.every((s) => s.tier === 'tier1' || s.tier === 'tier2')).toBe(true);
  });

  it('computes normalized Qibla compass angle and detects alignment across 359°/1° wraparound', () => {
    const aligned = computeCompassNeedleAngle(291.5, 290.0);
    expect(aligned.relativeAngle).toBeCloseTo(1.5, 1);
    expect(aligned.isAligned).toBe(true);

    const wrapAligned = computeCompassNeedleAngle(1.0, 359.5);
    expect(wrapAligned.relativeAngle).toBeCloseTo(1.5, 1);
    expect(wrapAligned.isAligned).toBe(true);

    const unaligned = computeCompassNeedleAngle(291.5, 90);
    expect(unaligned.isAligned).toBe(false);
  });
});
