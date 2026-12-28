'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Mail, QrCode, ShieldCheck, Ticket, WifiOff } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import {
  readGuestPasses,
  readOfflinePasses,
  saveOfflinePasses,
  type OfflineTourPass,
} from '@/lib/offlineSync';
import { formatVoucherQrSummary, isMutationAllowedOffline } from '@/lib/workflowHelpers';
import { QrPassModal } from '@/components/features/packages/QrPassModal';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface ApiBookingItem {
  bookingReference: string;
  voucherCode: string | null;
  voucherQrToken: string | null;
  travelDate: string;
  paxCount: number;
  status: string;
  paymentStatus: string;
  userName: string;
  package: { title: string };
}

export default function PassesPage() {
  const { user, isOnline } = usePreferences();
  const { pushToast } = useToast();
  const [passes, setPasses] = useState<OfflineTourPass[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState<OfflineTourPass | null>(null);

  // Guest booking recovery state
  const [recoverRef, setRecoverRef] = useState('');
  const [recoverEmail, setRecoverEmail] = useState('');
  const [recovering, setRecovering] = useState(false);

  useEffect(() => {
    const guestPasses = readGuestPasses();
    const cachedUserPasses = user ? readOfflinePasses(user.id)?.passes ?? [] : [];
    const mergeUnique = (lists: OfflineTourPass[][]) => {
      const map = new Map<string, OfflineTourPass>();
      for (const list of lists) {
        for (const p of list) {
          if (!map.has(p.bookingReference)) map.set(p.bookingReference, p);
        }
      }
      return Array.from(map.values());
    };

    setPasses(mergeUnique([cachedUserPasses, guestPasses]));

    if (!user) {
      setLoading(false);
      return;
    }

    apiFetch<{ success: boolean; data: ApiBookingItem[] }>('/my/bookings')
      .then((res) => {
        if (Array.isArray(res.data)) {
          const mapped: OfflineTourPass[] = res.data.map((b) => ({
            bookingReference: b.bookingReference,
            voucherCode: b.voucherCode,
            qrCodePayload: b.voucherQrToken,
            packageTitle: b.package?.title ?? 'Zamboanga Tour Package',
            travelDate: b.travelDate,
            paxCount: b.paxCount,
            status: b.status,
            paymentStatus: b.paymentStatus,
            leadTouristName: b.userName,
          }));
          saveOfflinePasses(user.id, mapped);
          setPasses(mergeUnique([mapped, guestPasses]));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  const handleRecover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMutationAllowedOffline(isOnline, 'upload_proof') || recovering) return;
    setRecovering(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/packages/bookings/recover', {
        method: 'POST',
        body: JSON.stringify({
          bookingReference: recoverRef.trim().toUpperCase(),
          email: recoverEmail.trim(),
        }),
      });
      pushToast({ message: res.message, tone: 'success' });
      setRecoverRef('');
      setRecoverEmail('');
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Unable to send recovery link.', tone: 'error' });
    } finally {
      setRecovering(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 vg-reveal">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B875B]">
            <ShieldCheck className="w-4 h-4" /> Works 100% Offline After Sync
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-0.5">My Digital Tour Vouchers</h1>
          <p className="text-sm text-[var(--vg-ink-muted)]">
            Present your HMAC-verified QR pass to your DOT Region IX Tour Guide at assembly.
          </p>
        </div>
        <Link
          href="/packages"
          className="min-h-[44px] px-4 rounded-2xl bg-[#BF1F46] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0"
        >
          <Ticket className="w-4 h-4" /> Browse Tour Packages
        </Link>
      </header>

      {!isOnline && (
        <div className="rounded-2xl bg-[#433458] text-[#FECB00] px-4 py-3 text-xs font-bold flex items-center gap-2">
          <WifiOff className="w-4 h-4 shrink-0" />
          Offline Mode active — Enlarge QR codes work offline. Payment proof uploads &amp; booking recovery require internet.
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="h-48 rounded-3xl vg-skeleton" />
          <div className="h-48 rounded-3xl vg-skeleton" />
        </div>
      ) : passes.length === 0 ? (
        <div className="vg-card rounded-3xl p-8 text-center space-y-3">
          <QrCode className="w-10 h-10 text-[#BF1F46] mx-auto" />
          <h2 className="text-lg font-extrabold">No saved tour passes on this device</h2>
          <p className="text-xs text-[var(--vg-ink-muted)] max-w-md mx-auto">
            Book an accredited Zamboanga tour package, sign in to sync your passes, or recover a guest booking link below.
          </p>
          <Link
            href="/packages"
            className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-2xl bg-[#BF1F46] text-white text-sm font-extrabold"
          >
            Explore Official Packages
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {passes.map((pass) => {
            const summary = formatVoucherQrSummary(pass);
            const detailHref = pass.guestAccessToken
              ? `/passes/${encodeURIComponent(pass.bookingReference)}?token=${encodeURIComponent(pass.guestAccessToken)}`
              : `/passes/${encodeURIComponent(pass.bookingReference)}`;

            return (
              <article key={pass.bookingReference} className="vg-card rounded-3xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-extrabold text-[#BF1F46] dark:text-[#FECB00]">
                      {summary.referenceLabel}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                        summary.readyForCheckIn
                          ? 'bg-emerald-100 text-emerald-800'
                          : pass.paymentStatus === 'pending_verification'
                            ? 'bg-amber-100 text-amber-800'
                            : 'bg-rose-100 text-rose-800'
                      }`}
                    >
                      {pass.paymentStatus.replace(/_/g, ' ').toUpperCase()}
                    </span>
                  </div>
                  <h2 className="text-lg font-extrabold leading-snug">{pass.packageTitle}</h2>
                  <p className="text-xs text-[var(--vg-ink-muted)]">
                    {pass.leadTouristName} · {pass.paxCount} guest{pass.paxCount === 1 ? '' : 's'} ·{' '}
                    {new Date(pass.travelDate).toLocaleDateString()}
                  </p>
                  <p className="text-[11px] font-semibold text-[#0B875B]">{summary.voucherLabel}</p>
                </div>

                <div className="flex gap-2">
                  {summary.readyForCheckIn && pass.qrCodePayload && (
                    <button
                      type="button"
                      onClick={() => setActiveModal(pass)}
                      className="flex-1 min-h-[48px] rounded-2xl bg-[#433458] text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <QrCode className="w-4 h-4 text-[#FECB00]" /> Enlarge QR Pass
                    </button>
                  )}
                  <Link
                    href={detailHref}
                    className="flex-1 min-h-[48px] rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border-strong)] font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                  >
                    <span>{summary.readyForCheckIn ? 'Pass Details' : 'Upload Receipt'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Guest Booking Access Link Recovery */}
      <section className="vg-card rounded-3xl p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Mail className="w-5 h-5 text-[#BF1F46]" />
          <div>
            <h2 className="text-base font-extrabold">Lost your guest booking link?</h2>
            <p className="text-xs text-[var(--vg-ink-muted)]">
              Enter your booking reference and email to receive a fresh access link for payment upload or QR voucher download.
            </p>
          </div>
        </div>

        <form onSubmit={handleRecover} className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <input
            type="text"
            required
            value={recoverRef}
            onChange={(e) => setRecoverRef(e.target.value)}
            placeholder="PKG-2026-XXXXXX"
            className="vg-input uppercase font-mono text-xs"
            disabled={!isOnline}
          />
          <input
            type="email"
            required
            value={recoverEmail}
            onChange={(e) => setRecoverEmail(e.target.value)}
            placeholder="booking-email@example.com"
            className="vg-input text-xs"
            disabled={!isOnline}
          />
          <button
            type="submit"
            disabled={!isOnline || recovering}
            className="min-h-[48px] rounded-2xl bg-[#433458] text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
          >
            {recovering ? 'Sending…' : 'Email Fresh Pass Link'}
          </button>
        </form>
      </section>

      {activeModal?.qrCodePayload && (
        <QrPassModal
          open={Boolean(activeModal)}
          onClose={() => setActiveModal(null)}
          bookingReference={activeModal.bookingReference}
          voucherCode={activeModal.voucherCode}
          qrCodePayload={activeModal.qrCodePayload}
          packageTitle={activeModal.packageTitle}
          leadTouristName={activeModal.leadTouristName}
          paxCount={activeModal.paxCount}
          travelDate={activeModal.travelDate}
        />
      )}
    </div>
  );
}
