'use client';

import React from 'react';

export function SkeletonBlock({ className = 'h-4 w-full' }: { className?: string }) {
  return <div aria-hidden="true" className={`vg-skeleton rounded-xl ${className}`} />;
}

export function PoiCardSkeleton() {
  return (
    <div className="vg-card rounded-[20px] overflow-hidden p-3 space-y-3" role="status" aria-busy="true">
      <SkeletonBlock className="aspect-[4/3] w-full rounded-2xl" />
      <SkeletonBlock className="h-5 w-3/4" />
      <SkeletonBlock className="h-3.5 w-1/2" />
      <div className="flex gap-2">
        <SkeletonBlock className="h-6 w-24 rounded-full" />
        <SkeletonBlock className="h-6 w-20 rounded-full" />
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
