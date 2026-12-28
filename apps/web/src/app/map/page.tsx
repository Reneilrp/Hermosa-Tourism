'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { apiFetch } from '@/lib/api';
import type { OfflinePoiSummary } from '@/lib/offlineSync';
import { filterAndSortPois } from '@/lib/touristHelpers';
import { MapboxView } from '@/components/maps/MapboxView';
import { usePreferences } from '@/components/layout/PreferencesContext';

export default function MapPage() {
  const { offlineBundle, userCoords } = usePreferences();
  const [pois, setPois] = useState<OfflinePoiSummary[]>(offlineBundle?.pois ?? []);
  const [selected, setSelected] = useState<OfflinePoiSummary | null>(null);
  const [category, setCategory] = useState('all');

  useEffect(() => {
    apiFetch<{ success: boolean; data: OfflinePoiSummary[] }>(`/pois?lat=${userCoords.lat}&lng=${userCoords.lng}`)
      .then((res) => {
        if (Array.isArray(res.data)) setPois(res.data);
      })
      .catch(() => {
        if (offlineBundle?.pois?.length) setPois(offlineBundle.pois);
      });
  }, [userCoords.lat, userCoords.lng, offlineBundle]);

  const filtered = useMemo(
    () =>
      filterAndSortPois(pois, {
        region: 'all',
        province: 'all',
        category,
        tier: 'all',
        search: '',
        lat: userCoords.lat,
        lng: userCoords.lng,
      }),
    [pois, category, userCoords.lat, userCoords.lng]
  );

  return (
    <div className="relative">
      {/* Top Floating Category Pills — full width, scroll fade mask, zero collision with Near Me */}
      <div className="vg-scroll-fade absolute top-3 left-3 right-3 z-20 flex gap-1.5 overflow-x-auto no-scrollbar pe-8">
        {[
          { id: 'all', label: `All (${pois.length})` },
          { id: 'dining', label: 'Halal Dining' },
          { id: 'worship', label: 'Mosques' },
          { id: 'church', label: 'Shrines' },
          { id: 'cultural', label: 'Heritage' },
          { id: 'market', label: 'Markets' },
        ].map((c) => (
          <button
            key={c.id}
            type="button"
            onClick={() => setCategory(c.id)}
            className={`shrink-0 min-h-[38px] px-3.5 rounded-full text-xs font-bold shadow-sm cursor-pointer ${
              category === c.id
                ? 'bg-[#BE123C] text-white'
                : 'bg-[var(--vg-surface)]/95 text-[var(--vg-ink)] border border-[var(--vg-border-strong)]'
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <MapboxView
        pois={filtered}
        selectedPoi={selected}
        onSelectPoi={setSelected}
        userCoords={userCoords}
      />
    </div>
  );
}
