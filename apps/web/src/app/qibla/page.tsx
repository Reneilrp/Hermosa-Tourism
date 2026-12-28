'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { Compass, LocateFixed, MapPin, Moon, Navigation, ShieldCheck } from 'lucide-react';
import {
  calculateQiblaBearing,
  cardinalDirection,
  computeDailyPrayers,
  haversineDistanceKm,
  KAABA_COORDS,
} from '@vintago/shared';
import { computeCompassNeedleAngle } from '@/lib/touristHelpers';
import { triggerHaptic } from '@/lib/platform';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface IOSDeviceOrientationEvent extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
}

type OrientationPermissionState = 'idle' | 'active' | 'denied' | 'unsupported';

export default function QiblaPage() {
  const { userCoords, offlineBundle } = usePreferences();
  const [coords, setCoords] = useState(userCoords);
  const [locating, setLocating] = useState(false);
  const [heading, setHeading] = useState<number | null>(null);
  const [compassState, setCompassState] = useState<OrientationPermissionState>('idle');
  const listenerCleanupRef = useRef<(() => void) | null>(null);
  const hasAbsoluteRef = useRef(false);

  const schedule = useMemo(
    () => computeDailyPrayers(new Date(), coords.lat, coords.lng),
    [coords.lat, coords.lng]
  );
  const qiblaBearing = useMemo(() => calculateQiblaBearing(coords.lat, coords.lng), [coords.lat, coords.lng]);
  const distanceToKaabaKm = useMemo(
    () => Math.round(haversineDistanceKm(coords.lat, coords.lng, KAABA_COORDS.latitude, KAABA_COORDS.longitude)),
    [coords.lat, coords.lng]
  );

  const needle = useMemo(() => {
    if (heading === null) {
      return { relativeAngle: qiblaBearing, isAligned: false };
    }
    return computeCompassNeedleAngle(qiblaBearing, heading);
  }, [qiblaBearing, heading]);

  useEffect(() => {
    if (needle.isAligned && compassState === 'active') {
      triggerHaptic(18);
    }
  }, [needle.isAligned, compassState]);

  const attachOrientationListener = useCallback(() => {
    listenerCleanupRef.current?.();
    hasAbsoluteRef.current = false;

    const onAbsolute = (event: Event) => {
      const e = event as IOSDeviceOrientationEvent;
      if (typeof e.alpha === 'number' && Number.isFinite(e.alpha)) {
        hasAbsoluteRef.current = true;
        setHeading((360 - e.alpha) % 360);
        setCompassState('active');
      }
    };

    const onOrientation = (event: Event) => {
      const e = event as IOSDeviceOrientationEvent;
      if (typeof e.webkitCompassHeading === 'number' && Number.isFinite(e.webkitCompassHeading)) {
        setHeading(e.webkitCompassHeading);
        setCompassState('active');
      } else if (!hasAbsoluteRef.current && typeof e.alpha === 'number' && Number.isFinite(e.alpha)) {
        setHeading((360 - e.alpha) % 360);
        setCompassState('active');
      }
    };

    window.addEventListener('deviceorientationabsolute', onAbsolute, true);
    window.addEventListener('deviceorientation', onOrientation, true);

    const cleanup = () => {
      window.removeEventListener('deviceorientationabsolute', onAbsolute, true);
      window.removeEventListener('deviceorientation', onOrientation, true);
    };
    listenerCleanupRef.current = cleanup;
    return cleanup;
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setCompassState('unsupported');
      return;
    }
    const maybeReq = (
      DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> }
    ).requestPermission;
    if (typeof maybeReq !== 'function') {
      attachOrientationListener();
    }
    return () => {
      listenerCleanupRef.current?.();
      listenerCleanupRef.current = null;
    };
  }, [attachOrientationListener]);

  const handleEnableCompass = async () => {
    if (typeof window === 'undefined' || !('DeviceOrientationEvent' in window)) {
      setCompassState('unsupported');
      return;
    }
    const maybeReq = (
      DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> }
    ).requestPermission;
    try {
      if (typeof maybeReq === 'function') {
        const res = await maybeReq();
        if (res !== 'granted') {
          setCompassState('denied');
          return;
        }
      }
      attachOrientationListener();
      setCompassState('active');
    } catch {
      setCompassState('denied');
    }
  };

  const handleLocateMe = () => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) return;
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => setLocating(false),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const nearbyMosques = useMemo(() => {
    return (offlineBundle?.pois ?? [])
      .filter((p) => p.category === 'worship')
      .map((m) => ({
        ...m,
        distanceKm: haversineDistanceKm(coords.lat, coords.lng, m.latitude, m.longitude),
      }))
      .sort((a, b) => a.distanceKm - b.distanceKm)
      .slice(0, 4);
  }, [offlineBundle, coords.lat, coords.lng]);

  const prayerRows = [
    { name: 'Fajr', time: schedule.timings.fajr, desc: 'Pre-dawn prayer' },
    { name: 'Sunrise', time: schedule.timings.sunrise, desc: 'Shuruq' },
    { name: 'Dhuhr', time: schedule.timings.dhuhr, desc: 'Midday prayer' },
    { name: 'Asr', time: schedule.timings.asr, desc: 'Afternoon prayer' },
    { name: 'Maghrib', time: schedule.timings.maghrib, desc: 'Sunset prayer' },
    { name: 'Isha', time: schedule.timings.isha, desc: 'Night prayer' },
  ];

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 vg-reveal">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#076846] dark:text-emerald-400">
            <Moon className="w-3.5 h-3.5" /> {schedule.date.hijri} · {schedule.calculationMethod}
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-1">Qibla Compass &amp; Prayer Times</h1>
          <div className="flex flex-wrap items-center gap-2 mt-1">
            <p className="text-xs text-[var(--vg-ink-muted)]">
              Calculated offline for {coords.lat.toFixed(4)}°N, {coords.lng.toFixed(4)}°E
            </p>
            <button
              type="button"
              onClick={handleLocateMe}
              disabled={locating}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#BE123C] dark:text-[#FECB00] hover:underline cursor-pointer"
            >
              <LocateFixed className="w-3.5 h-3.5" />
              {locating ? 'Updating GPS…' : 'Use My Live GPS'}
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Interactive Qibla Dial */}
        <section className="vg-card rounded-3xl p-6 flex flex-col items-center text-center space-y-5">
          <div className="w-full flex items-center justify-between text-xs font-bold">
            <span className="rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-3 py-1">
              Bearing: <strong>{qiblaBearing}° {cardinalDirection(qiblaBearing)}</strong>
            </span>
            <span className="text-[var(--vg-ink-muted)]">{distanceToKaabaKm.toLocaleString()} km to Makkah</span>
          </div>

          {/* SVG Compass Dial */}
          <div
            className={`relative w-64 h-64 rounded-full flex items-center justify-center transition-shadow duration-300 ${
              needle.isAligned
                ? 'ring-4 ring-emerald-500 shadow-[0_0_40px_rgba(11,135,91,0.45)]'
                : 'ring-2 ring-[var(--vg-border-strong)]'
            }`}
          >
            <svg viewBox="0 0 240 240" className="w-full h-full" role="img" aria-label={`Qibla compass pointing ${qiblaBearing} degrees`}>
              <circle cx="120" cy="120" r="112" fill="var(--vg-surface-tint)" stroke="var(--vg-border-strong)" strokeWidth="2" />
              <circle cx="120" cy="120" r="88" fill="none" stroke="var(--vg-border)" strokeDasharray="4 6" strokeWidth="1.5" />
              <text x="120" y="24" textAnchor="middle" fill="#BF1F46" fontSize="13" fontWeight="800">N</text>
              <text x="216" y="125" textAnchor="middle" fill="var(--vg-ink-muted)" fontSize="12" fontWeight="700">E</text>
              <text x="120" y="226" textAnchor="middle" fill="var(--vg-ink-muted)" fontSize="12" fontWeight="700">S</text>
              <text x="24" y="125" textAnchor="middle" fill="var(--vg-ink-muted)" fontSize="12" fontWeight="700">W</text>

              {/* Rotating Qibla Pointer */}
              <g
                transform={`rotate(${needle.relativeAngle} 120 120)`}
                style={{ transition: 'transform 120ms ease-out' }}
              >
                <polygon points="120,30 132,120 120,108 108,120" fill={needle.isAligned ? '#0B875B' : '#BF1F46'} />
                <polygon points="120,204 128,120 120,130 112,120" fill="#433458" opacity="0.55" />
                <circle cx="120" cy="32" r="8" fill="#FECB00" stroke="#433458" strokeWidth="2" />
              </g>
              <circle cx="120" cy="120" r="10" fill="#433458" stroke="#FECB00" strokeWidth="3" />
            </svg>
          </div>

          {needle.isAligned ? (
            <div className="rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-200 px-4 py-2.5 text-xs font-extrabold">
              ✓ Aligned with the Kaaba ({qiblaBearing}° {cardinalDirection(qiblaBearing)})
            </div>
          ) : (
            <p className="text-xs text-[var(--vg-ink-muted)] max-w-xs">
              {heading !== null
                ? `Device heading ${Math.round(heading)}° — turn until the gold Kaaba marker aligns at top.`
                : `Point your phone toward ${qiblaBearing}° ${cardinalDirection(qiblaBearing)} (West-Northwest from Zamboanga).`}
            </p>
          )}

          {compassState !== 'active' && (
            <button
              type="button"
              onClick={() => void handleEnableCompass()}
              className="min-h-[48px] w-full max-w-xs rounded-2xl bg-[#BF1F46] hover:bg-[#8E1632] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <Compass className="w-4 h-4" /> Enable Live Sensor Compass
            </button>
          )}
          {compassState === 'denied' && (
            <p className="text-[11px] text-rose-600 font-semibold">
              Motion permission was declined. Showing exact static GPS Qibla bearing ({qiblaBearing}° {cardinalDirection(qiblaBearing)}).
            </p>
          )}
        </section>

        {/* Daily MWL Schedule */}
        <section className="vg-card rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-extrabold">Today&apos;s Prayer Schedule</h2>
              <p className="text-xs text-[var(--vg-ink-muted)]">{schedule.date.readable}</p>
            </div>
            <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border-strong)] px-3.5 py-2 text-right">
              <p className="text-[10px] uppercase tracking-wider text-[#076846] dark:text-emerald-400 font-extrabold">Next Prayer</p>
              <p className="text-sm font-extrabold">
                {schedule.nextPrayer.name} · {schedule.nextPrayer.time}
              </p>
            </div>
          </div>

          <div className="space-y-2">
            {prayerRows.map((row) => {
              const isNext = schedule.nextPrayer.name.toLowerCase() === row.name.toLowerCase();
              return (
                <div
                  key={row.name}
                  className={`rounded-2xl px-4 py-3 flex items-center justify-between border ${
                    isNext
                      ? 'bg-[#BF1F46] text-white border-[#BF1F46] shadow-md'
                      : 'bg-[var(--vg-surface-tint)] border-[var(--vg-border)]'
                  }`}
                >
                  <div>
                    <p className="text-sm font-extrabold">{row.name}</p>
                    <p className={`text-[11px] ${isNext ? 'text-white/85' : 'text-[var(--vg-ink-muted)]'}`}>{row.desc}</p>
                  </div>
                  <span className="text-base font-extrabold tabular-nums">{row.time}</span>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Nearest Mosques with Wudu */}
      {nearbyMosques.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-lg font-extrabold flex items-center gap-2">
            <ShieldCheck className="w-5 h-5 text-[#0B875B]" /> Nearest Verified Mosques
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {nearbyMosques.map((m) => (
              <Link
                key={m.id}
                href={`/places/${m.customId}`}
                className="vg-card rounded-2xl p-4 flex flex-col justify-between gap-2 hover:border-[#BF1F46] transition-colors"
              >
                <div>
                  <span className="text-[11px] font-extrabold text-[#0B875B]">{m.distanceKm.toFixed(1)} km away</span>
                  <h3 className="text-sm font-extrabold mt-0.5 line-clamp-2">{m.name}</h3>
                  <p className="text-[11px] text-[var(--vg-ink-muted)] mt-1 line-clamp-1 flex items-center gap-1">
                    <MapPin className="w-3 h-3 shrink-0" /> {m.cityMunicipality}
                  </p>
                </div>
                <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#BF1F46] dark:text-[#FECB00]">
                  <Navigation className="w-3.5 h-3.5" /> View Wudu &amp; Directions
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
