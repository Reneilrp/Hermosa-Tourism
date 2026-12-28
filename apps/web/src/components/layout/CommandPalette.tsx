'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Compass, MapPin, Search, Sparkles, Ticket, X } from 'lucide-react';
import { usePreferences } from './PreferencesContext';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { useModalBackButton } from '@/lib/useModalBackButton';

export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const { offlineBundle } = usePreferences();
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useModalBackButton(open, onClose, 'cmdk-palette');

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setTimeout(() => inputRef.current?.focus(), 20);
  }, [open]);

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
        className="vg-modal-enter w-full max-w-xl rounded-3xl bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 px-4 py-3 border-b border-[var(--vg-border)]">
          <Search className="w-5 h-5 text-[#BE123C] shrink-0" />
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

        <div className="max-h-[60dvh] overflow-y-auto touch-pan-y overscroll-contain p-3 space-y-1">
          {matches.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => go(`/places/${p.customId}`)}
              className="w-full text-left flex items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5 hover:bg-[var(--vg-surface-tint)] transition-colors cursor-pointer"
            >
              <div className="min-w-0">
                <p dir="auto" className="text-sm font-bold text-[var(--vg-ink)] truncate">{p.name}</p>
                <p className="text-xs text-[var(--vg-ink-muted)] truncate flex items-center gap-1">
                  <MapPin className="w-3 h-3 shrink-0" />
                  {p.province} · {p.address}
                </p>
              </div>
              <HalalBadge tier={p.tier} category={p.category} compact />
            </button>
          ))}

          <div className="pt-2 mt-2 border-t border-[var(--vg-border)] space-y-1">
            <p className="px-3 text-[11px] font-bold uppercase tracking-wider text-[var(--vg-ink-muted)]">
              Quick Jump
            </p>
            {[
              { href: '/map', label: 'Interactive Regional Map', icon: MapPin },
              { href: '/qibla', label: 'Qibla Compass & Prayer Times', icon: Compass },
              { href: '/concierge', label: 'Ask VintaGo AI Concierge', icon: Sparkles },
              { href: '/packages', label: 'Browse Accredited Tour Packages', icon: Ticket },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.href}
                  type="button"
                  onClick={() => go(item.href)}
                  className="w-full flex items-center justify-between gap-3 rounded-xl px-3 py-2.5 text-xs font-bold text-[var(--vg-ink)] hover:bg-[var(--vg-surface-tint)] transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="w-4 h-4 text-[var(--vg-ink-muted)]" />
                    {item.label}
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-[var(--vg-ink-muted)]" />
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
