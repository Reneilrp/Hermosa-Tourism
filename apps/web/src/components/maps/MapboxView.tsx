'use client';

import React, { useEffect, useRef, useState } from 'react';
import 'mapbox-gl/dist/mapbox-gl.css';
import Link from 'next/link';
import { Compass, LocateFixed, MapPin, Navigation, Phone, ShieldCheck, Star, X } from 'lucide-react';
import { HALAL_TIERS, type HalalTierCode } from '@vintago/shared';
import type { OfflinePoiSummary } from '@/lib/offlineSync';
import { resolveAssetUrl } from '@/lib/api';
import { HalalBadge } from '@/components/ui/HalalBadge';

export function MapboxView({
  pois,
  selectedPoi,
  onSelectPoi,
  userCoords,
}: {
  pois: OfflinePoiSummary[];
  selectedPoi: OfflinePoiSummary | null;
  onSelectPoi: (poi: OfflinePoiSummary | null) => void;
  userCoords: { lat: number; lng: number };
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<unknown>(null);
  const markersRef = useRef<Array<{ remove: () => void }>>([]);
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim() || '';

  useEffect(() => {
    if (!mapboxToken || !containerRef.current) {
      setMapFailed(true);
      return;
    }

    let cancelled = false;
    let mapInstance: {
      remove: () => void;
      flyTo: (opts: { center: [number, number]; zoom: number }) => void;
    } | null = null;

    import('mapbox-gl')
      .then((mod) => {
        if (cancelled || !containerRef.current) return;
        const mapboxgl = mod.default;
        mapboxgl.accessToken = mapboxToken;

        const map = new mapboxgl.Map({
          container: containerRef.current,
          style: 'mapbox://styles/mapbox/outdoors-v12',
          center: [122.075, 6.915],
          zoom: 12.2,
        });
        map.addControl(new mapboxgl.NavigationControl({ showCompass: true }), 'bottom-right');
        mapInstance = map;
        mapRef.current = map;
        setMapReady(true);
      })
      .catch(() => {
        if (!cancelled) setMapFailed(true);
      });

    return () => {
      cancelled = true;
      setMapReady(false);
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      mapInstance?.remove();
      mapRef.current = null;
    };
  }, [mapboxToken]);

  useEffect(() => {
    const map = mapRef.current as {
      flyTo: (opts: { center: [number, number]; zoom: number }) => void;
    } | null;
    if (!mapReady || !map || !mapboxToken) return;

    let active = true;
    import('mapbox-gl')
      .then((mod) => {
        if (!active) return;
        const mapboxgl = mod.default;
        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];

        for (const poi of pois) {
          const tierColor =
            HALAL_TIERS[(poi.tier as HalalTierCode) in HALAL_TIERS ? (poi.tier as HalalTierCode) : 'tier4'].color;
          const el = document.createElement('button');
          el.type = 'button';
          el.ariaLabel = poi.name;
          el.style.cssText = `
            background:${poi.category === 'church' ? '#433458' : tierColor};
            color:#fff;border:2px solid #fff;border-radius:9999px;
            padding:4px 10px;font-size:11px;font-weight:800;cursor:pointer;
            box-shadow:0 4px 14px rgba(67,52,88,0.35);white-space:nowrap;
          `;
          el.textContent =
            poi.category === 'worship'
              ? 'Mosque'
              : poi.category === 'church'
                ? 'Shrine'
                : poi.category === 'dining'
                  ? 'Halal'
                  : 'Site';
          el.onclick = () => onSelectPoi(poi);

          const marker = new mapboxgl.Marker({ element: el })
            .setLngLat([poi.longitude, poi.latitude])
            .addTo(map as never);
          markersRef.current.push(marker);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [mapReady, pois, mapboxToken, onSelectPoi]);

  const handleRecenter = () => {
    const map = mapRef.current as { flyTo?: (opts: { center: [number, number]; zoom: number }) => void } | null;
    map?.flyTo?.({ center: [userCoords.lng, userCoords.lat], zoom: 13.5 });
  };

  return (
    <div className="relative w-full h-[calc(100dvh-132px)] lg:h-[calc(100dvh-64px)] overflow-hidden bg-[#2D223B]">
      {!mapFailed ? (
        <div ref={containerRef} className="w-full h-full" />
      ) : (
        <div className="w-full h-full overflow-y-auto p-4 sm:p-6 bg-[var(--vg-bg)] space-y-3">
          <div className="vg-card rounded-2xl p-4 flex items-center gap-3">
            <Compass className="w-6 h-6 text-[#BF1F46] shrink-0" />
            <div>
              <p className="text-sm font-extrabold">Offline / Fallback Spatial Directory</p>
              <p className="text-xs text-[var(--vg-ink-muted)]">
                Select any verified destination below to open details or turn-by-turn directions.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pois.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => onSelectPoi(p)}
                className="vg-card rounded-2xl p-3.5 text-left hover:border-[#BF1F46] transition-colors cursor-pointer space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <HalalBadge tier={p.tier} compact />
                  <span className="text-xs font-bold text-[var(--vg-ink-muted)]">{p.province}</span>
                </div>
                <p className="text-sm font-extrabold line-clamp-1">{p.name}</p>
                <p className="text-xs text-[var(--vg-ink-muted)] line-clamp-1">{p.address}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {!mapFailed && (
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Center map near me"
          className="absolute top-3 right-3 z-20 min-h-[44px] px-3.5 rounded-full bg-[var(--vg-surface)]/95 border border-[var(--vg-border-strong)] shadow-lg flex items-center gap-1.5 text-xs font-extrabold cursor-pointer"
        >
          <LocateFixed className="w-4 h-4 text-[#BF1F46]" /> Near Me
        </button>
      )}

      {/* Selected POI Preview: Right Drawer on Desktop, Bottom Sheet on Mobile */}
      {selectedPoi && (
        <div className="fixed lg:absolute bottom-20 lg:bottom-4 left-3 right-3 lg:left-auto lg:right-4 lg:top-16 lg:w-[360px] z-30 vg-card rounded-3xl overflow-hidden flex flex-col max-h-[65dvh] lg:max-h-none shadow-2xl vg-reveal">
          <div className="relative aspect-[16/9] w-full shrink-0 bg-[#433458]">
            <img
              src={resolveAssetUrl(selectedPoi.imageUrl)}
              alt={selectedPoi.name}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => onSelectPoi(null)}
              aria-label="Close place preview"
              className="absolute top-3 right-3 min-w-[40px] min-h-[40px] rounded-full bg-[#433458]/85 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="absolute bottom-3 left-3">
              <HalalBadge tier={selectedPoi.tier} />
            </div>
          </div>

          <div className="p-4 space-y-3 overflow-y-auto flex-1">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-extrabold uppercase tracking-wide text-[#BF1F46] dark:text-[#FECB00]">
                  {selectedPoi.province} · {selectedPoi.region}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                  <Star className="w-3.5 h-3.5 fill-[#FECB00] text-[#FECB00]" />
                  {selectedPoi.rating.toFixed(1)}
                </span>
              </div>
              <h2 className="text-base font-extrabold mt-0.5">{selectedPoi.name}</h2>
              <p className="text-xs text-[var(--vg-ink-muted)] flex items-center gap-1 mt-1">
                <MapPin className="w-3.5 h-3.5 shrink-0" />
                {selectedPoi.address}
              </p>
            </div>

            {selectedPoi.ra9593Compliant && (
              <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 px-3 py-1 text-[11px] font-bold text-emerald-800 dark:text-emerald-200">
                <ShieldCheck className="w-3.5 h-3.5" /> RA 9593 DOT / LGU Accredited
              </div>
            )}

            <div className="grid grid-cols-2 gap-2 pt-1">
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedPoi.latitude},${selectedPoi.longitude}`}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] rounded-xl border border-[var(--vg-border-strong)] bg-[var(--vg-surface-tint)] flex items-center justify-center gap-1.5 text-xs font-extrabold"
              >
                <Navigation className="w-3.5 h-3.5 text-[#BF1F46]" /> Directions
              </a>
              {selectedPoi.phone ? (
                <a
                  href={`tel:${selectedPoi.phone}`}
                  className="min-h-[44px] rounded-xl border border-[var(--vg-border-strong)] bg-[var(--vg-surface-tint)] flex items-center justify-center gap-1.5 text-xs font-extrabold"
                >
                  <Phone className="w-3.5 h-3.5 text-[#0B875B]" /> Call
                </a>
              ) : (
                <Link
                  href={`/places/${selectedPoi.customId}`}
                  className="min-h-[44px] rounded-xl border border-[var(--vg-border-strong)] flex items-center justify-center text-xs font-extrabold"
                >
                  Amenities
                </Link>
              )}
            </div>

            <Link
              href={`/places/${selectedPoi.customId}`}
              className="w-full min-h-[48px] rounded-xl bg-[#BF1F46] hover:bg-[#8E1632] text-white font-extrabold text-sm flex items-center justify-center shadow-md shadow-[#BF1F46]/25"
            >
              View Full Place & Menu →
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
