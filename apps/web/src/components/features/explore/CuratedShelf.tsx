'use client';

import React from 'react';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { t, type LocaleCode } from '@/lib/i18n';

interface CuratedShelfProps {
  title: string;
  subtitle?: string;
  seeAllHref: string;
  locale: LocaleCode;
  children: React.ReactNode;
}

export function CuratedShelf({ title, subtitle, seeAllHref, locale, children }: CuratedShelfProps) {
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
        <Link
          href={seeAllHref}
          className="inline-flex items-center gap-0.5 text-xs font-bold text-[#BE123C] dark:text-[#FB7185] hover:underline shrink-0 py-1 min-h-[32px]"
        >
          <span>{t(locale, 'seeAll')}</span>
          <ChevronRight className="h-3.5 w-3.5 rtl:rotate-180" />
        </Link>
      </div>

      {/* Full-bleed horizontal snap rail on mobile (~1.3 peeking cards), spacious rail on desktop */}
      <div className="-mx-4 px-4 md:mx-0 md:px-0 flex gap-3.5 overflow-x-auto snap-x snap-mandatory pb-2 no-scrollbar">
        {children}
      </div>
    </section>
  );
}
