'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  CreditCard,
  Moon,
  ShieldCheck,
  Upload,
  WifiOff,
} from 'lucide-react';
import {
  computePackageBookingTotals,
  convertCurrency,
  type ManualPaymentChannel,
} from '@vintago/shared';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { saveGuestPass } from '@/lib/offlineSync';
import { uploadImage } from '@/lib/upload';
import { normalizePackageInclusion, type PackageInclusionItem } from '@/lib/uiFormatters';
import { ACTIVE_V1_PAYMENT_CHANNELS, isMutationAllowedOffline } from '@/lib/workflowHelpers';
import { ProgressButton } from '@/components/ui/ProgressButton';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface PackageDetail {
  id: string;
  packageCode: string;
  codeLabel: string;
  title: string;
  tagline?: string | null;
  pricePhp: number;
  priceUnit: string;
  duration: string;
  isPrayerAligned: boolean;
  inclusions: PackageInclusionItem[];
  prayerItinerary: Array<{
    day?: string | null;
    time?: string | null;
    location?: string | null;
    activity?: string | null;
    prayer?: string | null;
    title?: string | null;
    detail?: string | null;
  }>;
}

interface PaymentChannelsConfig {
  qrPhImageUrl: string | null;
  gcash: { accountName: string; number: string };
  maya: { accountName: string; number: string };
  landbank: { accountName: string; accountNumber: string; instructions: string };
  tourismDeskHotline: string;
  gatewayFeePhp: number;
}

