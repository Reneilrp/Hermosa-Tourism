'use client';

import React from 'react';
import { Compass } from 'lucide-react';

export function BrandWordmark({ light = false, subtitle }: { light?: boolean; subtitle?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#BF1F46] via-[#E82955] to-[#FECB00] flex items-center justify-center shadow-md shadow-[#BF1F46]/25 border border-[#FECB00]/40">
        <Compass className="w-5 h-5 text-white" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`text-base font-extrabold tracking-tight ${
            light ? 'text-white' : 'text-[var(--vg-ink)]'
          }`}
          style={{ fontFamily: 'var(--font-brand), sans-serif' }}
        >
          Vinta<span className="text-[#BF1F46] dark:text-[#FECB00]">Go</span>
        </span>
        {subtitle && (
          <span className={`text-[10px] font-semibold mt-0.5 ${light ? 'text-[#FFDEF6]' : 'text-[var(--vg-ink-muted)]'}`}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
