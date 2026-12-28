'use client';

import React from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck, X } from 'lucide-react';
import { useModalBackButton } from '@/lib/useModalBackButton';

interface QrPassModalProps {
  open: boolean;
  onClose: () => void;
  bookingReference: string;
  voucherCode: string | null;
  qrCodePayload: string;
  packageTitle: string;
  leadTouristName: string;
  paxCount: number;
  travelDate: string;
}

export function QrPassModal({
  open,
  onClose,
  bookingReference,
  voucherCode,
  qrCodePayload,
  packageTitle,
  leadTouristName,
  paxCount,
  travelDate,
}: QrPassModalProps) {
  useModalBackButton(open, onClose, 'qr-pass-modal');

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Official Digital Tour Voucher QR Code"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-3xl bg-white text-[#0F172A] p-6 shadow-2xl space-y-4 text-center"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close QR voucher"
          className="absolute top-4 right-4 min-w-[44px] min-h-[44px] rounded-full bg-slate-100 text-slate-900 flex items-center justify-center cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* px-10 keeps title clear of the top-right close button */}
        <div className="px-10 space-y-1">
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 px-3 py-1 text-[11px] font-extrabold">
            <ShieldCheck className="w-3.5 h-3.5" /> Official DOT-IX Voucher
          </span>
          <h2 className="text-base font-extrabold leading-snug">{packageTitle}</h2>
          <p className="text-xs font-mono font-bold text-[#BE123C]">{voucherCode ?? bookingReference}</p>
        </div>

        {/* High-contrast white scanning plate (always light even in dark mode) */}
        <div className="mx-auto inline-flex p-5 rounded-2xl bg-white border-2 border-slate-200 shadow-inner">
          <QRCodeSVG value={qrCodePayload} size={220} level="M" bgColor="#FFFFFF" fgColor="#111111" />
        </div>

        <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3 text-xs space-y-1">
          <p className="font-extrabold">
            {leadTouristName} · {paxCount} Guest{paxCount === 1 ? '' : 's'}
          </p>
          <p className="text-slate-600 font-semibold">
            Travel Date: {new Date(travelDate).toLocaleDateString()} · Ref: {bookingReference}
          </p>
        </div>

        <p className="text-[11px] font-semibold text-slate-500">
          Present this HMAC-signed QR code to your accredited DOT-IX Tour Guide. Works 100% offline.
        </p>
      </div>
    </div>
  );
}
