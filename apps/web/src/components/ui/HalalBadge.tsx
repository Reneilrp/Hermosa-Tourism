'use client';

import React from 'react';
import { Landmark, ShieldCheck } from 'lucide-react';
import { HALAL_TIERS, type HalalTierCode } from '@vintago/shared';
import { resolvePoiBadgeMeta } from '@/lib/uiFormatters';

export function HalalBadge({
  tier,
  category,
  compact = false,
}: {
  tier: string;
  category?: string;
  compact?: boolean;
}) {
  const meta = resolvePoiBadgeMeta(category, tier);
  if (!meta.useHalalTier) {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap border border-slate-200"
        style={{ backgroundColor: meta.bg, color: meta.color }}
      >
        <Landmark className="w-3 h-3 shrink-0" />
        <span>{meta.label}</span>
      </span>
    );
  }

  const info = HALAL_TIERS[(tier as HalalTierCode) in HALAL_TIERS ? (tier as HalalTierCode) : 'tier4'];
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold whitespace-nowrap"
      style={{ backgroundColor: info.bg, color: info.color }}
    >
      <ShieldCheck className="w-3 h-3 shrink-0" />
      <span>{compact ? info.shortLabel : info.label}</span>
    </span>
  );
}
