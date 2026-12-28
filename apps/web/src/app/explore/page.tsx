'use client';

import React, { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowLeft,
  ChevronDown,
  Map as MapIcon,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { haversineDistanceKm, PROVINCES } from '@vintago/shared';
import { apiFetch } from '@/lib/api';
import {
  buildHomeHubShelves,
  isPoiOpenNow,
  matchesHubCategory,
  selectActiveConfirmedPass,
  sortByPopularity,
  type EnrichedPoi,
} from '@/lib/homeHubHelpers';
import { t, translatePrayerName } from '@/lib/i18n';
import {
  readGuestPasses,
  readOfflinePasses,
  saveOfflinePasses,
  type OfflinePoiSummary,
  type OfflineTourPass,
} from '@/lib/offlineSync';
import { OptimisticToggleGuard } from '@/lib/optimisticToggle';
import { getSwrEpoch, readSwr, writeSwrScoped } from '@/lib/swrCache';
import { useModalBackButton } from '@/lib/useModalBackButton';
import { CategoryQuickGrid } from '@/components/features/explore/CategoryQuickGrid';
import { CuratedShelf } from '@/components/features/explore/CuratedShelf';
import { ActivePassBanner, ConciergePromptBanner } from '@/components/features/explore/HomeBanners';
import { PoiCard } from '@/components/features/explore/PoiCard';
import { PoiCardSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface ApiBookingBrief {
  bookingReference: string;
  voucherCode: string | null;
  voucherQrToken: string | null;
  travelDate: string;
  paxCount: number;
  status: string;
  paymentStatus: string;
  userName: string;
  package: { title: string };
}

function ExploreHubInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, locale, offlineBundle, favoriteIds, setFavoriteIds, userCoords, prayers } = usePreferences();
  const { pushToast } = useToast();
  const scope = user ? `user:${user.id}` : 'guest';

  const urlCategory = searchParams.get('category') || '';
  const urlFeatured = searchParams.get('featured') === 'true';
  const urlSort = searchParams.get('sort') || '';
  const urlProvince = searchParams.get('province') || '';
  const urlQuery = searchParams.get('q') || '';

  const [pois, setPois] = useState<OfflinePoiSummary[]>(
    () => readSwr<OfflinePoiSummary[]>(scope, '/pois') ?? offlineBundle?.pois ?? []
  );
  const [loading, setLoading] = useState(pois.length === 0);
  const [province, setProvince] = useState(urlProvince || 'all');
  const [region, setRegion] = useState('all');
  const [tier, setTier] = useState('all');
  const [openNow, setOpenNow] = useState(false);
  const [mosqueFilter, setMosqueFilter] = useState<'nearest' | 'wudu_female' | 'ac'>('nearest');
  const [heritageSub, setHeritageSub] = useState<'all' | 'church' | 'cultural'>('all');
  const [search, setSearch] = useState(urlQuery);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [activePass, setActivePass] = useState<OfflineTourPass | null>(null);

  useModalBackButton(filtersOpen, () => setFiltersOpen(false), 'explore-filters');

  const guardRef = useRef(new OptimisticToggleGuard());
  const favIdsRef = useRef(favoriteIds);
  favIdsRef.current = favoriteIds;

  // Sync province/sub-filters when URL params change
  useEffect(() => {
    if (urlProvince) setProvince(urlProvince);
    setHeritageSub('all');
    setMosqueFilter('nearest');
    if (urlCategory !== 'dining') setTier('all');
  }, [urlCategory, urlProvince]);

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

  // Surface active confirmed QR voucher banner on Home Hub (Grab/airline style)
  useEffect(() => {
    if (!user) {
      setActivePass(selectActiveConfirmedPass(readGuestPasses()));
      return;
    }
    const cached = readOfflinePasses(user.id)?.passes ?? [];
    setActivePass(selectActiveConfirmedPass(cached));

    apiFetch<{ success: boolean; data: ApiBookingBrief[] }>('/my/bookings')
      .then((res) => {
        if (Array.isArray(res.data)) {
          const mapped: OfflineTourPass[] = res.data.map((b) => ({
            bookingReference: b.bookingReference,
            voucherCode: b.voucherCode,
            qrCodePayload: b.voucherQrToken,
            packageTitle: b.package?.title ?? 'Zamboanga Tour Package',
            travelDate: b.travelDate,
            paxCount: b.paxCount,
            status: b.status,
            paymentStatus: b.paymentStatus,
            leadTouristName: b.userName,
          }));
          saveOfflinePasses(user.id, mapped);
          setActivePass(selectActiveConfirmedPass(mapped));
        }
      })
      .catch(() => {});
  }, [user]);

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

  const shelves = useMemo(
    () =>
      buildHomeHubShelves(pois, {
        province,
        region,
        openNow,
        lat: userCoords.lat,
        lng: userCoords.lng,
      }),
    [pois, province, region, openNow, userCoords.lat, userCoords.lng]
  );

  const isCategoryOrFilteredView = Boolean(
    urlCategory || urlFeatured || urlSort || search.trim() || region !== 'all' || tier !== 'all'
  );

  const categoryResults: EnrichedPoi[] = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list: EnrichedPoi[] = pois
      .filter((p) => {
        if (region !== 'all' && p.region !== region) return false;
        if (province !== 'all' && p.province !== province) return false;
        if (openNow && !isPoiOpenNow(p)) return false;
        if (urlFeatured && !p.isPromoted && !p.ra9593Compliant) return false;
        if (urlCategory) {
          if (urlCategory === 'heritage' && heritageSub !== 'all') {
            if (p.category !== heritageSub) return false;
          } else if (!matchesHubCategory(p.category, urlCategory)) {
            return false;
          }
        }
        if (tier !== 'all' && p.tier !== tier) return false;
        if (urlCategory === 'mosques') {
          const codes = new Set((p.amenities ?? []).map((a) => a.code));
          if (mosqueFilter === 'wudu_female' && !codes.has('female_section') && !codes.has('wudu_area') && !codes.has('massive_wudu')) {
            return false;
          }
          if (mosqueFilter === 'ac' && !codes.has('air_conditioned')) return false;
        }
        if (q) {
          const hay = `${p.name} ${p.cuisine ?? ''} ${p.address} ${p.province} ${p.description ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .map((p) => ({
        ...p,
        distanceKm: haversineDistanceKm(userCoords.lat, userCoords.lng, p.latitude, p.longitude),
      }));

    if (urlSort === 'popular') return sortByPopularity(list);
    if (urlFeatured) {
      return [...list].sort((a, b) => Number(Boolean(b.isPromoted)) - Number(Boolean(a.isPromoted)) || a.distanceKm - b.distanceKm);
    }
    return list.sort((a, b) => a.distanceKm - b.distanceKm);
  }, [
    pois,
    region,
    province,
    openNow,
    urlFeatured,
    urlCategory,
    heritageSub,
    tier,
    mosqueFilter,
    search,
    userCoords.lat,
    userCoords.lng,
    urlSort,
  ]);

  const activeFilterCount =
    (region !== 'all' ? 1 : 0) +
    (province !== 'all' ? 1 : 0) +
    (tier !== 'all' ? 1 : 0) +
    (openNow ? 1 : 0);

  const tierOptions = [
    { id: 'all', label: t(locale, 'allTiers') },
    { id: 'tier1', label: `Tier 1 · ${t(locale, 'tier1')}` },
    { id: 'tier2', label: `Tier 2 · ${t(locale, 'tier2')}` },
    { id: 'tier3', label: `Tier 3 · ${t(locale, 'tier3')}` },
    { id: 'tier4', label: `Tier 4 · ${t(locale, 'tier4')}` },
  ];

  const categoryHeading = useMemo(() => {
    if (urlCategory === 'dining') return t(locale, 'tileHalalFood');
    if (urlCategory === 'mosques') return t(locale, 'tileMosques');
    if (urlCategory === 'heritage') return t(locale, 'church');
    if (urlCategory === 'markets') return t(locale, 'market');
    if (urlFeatured) return t(locale, 'shelfFeatured');
    if (urlSort === 'popular') return t(locale, 'shelfPopular');
    return t(locale, 'allPlaces');
  }, [urlCategory, urlFeatured, urlSort, locale]);

  const popularHeading =
    province === 'all'
      ? `${t(locale, 'shelfPopular')} · ${t(locale, 'regionZamboangaBarmm')}`
      : `${t(locale, 'shelfPopular')} · ${province}`;

  const resetToHome = () => {
    setSearch('');
    setRegion('all');
    setTier('all');
    setOpenNow(false);
    setHeritageSub('all');
    setMosqueFilter('nearest');
    router.push('/explore');
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 pb-6 space-y-5 vg-reveal">
      {/* 1. Top Utility Row: Province Context Switcher + 1-Tap Open Now Toggle */}
      <div className="flex items-center justify-between gap-2">
        <div className="relative inline-flex items-center min-w-0 max-w-[62%] sm:max-w-none">
          <MapPin className="w-3.5 h-3.5 text-[#BE123C] absolute start-3 pointer-events-none" />
          <select
            aria-label="Select province context"
            value={province}
            onChange={(e) => setProvince(e.target.value)}
            className="appearance-none w-full min-h-[38px] ps-8 pe-7 rounded-full bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] text-xs font-extrabold text-[var(--vg-ink)] truncate cursor-pointer shadow-[0_1px_2px_rgba(15,23,42,0.04)]"
          >
            <option value="all">{t(locale, 'allZambasulta')}</option>
            {PROVINCES.map((prov) => (
              <option key={prov} value={prov}>
                {prov}
              </option>
            ))}
          </select>
          <ChevronDown className="w-3.5 h-3.5 text-[var(--vg-ink-muted)] absolute end-2.5 pointer-events-none" />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            aria-pressed={openNow}
            onClick={() => setOpenNow((v) => !v)}
            className={`whitespace-nowrap shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all active:scale-[0.97] cursor-pointer ${
              openNow
                ? 'bg-[#076846] text-white shadow-xs'
                : 'bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] text-[var(--vg-ink)] hover:bg-slate-50 dark:hover:bg-[var(--vg-surface-tint)]'
            }`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${openNow ? 'bg-emerald-300' : 'bg-emerald-500'}`} />
            <span>{t(locale, 'openNow')}</span>
          </button>

          <Link
            href="/map"
            className="hidden md:inline-flex min-h-[38px] px-3.5 rounded-full vg-btn-secondary text-xs items-center gap-1.5"
          >
            <MapIcon className="w-3.5 h-3.5 text-[#BE123C]" />
            <span>{t(locale, 'map')}</span>
          </Link>
        </div>
      </div>

      {/* 2. Search Bar + Filters Trigger */}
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

        <button
          type="button"
          onClick={() => setFiltersOpen(true)}
          aria-label="Open discovery filters"
          className="min-h-[44px] px-3.5 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <SlidersHorizontal className="w-4 h-4 text-[#BE123C]" />
          <span>{t(locale, 'filters')}</span>
          {activeFilterCount > 0 && (
            <span className="rounded-full bg-[#BE123C] text-white px-1.5 py-0.5 text-[10px] font-extrabold leading-none">
              {activeFilterCount}
            </span>
          )}
        </button>
      </div>

      {/* HOME HUB MODE (default /explore) vs. DEDICATED CATEGORY / FILTERED VIEW */}
      {!isCategoryOrFilteredView ? (
        <div className="space-y-6">
          {/* 3. Conditional Active QR Pass Floating Strip */}
          {activePass && (
            <ActivePassBanner
              code={activePass.bookingReference}
              title={activePass.packageTitle}
              guestToken={activePass.guestAccessToken}
              locale={locale}
            />
          )}

          {/* 4. 6-Tile GCash-Style Quick-Category Grid */}
          <CategoryQuickGrid locale={locale} province={province} />

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <PoiCardSkeleton />
              <PoiCardSkeleton />
              <PoiCardSkeleton />
            </div>
          ) : shelves.totalInScope === 0 ? (
            <div className="vg-card rounded-2xl p-8 text-center space-y-3">
              <p className="text-base font-extrabold">No open destinations match this filter</p>
              <p className="text-xs text-[var(--vg-ink-muted)]">
                Switch back to All ZAMBASULTA or turn off Open Now to browse all verified venues.
              </p>
              <button
                type="button"
                onClick={() => {
                  setProvince('all');
                  setOpenNow(false);
                }}
                className="min-h-[44px] px-5 rounded-xl vg-btn-primary text-xs cursor-pointer"
              >
                {t(locale, 'resetFilters')}
              </button>
            </div>
          ) : (
            <>
              {/* Shelf 1: Featured & DOT Accredited (RA 9593 Gate) */}
              {shelves.featured.length > 0 && (
                <CuratedShelf
                  title={t(locale, 'shelfFeatured')}
                  subtitle={t(locale, 'shelfFeaturedSub')}
                  seeAllHref={
                    province !== 'all'
                      ? `/explore?featured=true&province=${encodeURIComponent(province)}`
                      : '/explore?featured=true'
                  }
                  locale={locale}
                >
                  {shelves.featured.map((poi) => (
                    <div key={poi.id} className="w-[74vw] max-w-[280px] md:w-[300px] shrink-0 snap-start">
                      <PoiCard
                        poi={poi}
                        locale={locale}
                        isFav={favoriteIds.includes(poi.id)}
                        onToggleFavorite={(p) => void toggleFavorite(p)}
                        showFeaturedBadge
                      />
                    </div>
                  ))}
                </CuratedShelf>
              )}

              {/* Shelf 2: Most Popular */}
              {shelves.popular.length > 0 && (
                <CuratedShelf
                  title={popularHeading}
                  subtitle={t(locale, 'shelfPopularSub')}
                  seeAllHref={
                    province !== 'all'
                      ? `/explore?sort=popular&province=${encodeURIComponent(province)}`
                      : '/explore?sort=popular'
                  }
                  locale={locale}
                >
                  {shelves.popular.map((poi) => (
                    <div key={poi.id} className="w-[74vw] max-w-[280px] md:w-[300px] shrink-0 snap-start">
                      <PoiCard
                        poi={poi}
                        locale={locale}
                        isFav={favoriteIds.includes(poi.id)}
                        onToggleFavorite={(p) => void toggleFavorite(p)}
                      />
                    </div>
                  ))}
                </CuratedShelf>
              )}

              {/* Mid-Feed AI Concierge Prompt Card (between Shelf 2 and Shelf 3) */}
              <ConciergePromptBanner locale={locale} />

              {/* Shelf 3: Certified Halal Dining (with live Open Now green dot synced from Merchant Hub) */}
              {shelves.certifiedDining.length > 0 && (
                <CuratedShelf
                  title={t(locale, 'shelfDining')}
                  subtitle={t(locale, 'shelfDiningSub')}
                  seeAllHref={
                    province !== 'all'
                      ? `/explore?category=dining&province=${encodeURIComponent(province)}`
                      : '/explore?category=dining'
                  }
                  locale={locale}
                >
                  {shelves.certifiedDining.map((poi) => (
                    <div key={poi.id} className="w-[74vw] max-w-[280px] md:w-[300px] shrink-0 snap-start">
                      <PoiCard
                        poi={poi}
                        locale={locale}
                        isFav={favoriteIds.includes(poi.id)}
                        onToggleFavorite={(p) => void toggleFavorite(p)}
                        showLiveStatusDot
                      />
                    </div>
                  ))}
                </CuratedShelf>
              )}

              {/* Shelf 4: Nearest Mosques & Prayer Spaces (with live next prayer time in subtitle) */}
              {shelves.nearestMosques.length > 0 && (
                <CuratedShelf
                  title={t(locale, 'shelfMosques')}
                  subtitle={`${t(locale, 'nextPrayer')}: ${translatePrayerName(locale, prayers.nextPrayer.name)} ${prayers.nextPrayer.time}`}
                  seeAllHref={
                    province !== 'all'
                      ? `/explore?category=mosques&province=${encodeURIComponent(province)}`
                      : '/explore?category=mosques'
                  }
                  locale={locale}
                >
                  {shelves.nearestMosques.map((poi) => (
                    <div key={poi.id} className="w-[74vw] max-w-[280px] md:w-[300px] shrink-0 snap-start">
                      <PoiCard
                        poi={poi}
                        locale={locale}
                        isFav={favoriteIds.includes(poi.id)}
                        onToggleFavorite={(p) => void toggleFavorite(p)}
                      />
                    </div>
                  ))}
                </CuratedShelf>
              )}
            </>
          )}
        </div>
      ) : (
        /* DEDICATED CATEGORY / FILTERED VIEW */
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={resetToHome}
                className="min-h-[40px] px-3.5 rounded-full vg-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
                <span>{t(locale, 'backHome')}</span>
              </button>
              <div>
                <h1 className="text-lg sm:text-xl font-extrabold leading-tight">
                  {categoryHeading}
                </h1>
                <p className="text-xs font-semibold text-[var(--vg-ink-muted)]">
                  {categoryResults.length} {t(locale, 'verifiedCount')}
                  {urlCategory === 'mosques'
                    ? ` · ${t(locale, 'nextPrayer')}: ${translatePrayerName(locale, prayers.nextPrayer.name)} ${prayers.nextPrayer.time}`
                    : ''}
                </p>
              </div>
            </div>
          </div>

          {/* Category-Tailored Sub-Filter Chips */}
          {urlCategory === 'dining' && (
            <div className="vg-scroll-fade flex gap-2 overflow-x-auto no-scrollbar pb-0.5 pe-6">
              {[
                { id: 'all', label: t(locale, 'allTiers') },
                { id: 'tier1', label: t(locale, 'tier1Compact') },
                { id: 'tier2', label: t(locale, 'tier2Compact') },
                { id: 'tier3', label: t(locale, 'tier3Compact') },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setTier(chip.id)}
                  className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold cursor-pointer ${
                    tier === chip.id
                      ? 'bg-[#BE123C] text-white'
                      : 'bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] text-[var(--vg-ink)]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {urlCategory === 'mosques' && (
            <div className="vg-scroll-fade flex gap-2 overflow-x-auto no-scrollbar pb-0.5 pe-6">
              {[
                { id: 'nearest', label: 'Nearest First' },
                { id: 'wudu_female', label: 'Wudu & Female Hall' },
                { id: 'ac', label: 'Air-Cooled Prayer Hall' },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setMosqueFilter(chip.id as typeof mosqueFilter)}
                  className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold cursor-pointer ${
                    mosqueFilter === chip.id
                      ? 'bg-[#BE123C] text-white'
                      : 'bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] text-[var(--vg-ink)]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {urlCategory === 'heritage' && (
            <div className="vg-scroll-fade flex gap-2 overflow-x-auto no-scrollbar pb-0.5 pe-6">
              {[
                { id: 'all', label: 'All Heritage' },
                { id: 'church', label: t(locale, 'church') },
                { id: 'cultural', label: t(locale, 'cultural') },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setHeritageSub(chip.id as typeof heritageSub)}
                  className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold cursor-pointer ${
                    heritageSub === chip.id
                      ? 'bg-[#BE123C] text-white'
                      : 'bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] text-[var(--vg-ink)]'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          )}

          {/* Full Vertical 3-Column Desktop / 1-Column Mobile POI Grid */}
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {Array.from({ length: 6 }).map((_, idx) => (
                <PoiCardSkeleton key={idx} />
              ))}
            </div>
          ) : categoryResults.length === 0 ? (
            <div className="vg-card rounded-2xl p-8 text-center space-y-3">
              <p className="text-base font-extrabold">No matching places found</p>
              <p className="text-xs text-[var(--vg-ink-muted)]">
                Try clearing filters or switching back to All ZAMBASULTA to explore all verified destinations.
              </p>
              <button
                type="button"
                onClick={resetToHome}
                className="min-h-[44px] px-5 rounded-xl vg-btn-primary text-xs cursor-pointer"
              >
                {t(locale, 'resetFilters')}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {categoryResults.map((poi) => (
                <PoiCard
                  key={poi.id}
                  poi={poi}
                  locale={locale}
                  isFav={favoriteIds.includes(poi.id)}
                  onToggleFavorite={(p) => void toggleFavorite(p)}
                  showFeaturedBadge={urlFeatured}
                  showLiveStatusDot={urlCategory === 'dining'}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Universal Filter Bottom Sheet (Mobile & Desktop quick filter modal) */}
      {filtersOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Filter destinations"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end sm:items-center justify-center touch-none"
          onClick={() => setFiltersOpen(false)}
        >
          <div
            className="vg-sheet-enter w-full max-w-lg rounded-t-3xl sm:rounded-3xl bg-[var(--vg-surface)] border-t sm:border border-[var(--vg-border)] p-5 pt-2.5 sm:pt-5 pb-safe-bottom space-y-4 touch-pan-y overscroll-contain"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-1 sm:hidden" />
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
                    <option key={prov} value={prov}>
                      {prov}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="mob-tier" className="block text-xs font-bold text-[var(--vg-ink-muted)] mb-1">Halal Assurance Tier</label>
                <select id="mob-tier" value={tier} onChange={(e) => setTier(e.target.value)} className="vg-input text-xs font-bold">
                  {tierOptions.map((tr) => (
                    <option key={tr.id} value={tr.id}>
                      {tr.label}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-center justify-between rounded-xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-3.5 py-3 text-xs font-bold cursor-pointer">
                <span>{t(locale, 'openNow')}</span>
                <input
                  type="checkbox"
                  checked={openNow}
                  onChange={(e) => setOpenNow(e.target.checked)}
                  className="w-4 h-4 accent-[#076846]"
                />
              </label>
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setRegion('all');
                  setProvince('all');
                  setTier('all');
                  setOpenNow(false);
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
                {t(locale, 'applyFilters')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ExplorePage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-5">
          <div className="h-11 w-full rounded-xl vg-skeleton" />
          <div className="grid grid-cols-3 md:grid-cols-6 gap-2.5">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="h-24 rounded-2xl vg-skeleton" />
            ))}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            <PoiCardSkeleton />
            <PoiCardSkeleton />
            <PoiCardSkeleton />
          </div>
        </div>
      }
    >
      <ExploreHubInner />
    </Suspense>
  );
}
