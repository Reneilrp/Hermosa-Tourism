'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowRight,
  Building2,
  Compass,
  Map as MapIcon,
  Moon,
  ShieldCheck,
  Sparkles,
  Ticket,
  WifiOff,
} from 'lucide-react';
import { usePreferences } from '@/components/layout/PreferencesContext';

export default function LandingPage() {
  const router = useRouter();
  const { user, authReady, offlineBundle, prayers } = usePreferences();

  useEffect(() => {
    if (!authReady || !user) return;
    if (user.role === 'admin') router.replace('/admin');
    else if (user.role === 'merchant') router.replace('/merchant');
    else if (user.role === 'guide') router.replace('/guide');
  }, [authReady, user, router]);

  const poiCount = offlineBundle?.pois.length || 29;
  const pkgCount = offlineBundle?.packages.length || 3;

  return (
    <div className="vg-reveal">
      {/* Editorial Asymmetric Full-Bleed Zamboanga Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#1E162B] via-[#2D223B] to-[#6B1330] text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-20 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 border border-white/20 px-3.5 py-1.5 text-xs font-bold text-[#FECB00]">
              <ShieldCheck className="w-4 h-4" />
              <span>Zero-Install PWA · Region IX &amp; BARMM (ZAMBASULTA)</span>
            </div>

            <h1
              className="text-3xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight leading-[1.06]"
              style={{ fontFamily: 'var(--font-hero), sans-serif' }}
            >
              Discover <span className="text-[#FECB00]">Zamboanga&apos;s</span> Verified Halal &amp; Heritage Trail.
            </h1>

            <p className="text-sm sm:text-lg text-white/85 max-w-2xl leading-relaxed">
              Instant access on iPhone, Android, and desktop — no app download required. Explore NCMF-verified Halal dining, historic mosques, Marian shrines, live Qibla &amp; prayer times, and RA 9593 accredited tour packages.
            </p>

            {/* Single Primary Crimson CTA + Translucent Glass Secondary Actions */}
            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link
                href="/explore"
                className="min-h-[48px] px-6 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white font-extrabold text-sm inline-flex items-center gap-2 shadow-lg shadow-black/25 transition-transform active:scale-95"
              >
                <span>Explore {poiCount} Verified Places</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/map"
                className="min-h-[48px] px-5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-sm inline-flex items-center gap-2 backdrop-blur-md"
              >
                <MapIcon className="w-4 h-4 text-white/90" />
                <span>Open Live Map</span>
              </Link>

              <Link
                href="/concierge"
                className="min-h-[48px] px-5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-sm inline-flex items-center gap-2 backdrop-blur-md"
              >
                <Sparkles className="w-4 h-4 text-[#FECB00]" />
                <span>Ask VintaGo AI</span>
              </Link>
            </div>

            {/* Live Regional Telemetry Strip */}
            <div className="grid grid-cols-3 gap-2.5 pt-2 max-w-xl">
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
                <p className="text-xl sm:text-2xl font-extrabold text-[#FECB00]">{poiCount}</p>
                <p className="text-[11px] font-semibold text-white/80">Verified POIs</p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
                <p className="text-xl sm:text-2xl font-extrabold text-white">7</p>
                <p className="text-[11px] font-semibold text-white/80">Provinces</p>
              </div>
              <div className="rounded-2xl bg-white/10 border border-white/15 p-3">
                <p className="text-xl sm:text-2xl font-extrabold text-white tabular-nums">{prayers.nextPrayer.time}</p>
                <p className="text-[11px] font-semibold text-[#FECB00]">Next: {prayers.nextPrayer.name}</p>
              </div>
            </div>
          </div>

          {/* Asymmetric Photo Collage (Authentic Zamboanga Photography) */}
          <div className="lg:col-span-5 grid grid-cols-2 gap-3.5">
            <div className="space-y-3.5">
              <div className="relative rounded-[20px] overflow-hidden aspect-[4/5] shadow-2xl border border-white/15">
                <img src="/images/SadikGrandMosque.webp" alt="Sadik Grand Mosque in Mercedes, Zamboanga City" className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                  <span className="text-[10px] font-extrabold text-[#FECB00] uppercase">Tier 1 Verified</span>
                  <p className="text-xs font-extrabold">Sadik Grand Mosque</p>
                </div>
              </div>
              <div className="relative rounded-[20px] overflow-hidden aspect-[4/3] shadow-xl border border-white/15">
                <img src="/images/dish-tiula-itum.jpg" alt="Royal Tausug Tiula Itum" className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                  <p className="text-xs font-extrabold">Tiula Itum &amp; Satti</p>
                </div>
              </div>
            </div>
            <div className="space-y-3.5 pt-6">
              <div className="relative rounded-[20px] overflow-hidden aspect-[4/3] shadow-xl border border-white/15">
                <img src="/images/fort-pilar.jpg" alt="Fort Pilar Marian Shrine & National Museum" className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                  <span className="text-[10px] font-extrabold text-white/90 uppercase">Interfaith Heritage</span>
                  <p className="text-xs font-extrabold">Fort Pilar Shrine</p>
                </div>
              </div>
              <div className="relative rounded-[20px] overflow-hidden aspect-[4/5] shadow-2xl border border-white/15">
                <img src="/images/TaluksangayMosque.jpg" alt="Taluksangay Historic Mosque built 1885" className="w-full h-full object-cover" />
                <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/85 via-black/40 to-transparent">
                  <span className="text-[10px] font-extrabold text-[#FECB00] uppercase">Est. 1885</span>
                  <p className="text-xs font-extrabold">Taluksangay Mosque</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Uneven Bento Feature Showcase */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-[#BE123C] dark:text-[#FECB00]">
              Built for Zamboanga &amp; BIMP-EAGA Travelers
            </p>
            <h2 className="text-2xl sm:text-3xl font-extrabold mt-1" style={{ fontFamily: 'var(--font-hero), sans-serif' }}>
              Everything you need in one instant web app
            </h2>
          </div>
          <Link href="/packages" className="text-sm font-extrabold text-[#BE123C] dark:text-[#FECB00] hover:underline inline-flex items-center gap-1">
            View {pkgCount} Tour Packages <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <Link href="/qibla" className="md:col-span-5 vg-card rounded-2xl p-6 hover:border-[#BE123C]/50 transition-colors flex flex-col justify-between gap-4">
            <div className="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-[#076846] dark:text-emerald-400 flex items-center justify-center">
              <Compass className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">Live Qibla &amp; Astronomical Prayers</h3>
              <p className="text-sm text-[var(--vg-ink-muted)] mt-1">
                Dynamic Muslim World League schedules, Umm al-Qura Hijri date ({prayers.date.hijri}), and iOS/Android hardware compass bearing ({prayers.qiblaBearing}° {prayers.qiblaCardinal}).
              </p>
            </div>
          </Link>

          <Link href="/packages" className="md:col-span-7 vg-card rounded-2xl p-6 hover:border-[#BE123C]/50 transition-colors flex flex-col justify-between gap-4">
            <div className="w-11 h-11 rounded-xl bg-[#FFF1F2] dark:bg-rose-950/50 text-[#BE123C] dark:text-rose-400 flex items-center justify-center">
              <Ticket className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">Accredited Tours &amp; Zero-Cash QR Vouchers</h3>
              <p className="text-sm text-[var(--vg-ink-muted)] mt-1">
                Book prayer-aligned guided itineraries with DOT Region IX bilingual guides, upload GCash/Maya/LandBank SOA proof at ₱0 platform surcharge, and keep offline-ready QR vouchers.
              </p>
            </div>
          </Link>

          <Link href="/msme/register" className="md:col-span-7 vg-card rounded-2xl p-6 hover:border-[#BE123C]/50 transition-colors flex flex-col justify-between gap-4">
            <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-[var(--vg-ink)] flex items-center justify-center">
              <Building2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">MSME Halal Self-Declaration &amp; RA 9593 Portal</h3>
              <p className="text-sm text-[var(--vg-ink-muted)] mt-1">
                Own a Halal eatery, coffee shop, or souvenir stall in Region IX or BARMM? Submit your self-declaration online to get verified, publish your live menu, and toggle Friday Jumu&apos;ah hours.
              </p>
            </div>
          </Link>

          <div className="md:col-span-5 vg-card rounded-2xl p-6 flex flex-col justify-between gap-4">
            <div className="w-11 h-11 rounded-xl bg-slate-100 dark:bg-slate-800 text-[var(--vg-ink)] flex items-center justify-center">
              <WifiOff className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold">Low-Bandwidth &amp; Offline-First</h3>
              <p className="text-sm text-[var(--vg-ink-muted)] mt-1">
                Automatically caches the Zamboanga &amp; ZAMBASULTA directory, 7-day prayer schedules, Coast Guard hotlines, and confirmed QR vouchers directly on your phone.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Strip */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
        <div className="rounded-3xl bg-[#2D223B] text-white p-6 sm:p-8 flex flex-col lg:flex-row items-center justify-between gap-6">
          <div className="space-y-2 max-w-xl">
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FECB00]">
              <Moon className="w-3.5 h-3.5" /> Trilingual BIMP-EAGA Support (EN · MY/ID · العربية)
            </span>
            <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'var(--font-hero), sans-serif' }}>
              Ready to explore Ciudad Hermosa right now?
            </h2>
            <p className="text-sm text-white/80">
              Zero login required to discover verified mosques, NCMF Halal dining, and Fort Pilar heritage stops.
            </p>
          </div>
          <div className="flex flex-wrap gap-3 shrink-0">
            <Link href="/explore" className="min-h-[48px] px-6 rounded-xl bg-[#BE123C] hover:bg-[#9F1239] text-white font-extrabold text-sm inline-flex items-center gap-2">
              Start Exploring <ArrowRight className="w-4 h-4" />
            </Link>
            <Link href="/msme/register" className="min-h-[48px] px-5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-sm inline-flex items-center gap-2">
              List Halal MSME
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
