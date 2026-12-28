'use client';

import React from 'react';
import Link from 'next/link';
import { QrCode, Sparkles } from 'lucide-react';
import { t, type LocaleCode } from '@/lib/i18n';

export function ActivePassBanner({
  code,
  title,
  guestToken,
  locale,
}: {
  code: string;
  title: string;
  guestToken?: string;
  locale: LocaleCode;
}) {
  const href = guestToken
    ? `/passes/${encodeURIComponent(code)}?token=${encodeURIComponent(guestToken)}`
    : `/passes/${encodeURIComponent(code)}`;

  return (
    <Link
      href={href}
      className="flex items-center justify-between gap-3 rounded-2xl bg-slate-900 dark:bg-[#261B38] text-white px-4 py-3 shadow-sm hover:bg-slate-800 dark:hover:bg-[#312349] active:scale-[0.99] transition-all"
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="w-10 h-10 rounded-xl bg-white/10 text-emerald-400 flex items-center justify-center shrink-0">
          <QrCode className="w-5 h-5" />
        </span>
        <div className="min-w-0">
          <p className="truncate text-[10.5px] font-bold uppercase tracking-wide text-emerald-400">
            {t(locale, 'activePassEyebrow')}
          </p>
          <p className="truncate text-sm font-bold">{title}</p>
        </div>
      </div>
      <span className="shrink-0 rounded-xl bg-[#BE123C] px-3.5 py-2 text-xs font-extrabold text-white">
        {t(locale, 'openQr')}
      </span>
    </Link>
  );
}

export function ConciergePromptBanner({ locale }: { locale: LocaleCode }) {
  const prompts = [
    t(locale, 'aiPromptSatti'),
    t(locale, 'aiPromptTrail'),
    t(locale, 'aiPromptMass'),
  ];

  return (
    <section className="rounded-2xl bg-[var(--vg-surface)] border border-[var(--vg-border)] p-4 md:p-5 shadow-[0_1px_4px_rgba(15,23,42,0.04)]">
      <div className="flex items-start gap-2.5 mb-3">
        <span className="w-9 h-9 rounded-xl bg-[var(--vg-accent-tint)] text-[#BE123C] dark:text-[#FB7185] flex items-center justify-center shrink-0">
          <Sparkles className="w-4 h-4" />
        </span>
        <div>
          <h3 className="text-sm md:text-base font-extrabold text-[var(--vg-ink)] leading-snug">
            {t(locale, 'aiBannerTitle')}
          </h3>
          <p className="text-xs text-[var(--vg-ink-muted)] mt-0.5">
            {t(locale, 'aiBannerSub')}
          </p>
        </div>
      </div>
      <div className="flex flex-wrap gap-2">
        {prompts.map((prompt) => (
          <Link
            key={prompt}
            href={`/concierge?prompt=${encodeURIComponent(prompt)}`}
            className="rounded-full border border-[var(--vg-border-strong)] bg-[var(--vg-surface-tint)] px-3.5 py-2 text-xs font-bold text-[var(--vg-ink)] hover:border-[#BE123C] hover:text-[#BE123C] active:scale-[0.97] transition"
          >
            {prompt}
          </Link>
        ))}
      </div>
    </section>
  );
}
