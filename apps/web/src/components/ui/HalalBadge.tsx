'use client';

import React from 'react';
import { Landmark, ShieldCheck } from 'lucide-react';
import { HALAL_TIERS, type HalalTierCode } from '@vintago/shared';
import { t } from '@/lib/i18n';
import { resolvePoiBadgeMeta } from '@/lib/uiFormatters';
import { usePreferences } from '@/components/layout/PreferencesContext';

export function HalalBadge({
  tier,
  category,
  compact = false,
}: {
  tier: string;
  category?: string;
  compact?: boolean;
}) {
  const { locale } = usePreferences();
  const meta = resolvePoiBadgeMeta(category, tier);
  if (!meta.useHalalTier) {
    const localizedLabel =
      locale === 'en'
        ? meta.label
        : meta.label === 'Interfaith Shrine'
          ? t(locale, 'interfaithShrine')
          : t(locale, 'culturalHeritage');
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap border border-slate-200"
        style={{ backgroundColor: meta.bg, color: meta.color }}
      >
        <Landmark className="w-3 h-3 shrink-0" />
        <span>{localizedLabel}</span>
      </span>
    );
  }

  const tierKey: HalalTierCode = (tier as HalalTierCode) in HALAL_TIERS ? (tier as HalalTierCode) : 'tier4';
  const info = HALAL_TIERS[tierKey];
  const label =
    locale === 'en'
      ? compact
        ? info.shortLabel
        : info.label
      : t(locale, compact ? `${tierKey}Compact` : tierKey);

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap"
      style={{ backgroundColor: info.bg, color: info.color }}
    >
      <ShieldCheck className="w-3 h-3 shrink-0" />
      <span>{label}</span>
    </span>
  );
}
