'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, LogIn, LogOut, Moon, QrCode, ShieldCheck, Store, Sun, User as UserIcon } from 'lucide-react';
import type { CurrencyCode } from '@vintago/shared';
import { apiFetch, clearAuthSession, getToken, setAuthSession, type AuthUser } from '@/lib/api';
import type { LocaleCode } from '@/lib/i18n';
import { ProfileSkeleton } from '@/components/ui/Skeleton';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences, type TravelerPersona } from '@/components/layout/PreferencesContext';

export default function ProfilePage() {
  const router = useRouter();
  const {
    user,
    authReady,
    locale,
    setLocale,
    currency,
    setCurrency,
    persona,
    setPersona,
    theme,
    toggleTheme,
  } = usePreferences();
  const { pushToast } = useToast();

  const [fullName, setFullName] = useState(user?.fullName ?? '');
  const [phone, setPhone] = useState(user?.phone ?? '');
  const [nationality, setNationality] = useState(user?.nationality ?? 'Philippines / ASEAN');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (user) {
      setFullName(user.fullName);
      setPhone(user.phone ?? '');
      setNationality(user.nationality ?? 'Philippines / ASEAN');
    }
  }, [user]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || saving) return;
    setSaving(true);
    try {
      const res = await apiFetch<{ success: boolean; data: AuthUser }>('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          fullName: fullName.trim() || user.fullName,
          phone: phone.trim() || null,
          nationality: nationality.trim() || 'Philippines / ASEAN',
          persona,
          locale,
          currency,
        }),
      });
      const token = getToken();
      if (res.data && token) {
        setAuthSession(token, res.data);
      }
      pushToast({ message: 'Profile preferences saved.', tone: 'success' });
    } catch {
      pushToast({ message: 'Unable to update profile right now.', tone: 'error' });
    } finally {
      setSaving(false);
    }
  };

  if (!authReady) {
    return <ProfileSkeleton />;
  }

  if (!user) {
    return (
      <div className="max-w-lg mx-auto px-4 py-14 text-center space-y-4">
        <UserIcon className="w-10 h-10 text-[#BE123C] mx-auto" />
        <h1 className="text-2xl font-extrabold">Sign in to sync your VintaGo profile</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          Keep your saved Halal spots, offline tour vouchers, and role workspace synced across iOS, Android, and Desktop.
        </p>
        <Link href="/login" className="min-h-[48px] px-6 rounded-2xl vg-btn-primary text-sm inline-flex items-center gap-2">
          <LogIn className="w-4 h-4" /> Sign In / Create Account
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6 vg-reveal">
      <header className="vg-card rounded-3xl p-5 flex items-center gap-4">
        <div className="w-14 h-14 rounded-2xl bg-[var(--vg-accent-tint)] border border-[#FECDD3] dark:border-[#BE123C]/40 text-[#BE123C] dark:text-[#FECB00] text-xl font-extrabold flex items-center justify-center shrink-0">
          {user.fullName.slice(0, 1).toUpperCase()}
        </div>
        <div className="min-w-0">
          <h1 className="text-xl font-extrabold truncate">{user.fullName}</h1>
          <p className="text-xs text-[var(--vg-ink-muted)] truncate">{user.email}</p>
          <span className="inline-block mt-1 rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] text-[var(--vg-ink)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
            Role: {user.role}
          </span>
        </div>
      </header>

      {/* Quick Shortcuts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <Link href="/passes" className="vg-card rounded-2xl p-4 flex items-center gap-2.5 text-xs font-extrabold hover:border-[var(--vg-border-strong)]">
          <QrCode className="w-5 h-5 text-[#BE123C]" /> My QR Vouchers
        </Link>
        <Link href="/saved" className="vg-card rounded-2xl p-4 flex items-center gap-2.5 text-xs font-extrabold hover:border-[var(--vg-border-strong)]">
          <Heart className="w-5 h-5 text-[#BE123C]" /> Saved Places
        </Link>
        {user.role === 'admin' && (
          <Link href="/admin" className="vg-card rounded-2xl p-4 flex items-center gap-2.5 text-xs font-extrabold border-[#BE123C]/30 bg-[var(--vg-accent-tint)]">
            <ShieldCheck className="w-5 h-5 text-[#BE123C]" /> Admin Console
          </Link>
        )}
        {user.role === 'merchant' && (
          <Link href="/merchant" className="vg-card rounded-2xl p-4 flex items-center gap-2.5 text-xs font-extrabold border-[#BE123C]/30 bg-[var(--vg-accent-tint)]">
            <Store className="w-5 h-5 text-[#BE123C]" /> Merchant Hub
          </Link>
        )}
        {user.role === 'guide' && (
          <Link href="/guide" className="vg-card rounded-2xl p-4 flex items-center gap-2.5 text-xs font-extrabold border-[#BE123C]/30 bg-[var(--vg-accent-tint)]">
            <QrCode className="w-5 h-5 text-[#BE123C]" /> Guide Cockpit
          </Link>
        )}
      </div>

      {/* Preferences Form */}
      <form onSubmit={handleSave} className="vg-card rounded-3xl p-6 space-y-4">
        <h2 className="text-base font-extrabold">Account &amp; Regional Preferences</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="pr-name" className="block text-xs font-bold mb-1">Full Name</label>
            <input id="pr-name" value={fullName} onChange={(e) => setFullName(e.target.value)} className="vg-input" />
          </div>
          <div>
            <label htmlFor="pr-phone" className="block text-xs font-bold mb-1">Phone</label>
            <input id="pr-phone" value={phone} onChange={(e) => setPhone(e.target.value)} className="vg-input" />
          </div>
          <div>
            <label htmlFor="pr-nat" className="block text-xs font-bold mb-1">Nationality / Origin</label>
            <input id="pr-nat" value={nationality} onChange={(e) => setNationality(e.target.value)} className="vg-input" />
          </div>
          <div>
            <label htmlFor="pr-pers" className="block text-xs font-bold mb-1">Traveler Persona</label>
            <select id="pr-pers" value={persona} onChange={(e) => setPersona(e.target.value as TravelerPersona)} className="vg-input">
              <option value="halal_tourist">Halal Traveler</option>
              <option value="christian_pilgrim">Christian Pilgrim</option>
              <option value="foreign_tourist">International Explorer</option>
            </select>
          </div>
          <div>
            <label htmlFor="pr-loc" className="block text-xs font-bold mb-1">Language (RTL Supported)</label>
            <select id="pr-loc" value={locale} onChange={(e) => setLocale(e.target.value as LocaleCode)} className="vg-input">
              <option value="en">English</option>
              <option value="ms">Bahasa Melayu / Indonesia</option>
              <option value="ar">العربية (Arabic RTL)</option>
            </select>
          </div>
          <div>
            <label htmlFor="pr-cur" className="block text-xs font-bold mb-1">Display Currency</label>
            <select id="pr-cur" value={currency} onChange={(e) => setCurrency(e.target.value as CurrencyCode)} className="vg-input">
              <option value="PHP">PHP (₱)</option>
              <option value="MYR">MYR (RM)</option>
              <option value="USD">USD ($)</option>
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          <button
            type="button"
            onClick={toggleTheme}
            className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-2 cursor-pointer"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[var(--vg-ink)]" />}
            {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          </button>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[48px] px-6 rounded-2xl vg-btn-primary text-xs cursor-pointer disabled:opacity-50"
          >
            {saving ? 'Saving…' : 'Save Preferences'}
          </button>
        </div>
      </form>

      {/* Low-emphasis Account Session Footer (prevents accidental Sign Out tap) */}
      <div className="flex items-center justify-between rounded-2xl border border-[var(--vg-border)] bg-[var(--vg-surface)] px-5 py-3.5">
        <div className="text-xs">
          <p className="font-bold">Device Session</p>
          <p className="text-[var(--vg-ink-muted)]">Signing out clears local vouchers on shared devices.</p>
        </div>
        <button
          type="button"
          onClick={() => {
            clearAuthSession();
            router.replace('/explore');
          }}
          className="min-h-[40px] px-3.5 rounded-xl vg-btn-ghost border border-[var(--vg-border-strong)] text-xs inline-flex items-center gap-1.5 cursor-pointer shrink-0"
        >
          <LogOut className="w-3.5 h-3.5" /> Sign Out
        </button>
      </div>
    </div>
  );
}
