'use client';

import React, { useEffect, useRef, useState } from 'react';
import 'mapbox-gl/dist/mapbox-gl.css';
import Link from 'next/link';
import { Compass, LocateFixed, MapPin, Navigation, Phone, Star, X } from 'lucide-react';
import { HALAL_TIERS, type HalalTierCode } from '@vintago/shared';
import type { OfflinePoiSummary } from '@/lib/offlineSync';
import { resolveAssetUrl } from '@/lib/api';
import { useModalBackButton } from '@/lib/useModalBackButton';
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
  const poisRef = useRef<OfflinePoiSummary[]>(pois);
  poisRef.current = pois;

  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);

  useModalBackButton(Boolean(selectedPoi), () => onSelectPoi(null), 'map-poi-sheet');

  const mapboxToken = process.env.NEXT_PUBLIC_MAPBOX_TOKEN?.trim() || '';

  useEffect(() => {
    if (!mapboxToken || !containerRef.current) {
      setMapFailed(true);
      return;
    }

    let cancelled = false;
    let mapInstance: { remove: () => void } | null = null;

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

        map.on('load', () => {
          if (cancelled) return;
          const buildFeatures = (items: OfflinePoiSummary[]) =>
            items.map((poi) => {
              const tierColor =
                HALAL_TIERS[(poi.tier as HalalTierCode) in HALAL_TIERS ? (poi.tier as HalalTierCode) : 'tier4'].color;
              return {
                type: 'Feature' as const,
                geometry: { type: 'Point' as const, coordinates: [poi.longitude, poi.latitude] },
                properties: {
                  id: poi.id,
                  name: poi.name,
                  pinColor: poi.category === 'church' ? '#334155' : tierColor,
                },
              };
            });

          map.addSource('vintago-pois', {
            type: 'geojson',
            data: { type: 'FeatureCollection', features: buildFeatures(poisRef.current) },
            cluster: true,
            clusterMaxZoom: 14,
            clusterRadius: 46,
          });

          // Cluster circles (prevents downtown Zamboanga pin pile-up)
          map.addLayer({
            id: 'vg-clusters',
            type: 'circle',
            source: 'vintago-pois',
            filter: ['has', 'point_count'],
            paint: {
              'circle-color': ['step', ['get', 'point_count'], '#0F172A', 5, '#BE123C'],
              'circle-radius': ['step', ['get', 'point_count'], 18, 5, 22, 12, 26],
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#FFFFFF',
            },
          });

          map.addLayer({
            id: 'vg-cluster-count',
            type: 'symbol',
            source: 'vintago-pois',
            filter: ['has', 'point_count'],
            layout: {
              'text-field': ['get', 'point_count_abbreviated'],
              'text-size': 12,
              'text-font': ['DIN Pro Bold', 'Arial Unicode MS Bold'],
            },
            paint: { 'text-color': '#FFFFFF' },
          });

          // Compact color-coded individual pins when zoomed in
          map.addLayer({
            id: 'vg-unclustered-point',
            type: 'circle',
            source: 'vintago-pois',
            filter: ['!', ['has', 'point_count']],
            paint: {
              'circle-color': ['get', 'pinColor'],
              'circle-radius': 9,
              'circle-stroke-width': 2.5,
              'circle-stroke-color': '#FFFFFF',
            },
          });

          map.on('click', 'vg-clusters', (e) => {
            const features = map.queryRenderedFeatures(e.point, { layers: ['vg-clusters'] });
            const first = features[0] as unknown as {
              properties?: { cluster_id?: number } | null;
              geometry?: { coordinates?: [number, number] };
            } | undefined;
            const clusterId = first?.properties?.cluster_id;
            if (typeof clusterId !== 'number') return;
            const source = map.getSource('vintago-pois') as {
              getClusterExpansionZoom?: (id: number, cb: (err: unknown, zoom: number) => void) => void;
            } | undefined;
            source?.getClusterExpansionZoom?.(clusterId, (err, zoom) => {
              if (err) return;
              const coords = first?.geometry?.coordinates;
              if (coords) {
                map.easeTo({ center: coords, zoom: Math.min(zoom + 0.5, 16) });
              }
            });
          });

          map.on('click', 'vg-unclustered-point', (e) => {
            const first = e.features?.[0] as unknown as { properties?: { id?: string } | null } | undefined;
            const id = first?.properties?.id;
            if (!id) return;
            const found = poisRef.current.find((p) => p.id === id);
            if (found) onSelectPoi(found);
          });

          map.on('mouseenter', 'vg-clusters', () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', 'vg-clusters', () => {
            map.getCanvas().style.cursor = '';
          });
          map.on('mouseenter', 'vg-unclustered-point', () => {
            map.getCanvas().style.cursor = 'pointer';
          });
          map.on('mouseleave', 'vg-unclustered-point', () => {
            map.getCanvas().style.cursor = '';
          });

          mapInstance = map;
          mapRef.current = map;
          setMapReady(true);
        });

        mapInstance = map;
      })
      .catch(() => {
        if (!cancelled) setMapFailed(true);
      });

    return () => {
      cancelled = true;
      setMapReady(false);
      mapInstance?.remove();
      mapRef.current = null;
    };
  }, [mapboxToken, onSelectPoi]);

  useEffect(() => {
    if (!mapReady || !mapRef.current) return;
    const map = mapRef.current as {
      getSource: (id: string) => { setData?: (fc: unknown) => void } | undefined;
    };
    const src = map.getSource('vintago-pois');
    if (!src?.setData) return;

    src.setData({
      type: 'FeatureCollection',
      features: pois.map((poi) => {
        const tierColor =
          HALAL_TIERS[(poi.tier as HalalTierCode) in HALAL_TIERS ? (poi.tier as HalalTierCode) : 'tier4'].color;
        return {
          type: 'Feature',
          geometry: { type: 'Point', coordinates: [poi.longitude, poi.latitude] },
          properties: {
            id: poi.id,
            name: poi.name,
            pinColor: poi.category === 'church' ? '#334155' : tierColor,
          },
        };
      }),
    });
  }, [mapReady, pois]);

  const handleRecenter = () => {
    const map = mapRef.current as { flyTo?: (opts: { center: [number, number]; zoom: number }) => void } | null;
    map?.flyTo?.({ center: [userCoords.lng, userCoords.lat], zoom: 13.5 });
  };

  return (
    <div className="relative w-full h-[calc(100dvh-132px)] lg:h-[calc(100dvh-64px)] overflow-hidden bg-slate-100">
      {!mapFailed ? (
        <div ref={containerRef} className="w-full h-full" />
      ) : (
        <div className="w-full h-full overflow-y-auto p-4 sm:p-6 bg-[var(--vg-bg)] space-y-3">
          <div className="vg-card rounded-2xl p-4 flex items-center gap-3">
            <Compass className="w-6 h-6 text-[#BE123C] shrink-0" />
            <div>
              <p className="text-sm font-extrabold">Offline / Fallback Spatial Directory</p>
              <p className="text-xs text-[var(--vg-ink-muted)]">
                Select any verified destination below to open details or turn-by-turn directions.
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pois.map((poi) => (
              <button
                key={poi.id}
                type="button"
                onClick={() => onSelectPoi(poi)}
                className="vg-card rounded-2xl p-3.5 text-left hover:border-[#BE123C] transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <HalalBadge tier={poi.tier} category={poi.category} compact />
                  <span className="text-xs font-bold text-[var(--vg-ink-muted)]">
                    {typeof poi.distanceKm === 'number' ? `${poi.distanceKm.toFixed(1)} km` : poi.province}
                  </span>
                </div>
                <p className="font-extrabold text-sm line-clamp-1">{poi.name}</p>
                <p className="text-xs text-[var(--vg-ink-muted)] line-clamp-1 mt-0.5">{poi.address}</p>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Floating Near Me Button — positioned cleanly above Mapbox zoom/compass controls on both mobile & desktop */}
      {!mapFailed && (
        <button
          type="button"
          onClick={handleRecenter}
          aria-label="Center map near my location"
          className="absolute bottom-40 lg:bottom-36 right-2.5 z-10 min-h-[40px] px-3.5 rounded-full vg-btn-secondary shadow-md text-xs inline-flex items-center gap-1.5 cursor-pointer"
        >
          <LocateFixed className="w-4 h-4 text-[#BE123C]" />
          <span>Near Me</span>
        </button>
      )}

      {/* Selected POI Detail Card / Drawer */}
      {selectedPoi && (
        <div
          role="dialog"
          aria-label={selectedPoi.name}
          className="absolute bottom-4 left-3 right-3 lg:left-6 lg:right-auto lg:w-[390px] z-20 vg-card rounded-3xl overflow-hidden shadow-2xl"
        >
          <div className="relative h-36 bg-slate-900">
            <img
              src={resolveAssetUrl(selectedPoi.imageUrl)}
              alt={selectedPoi.name}
              className="w-full h-full object-cover"
            />
            <button
              type="button"
              onClick={() => onSelectPoi(null)}
              aria-label="Close place preview"
              className="absolute top-2.5 right-2.5 min-w-[40px] min-h-[40px] rounded-full bg-black/55 text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            <div className="absolute bottom-2.5 left-3">
              <HalalBadge tier={selectedPoi.tier} category={selectedPoi.category} compact />
            </div>
          </div>

          <div className="p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-[#BE123C] dark:text-[#FECB00]">
                  {selectedPoi.province} · {selectedPoi.region}
                </p>
                <h3 className="text-base font-extrabold leading-snug">{selectedPoi.name}</h3>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-extrabold shrink-0">
                <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                {selectedPoi.rating.toFixed(1)}
              </span>
            </div>

            <p className="text-xs text-[var(--vg-ink-muted)] flex items-center gap-1.5">
              <MapPin className="w-3.5 h-3.5 shrink-0" />
              <span className="line-clamp-1">{selectedPoi.address}</span>
            </p>

            <div className="flex items-center gap-2 pt-1">
              <Link
                href={`/places/${selectedPoi.customId}`}
                className="flex-1 min-h-[44px] rounded-xl vg-btn-primary text-xs inline-flex items-center justify-center"
              >
                Full Details
              </Link>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${selectedPoi.latitude},${selectedPoi.longitude}`}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-3.5 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5"
              >
                <Navigation className="w-3.5 h-3.5 text-[#BE123C]" /> Go
              </a>
              {selectedPoi.phone && (
                <a
                  href={`tel:${selectedPoi.phone}`}
                  aria-label={`Call ${selectedPoi.name}`}
                  className="min-w-[44px] min-h-[44px] rounded-xl vg-btn-secondary inline-flex items-center justify-center"
                >
                  <Phone className="w-4 h-4" />
                </a>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