export default function PackageDetailPage() {
  const params = useParams<{ code: string }>();
  const router = useRouter();
  const code = params?.code ?? '';
  const { user, currency, persona, isOnline } = usePreferences();
  const { pushToast } = useToast();

  const [pkg, setPkg] = useState<PackageDetail | null>(null);
  const [channels, setChannels] = useState<PaymentChannelsConfig | null>(null);
  const [loading, setLoading] = useState(true);

  // Booking form state
  const [userName, setUserName] = useState('');
  const [userEmail, setUserEmail] = useState('');
  const [userPhone, setUserPhone] = useState('');
  const [userNationality, setUserNationality] = useState('Philippines / ASEAN');
  const [paxCount, setPaxCount] = useState(2);
  const [travelDate, setTravelDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    return d.toISOString().slice(0, 10);
  });
  const [paymentChannel, setPaymentChannel] = useState<ManualPaymentChannel>('gcash');
  const [guideLanguagePreference, setGuideLanguagePreference] = useState('English');
  const [specialRequests, setSpecialRequests] = useState('');

  // Optional immediate payment proof attachment
  const [paymentReference, setPaymentReference] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (user) {
      setUserName((v) => v || user.fullName);
      setUserEmail((v) => v || user.email);
      setUserPhone((v) => v || user.phone || '');
      if (user.nationality) setUserNationality(user.nationality);
    }
  }, [user]);

  useEffect(() => {
    if (!code) return;
    Promise.all([
      apiFetch<{ success: boolean; data: PackageDetail }>(`/packages/${encodeURIComponent(code)}`),
      apiFetch<{ success: boolean; data: PaymentChannelsConfig }>('/settings/payment-channels').catch(() => null),
    ])
      .then(([pkgRes, chRes]) => {
        if (pkgRes?.data) setPkg(pkgRes.data);
        if (chRes?.data) setChannels(chRes.data);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [code]);

  const totals = useMemo(() => {
    if (!pkg) return { basePrice: 0, gatewayFee: 0, totalAmountPaid: 0 };
    return computePackageBookingTotals(pkg.pricePhp, paxCount, paymentChannel);
  }, [pkg, paxCount, paymentChannel]);

  const canBook = isMutationAllowedOffline(isOnline, 'create_booking');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pkg || !canBook || submitting) return;
    if (proofFile && !paymentReference.trim()) {
      pushToast({
        message: 'Please enter the GCash / Maya / LandBank Reference Number for your attached receipt.',
        tone: 'error',
      });
      return;
    }
    setSubmitting(true);

    try {
      let proofOfPaymentUrl: string | undefined;
      if (proofFile && paymentReference.trim()) {
        const uploaded = await uploadImage(proofFile, 'proofs', {
          onProgress: (pct) => setUploadProgress(pct),
        });
        proofOfPaymentUrl = uploaded.fileUrl;
      }

      const res = await apiFetch<{
        success: boolean;
        message: string;
        data: {
          booking: {
            bookingReference: string;
            voucherCode: string | null;
            voucherQrToken: string | null;
            travelDate: string;
            paxCount: number;
            status: string;
            paymentStatus: string;
            userName: string;
            package: { title: string };
          };
          guestAccessToken: string;
        };
      }>('/packages/inquire', {
        method: 'POST',
        body: JSON.stringify({
          packageCode: pkg.packageCode,
          userName: userName.trim(),
          userEmail: userEmail.trim(),
          userPhone: userPhone.trim(),
          userNationality: userNationality.trim() || 'Philippines / ASEAN',
          userRole: persona,
          paxCount,
          travelDate,
          currencyPreference: currency,
          paymentChannel,
          guideLanguagePreference,
          specialRequests: specialRequests.trim() || undefined,
          paymentReference: proofOfPaymentUrl ? paymentReference.trim() : undefined,
          proofOfPaymentUrl,
        }),
      });

      if (res.success && res.data?.booking) {
        const b = res.data.booking;
        saveGuestPass({
          bookingReference: b.bookingReference,
          voucherCode: b.voucherCode,
          qrCodePayload: b.voucherQrToken,
          packageTitle: b.package?.title ?? pkg.title,
          travelDate: b.travelDate,
          paxCount: b.paxCount,
          status: b.status,
          paymentStatus: b.paymentStatus,
          leadTouristName: b.userName,
          guestAccessToken: res.data.guestAccessToken,
        });
        pushToast({ message: res.message, tone: 'success' });
        router.push(`/passes/${encodeURIComponent(b.bookingReference)}?token=${encodeURIComponent(res.data.guestAccessToken)}`);
      }
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Unable to submit booking.', tone: 'error' });
    } finally {
      setSubmitting(false);
      setUploadProgress(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-4">
        <div className="h-12 w-1/2 rounded-2xl vg-skeleton" />
        <div className="h-72 rounded-3xl vg-skeleton" />
      </div>
    );
  }

  if (!pkg) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold">Tour package not found</h1>
        <Link href="/packages" className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl vg-btn-primary text-sm">
          <ArrowLeft className="w-4 h-4" /> Back to Packages
        </Link>
      </div>
    );
  }

  const normalizedInclusions = (Array.isArray(pkg.inclusions) ? pkg.inclusions : [])
    .map(normalizePackageInclusion)
    .filter(Boolean);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-20 space-y-6 vg-reveal">
      <Link
        href="/packages"
        className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full vg-btn-secondary text-xs"
      >
        <ArrowLeft className="w-4 h-4" /> All Packages
      </Link>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Package Details & Prayer-Aligned Timeline */}
        <div className="lg:col-span-3 space-y-5">
          <section className="vg-card rounded-3xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-[#BE123C] dark:text-[#FECB00]">
                {pkg.codeLabel} · {pkg.duration}
              </span>
              {pkg.isPrayerAligned && (
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 px-3 py-1 text-xs font-bold">
                  <Moon className="w-3.5 h-3.5" /> Prayer-Aligned
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold">{pkg.title}</h1>
            {pkg.tagline && <p className="text-sm text-[var(--vg-ink-muted)]">{pkg.tagline}</p>}

            <div className="pt-2 border-t border-[var(--vg-border)] space-y-2">
              <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--vg-ink-muted)]">Inclusions</h2>
              <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-semibold">
                {normalizedInclusions.map((inc, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <CheckCircle2 className="w-4 h-4 text-[#076846] shrink-0 mt-0.5" />
                    <span>{inc}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* Prayer-Aligned Itinerary */}
          {Array.isArray(pkg.prayerItinerary) && pkg.prayerItinerary.length > 0 && (
            <section className="vg-card rounded-3xl p-6 space-y-4">
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <Clock className="w-5 h-5 text-[#BE123C]" /> Curated Timeline
              </h2>
              <div className="space-y-3">
                {pkg.prayerItinerary.map((item, idx) => {
                  const metaLine = [item.day, item.time, item.prayer].filter(Boolean).join(' · ');
                  const heading = item.location || item.title || item.activity || `Stop ${idx + 1}`;
                  const detail = item.location ? (item.activity || item.detail) : item.detail;
                  return (
                    <div
                      key={idx}
                      className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-4 flex gap-3"
                    >
                      <span className="w-7 h-7 rounded-full bg-[var(--vg-accent-tint)] border border-[#FECDD3] dark:border-[#BE123C]/40 text-[#BE123C] dark:text-[#FECB00] text-xs font-extrabold flex items-center justify-center shrink-0">
                        {idx + 1}
                      </span>
                      <div className="space-y-0.5">
                        {metaLine && (
                          <p className="text-xs font-extrabold text-[#BE123C] dark:text-[#FECB00]">{metaLine}</p>
                        )}
                        <p className="text-sm font-extrabold">{heading}</p>
                        {detail && <p className="text-xs text-[var(--vg-ink-muted)]">{detail}</p>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Official Zamboanga City Tourism Treasury Payment Details */}
          {pkg.pricePhp > 0 && channels && (
            <section className="vg-card rounded-3xl p-6 space-y-4">
              <h2 className="text-base font-extrabold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#076846]" /> Official Treasury Receiving Channels (₱0 Gateway Fee)
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5 space-y-1">
                  <p className="font-extrabold text-[#0369A1]">GCash Official</p>
                  <p className="font-bold">{channels.gcash.accountName}</p>
                  <p className="font-mono font-extrabold text-sm">{channels.gcash.number}</p>
                </div>
                <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5 space-y-1">
                  <p className="font-extrabold text-[#076846]">Maya Official</p>
                  <p className="font-bold">{channels.maya.accountName}</p>
                  <p className="font-mono font-extrabold text-sm">{channels.maya.number}</p>
                </div>
                <div className="sm:col-span-2 rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5 space-y-1">
                  <p className="font-extrabold text-[var(--vg-ink)]">LandBank / Official SOA</p>
                  <p className="font-bold">{channels.landbank.accountName} · Acct: {channels.landbank.accountNumber}</p>
                  <p className="text-[var(--vg-ink-muted)]">{channels.landbank.instructions}</p>
                </div>
              </div>
              {channels.qrPhImageUrl && (
                <div className="flex items-center gap-4 rounded-2xl bg-white text-[#0F172A] p-3 border border-[var(--vg-border)]">
                  <img
                    src={resolveAssetUrl(channels.qrPhImageUrl)}
                    alt="Official Zamboanga Tourism QR Ph"
                    className="w-24 h-24 object-contain rounded-xl"
                  />
                  <div className="text-xs space-y-1">
                    <p className="font-extrabold">Scan Treasury QR Ph</p>
                    <p className="text-slate-600">Supported by GCash, Maya, LandBank, BDO, BPI, and UnionBank.</p>
                  </div>
                </div>
              )}
            </section>
          )}
        </div>

        {/* Right: Booking Inquiry & Receipt Upload Form */}
        <section className="lg:col-span-2">
          <form onSubmit={handleSubmit} className="vg-card rounded-3xl p-6 space-y-4 sticky top-20">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-[var(--vg-border)]">
              <div>
                <p className="text-xs font-bold text-[var(--vg-ink-muted)]">Estimated Total ({paxCount} pax)</p>
                <p className="text-2xl font-extrabold text-[#BE123C] dark:text-[#FECB00]">
                  {totals.totalAmountPaid === 0 ? 'FREE' : convertCurrency(totals.totalAmountPaid, currency).formatted}
                </p>
              </div>
              <span className="rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 px-3 py-1 text-[11px] font-extrabold">
                ₱0 Platform Fee
              </span>
            </div>

            {!canBook && (
              <div className="rounded-2xl bg-amber-100 text-amber-900 p-3 text-xs font-bold flex items-center gap-2">
                <WifiOff className="w-4 h-4 shrink-0" />
                Reconnect to internet to submit new tour bookings or upload payment proofs.
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold mb-1" htmlFor="bk-name">Lead Traveler Full Name</label>
                <input id="bk-name" required value={userName} onChange={(e) => setUserName(e.target.value)} className="vg-input" placeholder="e.g. Amina Hassan" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="bk-email">Email (for QR Link)</label>
                  <input id="bk-email" type="email" required value={userEmail} onChange={(e) => setUserEmail(e.target.value)} className="vg-input" placeholder="you@example.com" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="bk-phone">Mobile / WhatsApp</label>
                  <input id="bk-phone" required value={userPhone} onChange={(e) => setUserPhone(e.target.value)} className="vg-input" placeholder="+63 917..." />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="bk-date">Travel Date</label>
                  <div className="relative">
                    <Calendar className="w-4 h-4 text-[#BE123C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input id="bk-date" type="date" required value={travelDate} onChange={(e) => setTravelDate(e.target.value)} className="vg-input pl-9" />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="bk-pax">Guests (Pax)</label>
                  <input
                    id="bk-pax"
                    type="number"
                    min={1}
                    max={50}
                    required
                    value={paxCount}
                    onChange={(e) => setPaxCount(Math.max(1, Math.min(50, Number(e.target.value) || 1)))}
                    className="vg-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="bk-nat">Nationality</label>
                  <input id="bk-nat" value={userNationality} onChange={(e) => setUserNationality(e.target.value)} className="vg-input" />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1" htmlFor="bk-lang">Guide Language</label>
                  <select id="bk-lang" value={guideLanguagePreference} onChange={(e) => setGuideLanguagePreference(e.target.value)} className="vg-input">
                    <option value="English">English</option>
                    <option value="Bahasa Melayu / Tausug">Bahasa / Tausug</option>
                    <option value="Chavacano / Tagalog">Chavacano / Tagalog</option>
                    <option value="Arabic">Arabic</option>
                  </select>
                </div>
              </div>

              {pkg.pricePhp > 0 && (
                <div className="space-y-2 pt-1">
                  <p className="text-xs font-extrabold flex items-center gap-1.5">
                    <CreditCard className="w-4 h-4 text-[#BE123C]" /> Payment Channel (Manual Treasury Verification)
                  </p>
                  <div className="space-y-2">
                    {ACTIVE_V1_PAYMENT_CHANNELS.map((ch) => (
                      <label
                        key={ch.id}
                        className={`flex items-start gap-2.5 rounded-2xl border p-3 cursor-pointer ${
                          paymentChannel === ch.id
                            ? 'border-[#BE123C] bg-[var(--vg-accent-tint)]'
                            : 'border-[var(--vg-border)]'
                        }`}
                      >
                        <input
                          type="radio"
                          name="paymentChannel"
                          value={ch.id}
                          checked={paymentChannel === ch.id}
                          onChange={() => setPaymentChannel(ch.id)}
                          className="mt-1 accent-[#BE123C]"
                        />
                        <div className="text-xs">
                          <p className="font-extrabold">{ch.label}</p>
                          <p className="text-[var(--vg-ink-muted)]">{ch.subtitle}</p>
                        </div>
                      </label>
                    ))}
                  </div>

                  {/* Optional Immediate Proof Attachment */}
                  <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5 space-y-2">
                    <p className="text-xs font-extrabold flex items-center gap-1.5">
                      <Upload className="w-3.5 h-3.5 text-[#076846]" /> Already paid? Attach receipt now (optional)
                    </p>
                    <input
                      type="text"
                      required={Boolean(proofFile)}
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder={proofFile ? 'Reference No. required for attached receipt' : 'GCash / Maya / LandBank Ref No.'}
                      className="vg-input text-xs"
                    />
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                      className="block w-full text-xs file:mr-3 file:rounded-xl file:border file:border-[var(--vg-border-strong)] file:bg-[var(--vg-surface)] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[var(--vg-ink)] cursor-pointer"
                    />
                    <p className="text-[11px] text-[var(--vg-ink-muted)]">
                      You can also book now and upload your receipt later from your booking pass link.
                    </p>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold mb-1" htmlFor="bk-notes">Dietary / Prayer / Pickup Requests</label>
                <textarea
                  id="bk-notes"
                  rows={2}
                  value={specialRequests}
                  onChange={(e) => setSpecialRequests(e.target.value)}
                  className="vg-input !min-h-[68px]"
                  placeholder="Optional hotel pickup, wheelchair assistance, halal allergies…"
                />
              </div>
            </div>

            <ProgressButton
              type="submit"
              disabled={!canBook || submitting}
              progress={uploadProgress}
              progressLabel="Uploading receipt…"
              className="w-full vg-btn-primary text-sm"
            >
              {submitting
                ? 'Creating Booking…'
                : pkg.pricePhp === 0
                  ? 'Generate Instant Free DIY QR Pass'
                  : 'Confirm Booking & Get Pass Link'}
            </ProgressButton>
          </form>
        </section>
      </div>
    </div>
  );
}
