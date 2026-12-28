'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Award, CheckCircle2, Phone, QrCode, Users } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { canAccessPortal } from '@/lib/workflowHelpers';
import { QrCameraScanner } from '@/components/features/guide/QrCameraScanner';
import { PeakCheckmark } from '@/components/ui/PeakCheckmark';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface ManifestBooking {
  id: string;
  bookingReference: string;
  userName: string;
  userPhone: string;
  paxCount: number;
  travelDate: string;
  status: string;
  paymentStatus: string;
  checkedInAt: string | null;
  package: { title: string; codeLabel: string };
}

interface GuideManifestData {
  guide: { name: string; accreditationNumber: string; languages: string[] } | null;
  stats: { totalBookings: number; totalPax: number; checkedInPax: number; checkedInPct: number };
  bookings: ManifestBooking[];
}

export default function GuideCockpitPage() {
  const { user, authReady } = usePreferences();
  const { pushToast } = useToast();
  const [manifest, setManifest] = useState<GuideManifestData | null>(null);
  const [loading, setLoading] = useState(true);
  const [checkingIn, setCheckingIn] = useState(false);
  const [lastCheckedInMsg, setLastCheckedInMsg] = useState<string | null>(null);

  const allowed = canAccessPortal('/guide', user?.role);

  const loadManifest = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ success: boolean; data: GuideManifestData }>('/guide/manifest');
      if (res.success && res.data) setManifest(res.data);
    } catch {
      pushToast({ message: 'Unable to fetch guide manifest.', tone: 'error' });
    } finally {
      setLoading(false);
    }
  }, [allowed, pushToast]);

  useEffect(() => {
    if (authReady) void loadManifest();
  }, [authReady, loadManifest]);

  const performCheckIn = async (payload: { qrPayload?: string; bookingReference?: string }) => {
    setCheckingIn(true);
    try {
      const res = await apiFetch<{ success: boolean; message: string }>('/guide/check-in', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setLastCheckedInMsg(res.message);
      pushToast({ message: res.message, tone: 'success' });
      await loadManifest();
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Check-in rejected.', tone: 'error' });
    } finally {
      setCheckingIn(false);
    }
  };

  if (!authReady || loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-8 space-y-4">
        <div className="h-24 rounded-3xl vg-skeleton" />
        <div className="h-64 rounded-3xl vg-skeleton" />
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <QrCode className="w-10 h-10 text-[#BE123C] mx-auto" />
        <h1 className="text-2xl font-extrabold">DOT-IX Tour Guide Cockpit</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          Sign in with an accredited Tour Guide or City Tourism Admin account to verify tourist QR vouchers.
        </p>
        <Link href="/login?next=/guide" className="min-h-[48px] px-5 rounded-2xl vg-btn-primary text-sm inline-flex items-center">
          Guide Sign In
        </Link>
      </div>
    );
  }

  const stats = manifest?.stats ?? { totalBookings: 0, totalPax: 0, checkedInPax: 0, checkedInPct: 0 };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 vg-reveal">
      <header className="rounded-3xl p-5 bg-gradient-to-r from-[#1E162B] to-[#2D223B] text-white space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#FECB00]">
              <Award className="w-4 h-4" /> {manifest?.guide?.accreditationNumber ?? 'DOT-IX DISPATCH'}
            </span>
            <h1 className="text-2xl font-extrabold mt-0.5">
              {manifest?.guide?.name ?? user?.fullName} — Field Cockpit
            </h1>
          </div>
          <div className="text-right">
            <p className="text-2xl font-extrabold text-[#69EBFE] tabular-nums">
              {stats.checkedInPax} / {stats.totalPax} pax
            </p>
            <p className="text-xs text-white/80">Checked In ({stats.checkedInPct}%)</p>
          </div>
        </div>
        <div className="h-2.5 rounded-full bg-white/15 overflow-hidden">
          <div
            className="h-full bg-[#FECB00] transition-all duration-300"
            style={{ width: `${stats.checkedInPct}%` }}
          />
        </div>
      </header>

      {lastCheckedInMsg && (
        <section
          role="status"
          aria-live="polite"
          className="vg-card rounded-3xl p-5 border-emerald-300 dark:border-emerald-800 bg-emerald-50/60 dark:bg-emerald-950/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-center gap-3.5">
            <PeakCheckmark size="md" />
            <div>
              <p className="text-sm font-extrabold text-[#076846] dark:text-emerald-300">Passenger Checked In</p>
              <p className="text-xs text-[var(--vg-ink)] mt-0.5">{lastCheckedInMsg}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setLastCheckedInMsg(null)}
            className="min-h-[44px] px-4 rounded-xl vg-btn-primary text-xs shrink-0 cursor-pointer"
          >
            Scan Next Guest
          </button>
        </section>
      )}

      <QrCameraScanner
        busy={checkingIn}
        onDecodedPayload={(qrPayload) => void performCheckIn({ qrPayload })}
        onManualReference={(bookingReference) => void performCheckIn({ bookingReference })}
      />

      <section className="space-y-3">
        <h2 className="text-lg font-extrabold flex items-center gap-2">
          <Users className="w-5 h-5 text-[#BE123C]" /> Assigned Tour Manifest ({manifest?.bookings.length ?? 0})
        </h2>
        {(manifest?.bookings ?? []).length === 0 ? (
          <div className="vg-card rounded-3xl p-6 text-center text-xs text-[var(--vg-ink-muted)]">
            No confirmed tours assigned yet.
          </div>
        ) : (
          <div className="space-y-3">
            {(manifest?.bookings ?? []).map((b) => {
              const isChecked = Boolean(b.checkedInAt);
              return (
                <article key={b.id} className="vg-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-mono font-extrabold text-[#BE123C] dark:text-[#FECB00]">
                        {b.bookingReference}
                      </span>
                      <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold ${isChecked ? 'bg-emerald-50 text-emerald-800 border border-emerald-200' : 'bg-amber-50 text-amber-800 border border-amber-200'}`}>
                        {isChecked ? 'CHECKED IN' : 'AWAITING ARRIVAL'}
                      </span>
                    </div>
                    <h3 className="text-sm font-extrabold">
                      {b.userName} ({b.paxCount} guest{b.paxCount === 1 ? '' : 's'})
                    </h3>
                    <p className="text-xs text-[var(--vg-ink-muted)]">
                      {b.package.title} · {new Date(b.travelDate).toLocaleDateString()}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <a
                      href={`tel:${b.userPhone}`}
                      aria-label={`Call ${b.userName}`}
                      className="min-w-[44px] min-h-[44px] rounded-xl vg-btn-secondary flex items-center justify-center"
                    >
                      <Phone className="w-4 h-4" />
                    </a>
                    {isChecked ? (
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#076846] px-3">
                        <CheckCircle2 className="w-4 h-4" /> Verified
                      </span>
                    ) : (
                      <button
                        type="button"
                        disabled={checkingIn}
                        onClick={() => void performCheckIn({ bookingReference: b.bookingReference })}
                        className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#076846]" /> Manual Check-In
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
