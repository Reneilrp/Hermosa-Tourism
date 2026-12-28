'use client';

import React from 'react';
import Link from 'next/link';
import { Heart, MapPin, ShieldCheck, Star } from 'lucide-react';
import { resolveAssetUrl } from '@/lib/api';
import { isPoiOpenNow, type EnrichedPoi } from '@/lib/homeHubHelpers';
import { t, translatePriceRange, type LocaleCode } from '@/lib/i18n';
import { HalalBadge } from '@/components/ui/HalalBadge';

interface PoiCardProps {
  poi: EnrichedPoi;
  locale: LocaleCode;
  isFav: boolean;
  onToggleFavorite: (poi: EnrichedPoi) => void;
  showFeaturedBadge?: boolean;
  showLiveStatusDot?: boolean;
}

export function PoiCard({
  poi,
  locale,
  isFav,
  onToggleFavorite,
  showFeaturedBadge = false,
  showLiveStatusDot = false,
}: PoiCardProps) {
  const openNow = isPoiOpenNow(poi);

  return (
    <article className="vg-card rounded-[20px] overflow-hidden flex flex-col h-full group transition-transform hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-slate-900">
        <Link href={`/places/${poi.customId}`} className="block w-full h-full">
          <img
            src={resolveAssetUrl(poi.imageUrl)}
            alt={poi.name}
            loading="lazy"
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </Link>
        {showFeaturedBadge && poi.isPromoted && (
          <span className="absolute top-3 start-3 inline-flex items-center gap-1 rounded-full bg-white/95 dark:bg-slate-900/90 text-[#BE123C] dark:text-[#FECB00] px-2.5 py-0.5 text-[10px] font-extrabold shadow-xs">
            ★ {t(locale, 'featuredBadge')}
          </span>
        )}
        <button
          type="button"
          onClick={() => onToggleFavorite(poi)}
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
            <span dir="auto" className="text-[11px] font-bold text-[#BE123C] dark:text-[#FECB00] truncate">
              {poi.province} · {poi.distanceKm < 100 ? `${poi.distanceKm.toFixed(1)} km` : poi.region}
            </span>
            <span className="inline-flex items-center gap-1 text-xs font-extrabold shrink-0">
              <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
              {poi.rating.toFixed(1)}
              <span className="text-[var(--vg-ink-muted)] font-normal">({poi.reviewCount})</span>
            </span>
          </div>
          <h3 dir="auto" className="text-base font-extrabold mt-0.5 line-clamp-1">
            {poi.name}
          </h3>
          {poi.cuisine && (
            <p dir="auto" className="text-xs text-[var(--vg-ink-muted)] line-clamp-1 mt-0.5">
              {poi.cuisine}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--vg-border)] text-xs">
          {showLiveStatusDot ? (
            <span className="inline-flex items-center gap-1.5 font-bold text-[11px] truncate">
              <span
                className={`w-2 h-2 rounded-full shrink-0 ${
                  openNow ? 'bg-emerald-500' : poi.isJumuahBreak ? 'bg-amber-500' : 'bg-slate-400'
                }`}
              />
              <span className={openNow ? 'text-[#076846] dark:text-emerald-400' : 'text-[var(--vg-ink-muted)]'}>
                {openNow ? t(locale, 'openNow') : poi.isJumuahBreak ? t(locale, 'jumuahBreak') : 'Closed'}
              </span>
            </span>
          ) : (
            <span dir="auto" className="text-[var(--vg-ink-muted)] truncate flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              {poi.address}
            </span>
          )}
          <span className="font-extrabold shrink-0 text-[var(--vg-ink)]">
            {translatePriceRange(locale, poi.priceRange)}
          </span>
        </div>
      </Link>
    </article>
  );
}
