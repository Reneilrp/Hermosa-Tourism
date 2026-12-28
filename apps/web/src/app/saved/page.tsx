'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CloudDownload, Heart, MapPin, Phone, QrCode, RefreshCw, ShieldAlert } from 'lucide-react';
import { EMERGENCY_CONTACTS } from '@vintago/shared';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { formatEmergencyContactLabel } from '@/lib/uiFormatters';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

export default function SavedPage() {
  const { user, offlineBundle, syncBundleNow, favoriteIds, setFavoriteIds } = usePreferences();
  const { pushToast } = useToast();
  const [syncing, setSyncing] = useState(false);
  const [syncStage, setSyncStage] = useState<string | null>(null);

  const savedPois = useMemo(() => {
    const all = offlineBundle?.pois ?? [];
    return all.filter((p) => favoriteIds.includes(p.id));
  }, [offlineBundle, favoriteIds]);

  const handleRemove = async (poiId: string, name: string) => {
    setFavoriteIds((prev) => prev.filter((id) => id !== poiId));
    if (user) {
      apiFetch(`/my/favorites/${poiId}`, { method: 'DELETE' }).catch(() => {});
    }
    pushToast({
      message: `Removed ${name} from Saved`,
      undoLabel: 'Undo',
      onUndo: () => {
        setFavoriteIds((prev) => Array.from(new Set([...prev, poiId])));
        if (user) apiFetch(`/my/favorites/${poiId}`, { method: 'PUT' }).catch(() => {});
      },
    });
  };

  const handleSync = async () => {
    setSyncing(true);
    setSyncStage('Connecting…');
    const t1 = window.setTimeout(() => setSyncStage('Caching 29 POIs…'), 260);
    const t2 = window.setTimeout(() => setSyncStage('Saving 7-day prayer times…'), 620);
    const ok = await syncBundleNow();
    window.clearTimeout(t1);
    window.clearTimeout(t2);
    setSyncing(false);
    if (ok) {
      const dateStamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
      setSyncStage(`Offline pack ready (${dateStamp})`);
      pushToast({ message: `Offline pack ready (${dateStamp}).`, tone: 'success' });
    } else {
      setSyncStage(null);
      pushToast({
        message: 'You are offline — retaining your existing cached directory.',
        tone: 'default',
      });
    }
  };

  const rawContacts = offlineBundle?.emergencyContacts ?? EMERGENCY_CONTACTS;
  const contacts = Object.entries(rawContacts).map(([k, phone]) => ({
    key: k,
    label: formatEmergencyContactLabel(k),
    phone,
  }));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 vg-reveal">
      <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold">Saved Places &amp; Offline Pack</h1>
          <p className="text-sm text-[var(--vg-ink-muted)]">
            Keep your favorite Halal spots, prayer schedules, and emergency hotlines ready for Sta. Cruz Island &amp; Basilan trips.
          </p>
        </div>
        <Link
          href="/passes"
          className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center justify-center gap-2 shrink-0"
        >
          <QrCode className="w-4 h-4 text-[#BE123C]" /> My Offline QR Vouchers
        </Link>
      </header>

      {/* 1-Tap Offline Bundle Sync Card (Secondary Action so Empty State CTA stays primary) */}
      <section className="vg-card rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#076846] dark:text-emerald-400">
            <CloudDownload className="w-4 h-4" /> Offline Regional Travel Bundle
          </span>
          <p className="text-sm font-bold">
            {offlineBundle
              ? `${offlineBundle.pois.length} POIs · ${offlineBundle.prayerSchedule.length}-day prayers cached`
              : 'Bundle not synced yet'}
          </p>
          <p className="text-xs text-[var(--vg-ink-muted)]" aria-live="polite">
            {syncStage
              ? syncStage
              : offlineBundle?.syncedAt
                ? `Offline pack ready (${new Date(offlineBundle.syncedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })})`
                : 'Tap Sync Now while on Wi-Fi or mobile data.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSync()}
          disabled={syncing}
          className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 text-[#BE123C] ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? (syncStage ?? 'Connecting…') : 'Sync Offline Pack Now'}
        </button>
      </section>

      {/* Saved POIs List */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">Your Saved Places ({savedPois.length})</h2>
        {savedPois.length === 0 ? (
          <div className="vg-card rounded-2xl p-8 text-center space-y-3">
            <Heart className="w-8 h-8 text-[#BE123C] mx-auto" />
            <p className="text-base font-extrabold">No saved places yet</p>
            <p className="text-xs text-[var(--vg-ink-muted)]">
              Tap the heart icon on any mosque, Halal restaurant, or shrine to build your personal Zamboanga shortlist.
            </p>
            <Link
              href="/explore"
              className="inline-flex items-center justify-center min-h-[48px] px-5 rounded-xl vg-btn-primary text-sm"
            >
              Explore Verified Places
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedPois.map((poi) => (
              <article key={poi.id} className="vg-card rounded-[20px] overflow-hidden flex flex-col">
                <div className="relative aspect-[4/3] bg-slate-900">
                  <Link href={`/places/${poi.customId}`} className="block w-full h-full">
                    <img src={resolveAssetUrl(poi.imageUrl)} alt={poi.name} className="w-full h-full object-cover" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleRemove(poi.id, poi.name)}
                    aria-label={`Remove ${poi.name} from saved`}
                    className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center cursor-pointer"
                  >
                    <Heart className="w-5 h-5 fill-[#BE123C] text-[#BE123C]" />
                  </button>
                  <div className="absolute bottom-3 left-3">
                    <HalalBadge tier={poi.tier} category={poi.category} compact />
                  </div>
                </div>
                <Link href={`/places/${poi.customId}`} className="p-4 space-y-1">
                  <p className="text-[11px] font-bold text-[#BE123C] dark:text-[#FECB00]">{poi.province}</p>
                  <h3 className="text-base font-extrabold line-clamp-1">{poi.name}</h3>
                  <p className="text-xs text-[var(--vg-ink-muted)] line-clamp-1 flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 shrink-0" /> {poi.address}
                  </p>
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>

      {/* Regional Coast Guard & DOT Emergency Hotlines (Human-Readable Agency Names) */}
      <section className="vg-card rounded-2xl p-5 space-y-3">
        <h2 className="text-base font-extrabold flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#BE123C]" /> Cached Regional Emergency &amp; Tourist Hotlines
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {contacts.map((c) => (
            <a
              key={c.key}
              href={`tel:${c.phone}`}
              className="rounded-xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-4 py-3 flex items-center justify-between gap-2 min-h-[48px] hover:border-[var(--vg-border-strong)]"
            >
              <span className="text-xs font-bold">{c.label}</span>
              <span className="text-xs font-extrabold text-[#BE123C] dark:text-[#FECB00] inline-flex items-center gap-1 shrink-0">
                <Phone className="w-3.5 h-3.5" /> {c.phone}
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
