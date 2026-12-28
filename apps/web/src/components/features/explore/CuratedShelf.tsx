'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { t, type LocaleCode } from '@/lib/i18n';

interface CuratedShelfProps {
  title: string;
  subtitle?: string;
  seeAllHref: string;
  locale: LocaleCode;
  children: React.ReactNode;
}

export function CuratedShelf({ title, subtitle, seeAllHref, locale, children }: CuratedShelfProps) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(true);

  const updateScrollState = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const maxScroll = Math.max(0, el.scrollWidth - el.clientWidth);
    const pos = Math.abs(el.scrollLeft);
    setCanPrev(pos > 8);
    setCanNext(pos < maxScroll - 8);
  }, []);

  useEffect(() => {
    updateScrollState();
    window.addEventListener('resize', updateScrollState);
    return () => window.removeEventListener('resize', updateScrollState);
  }, [updateScrollState, children]);

  const scrollByStep = (direction: 'prev' | 'next') => {
    const el = railRef.current;
    if (!el) return;
    const isRtl = locale === 'ar';
    const step = Math.max(300, Math.round(el.clientWidth * 0.72));
    const delta = direction === 'next' ? (isRtl ? -step : step) : isRtl ? step : -step;
    el.scrollBy({ left: delta, behavior: 'smooth' });
  };

  return (
    <section className="space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-[17px] md:text-[19px] font-extrabold tracking-tight text-[var(--vg-ink)] leading-snug">
            {title}
          </h2>
          {subtitle && (
            <p className="text-xs text-[var(--vg-ink-muted)] mt-0.5">{subtitle}</p>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Desktop mouse carousel arrows */}
          <div className="hidden md:inline-flex items-center gap-1">
            <button
              type="button"
              onClick={() => scrollByStep('prev')}
              disabled={!canPrev}
              aria-label={`Scroll ${title} backward`}
              className="w-8 h-8 rounded-full vg-btn-secondary inline-flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => scrollByStep('next')}
              disabled={!canNext}
              aria-label={`Scroll ${title} forward`}
              className="w-8 h-8 rounded-full vg-btn-secondary inline-flex items-center justify-center disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
            >
              <ChevronRight className="h-4 w-4 rtl:rotate-180" />
            </button>
          </div>

          <Link
            href={seeAllHref}
            className="inline-flex items-center gap-0.5 text-xs font-bold text-[#BE123C] dark:text-[#FB7185] hover:underline shrink-0 py-1 min-h-[32px]"
          >
            <span>{t(locale, 'seeAll')}</span>
            <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
          </Link>
        </div>
      </div>

      {/* Full-bleed horizontal snap rail on mobile (~1.3 peeking cards), mouse + snap rail on desktop */}
      <div
        ref={railRef}
        onScroll={updateScrollState}
        className="-mx-4 px-4 md:mx-0 md:px-0 flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar"
      >
        {children}
      </div>
    </section>
  );
}
