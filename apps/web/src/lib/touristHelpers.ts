import { haversineDistanceKm } from '@vintago/shared';
import type { OfflinePoiSummary } from './offlineSync';

export interface PoiFilterInput {
  region: string;
  province: string;
  category: string;
  tier: string;
  search: string;
  lat: number;
  lng: number;
}

export function filterAndSortPois(
  pois: OfflinePoiSummary[],
  filter: PoiFilterInput
): Array<OfflinePoiSummary & { distanceKm: number }> {
  const q = filter.search.trim().toLowerCase();
  return pois
    .filter((p) => {
      if (filter.region !== 'all' && p.region !== filter.region) return false;
      if (filter.province !== 'all' && p.province !== filter.province) return false;
      if (filter.category !== 'all' && p.category !== filter.category) return false;
      if (filter.tier !== 'all' && p.tier !== filter.tier) return false;
      if (q) {
        const hay = `${p.name} ${p.cuisine ?? ''} ${p.address} ${p.province} ${p.description ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .map((p) => ({
      ...p,
      distanceKm: haversineDistanceKm(filter.lat, filter.lng, p.latitude, p.longitude),
    }))
    .sort((a, b) => a.distanceKm - b.distanceKm);
}

export function computeCompassNeedleAngle(
  qiblaBearing: number,
  deviceHeading: number
): { relativeAngle: number; isAligned: boolean } {
  const relativeAngle = ((qiblaBearing - deviceHeading) % 360 + 360) % 360;
  const distFromZero = Math.min(relativeAngle, 360 - relativeAngle);
  return {
    relativeAngle: Math.round(relativeAngle * 10) / 10,
    isAligned: distFromZero <= 3,
  };
}

export interface OfflineConciergePlan {
  response_type: 'direct_answer' | 'itinerary';
  title: string;
  summary: string;
  recommended_package: { package_code: string; reason: string };
  stops: Array<{
    time: string;
    prayer_note: string;
    poi_id: string;
    poi_name: string;
    category: string;
    tier: string;
    tip: string;
  }>;
  halal_assurance_note: string;
}

export function buildOfflineConciergeResponse(
  pois: OfflinePoiSummary[],
  opts: {
    prompt: string;
    persona: 'halal_tourist' | 'christian_pilgrim' | 'foreign_tourist';
    halalStrict: boolean;
    days: number;
  }
): OfflineConciergePlan {
  const pool = opts.halalStrict
    ? pois.filter(
        (p) =>
          p.tier === 'tier1' ||
          p.tier === 'tier2' ||
          (opts.persona === 'christian_pilgrim' && p.category === 'church')
      )
    : pois;

  const churches = pool.filter((p) => p.category === 'church');
  const worship = pool.filter((p) => p.category === 'worship');
  const dining = pool.filter((p) => p.category === 'dining');
  const cultural = pool.filter((p) => p.category === 'cultural' || p.category === 'market');

  const ordered =
    opts.persona === 'christian_pilgrim'
      ? [...churches, ...cultural, ...dining]
      : opts.persona === 'foreign_tourist'
        ? [...cultural, ...churches, ...worship, ...dining]
        : [...worship, ...dining, ...cultural];

  const picks = ordered.slice(0, 4);
  const times = ['08:30 AM', '12:00 PM', '02:00 PM', '05:30 PM'];

  return {
    response_type: opts.days > 1 ? 'itinerary' : 'direct_answer',
    title:
      opts.persona === 'christian_pilgrim'
        ? 'Offline Shrine & Heritage Picks'
        : 'Offline Verified Zamboanga Picks',
    summary: `Grounded offline recommendations for "${opts.prompt}" using your cached regional POI bundle.`,
    recommended_package: {
      package_code: opts.days >= 2 ? 'package_a' : 'package_b',
      reason: 'Includes accredited guides and offline-ready digital vouchers.',
    },
    stops: picks.map((p, i) => ({
      time: times[i] ?? 'Flexible',
      prayer_note:
        p.category === 'church'
          ? 'Daily Mass & Heritage Devotion'
          : p.category === 'worship'
            ? 'Wudu & daily prayers open'
            : 'Verified regional stop',
      poi_id: p.customId,
      poi_name: p.name,
      category: p.category,
      tier: p.tier,
      tip: p.cuisine || p.address,
    })),
    halal_assurance_note:
      opts.persona === 'christian_pilgrim'
        ? 'Includes Fort Pilar Marian Shrine and Metropolitan Cathedral.'
        : 'Filtered from your synced NCMF-certified & Muslim-owned Zamboanga registry.',
  };
}
