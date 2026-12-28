'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Compass, MapPin, Search, Sparkles, Ticket, X } from 'lucide-react';
import { usePreferences } from './PreferencesContext';
import { HalalBadge } from '@/components/ui/HalalBadge';

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { offlineBundle } = usePreferences();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setTimeout(() => inputRef.current?.focus(), 20);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  const matches = useMemo(() => {
    const pois = offlineBundle?.pois ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return pois.slice(0, 6);
    return pois
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.province.toLowerCase().includes(q) ||
          (p.cuisine ?? '').toLowerCase().includes(q) ||
          p.address.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [offlineBundle, query]);

  if (!open) return null;

  const go = (href: string) => {
    onClose();
    router.push(href);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick search Zamboanga places"
      className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-start justify-center pt-14 sm:pt-20 px-4 touch-none"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-3xl bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--vg-border)]">
          <Search className="w-5 h-5 text-[#BF1F46] shrink-0" />
          <input
            ref={inputRef}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Halal restaurants, mosques, Fort Pilar, Satti..."
            className="w-full bg-transparent outline-none text-[var(--vg-ink)] placeholder:text-[var(--vg-ink-muted)]"
          />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close quick search"
            className="min-w-[40px] min-h-[40px] rounded-xl flex items-center justify-center hover:bg-[var(--vg-surface-tint)] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="max-h-[60dvh] overflow-y-auto touch-pan-y overscroll-contain p-3 space-y-1.5">
          {matches.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => go(`/places/${p.customId}`)}
              className="w-full text-left flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 hover:bg-[var(--vg-surface-tint)] transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-[var(--vg-ink)] truncate">{p.name}</p>
                <p className="text-xs text-[var(--vg-ink-muted)] truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {p.province} · {p.address}
                </p>
              </div>
              <HalalBadge tier={p.tier} compact />
            </button>
          ))}

          <div className="pt-2 mt-2 border-t border-[var(--vg-border)] grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => go('/map')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--vg-surface-tint)] py-2.5 text-xs font-bold hover:border-[#BF1F46] border border-[var(--vg-border)] cursor-pointer"
            >
              <MapPin className="w-3.5 h-3.5 text-[#BF1F46]" /> Live Map
            </button>
            <button
              type="button"
              onClick={() => go('/qibla')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--vg-surface-tint)] py-2.5 text-xs font-bold border border-[var(--vg-border)] cursor-pointer"
            >
              <Compass className="w-3.5 h-3.5 text-[#0B875B]" /> Qibla
            </button>
            <button
              type="button"
              onClick={() => go('/concierge')}
              className="flex items-center justify-center gap-1.5 rounded-xl bg-[var(--vg-surface-tint)] py-2.5 text-xs font-bold border border-[var(--vg-border)] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#FECB00]" /> AI Guide
            </button>
          </div>
          <button
            type="button"
            onClick={() => go('/packages')}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#433458] text-white py-2.5 text-xs font-bold cursor-pointer"
          >
            <Ticket className="w-3.5 h-3.5 text-[#FECB00]" /> Browse Accredited Tour Packages
          </button>
        </div>
      </div>
    </div>
  );
}
