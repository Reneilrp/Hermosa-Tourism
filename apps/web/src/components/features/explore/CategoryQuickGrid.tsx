'use client';

import React from 'react';
import Link from 'next/link';
import { Building2, Compass, Landmark, ShoppingBag, Ticket, Utensils } from 'lucide-react';
import { t, type LocaleCode } from '@/lib/i18n';

interface CategoryQuickGridProps {
  locale: LocaleCode;
  province?: string;
}

const QUICK_TILES = [
  {
    id: 'dining',
    labelKey: 'tileHalalFood',
    baseHref: '/explore?category=dining',
    isCategory: true,
    icon: Utensils,
    iconBg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
  },
  {
    id: 'mosques',
    labelKey: 'tileMosques',
    baseHref: '/explore?category=mosques',
    isCategory: true,
    icon: Building2,
    iconBg: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400',
  },
  {
    id: 'heritage',
    labelKey: 'tileHeritage',
    baseHref: '/explore?category=heritage',
    isCategory: true,
    icon: Landmark,
    iconBg: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400',
  },
  {
    id: 'markets',
    labelKey: 'tileSouks',
    baseHref: '/explore?category=markets',
    isCategory: true,
    icon: ShoppingBag,
    iconBg: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200',
  },
  {
    id: 'packages',
    labelKey: 'tilePackages',
    baseHref: '/packages',
    isCategory: false,
    icon: Ticket,
    iconBg: 'bg-rose-50 text-[#BE123C] dark:bg-rose-500/15 dark:text-rose-400',
  },
  {
    id: 'qibla',
    labelKey: 'tileQibla',
    baseHref: '/qibla',
    isCategory: false,
    icon: Compass,
    iconBg: 'bg-slate-100 text-slate-700 dark:bg-white/10 dark:text-slate-200',
  },
] as const;

export function CategoryQuickGrid({ locale, province = 'all' }: CategoryQuickGridProps) {
  return (
    <section aria-label="Quick categories" className="grid grid-cols-3 md:grid-cols-6 gap-2.5 md:gap-3">
      {QUICK_TILES.map(({ id, labelKey, baseHref, isCategory, icon: Icon, iconBg }) => {
        const href =
          isCategory && province !== 'all'
            ? `${baseHref}&province=${encodeURIComponent(province)}`
            : baseHref;
        return (
          <Link
            key={id}
            href={href}
            className="group flex flex-col items-center justify-center gap-2 rounded-2xl bg-[var(--vg-surface)] border border-[var(--vg-border)] px-2 py-3.5 text-center shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-[var(--vg-border-strong)] active:scale-[0.97] transition-all duration-150 min-h-[96px]"
          >
            <span
              className={`flex h-11 w-11 items-center justify-center rounded-xl ${iconBg} transition-transform duration-150 group-hover:scale-105`}
            >
              <Icon className="h-5 w-5" strokeWidth={1.9} />
            </span>
            <span className="text-[12.5px] font-semibold leading-tight text-[var(--vg-ink)]">
              {t(locale, labelKey)}
            </span>
          </Link>
        );
      })}
    </section>
  );
}
