'use client';

import React, { Suspense, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { ArrowLeft, CheckCircle2, Maximize2, Phone, ShieldCheck, Upload, WifiOff } from 'lucide-react';
import { convertCurrency, type ManualPaymentChannel } from '@vintago/shared';
import { apiFetch } from '@/lib/api';
import { readGuestPasses, saveGuestPass } from '@/lib/offlineSync';
import { uploadImage } from '@/lib/upload';
import { ACTIVE_V1_PAYMENT_CHANNELS, formatVoucherQrSummary, isMutationAllowedOffline } from '@/lib/workflowHelpers';
import { QrPassModal } from '@/components/features/packages/QrPassModal';
import { PeakCheckmark } from '@/components/ui/PeakCheckmark';
import { ProgressButton } from '@/components/ui/ProgressButton';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface VoucherDetail {
  bookingReference: string;
  voucherCode: string | null;
  qrCodePayload: string | null;
  status: string;
  paymentStatus: string;
  paymentChannel: ManualPaymentChannel;
  paymentReference: string | null;
  packageTitle: string;
  travelDate: string;
  assemblyTime: string;
  pickupLocation: string;
  paxCount: number;
  leadTouristName: string;
  assignedGuide: { name: string; accreditationNumber: string; contactPhone?: string | null };
  financialBreakdown: { basePrice: number; gatewayFee: number; totalAmountPaid: number };
  reminderAlert: string;
  adminNotes?: string | null;
  securityNotice: string;
}

function PassDetailInner() {
  const params = useParams<{ ref: string }>();
  const searchParams = useSearchParams();
  const ref = params?.ref ?? '';
  const queryToken = searchParams.get('token') ?? '';

  const { currency, isOnline } = usePreferences();
  const { pushToast } = useToast();

  const [voucher, setVoucher] = useState<VoucherDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [qrOpen, setQrOpen] = useState(false);

  // Payment proof upload state
  const [channel, setChannel] = useState<ManualPaymentChannel>('gcash');
  const [paymentReference, setPaymentReference] = useState('');
  const [proofFile, setProofFile] = useState<File | null>(null);
  const [progress, setProgress] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const effectiveToken =
    queryToken || readGuestPasses().find((p) => p.bookingReference === ref)?.guestAccessToken || '';

  const loadVoucher = useCallback(async () => {
    if (!ref) return;
    try {
      const res = await apiFetch<{ success: boolean; data: VoucherDetail }>(
        `/packages/bookings/${encodeURIComponent(ref)}/voucher`,
        { guestToken: effectiveToken || undefined }
      );
      if (res.success && res.data) {
        setVoucher(res.data);
        setChannel(res.data.paymentChannel || 'gcash');
        setErrorMsg(null);
        saveGuestPass({
          bookingReference: res.data.bookingReference,
          voucherCode: res.data.voucherCode,
          qrCodePayload: res.data.qrCodePayload,
          packageTitle: res.data.packageTitle,
          travelDate: res.data.travelDate,
          paxCount: res.data.paxCount,
          status: res.data.status,
          paymentStatus: res.data.paymentStatus,
          leadTouristName: res.data.leadTouristName,
          guestAccessToken: effectiveToken || undefined,
        });
      }
    } catch (err) {
      const cached = readGuestPasses().find((p) => p.bookingReference === ref);
      if (cached) {
        setVoucher({
          bookingReference: cached.bookingReference,
          voucherCode: cached.voucherCode,
          qrCodePayload: cached.qrCodePayload,
          status: cached.status,
          paymentStatus: cached.paymentStatus,
          paymentChannel: 'gcash',
          paymentReference: null,
          packageTitle: cached.packageTitle,
          travelDate: cached.travelDate,
          assemblyTime: '07:30 AM (City Tourism Reception)',
          pickupLocation: 'Zamboanga City Hall Tourism Reception Desk',
          paxCount: cached.paxCount,
          leadTouristName: cached.leadTouristName,
          assignedGuide: { name: 'DOT-IX Accredited Dispatch', accreditationNumber: 'DOT-IX' },
          financialBreakdown: { basePrice: 0, gatewayFee: 0, totalAmountPaid: 0 },
          reminderAlert: 'Showing offline cached voucher snapshot.',
          securityNotice: 'Strict zero on-site cash policy. Do not pay fees to unauthorized handlers or personal accounts.',
        });
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to load booking pass.');
      }
    } finally {
      setLoading(false);
    }
  }, [ref, effectiveToken]);

  useEffect(() => {
    void loadVoucher();
  }, [loadVoucher]);

  const handleUploadProof = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voucher || !proofFile || !paymentReference.trim()) return;
    if (!isMutationAllowedOffline(isOnline, 'upload_proof')) return;

    setSubmitting(true);
    try {
      const uploaded = await uploadImage(proofFile, 'proofs', {
        onProgress: (pct) => setProgress(pct),
      });
      const res = await apiFetch<{ success: boolean; message: string }>(
        `/packages/bookings/${encodeURIComponent(voucher.bookingReference)}/proof`,
        {
          method: 'POST',
          guestToken: effectiveToken || undefined,
          body: JSON.stringify({
            paymentChannel: channel,
            paymentReference: paymentReference.trim(),
            proofOfPaymentUrl: uploaded.fileUrl,
            guestAccessToken: effectiveToken || undefined,
          }),
        }
      );
      pushToast({ message: res.message, tone: 'success' });
      setProofFile(null);
      setPaymentReference('');
      await loadVoucher();
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Receipt upload failed.', tone: 'error' });
    } finally {
      setSubmitting(false);
      setProgress(null);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8 space-y-4">
        <div className="h-64 rounded-3xl vg-skeleton" />
      </div>
    );
  }

  if (errorMsg || !voucher) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold">Pass Access Required</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">{errorMsg ?? 'Sign in or open your booking magic link to view this voucher.'}</p>
        <Link href="/passes" className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl vg-btn-primary text-sm">
          <ArrowLeft className="w-4 h-4" /> Go to My Vouchers
        </Link>
      </div>
    );
  }

  const summary = formatVoucherQrSummary(voucher);
  const canUpload = isMutationAllowedOffline(isOnline, 'upload_proof');
  const needsProof = voucher.paymentStatus === 'unpaid' || voucher.paymentStatus === 'rejected';

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5 vg-reveal">
      <Link
        href="/passes"
        className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full vg-btn-secondary text-xs"
      >
        <ArrowLeft className="w-4 h-4" /> All Vouchers
      </Link>

      {/* Main Digital Boarding Pass Card */}
      <section className="vg-card rounded-3xl overflow-hidden">
        <div className="bg-gradient-to-r from-[#1E162B] to-[#2D223B] text-white p-6 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-mono font-extrabold text-[#FECB00]">{voucher.bookingReference}</span>
            <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase">
              {voucher.paymentStatus.replace(/_/g, ' ')}
            </span>
          </div>
          <h1 className="text-2xl font-extrabold">{voucher.packageTitle}</h1>
          <p className="text-xs text-white/85">
            {voucher.leadTouristName} · {voucher.paxCount} Guest{voucher.paxCount === 1 ? '' : 's'} ·{' '}
            {new Date(voucher.travelDate).toLocaleDateString()}
          </p>
        </div>

        <div className="p-6 space-y-5">
          {summary.readyForCheckIn && voucher.qrCodePayload ? (
            <div className="flex flex-col sm:flex-row items-center gap-5 rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border-strong)] p-5">
              <div className="p-3 rounded-2xl bg-white shadow-sm shrink-0">
                <QRCodeSVG value={voucher.qrCodePayload} size={136} level="M" bgColor="#FFFFFF" fgColor="#111111" />
              </div>
              <div className="space-y-2.5 text-center sm:text-left">
                <div className="inline-flex items-center gap-2.5">
                  <PeakCheckmark size="sm" />
                  <span className="text-xs font-extrabold text-[#076846] dark:text-emerald-400">
                    Verified &amp; Ready for Guide Check-In
                  </span>
                </div>
                <p className="text-sm font-mono font-extrabold">{voucher.voucherCode}</p>
                <p className="text-xs text-[var(--vg-ink-muted)]">{voucher.reminderAlert}</p>
                <button
                  type="button"
                  onClick={() => setQrOpen(true)}
                  className="min-h-[44px] px-4 rounded-xl vg-btn-primary text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Maximize2 className="w-3.5 h-3.5" /> View Boarding Pass (Enlarge QR Code)
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 p-4 text-xs space-y-1">
              <p className="font-extrabold text-amber-900 dark:text-amber-200">
                {voucher.paymentStatus === 'pending_verification'
                  ? 'Payment Receipt Under Treasury Verification'
                  : 'Action Needed: Upload Manual Payment Proof'}
              </p>
              <p className="text-amber-800 dark:text-amber-300">
                {voucher.adminNotes || 'Once Zamboanga City Tourism Treasury verifies your receipt, your HMAC-signed QR voucher appears automatically here.'}
              </p>
            </div>
          )}

          {/* Upload Proof Form when Unpaid or Rejected */}
          {needsProof && (
            <form onSubmit={handleUploadProof} className="rounded-2xl border border-[var(--vg-border-strong)] p-4 space-y-3">
              <h2 className="text-sm font-extrabold flex items-center gap-1.5">
                <Upload className="w-4 h-4 text-[#BF1F46]" /> Upload GCash / Maya / LandBank Receipt
              </h2>
              {!canUpload && (
                <p className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
                  <WifiOff className="w-4 h-4" /> Offline — reconnect to upload payment receipts.
                </p>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <select
                  value={channel}
                  onChange={(e) => setChannel(e.target.value as ManualPaymentChannel)}
                  disabled={!canUpload}
                  className="vg-input text-xs font-bold"
                >
                  {ACTIVE_V1_PAYMENT_CHANNELS.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.label}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  minLength={4}
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  disabled={!canUpload}
                  placeholder="Reference / Transaction No."
                  className="vg-input text-xs"
                />
              </div>
              <input
                type="file"
                required
                disabled={!canUpload}
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setProofFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs file:mr-3 file:rounded-xl file:border file:border-[var(--vg-border-strong)] file:bg-[var(--vg-surface)] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[var(--vg-ink)] cursor-pointer"
              />
              <ProgressButton
                type="submit"
                disabled={!canUpload || submitting || !proofFile}
                progress={progress}
                progressLabel="Uploading receipt…"
                className="w-full vg-btn-primary text-xs"
              >
                {submitting ? 'Submitting Proof…' : 'Submit Payment Proof for Verification'}
              </ProgressButton>
            </form>
          )}

          {/* Logistics & Assigned Guide */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-4 space-y-1">
              <p className="font-extrabold text-[var(--vg-ink-muted)]">Assembly &amp; Pickup</p>
              <p className="font-bold">{voucher.assemblyTime}</p>
              <p className="text-[var(--vg-ink-muted)]">{voucher.pickupLocation}</p>
            </div>
            <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-4 space-y-1">
              <p className="font-extrabold text-[var(--vg-ink-muted)]">Assigned DOT-IX Guide</p>
              <p className="font-bold">{voucher.assignedGuide.name}</p>
              <p className="font-mono text-[11px] text-[#0B875B]">{voucher.assignedGuide.accreditationNumber}</p>
              {voucher.assignedGuide.contactPhone && (
                <a href={`tel:${voucher.assignedGuide.contactPhone}`} className="inline-flex items-center gap-1 font-bold text-[#BF1F46]">
                  <Phone className="w-3 h-3" /> {voucher.assignedGuide.contactPhone}
                </a>
              )}
            </div>
          </div>

          {voucher.financialBreakdown.totalAmountPaid > 0 && (
            <div className="rounded-2xl border border-[var(--vg-border)] p-4 flex items-center justify-between text-xs">
              <span className="font-bold text-[var(--vg-ink-muted)]">Total Tour Fee (₱0 Platform Surcharge)</span>
              <span className="text-base font-extrabold text-[#BF1F46] dark:text-[#FECB00]">
                {convertCurrency(voucher.financialBreakdown.totalAmountPaid, currency).formatted}
              </span>
            </div>
          )}

          <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 p-3.5 flex items-start gap-2 text-xs">
            <ShieldCheck className="w-4 h-4 text-[#0B875B] shrink-0 mt-0.5" />
            <p className="font-semibold text-emerald-900 dark:text-emerald-200">{summary.securityNotice}</p>
          </div>
        </div>
      </section>

      {voucher.qrCodePayload && (
        <QrPassModal
          open={qrOpen}
          onClose={() => setQrOpen(false)}
          bookingReference={voucher.bookingReference}
          voucherCode={voucher.voucherCode}
          qrCodePayload={voucher.qrCodePayload}
          packageTitle={voucher.packageTitle}
          leadTouristName={voucher.leadTouristName}
          paxCount={voucher.paxCount}
          travelDate={voucher.travelDate}
        />
      )}
    </div>
  );
}

export default function PassDetailPage() {
  return (
    <Suspense fallback={<div className="max-w-3xl mx-auto px-4 py-8"><div className="h-64 rounded-3xl vg-skeleton" /></div>}>
      <PassDetailInner />
    </Suspense>
  );
}
