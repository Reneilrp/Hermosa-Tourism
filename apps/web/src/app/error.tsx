'use client';

import React from 'react';

export default function ErrorBoundary({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="min-h-[60dvh] flex flex-col items-center justify-center px-4 text-center space-y-4">
      <h1 className="text-xl font-extrabold">Something went wrong</h1>
      <p className="text-sm text-[var(--vg-ink-muted)] max-w-md">{error.message || 'Unexpected error.'}</p>
      <button
        type="button"
        onClick={reset}
        className="min-h-[48px] px-6 rounded-2xl bg-[#BF1F46] text-white font-extrabold text-sm cursor-pointer"
      >
        Try Again
      </button>
    </div>
  );
}
