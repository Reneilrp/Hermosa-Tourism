'use client';

import React from 'react';

interface PeakCheckmarkProps {
  size?: 'sm' | 'md' | 'lg';
  className?: string;
}

export function PeakCheckmark({ size = 'md', className = '' }: PeakCheckmarkProps) {
  const dims =
    size === 'lg' ? 'w-16 h-16' : size === 'sm' ? 'w-9 h-9' : 'w-12 h-12';
  const svgDims =
    size === 'lg' ? 'w-8 h-8' : size === 'sm' ? 'w-4 h-4' : 'w-6 h-6';

  return (
    <span
      aria-hidden="true"
      className={`vg-peak-ring inline-flex items-center justify-center rounded-full bg-emerald-50 dark:bg-emerald-950/60 border-2 border-emerald-500 text-[#076846] dark:text-emerald-400 shrink-0 ${dims} ${className}`}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        className={svgDims}
      >
        <path className="vg-peak-check" d="M5 13l4 4L19 7" />
      </svg>
    </span>
  );
}
