'use client';

import React from 'react';

interface ProgressButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  progress?: number | null;
  progressLabel?: string;
  children: React.ReactNode;
}

export function ProgressButton({
  progress = null,
  progressLabel,
  children,
  className = '',
  disabled,
  ...rest
}: ProgressButtonProps) {
  const isUploading = typeof progress === 'number' && progress > 0 && progress < 100;
  const pct = isUploading ? Math.min(100, Math.max(0, progress)) : 0;

  return (
    <button
      {...rest}
      disabled={disabled || isUploading}
      className={`relative overflow-hidden min-h-[48px] rounded-xl font-bold transition-transform active:scale-[0.98] disabled:opacity-70 ${className}`}
    >
      {isUploading && (
        <span
          aria-hidden="true"
          className="absolute inset-0 bg-black/20 origin-left transition-transform duration-150"
          style={{ transform: `scaleX(${pct / 100})` }}
        />
      )}
      <span className="relative z-10 flex items-center justify-center gap-2">
        {isUploading ? `${progressLabel ?? 'Uploading…'} ${pct}%` : children}
      </span>
      {isUploading && (
        <span className="sr-only" aria-live="polite">
          {progressLabel ?? 'Uploading'} {pct} percent
        </span>
      )}
    </button>
  );
}
