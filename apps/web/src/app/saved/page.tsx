'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { CloudDownload, Heart, MapPin, Phone, QrCode, RefreshCw, ShieldAlert } from 'lucide-react';
import { EMERGENCY_CONTACTS } from '@vintago/shared';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

export default function SavedPage() {
  const { user, offlineBundle, syncBundleNow, favoriteIds, setFavoriteIds } = usePreferences();
  const { pushToast } = useToast();
  const [syncing, setSyncing] = useState(false);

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
    const ok = await syncBundleNow();
    setSyncing(false);
    pushToast({
      message: ok
        ? 'Offline Zamboanga & BARMM pack updated.'
        : 'You are offline — retaining your existing cached directory.',
      tone: ok ? 'success' : 'default',
    });
  };

  const contacts = offlineBundle?.emergencyContacts ?? {
    'DOT Region IX Tourist Assistance': EMERGENCY_CONTACTS.dot_region_9_tourism,
    'Philippine Coast Guard (Zamboanga)': EMERGENCY_CONTACTS.philippine_coast_guard_zam,
    'Philippine Coast Guard (Basilan)': EMERGENCY_CONTACTS.philippine_coast_guard_basilan,
    'BARMM Tourism Office': EMERGENCY_CONTACTS.barmm_tourism_office,
    'Zamboanga City Emergency Hotline': EMERGENCY_CONTACTS.zamboanga_city_emergency,
  };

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
          className="min-h-[44px] px-4 rounded-2xl bg-[#433458] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0"
        >
          <QrCode className="w-4 h-4 text-[#FECB00]" /> My Offline QR Vouchers
        </Link>
      </header>

      {/* 1-Tap Offline Bundle Sync Card */}
      <section className="vg-card rounded-3xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#0B875B]">
            <CloudDownload className="w-4 h-4" /> Offline Regional Travel Bundle
          </span>
          <p className="text-sm font-bold">
            {offlineBundle
              ? `${offlineBundle.pois.length} POIs · ${offlineBundle.prayerSchedule.length}-day prayers cached`
              : 'Bundle not synced yet'}
          </p>
          <p className="text-xs text-[var(--vg-ink-muted)]">
            {offlineBundle?.syncedAt
              ? `Last synced: ${new Date(offlineBundle.syncedAt).toLocaleString()}`
              : 'Tap Sync Now while on Wi-Fi or mobile data.'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => void handleSync()}
          disabled={syncing}
          className="min-h-[48px] px-5 rounded-2xl bg-[#BF1F46] hover:bg-[#8E1632] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing…' : 'Sync Offline Pack Now'}
        </button>
      </section>

      {/* Saved POIs List */}
      <section className="space-y-3">
        <h2 className="text-lg font-extrabold">Your Saved Places ({savedPois.length})</h2>
        {savedPois.length === 0 ? (
          <div className="vg-card rounded-3xl p-8 text-center space-y-3">
            <Heart className="w-8 h-8 text-[#BF1F46] mx-auto" />
            <p className="text-base font-extrabold">No saved places yet</p>
            <p className="text-xs text-[var(--vg-ink-muted)]">
              Tap the heart icon on any mosque, Halal restaurant, or shrine to build your personal Zamboanga shortlist.
            </p>
            <Link
              href="/explore"
              className="inline-flex items-center justify-center min-h-[44px] px-5 rounded-xl bg-[#BF1F46] text-white text-xs font-extrabold"
            >
              Explore Verified Places
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedPois.map((poi) => (
              <article key={poi.id} className="vg-card rounded-[20px] overflow-hidden flex flex-col">
                <div className="relative aspect-[4/3] bg-[#433458]">
                  <Link href={`/places/${poi.customId}`} className="block w-full h-full">
                    <img src={resolveAssetUrl(poi.imageUrl)} alt={poi.name} className="w-full h-full object-cover" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => void handleRemove(poi.id, poi.name)}
                    aria-label={`Remove ${poi.name} from saved`}
                    className="absolute top-3 right-3 min-w-[44px] min-h-[44px] rounded-full bg-black/50 backdrop-blur-md flex items-center justify-center cursor-pointer"
                  >
                    <Heart className="w-5 h-5 fill-[#BF1F46] text-[#BF1F46]" />
                  </button>
                  <div className="absolute bottom-3 left-3">
                    <HalalBadge tier={poi.tier} compact />
                  </div>
                </div>
                <Link href={`/places/${poi.customId}`} className="p-4 space-y-1">
                  <p className="text-[11px] font-extrabold text-[#BF1F46] dark:text-[#FECB00]">{poi.province}</p>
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

      {/* Regional Coast Guard & DOT Emergency Hotlines */}
      <section className="vg-card rounded-3xl p-5 space-y-3">
        <h2 className="text-base font-extrabold flex items-center gap-2">
          <ShieldAlert className="w-5 h-5 text-[#BF1F46]" /> Cached Regional Emergency &amp; Tourist Hotlines
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {Object.entries(contacts).map(([label, phone]) => (
            <a
              key={label}
              href={`tel:${phone}`}
              className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-4 py-3 flex items-center justify-between gap-2 min-h-[48px]"
            >
              <span className="text-xs font-bold">{label}</span>
              <span className="text-xs font-extrabold text-[#BF1F46] dark:text-[#FECB00] inline-flex items-center gap-1 shrink-0">
                <Phone className="w-3.5 h-3.5" /> {phone}
              </span>
            </a>
          ))}
        </div>
      </section>
    </div>
  );
}
