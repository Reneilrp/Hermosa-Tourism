'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Heart, Map as MapIcon, MapPin, Search, ShieldCheck, Star } from 'lucide-react';
import { PROVINCES } from '@vintago/shared';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { t } from '@/lib/i18n';
import type { OfflinePoiSummary } from '@/lib/offlineSync';
import { OptimisticToggleGuard } from '@/lib/optimisticToggle';
import { getSwrEpoch, readSwr, writeSwrScoped } from '@/lib/swrCache';
import { filterAndSortPois } from '@/lib/touristHelpers';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { PoiCardSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

const CATEGORIES = [
  { id: 'all', labelKey: 'allPlaces' },
  { id: 'dining', labelKey: 'dining' },
  { id: 'worship', labelKey: 'worship' },
  { id: 'church', labelKey: 'church' },
  { id: 'cultural', labelKey: 'cultural' },
  { id: 'market', labelKey: 'market' },
];

const TIERS = [
  { id: 'all', label: 'All Tiers' },
  { id: 'tier1', label: 'Tier 1 Certified' },
  { id: 'tier2', label: 'Tier 2 Muslim-Owned' },
  { id: 'tier3', label: 'Tier 3 Halal Options' },
  { id: 'tier4', label: 'Tier 4 Seafood/Heritage' },
];

export default function ExplorePage() {
  const { user, locale, offlineBundle, favoriteIds, setFavoriteIds, userCoords } = usePreferences();
  const { pushToast } = useToast();
  const scope = user ? `user:${user.id}` : 'guest';

  const [pois, setPois] = useState<OfflinePoiSummary[]>(() => readSwr<OfflinePoiSummary[]>(scope, '/pois') ?? offlineBundle?.pois ?? []);
  const [loading, setLoading] = useState(pois.length === 0);
  const [category, setCategory] = useState('all');
  const [tier, setTier] = useState('all');
  const [province, setProvince] = useState('all');
  const [region, setRegion] = useState('all');
  const [search, setSearch] = useState('');

  const guardRef = useRef(new OptimisticToggleGuard());
  const favIdsRef = useRef(favoriteIds);
  favIdsRef.current = favoriteIds;

  useEffect(() => {
    const reqEpoch = getSwrEpoch();
    apiFetch<{ success: boolean; data: OfflinePoiSummary[] }>(`/pois?lat=${userCoords.lat}&lng=${userCoords.lng}`)
      .then((res) => {
        if (Array.isArray(res.data)) {
          writeSwrScoped(scope, reqEpoch, '/pois', res.data);
          setPois(res.data);
        }
      })
      .catch(() => {
        if (offlineBundle?.pois?.length) setPois(offlineBundle.pois);
      })
      .finally(() => setLoading(false));
  }, [scope, userCoords.lat, userCoords.lng, offlineBundle]);

  const filtered = useMemo(
    () => filterAndSortPois(pois, { region, province, category, tier, search, lat: userCoords.lat, lng: userCoords.lng }),
    [pois, region, province, category, tier, search, userCoords.lat, userCoords.lng]
  );

  const toggleFavorite = async (poi: OfflinePoiSummary) => {
    const isCurrentlyFav = favIdsRef.current.includes(poi.id);
    const nextFav = !isCurrentlyFav;

    const applyLocal = (val: boolean) => {
      setFavoriteIds((prev) => (val ? Array.from(new Set([...prev, poi.id])) : prev.filter((id) => id !== poi.id)));
    };

    if (!user) {
      applyLocal(nextFav);
      pushToast({
        message: nextFav ? `Saved ${poi.name}` : `Removed ${poi.name}`,
        undoLabel: 'Undo',
        onUndo: () => applyLocal(!nextFav),
      });
      return;
    }

    const ok = await guardRef.current.run({
      key: poi.id,
      optimisticNext: nextFav,
      previous: isCurrentlyFav,
      apply: applyLocal,
      request: () =>
        apiFetch(`/my/favorites/${poi.id}`, {
          method: nextFav ? 'PUT' : 'DELETE',
        }),
      onError: () => pushToast({ message: 'Could not update saved place right now.', tone: 'error' }),
    });

    if (ok) {
      pushToast({
        message: nextFav ? `Saved ${poi.name}` : `Removed ${poi.name}`,
        undoLabel: 'Undo',
        onUndo: () => void toggleFavorite(poi),
      });
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5 vg-reveal">
      {/* Search + Map Toggle Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-xl">
          <Search className="w-4 h-4 text-[#BF1F46] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(locale, 'searchPlaceholder')}
            className="vg-input pl-10"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter by Province"
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="vg-input !w-auto text-xs font-bold"
          >
            <option value="all">All 7 Provinces</option>
            {PROVINCES.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>

          <Link
            href="/map"
            className="min-h-[44px] px-4 rounded-xl bg-[#433458] text-white font-extrabold text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <MapIcon className="w-4 h-4 text-[#FECB00]" />
            <span>{t(locale, 'map')}</span>
          </Link>
        </div>
      </div>

      {/* Category & Region Chips */}
      <div className="space-y-2.5">
        <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`shrink-0 min-h-[40px] px-4 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                category === c.id
                  ? 'bg-[#BF1F46] text-white shadow-sm'
                  : 'bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] text-[var(--vg-ink)]'
              }`}
            >
              {t(locale, c.labelKey)}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['all', 'Region IX', 'BARMM'] as const).map((reg) => (
            <button
              key={reg}
              type="button"
              onClick={() => setRegion(reg)}
              className={`min-h-[34px] px-3 rounded-full text-[11px] font-bold cursor-pointer ${
                region === reg
                  ? 'bg-[#433458] text-[#FECB00]'
                  : 'bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] text-[var(--vg-ink-muted)]'
              }`}
            >
              {reg === 'all' ? 'All Regions' : reg}
            </button>
          ))}

          <select
            aria-label="Filter by Halal Certification Tier"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            className="ml-auto rounded-full border border-[var(--vg-border-strong)] bg-[var(--vg-surface)] px-3 py-1.5 text-xs font-bold min-h-[36px]"
          >
            {TIERS.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <p className="text-xs font-bold text-[var(--vg-ink-muted)]">
        Showing {filtered.length} verified destination{filtered.length === 1 ? '' : 's'} sorted by proximity
      </p>

      {/* Photo-First 4:3 Discovery Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <PoiCardSkeleton key={idx} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="vg-card rounded-3xl p-8 text-center space-y-3">
          <p className="text-base font-extrabold">No matching places found</p>
          <p className="text-xs text-[var(--vg-ink-muted)]">Try clearing filters to explore all 29 verified Region IX &amp; BARMM destinations.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setTier('all');
              setProvince('all');
              setRegion('all');
              setSearch('');
            }}
            className="min-h-[44px] px-5 rounded-xl bg-[#BF1F46] text-white text-xs font-extrabold cursor-pointer"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((poi) => {
            const isFav = favoriteIds.includes(poi.id);
            return (
              <article
                key={poi.id}
                className="vg-card rounded-[20px] overflow-hidden flex flex-col group transition-transform hover:-translate-y-0.5"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#433458]">
                  <Link href={`/places/${poi.customId}`} className="block w-full h-full">
                    <img
                      src={resolveAssetUrl(poi.imageUrl)}
                      alt={poi.name}
                      loading="lazy"
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void toggleFavorite(poi)}
                    aria-label={isFav ? `Remove ${poi.name} from saved` : `Save ${poi.name}`}
                    aria-pressed={isFav}
                    className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-transform cursor-pointer"
                  >
                    <Heart className={`w-5 h-5 ${isFav ? 'fill-[#BF1F46] text-[#BF1F46]' : 'text-white'}`} />
                  </button>
                  <div className="absolute bottom-3 left-3 flex flex-wrap gap-1.5">
                    <HalalBadge tier={poi.tier} compact />
                    {poi.ra9593Compliant && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-[#433458]/90 text-[#FECB00] px-2.5 py-0.5 text-[10px] font-extrabold">
                        <ShieldCheck className="w-3 h-3" /> DOT/LGU
                      </span>
                    )}
                  </div>
                </div>

                <Link href={`/places/${poi.customId}`} className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold text-[#BF1F46] dark:text-[#FECB00]">
                        {poi.province} · {poi.distanceKm < 100 ? `${poi.distanceKm.toFixed(1)} km` : poi.region}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                        <Star className="w-3.5 h-3.5 fill-[#FECB00] text-[#FECB00]" />
                        {poi.rating.toFixed(1)}
                        <span className="text-[var(--vg-ink-muted)] font-normal">({poi.reviewCount})</span>
                      </span>
                    </div>
                    <h2 className="text-base font-extrabold mt-0.5 line-clamp-1">{poi.name}</h2>
                    {poi.cuisine && (
                      <p className="text-xs text-[var(--vg-ink-muted)] line-clamp-1 mt-0.5">{poi.cuisine}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--vg-border)] text-xs">
                    <span className="text-[var(--vg-ink-muted)] truncate flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {poi.address}
                    </span>
                    <span className="font-extrabold shrink-0 text-[var(--vg-ink)]">{poi.priceRange}</span>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
