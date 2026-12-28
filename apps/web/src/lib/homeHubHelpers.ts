import { haversineDistanceKm } from '@vintago/shared';
import type { OfflinePoiSummary, OfflineTourPass } from './offlineSync';

export type HubCategorySlug = 'all' | 'dining' | 'mosques' | 'heritage' | 'markets' | 'church' | 'cultural';

export type EnrichedPoi = OfflinePoiSummary & { distanceKm: number };

export function matchesHubCategory(poiCategory: string, hubCategory: string): boolean {
  const target = (hubCategory || 'all').toLowerCase();
  if (target === 'all') return true;
  if (target === 'mosques' || target === 'worship') return poiCategory === 'worship';
  if (target === 'heritage') return poiCategory === 'church' || poiCategory === 'cultural';
  if (target === 'markets' || target === 'market') return poiCategory === 'market';
  return poiCategory === target;
}

export function isPoiOpenNow(poi: Pick<OfflinePoiSummary, 'isOpen' | 'isJumuahBreak'>): boolean {
  if (poi.isJumuahBreak) return false;
  if (poi.isOpen === false) return false;
  return true;
}

export function popularityScore(poi: Pick<OfflinePoiSummary, 'rating' | 'reviewCount'>): number {
  return (poi.rating || 0) * Math.log((poi.reviewCount || 0) + 1);
}

export function sortByPopularity<T extends Pick<OfflinePoiSummary, 'rating' | 'reviewCount'>>(items: T[]): T[] {
  return [...items].sort((a, b) => popularityScore(b) - popularityScore(a));
}

export interface HomeHubShelves {
  featured: EnrichedPoi[];
  popular: EnrichedPoi[];
  certifiedDining: EnrichedPoi[];
  nearestMosques: EnrichedPoi[];
  totalInScope: number;
}

export function buildHomeHubShelves(
  pois: OfflinePoiSummary[],
  opts: {
    province: string;
    region?: string;
    openNow: boolean;
    lat: number;
    lng: number;
  }
): HomeHubShelves {
  const scoped: EnrichedPoi[] = pois
    .filter((p) => {
      if (opts.region && opts.region !== 'all' && p.region !== opts.region) return false;
      if (opts.province !== 'all' && p.province !== opts.province) return false;
      if (opts.openNow && !isPoiOpenNow(p)) return false;
      return true;
    })
    .map((p) => ({
      ...p,
      distanceKm: haversineDistanceKm(opts.lat, opts.lng, p.latitude, p.longitude),
    }));

  const promoRank = (p: EnrichedPoi): number => {
    if (p.isPromoted && p.promotionTier === 'sponsored') return 0;
    if (p.isPromoted) return 1;
    if (p.ra9593Compliant) return 2;
    return 3;
  };

  const featured = scoped
    .filter((p) => p.isPromoted || p.ra9593Compliant)
    .sort((a, b) => promoRank(a) - promoRank(b) || popularityScore(b) - popularityScore(a))
    .slice(0, 8);

  const popular = sortByPopularity(scoped).slice(0, 8);

  const certifiedDining = scoped
    .filter((p) => p.category === 'dining' && (p.tier === 'tier1' || p.tier === 'tier2'))
    .sort((a, b) => {
      const openDiff = Number(isPoiOpenNow(b)) - Number(isPoiOpenNow(a));
      if (openDiff !== 0) return openDiff;
      return popularityScore(b) - popularityScore(a);
    })
    .slice(0, 8);

  const nearestMosques = scoped
    .filter((p) => p.category === 'worship')
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, 8);

  return {
    featured,
    popular,
    certifiedDining,
    nearestMosques,
    totalInScope: scoped.length,
  };
}

export function selectActiveConfirmedPass(passes: OfflineTourPass[]): OfflineTourPass | null {
  const ready = passes.filter(
    (p) =>
      p.paymentStatus === 'paid' &&
      p.status !== 'cancelled' &&
      p.status !== 'completed' &&
      Boolean(p.qrCodePayload)
  );
  if (ready.length === 0) return null;
  return [...ready].sort(
    (a, b) => new Date(a.travelDate).getTime() - new Date(b.travelDate).getTime()
  )[0];
}
