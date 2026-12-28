'use client';

import React from 'react';

export function SkeletonBlock({ className = 'h-4 w-full' }: { className?: string }) {
  return <div aria-hidden="true" className={`vg-skeleton rounded-xl ${className}`} />;
}

/**
 * Shape-matched POI card skeleton preventing CLS on /explore:
 * aspect-[4/3] photo + 14px location/rating row + 20px title (75%) + 14px subtitle (55%) + 14px address footer.
 */
export function PoiCardSkeleton() {
  return (
    <div className="vg-card rounded-[20px] overflow-hidden flex flex-col" role="status" aria-busy="true">
      <SkeletonBlock className="aspect-[4/3] w-full rounded-none" />
      <div className="p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <SkeletonBlock className="h-[14px] w-32 rounded-md" />
          <SkeletonBlock className="h-[14px] w-14 rounded-md" />
        </div>
        <SkeletonBlock className="h-5 w-3/4 rounded-md" />
        <SkeletonBlock className="h-[14px] w-[55%] rounded-md" />
        <div className="pt-2 border-t border-[var(--vg-border)] flex items-center justify-between gap-2">
          <SkeletonBlock className="h-[14px] w-2/3 rounded-md" />
          <SkeletonBlock className="h-[14px] w-10 rounded-md" />
        </div>
      </div>
    </div>
  );
}

/**
 * Shape-matched fixed 64px Audit Log row skeleton for /admin:
 * 110px pill placeholder + 180px title bar + right-aligned 90px timestamp bar.
 */
export function AuditLogRowSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      className="vg-card rounded-2xl px-4 h-16 flex items-center justify-between gap-3"
    >
      <div className="flex items-center gap-3 min-w-0">
        <SkeletonBlock className="h-6 w-[110px] rounded-full shrink-0" />
        <SkeletonBlock className="h-4 w-[180px] max-w-full rounded-md" />
      </div>
      <SkeletonBlock className="h-3.5 w-[90px] rounded-md shrink-0" />
    </div>
  );
}

export function ProfileSkeleton() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6" role="status" aria-busy="true">
      <div className="vg-card rounded-3xl p-5 flex items-center gap-4">
        <SkeletonBlock className="w-14 h-14 rounded-2xl shrink-0" />
        <div className="space-y-2 flex-1">
          <SkeletonBlock className="h-5 w-48" />
          <SkeletonBlock className="h-3.5 w-36" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <SkeletonBlock className="h-14 rounded-2xl" />
        <SkeletonBlock className="h-14 rounded-2xl" />
      </div>
      <div className="vg-card rounded-3xl p-6 space-y-4">
        <SkeletonBlock className="h-5 w-56" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <SkeletonBlock className="h-11" />
          <SkeletonBlock className="h-11" />
          <SkeletonBlock className="h-11" />
          <SkeletonBlock className="h-11" />
        </div>
      </div>
    </div>
  );
}

export function WorkspaceSkeleton() {
  return (
    <div className="max-w-6xl mx-auto px-4 py-6 space-y-6" role="status" aria-busy="true">
      <SkeletonBlock className="h-10 w-64" />
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        <PoiCardSkeleton />
        <PoiCardSkeleton />
        <PoiCardSkeleton />
      </div>
    </div>
  );
}
