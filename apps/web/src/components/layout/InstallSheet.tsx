'use client';

import React from 'react';
import { PlusSquare, Share, Smartphone, X } from 'lucide-react';
import type { ClientOS } from '@/lib/platform';
import { useModalBackButton } from '@/lib/useModalBackButton';

export function InstallSheet({
  open,
  os,
  hasNativePrompt,
  onInstallNative,
  onClose,
}: {
  open: boolean;
  os: ClientOS;
  hasNativePrompt: boolean;
  onInstallNative: () => void;
  onClose: () => void;
}) {
  useModalBackButton(open, onClose, 'install-sheet');

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Install VintaGo App"
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/55 backdrop-blur-xs touch-none"
      onClick={onClose}
    >
      <div
        className={`vg-sheet-enter w-full max-w-lg bg-[var(--vg-surface)] text-[var(--vg-ink)] border-t border-[var(--vg-border)] p-6 pt-2.5 pb-safe-bottom space-y-4 touch-pan-y overscroll-contain ${
          os === 'ios' ? 'rounded-t-3xl' : 'rounded-t-2xl'
        }`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-2" />
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Smartphone className="w-5 h-5 text-[#BE123C]" />
            <h2 className="text-lg font-extrabold">
              Install VintaGo on {os === 'ios' ? 'iPhone / iPad' : 'Android'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install dialog"
            className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center hover:bg-[var(--vg-surface-tint)] cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-[var(--vg-ink-muted)]">
          Pin VintaGo to your Home Screen for instant 1-tap Halal discovery, offline ZAMBASULTA directory, Qibla compass, and offline QR tour vouchers.
        </p>

        {os === 'ios' ? (
          <ol className="space-y-2.5 text-sm">
            <li className="flex items-center gap-3 rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5">
              <Share className="w-5 h-5 shrink-0 text-[#BE123C]" />
              <span>
                1. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
              </span>
            </li>
            <li className="flex items-center gap-3 rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5">
              <PlusSquare className="w-5 h-5 shrink-0 text-[#076846]" />
              <span>
                2. Scroll down and tap <strong>Add to Home Screen</strong>.
              </span>
            </li>
          </ol>
        ) : hasNativePrompt ? (
          <button
            type="button"
            onClick={onInstallNative}
            className="w-full min-h-[48px] rounded-xl vg-btn-primary text-sm cursor-pointer"
          >
            Install VintaGo App Now
          </button>
        ) : (
          <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5 text-sm">
            Open your browser menu (⋮) and tap <strong>Install app</strong> or <strong>Add to Home screen</strong>.
          </div>
        )}
      </div>
    </div>
  );
}
