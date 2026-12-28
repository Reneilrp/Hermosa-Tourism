'use client';

import React from 'react';
import Link from 'next/link';
import { AlertCircle } from 'lucide-react';
import { sanitizeErrorBoundaryMessage } from '@/lib/uiFormatters';

export default function ErrorBoundary({ error, reset }: { error: Error; reset: () => void }) {
  const safeMessage = sanitizeErrorBoundaryMessage(error?.message);

  return (
    <div className="min-h-[60dvh] flex flex-col items-center justify-center px-5 text-center space-y-4">
      <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-700 border border-red-200 flex items-center justify-center">
        <AlertCircle className="w-6 h-6" />
      </div>
      <div className="space-y-1.5 max-w-md">
        <h1 className="text-xl font-extrabold">Something went wrong</h1>
        <p className="text-sm text-[var(--vg-ink-muted)] break-words">{safeMessage}</p>
      </div>
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <button
          type="button"
          onClick={reset}
          className="min-h-[48px] px-6 rounded-xl vg-btn-primary text-sm cursor-pointer"
        >
          Try Again
        </button>
        <Link
          href="/explore"
          className="min-h-[48px] px-5 rounded-xl vg-btn-secondary text-sm inline-flex items-center"
        >
          Go to Explore
        </Link>
      </div>
    </div>
  );
}
