'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Award, CheckCircle2, Clock, Moon, QrCode, ShieldCheck, Star, Users } from 'lucide-react';
import { convertCurrency } from '@vintago/shared';
import { apiFetch } from '@/lib/api';
import { normalizePackageInclusion, type PackageInclusionItem } from '@/lib/uiFormatters';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface TourPackageItem {
  id: string;
  packageCode: string;
  codeLabel: string;
  title: string;
  tagline?: string | null;
  badge?: string | null;
  badgeColor: string;
  badgeBg: string;
  pricePhp: number;
  priceUnit: string;
  duration: string;
  isPrayerAligned: boolean;
  inclusions: PackageInclusionItem[];
  idealFor?: string | null;
  comparisonGuide?: string | null;
  comparisonTickets?: string | null;
  comparisonMeals?: string | null;
  comparisonOffline?: string | null;
}

interface TourGuideItem {
  id: string;
  name: string;
  accreditationNumber: string;
  languages: string[];
  rating: number;
  tripsCompleted: number;
  specialties?: string | null;
  status: string;
}

export default function PackagesPage() {
  const { currency, offlineBundle } = usePreferences();
  const [packages, setPackages] = useState<TourPackageItem[]>(
    () => (offlineBundle?.packages as unknown as TourPackageItem[]) ?? []
  );
  const [guides, setGuides] = useState<TourGuideItem[]>(
    () => (offlineBundle?.tourGuides as unknown as TourGuideItem[]) ?? []
  );
  const [loading, setLoading] = useState(packages.length === 0);

  useEffect(() => {
    Promise.all([
      apiFetch<{ success: boolean; data: TourPackageItem[] }>('/packages').catch(() => null),
      apiFetch<{ success: boolean; data: TourGuideItem[] }>('/tour-guides').catch(() => null),
    ])
      .then(([pkgRes, guideRes]) => {
        if (pkgRes?.data) setPackages(pkgRes.data);
        if (guideRes?.data) setGuides(guideRes.data);
      })
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-8 vg-reveal">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="space-y-2 max-w-2xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vg-surface)] border border-[var(--vg-border)] text-[var(--vg-ink)] px-3 py-1 text-xs font-extrabold">
            <ShieldCheck className="w-3.5 h-3.5 text-[#076846]" /> Official DOT Region IX &amp; Zamboanga LGU Tours
          </span>
          <h1 className="text-3xl font-extrabold">Verified Halal &amp; Heritage Tour Packages</h1>
          <p className="text-sm text-[var(--vg-ink-muted)]">
            Zero platform surcharge on GCash, Maya, and LandBank SOA transfers. Every confirmed package issues an offline HMAC-signed QR Voucher.
          </p>
        </div>

        <Link
          href="/passes"
          className="min-h-[48px] px-5 rounded-2xl vg-btn-secondary text-sm inline-flex items-center justify-center gap-2 shrink-0"
        >
          <QrCode className="w-4 h-4 text-[#BE123C]" /> Open My QR Vouchers
        </Link>
      </header>

      {/* Package Cards */}
      {loading ? (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((k) => (
            <div key={k} className="h-96 rounded-3xl vg-skeleton" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {packages.map((pkg) => {
            const priceText = pkg.pricePhp === 0 ? 'FREE' : convertCurrency(pkg.pricePhp, currency).formatted;
            const inclusions = (Array.isArray(pkg.inclusions) ? pkg.inclusions : [])
              .map(normalizePackageInclusion)
              .filter(Boolean);
            const isPopular = pkg.packageCode === 'package_a';
            const isFlexible = pkg.packageCode === 'package_b';
            const ctaClass = isPopular
              ? 'vg-btn-primary'
              : isFlexible
                ? 'vg-btn-outline-crimson'
                : 'vg-btn-secondary';
            return (
              <article
                key={pkg.id}
                className={`vg-card rounded-3xl p-6 flex flex-col justify-between gap-5 transition-colors ${
                  isPopular
                    ? 'border-[#BE123C]/45 ring-1 ring-[#BE123C]/15'
                    : 'hover:border-[#BE123C]/40'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--vg-ink-muted)]">
                      {pkg.codeLabel}
                    </span>
                    {pkg.badge && (
                      <span
                        className="rounded-full px-3 py-1 text-[11px] font-extrabold"
                        style={{ backgroundColor: pkg.badgeBg, color: pkg.badgeColor }}
                      >
                        {pkg.badge}
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-xl font-extrabold leading-snug">{pkg.title}</h2>
                    {pkg.tagline && <p className="text-xs text-[var(--vg-ink-muted)] mt-1">{pkg.tagline}</p>}
                  </div>

                  <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-4 flex items-baseline justify-between gap-2">
                    <div>
                      <span className="text-2xl font-extrabold text-[#BE123C] dark:text-[#FECB00]">{priceText}</span>
                      {pkg.pricePhp > 0 && (
                        <span className="text-xs font-bold text-[var(--vg-ink-muted)] ml-1">{pkg.priceUnit}</span>
                      )}
                    </div>
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--vg-ink-muted)]">
                      <Clock className="w-3.5 h-3.5" /> {pkg.duration}
                    </span>
                  </div>

                  {pkg.isPrayerAligned && (
                    <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 px-3 py-1 text-xs font-bold">
                      <Moon className="w-3.5 h-3.5" /> Prayer-Time Aligned Schedule
                    </div>
                  )}

                  <ul className="space-y-2 text-xs font-semibold">
                    {inclusions.slice(0, 5).map((inc, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-[#076846] shrink-0 mt-0.5" />
                        <span>{inc}</span>
                      </li>
                    ))}
                  </ul>

                  {pkg.idealFor && (
                    <p className="text-[11px] text-[var(--vg-ink-muted)] pt-2 border-t border-[var(--vg-border)]">
                      <strong>Ideal for:</strong> {pkg.idealFor}
                    </p>
                  )}
                </div>

                <Link
                  href={`/packages/${pkg.packageCode}`}
                  className={`w-full min-h-[48px] rounded-2xl ${ctaClass} text-sm inline-flex items-center justify-center gap-2`}
                >
                  <span>{pkg.pricePhp === 0 ? 'Claim Free DIY Pass' : 'View Itinerary & Book'}</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </article>
            );
          })}
        </div>
      )}

      {/* Package Comparison Matrix */}
      {packages.length > 0 && (
        <section className="vg-card rounded-3xl p-5 overflow-x-auto space-y-3">
          <h2 className="text-lg font-extrabold">Side-by-Side Comparison</h2>
          <table className="w-full text-left text-xs min-w-[600px]">
            <thead>
              <tr className="border-b border-[var(--vg-border-strong)] text-[var(--vg-ink-muted)]">
                <th className="py-2.5 pr-4 font-extrabold">Feature</th>
                {packages.map((p) => (
                  <th key={p.id} className="py-2.5 px-3 font-extrabold">
                    {p.codeLabel}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--vg-border)]">
              <tr>
                <td className="py-2.5 pr-4 font-bold">DOT-IX Guide</td>
                {packages.map((p) => (
                  <td key={p.id} className="py-2.5 px-3">{p.comparisonGuide ?? 'Included'}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-bold">Tickets &amp; Permits</td>
                {packages.map((p) => (
                  <td key={p.id} className="py-2.5 px-3">{p.comparisonTickets ?? 'All LGU permits'}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-bold">Halal Dining</td>
                {packages.map((p) => (
                  <td key={p.id} className="py-2.5 px-3">{p.comparisonMeals ?? 'Curated stops'}</td>
                ))}
              </tr>
              <tr>
                <td className="py-2.5 pr-4 font-bold">Offline Support</td>
                {packages.map((p) => (
                  <td key={p.id} className="py-2.5 px-3">{p.comparisonOffline ?? 'QR Voucher + Map Pack'}</td>
                ))}
              </tr>
            </tbody>
          </table>
        </section>
      )}

      {/* Accredited DOT-IX Guides Roster */}
      {guides.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <Award className="w-5 h-5 text-[#BE123C]" /> Accredited DOT Region IX Tour Guides
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {guides.map((g) => (
              <div key={g.id} className="vg-card rounded-2xl p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-mono font-bold text-[#076846]">{g.accreditationNumber}</span>
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                    <Star className="w-3.5 h-3.5 fill-[#D97706] text-[#D97706]" /> {g.rating.toFixed(1)}
                  </span>
                </div>
                <h3 className="text-sm font-extrabold">{g.name}</h3>
                {g.specialties && <p className="text-xs text-[var(--vg-ink-muted)] line-clamp-2">{g.specialties}</p>}
                <div className="flex flex-wrap gap-1 pt-1">
                  {(g.languages ?? []).map((lang) => (
                    <span
                      key={lang}
                      className="rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-2 py-0.5 text-[10px] font-bold"
                    >
                      {lang}
                    </span>
                  ))}
                </div>
                <p className="text-[11px] text-[var(--vg-ink-muted)] flex items-center gap-1">
                  <Users className="w-3 h-3" /> {g.tripsCompleted} verified trips
                </p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
