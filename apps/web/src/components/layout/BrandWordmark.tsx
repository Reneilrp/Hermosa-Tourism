'use client';

import React from 'react';
import { Compass } from 'lucide-react';

export function BrandWordmark({ light = false, subtitle }: { light?: boolean; subtitle?: string }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <span className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#BE123C] via-[#E11D48] to-[#FECB00] flex items-center justify-center shadow-sm border border-white/25">
        <Compass className="w-5 h-5 text-white" />
      </span>
      <span className="flex flex-col leading-none">
        <span
          className={`text-base font-extrabold tracking-tight ${
            light ? 'text-white' : 'text-[var(--vg-ink)]'
          }`}
          style={{ fontFamily: 'var(--font-brand), sans-serif' }}
        >
          Vinta<span className={light ? 'text-[#FECB00]' : 'text-[#BE123C] dark:text-[#FECB00]'}>Go</span>
        </span>
        {subtitle && (
          <span className={`text-[10px] font-semibold mt-0.5 ${light ? 'text-white/80' : 'text-[var(--vg-ink-muted)]'}`}>
            {subtitle}
          </span>
        )}
      </span>
    </span>
  );
}
