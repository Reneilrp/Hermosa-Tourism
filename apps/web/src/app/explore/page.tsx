'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Heart, Map as MapIcon, MapPin, Search, ShieldCheck, SlidersHorizontal, Star, X } from 'lucide-react';
import { PROVINCES } from '@vintago/shared';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { t, translatePriceRange } from '@/lib/i18n';
import type { OfflinePoiSummary } from '@/lib/offlineSync';
import { OptimisticToggleGuard } from '@/lib/optimisticToggle';
import { useModalBackButton } from '@/lib/useModalBackButton';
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
  const [filtersOpen, setFiltersOpen] = useState(false);

  useModalBackButton(filtersOpen, () => setFiltersOpen(false), 'explore-filters');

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

  const activeFilterCount = (region !== 'all' ? 1 : 0) + (province !== 'all' ? 1 : 0) + (tier !== 'all' ? 1 : 0);

  const tierOptions = [
    { id: 'all', label: t(locale, 'allTiers') },
    { id: 'tier1', label: `Tier 1 · ${t(locale, 'tier1')}` },
    { id: 'tier2', label: `Tier 2 · ${t(locale, 'tier2')}` },
    { id: 'tier3', label: `Tier 3 · ${t(locale, 'tier3')}` },
    { id: 'tier4', label: `Tier 4 · ${t(locale, 'tier4')}` },
  ];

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5 space-y-4 vg-reveal">
      {/* Compact Top Search + Filter Row (Desktop shows inline selects; Mobile opens 1-tap Filter Sheet) */}
      <div className="flex items-center gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[var(--vg-ink-muted)] absolute start-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t(locale, 'searchPlaceholder')}
            className="vg-input ps-10"
          />
        </div>

        {/* Mobile Compact Filters Trigger */}
        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          aria-label="Open discovery filters"
          className="lg:hidden min-h-[44px] px-3.5 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#BE123C]" />
          <span>{t(locale, 'filters')}</span>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-[#BE123C] text-white px-1.5 py-0.5 text-[10px] font-extrabold leading-none">
              {activeFilterCount}
            </span>
          )}
        </button>

        {/* Desktop Inline Controls */}
        <div className="hidden lg:flex items-center gap-2 shrink-0">
          <select
            aria-label="Filter by Province"
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="vg-input !w-auto text-xs font-bold"
          >
            <option value="all">{t(locale, 'allProvinces')}</option>
            {PROVINCES.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by Region"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
            className="vg-input !w-auto text-xs font-bold"
          >
            <option value="all">{t(locale, 'allRegions')}</option>
            <option value="Region IX">Region IX</option>
            <option value="BARMM">BARMM</option>
          </select>

          <select
            aria-label="Filter by Halal Certification Tier"
            value={tier}
            onChange={(e) => setTier(e.target.value)}
            className="vg-input !w-auto text-xs font-bold"
          >
            {tierOptions.map((tr) => (
              <option key={tr.id} value={tr.id}>
                {tr.label}
              </option>
            ))}
          </select>

          <Link
            href="/map"
            className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 shrink-0"
          >
            <MapIcon className="w-4 h-4 text-[#BE123C]" />
            <span>{t(locale, 'map')}</span>
          </Link>
        </div>
      </div>

      {/* Single Clean Category Chip Row with Horizontal Scroll Fade Mask */}
      <div className="flex items-center justify-between gap-3">
        <div className="vg-scroll-fade flex gap-2 overflow-x-auto no-scrollbar pb-0.5 pe-6 flex-1">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                category === c.id
                  ? 'bg-[#BE123C] text-white shadow-xs'
                  : 'bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] text-[var(--vg-ink)] hover:bg-[var(--vg-surface-tint)]'
              }`}
            >
              {t(locale, c.labelKey)}
            </button>
          ))}
        </div>
        <p className="hidden md:block text-xs font-semibold text-[var(--vg-ink-muted)] shrink-0">
          {filtered.length} {t(locale, 'showingCount')}
        </p>
      </div>

      {/* Photo-First 4:3 Discovery Grid */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <PoiCardSkeleton key={idx} />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <div className="vg-card rounded-2xl p-8 text-center space-y-3">
          <p className="text-base font-extrabold">No matching places found</p>
          <p className="text-xs text-[var(--vg-ink-muted)]">Try clearing filters to explore all verified Region IX &amp; BARMM destinations.</p>
          <button
            type="button"
            onClick={() => {
              setCategory('all');
              setTier('all');
              setProvince('all');
              setRegion('all');
              setSearch('');
            }}
            className="min-h-[44px] px-5 rounded-xl vg-btn-primary text-xs cursor-pointer"
          >
            {t(locale, 'resetFilters')}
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
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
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
                    className="absolute top-3 end-3 min-w-[44px] min-h-[44px] rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center text-white active:scale-90 transition-transform cursor-pointer"
                  >
                    <Heart className={`w-5 h-5 ${isFav ? 'fill-[#BE123C] text-[#BE123C]' : 'text-white'}`} />
                  </button>
                  <div className="absolute bottom-3 start-3 end-3 flex flex-wrap gap-1.5">
                    <HalalBadge tier={poi.tier} category={poi.category} compact />
                    {poi.ra9593Compliant && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-slate-900/90 text-amber-300 px-2.5 py-0.5 text-[10px] font-extrabold">
                        <ShieldCheck className="w-3 h-3" /> {t(locale, 'dotLgu')}
                      </span>
                    )}
                  </div>
                </div>

                <Link href={`/places/${poi.customId}`} className="p-4 flex-1 flex flex-col justify-between gap-2.5">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span dir="auto" className="text-[11px] font-bold text-[#BE123C] dark:text-[#FECB00]">
                        {poi.province} · {poi.distanceKm < 100 ? `${poi.distanceKm.toFixed(1)} km` : poi.region}
                      </span>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                        <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                        {poi.rating.toFixed(1)}
                        <span className="text-[var(--vg-ink-muted)] font-normal">({poi.reviewCount})</span>
                      </span>
                    </div>
                    <h2 dir="auto" className="text-base font-extrabold mt-0.5 line-clamp-1">{poi.name}</h2>
                    {poi.cuisine && (
                      <p dir="auto" className="text-xs text-[var(--vg-ink-muted)] line-clamp-1 mt-0.5">{poi.cuisine}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--vg-border)] text-xs">
                    <span dir="auto" className="text-[var(--vg-ink-muted)] truncate flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {poi.address}
                    </span>
                    <span className="font-extrabold shrink-0 text-[var(--vg-ink)]">
                      {translatePriceRange(locale, poi.priceRange)}
                    </span>
                  </div>
                </Link>
              </article>
            );
          })}
        </div>
      )}

      {/* Mobile Bottom Sheet Filter Drawer */}
      {filtersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter destinations"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center lg:hidden touch-none"
          onClick={() => setFiltersOpen(false)}
        >
          <div
            className="vg-sheet-enter w-full max-w-lg rounded-t-3xl bg-[var(--vg-surface)] border-t border-[var(--vg-border)] p-5 pt-2.5 pb-safe-bottom space-y-4 touch-pan-y overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-2" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold">{t(locale, 'filters')}</h2>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                aria-label="Close filters"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-[var(--vg-ink-muted)] mb-1">Region</label>
                <div className="grid grid-cols-3 gap-2">
                  {(['all', 'Region IX', 'BARMM'] as const).map((reg) => (
                    <button
                      key={reg}
                      type="button"
                      onClick={() => setRegion(reg)}
                      className={`min-h-[40px] rounded-xl text-xs font-bold cursor-pointer ${
                        region === reg
                          ? 'bg-[#BE123C] text-white'
                          : 'bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] text-[var(--vg-ink)]'
                      }`}
                    >
                      {reg === 'all' ? t(locale, 'allRegions') : reg}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="mob-prov" className="block text-xs font-bold text-[var(--vg-ink-muted)] mb-1">Province</label>
                <select id="mob-prov" value={province} onChange={(e) => setProvince(e.target.value)} className="vg-input text-xs font-bold">
                  <option value="all">{t(locale, 'allProvinces')}</option>
                  {PROVINCES.map((prov) => (
                    <option key={prov} value={prov}>{prov}</option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="mob-tier" className="block text-xs font-bold text-[var(--vg-ink-muted)] mb-1">Halal Assurance Tier</label>
                <select id="mob-tier" value={tier} onChange={(e) => setTier(e.target.value)} className="vg-input text-xs font-bold">
                  {tierOptions.map((tr) => (
                    <option key={tr.id} value={tr.id}>{tr.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRegion('all');
                  setProvince('all');
                  setTier('all');
                }}
                className="flex-1 min-h-[48px] rounded-xl vg-btn-secondary text-xs cursor-pointer"
              >
                {t(locale, 'resetFilters')}
              </button>
              <button
                type="button"
                onClick={() => setFiltersOpen(false)}
                className="flex-1 min-h-[48px] rounded-xl vg-btn-primary text-xs cursor-pointer"
              >
                {t(locale, 'applyFilters')} ({filtered.length})
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
