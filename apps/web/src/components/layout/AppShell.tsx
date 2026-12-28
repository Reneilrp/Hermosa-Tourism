'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  Compass,
  Download,
  Heart,
  LayoutDashboard,
  LogIn,
  LogOut,
  Map as MapIcon,
  Menu,
  Moon,
  QrCode,
  Search,
  ShieldCheck,
  Sparkles,
  Store,
  Sun,
  Ticket,
  User as UserIcon,
  WifiOff,
  X,
} from 'lucide-react';
import { clearAuthSession } from '@/lib/api';
import { t, translatePrayerName, type LocaleCode } from '@/lib/i18n';
import { triggerHaptic, usePlatform } from '@/lib/platform';
import { useModalBackButton } from '@/lib/useModalBackButton';
import { BrandWordmark } from './BrandWordmark';
import { CommandPalette } from './CommandPalette';
import { InstallSheet } from './InstallSheet';
import { usePreferences } from './PreferencesContext';
import type { CurrencyCode } from '@vintago/shared';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() || '/';
  const router = useRouter();
  const { os, isStandalone } = usePlatform();
  const {
    user,
    locale,
    setLocale,
    currency,
    setCurrency,
    theme,
    toggleTheme,
    isOnline,
    prayers,
  } = usePreferences();

  const [moreOpen, setMoreOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);

  useModalBackButton(moreOpen, () => setMoreOpen(false), 'more-drawer');

  useEffect(() => {
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKeyDown);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', onBeforeInstall);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const isLogin = pathname === '/login';
  const isPlaceDetail = pathname.startsWith('/places/');
  const isPackageDetail = pathname.startsWith('/packages/') && pathname !== '/packages';
  const isAdminArea = pathname.startsWith('/admin');
  const isMerchantArea = pathname.startsWith('/merchant');
  const isGuideArea = pathname.startsWith('/guide');
  const isPortalArea = isAdminArea || isMerchantArea || isGuideArea;

  const showMobileDock = !isLogin && !isPlaceDetail && !isPackageDetail;
  const canInstall = !isStandalone && os !== 'desktop';

  const portalLink =
    user?.role === 'admin'
      ? { href: '/admin', label: 'Admin Console', icon: ShieldCheck }
      : user?.role === 'merchant'
        ? { href: '/merchant', label: 'Merchant Hub', icon: Store }
        : user?.role === 'guide'
          ? { href: '/guide', label: 'Guide Cockpit', icon: QrCode }
          : null;

  const desktopLinks = [
    { href: '/explore', label: t(locale, 'explore'), icon: Compass },
    { href: '/map', label: t(locale, 'map'), icon: MapIcon },
    { href: '/packages', label: t(locale, 'packages'), icon: Ticket },
    { href: '/qibla', label: t(locale, 'qibla'), icon: Compass },
    { href: '/concierge', label: t(locale, 'concierge'), icon: Sparkles },
  ];

  const mobileTabs = isAdminArea
    ? [
        { href: '/admin', label: 'Command', icon: LayoutDashboard },
        { href: '/explore', label: 'Tourist', icon: Compass },
        { href: '/map', label: 'Map', icon: MapIcon },
        { href: '/packages', label: 'Tours', icon: Ticket },
      ]
    : isMerchantArea
      ? [
          { href: '/merchant', label: 'Hub', icon: Store },
          { href: '/explore', label: 'Directory', icon: Compass },
          { href: '/map', label: 'Map', icon: MapIcon },
          { href: '/qibla', label: 'Prayers', icon: Moon },
        ]
      : isGuideArea
        ? [
            { href: '/guide', label: 'Cockpit', icon: QrCode },
            { href: '/map', label: 'Map', icon: MapIcon },
            { href: '/qibla', label: 'Prayers', icon: Moon },
            { href: '/explore', label: 'Places', icon: Compass },
          ]
        : [
            { href: '/explore', label: t(locale, 'explore'), icon: Compass },
            { href: '/map', label: t(locale, 'map'), icon: MapIcon },
            { href: '/packages', label: t(locale, 'packages'), icon: Ticket },
            { href: '/concierge', label: t(locale, 'concierge'), icon: Sparkles },
          ];

  const handleInstallNative = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    await installPrompt.userChoice;
    setInstallPrompt(null);
    setInstallOpen(false);
  };

  if (isLogin) {
    return <main className="min-h-[100dvh]">{children}</main>;
  }

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Offline Banner */}
      {!isOnline && (
        <div className="bg-slate-900 text-amber-300 px-4 py-2 text-xs font-bold flex items-center justify-center gap-2 z-50">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>{t(locale, 'offlineBanner')}</span>
        </div>
      )}

      {/* Desktop Top Navigation Bar */}
      <header className="hidden lg:block sticky top-0 z-40 backdrop-blur-xl bg-[var(--vg-surface)]/92 border-b border-[var(--vg-border)]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <Link href="/" className="shrink-0">
            <BrandWordmark subtitle="Zamboanga & BARMM" />
          </Link>

          <nav aria-label="Primary Navigation" className="flex items-center gap-1 rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-1">
            {desktopLinks.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-bold transition-all ${
                    active
                      ? 'bg-[#BE123C] text-white shadow-xs'
                      : 'text-[var(--vg-ink)] hover:bg-[var(--vg-surface)]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            {/* Calm Prayer Telemetry Pill */}
            <Link
              href="/qibla"
              className="hidden xl:inline-flex items-center gap-1.5 rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] text-[var(--vg-ink)] px-3 py-1.5 text-[11px] font-bold hover:border-[var(--vg-border-strong)]"
              title="Dynamic MWL Prayer Times & Qibla Compass"
            >
              <Moon className="w-3 h-3 text-[#076846] dark:text-emerald-400" />
              <span>{translatePrayerName(locale, prayers.nextPrayer.name)}</span>
              <span className="text-[var(--vg-ink-muted)] tabular-nums">{prayers.nextPrayer.time}</span>
            </Link>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Open quick search"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--vg-border-strong)] bg-[var(--vg-surface)] px-3 py-1.5 text-xs font-semibold text-[var(--vg-ink-muted)] hover:border-[var(--vg-ink)] cursor-pointer"
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden xl:inline">⌘K</span>
            </button>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle dark mode"
              className="w-9 h-9 rounded-full border border-[var(--vg-border)] bg-[var(--vg-surface)] flex items-center justify-center hover:bg-[var(--vg-surface-tint)] cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-[var(--vg-ink)]" />}
            </button>

            {portalLink && (
              <Link
                href={isPortalArea ? '/explore' : portalLink.href}
                className="inline-flex items-center gap-1.5 rounded-full vg-btn-secondary px-3.5 py-2 text-xs"
              >
                <portalLink.icon className="w-3.5 h-3.5 text-[#BE123C] dark:text-amber-400" />
                <span>{isPortalArea ? 'View as Tourist' : portalLink.label}</span>
              </Link>
            )}

            {user ? (
              <Link
                href="/profile"
                className="inline-flex items-center gap-2 rounded-full bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] pl-2 pr-3 py-1.5 text-xs font-bold hover:bg-[var(--vg-surface-tint)]"
              >
                <span className="w-6 h-6 rounded-full bg-slate-900 dark:bg-slate-700 text-white flex items-center justify-center text-[11px] font-extrabold">
                  {user.fullName.slice(0, 1).toUpperCase()}
                </span>
                <span className="max-w-[96px] truncate">{user.fullName.split(' ')[0]}</span>
              </Link>
            ) : (
              <Link
                href="/login"
                className="inline-flex items-center gap-1.5 rounded-full vg-btn-primary px-4 py-2 text-xs"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>{t(locale, 'signIn')}</span>
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Mobile & Tablet Top Capsule Header */}
      <header className="lg:hidden sticky top-0 z-40 pt-safe-top px-3 pb-2 backdrop-blur-xl bg-[var(--vg-surface)]/92 border-b border-[var(--vg-border)]">
        <div className="flex items-center justify-between gap-2">
          <Link href="/" className="shrink-0">
            <BrandWordmark />
          </Link>

          <div className="flex items-center gap-1.5">
            <Link
              href="/qibla"
              className="inline-flex items-center gap-1 rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] text-[var(--vg-ink)] px-2.5 py-1.5 text-[11px] font-bold min-h-[36px]"
            >
              <Moon className="w-3 h-3 text-[#076846] dark:text-emerald-400" />
              <span>{translatePrayerName(locale, prayers.nextPrayer.name)}</span>
              <span className="text-[var(--vg-ink-muted)] tabular-nums">{prayers.nextPrayer.time}</span>
            </Link>

            <button
              type="button"
              onClick={() => setCmdOpen(true)}
              aria-label="Search places"
              className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--vg-surface)] border border-[var(--vg-border)] flex items-center justify-center cursor-pointer"
            >
              <Search className="w-4 h-4 text-[var(--vg-ink)]" />
            </button>

            {canInstall && (
              <button
                type="button"
                onClick={() => setInstallOpen(true)}
                aria-label="Install app"
                className="min-w-[40px] min-h-[40px] rounded-full bg-[var(--vg-surface)] border border-[var(--vg-border)] text-[var(--vg-ink)] flex items-center justify-center cursor-pointer"
              >
                <Download className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content Viewport — generous safe-area clearance above floating mobile dock */}
      <main
        className={`flex-1 ${showMobileDock ? 'lg:pb-10' : 'pb-safe-bottom'}`}
        style={showMobileDock ? { paddingBottom: 'calc(92px + env(safe-area-inset-bottom, 0px))' } : undefined}
      >
        {children}
      </main>

      {/* Mobile Frosted Floating 5-Tab Bottom Dock */}
      {showMobileDock && (
        <nav
          aria-label="Mobile Bottom Navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[max(0.65rem,env(safe-area-inset-bottom,0.65rem))] pointer-events-none"
        >
          <div className="pointer-events-auto mx-auto max-w-md rounded-full bg-white/95 dark:bg-[#150F1E]/95 backdrop-blur-md border border-slate-200/80 dark:border-[#2E2A3F] shadow-[0_8px_24px_-8px_rgba(15,23,42,0.22)] px-2 py-1.5 grid grid-cols-5 items-center">
            {mobileTabs.map((item) => {
              const active = pathname === item.href || (item.href !== '/' && pathname.startsWith(`${item.href}/`));
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => triggerHaptic(8)}
                  className={`flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-full transition-transform active:scale-95 ${
                    active ? 'text-[#BE123C] dark:text-[#FB7185] font-extrabold' : 'text-[var(--vg-ink-muted)] font-semibold'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] leading-tight truncate max-w-full px-0.5">{item.label}</span>
                </Link>
              );
            })}
            <button
              type="button"
              onClick={() => {
                triggerHaptic(8);
                setMoreOpen(true);
              }}
              aria-label="More menu"
              className="flex flex-col items-center justify-center gap-0.5 min-h-[48px] rounded-full text-[var(--vg-ink-muted)] font-semibold active:scale-95 cursor-pointer"
            >
              <Menu className="w-5 h-5" />
              <span className="text-[10px] leading-tight">{t(locale, 'more')}</span>
            </button>
          </div>
        </nav>
      )}

      {/* Mobile "More" Bottom Sheet Drawer */}
      {moreOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="More Navigation Menu"
          className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center lg:hidden touch-none"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className={`vg-sheet-enter w-full max-w-lg bg-[var(--vg-surface)] text-[var(--vg-ink)] border-t border-[var(--vg-border)] p-5 pt-2.5 pb-safe-bottom max-h-[85dvh] overflow-y-auto touch-pan-y overscroll-contain space-y-4 ${
              os === 'ios' ? 'rounded-t-3xl' : 'rounded-t-2xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* 36x4px drag grabber */}
            <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-2" />
            <div className="flex items-center justify-between">
              <h2 className="text-base font-extrabold">VintaGo Hub &amp; Settings</h2>
              <button
                type="button"
                onClick={() => setMoreOpen(false)}
                aria-label="Close menu"
                className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {portalLink && (
              <Link
                href={isPortalArea ? '/explore' : portalLink.href}
                onClick={() => setMoreOpen(false)}
                className="w-full flex items-center justify-between rounded-2xl vg-btn-secondary px-4 py-3.5 text-sm"
              >
                <span className="flex items-center gap-2.5">
                  <portalLink.icon className="w-5 h-5 text-[#BE123C]" />
                  {isPortalArea ? 'View as Tourist' : `Return to ${portalLink.label}`}
                </span>
                <span>→</span>
              </Link>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              {[
                { href: '/qibla', label: t(locale, 'qibla'), icon: Compass },
                { href: '/passes', label: t(locale, 'passes'), icon: QrCode },
                { href: '/saved', label: t(locale, 'saved'), icon: Heart },
                { href: '/msme/register', label: t(locale, 'msmeRegister'), icon: Building2 },
              ].map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-2.5 rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-3.5 py-3 text-xs font-bold min-h-[48px]"
                  >
                    <Icon className="w-4 h-4 text-[#BE123C] shrink-0" />
                    <span className="leading-tight">{link.label}</span>
                  </Link>
                );
              })}
            </div>

            {/* Unified BIMP-EAGA Controls (single consistent active pill token) */}
            <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--vg-ink-muted)]">Language</span>
                <div className="flex gap-1">
                  {(['en', 'ms', 'ar'] as LocaleCode[]).map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => setLocale(loc)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold min-h-[36px] cursor-pointer ${
                        locale === loc ? 'bg-[#BE123C] text-white' : 'bg-[var(--vg-surface)] border border-[var(--vg-border)] text-[var(--vg-ink)]'
                      }`}
                    >
                      {loc === 'en' ? 'EN' : loc === 'ms' ? 'MY/ID' : 'العربية'}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--vg-ink-muted)]">Currency</span>
                <div className="flex gap-1">
                  {(['PHP', 'MYR', 'USD'] as CurrencyCode[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCurrency(c)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold min-h-[36px] cursor-pointer ${
                        currency === c ? 'bg-[#BE123C] text-white' : 'bg-[var(--vg-surface)] border border-[var(--vg-border)] text-[var(--vg-ink)]'
                      }`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[var(--vg-ink-muted)]">Appearance</span>
                <button
                  type="button"
                  onClick={toggleTheme}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--vg-surface)] border border-[var(--vg-border)] text-xs font-bold min-h-[36px] cursor-pointer"
                >
                  {theme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
                  {theme === 'dark' ? 'Light Mode' : 'Dark Mode'}
                </button>
              </div>
            </div>

            {canInstall && (
              <button
                type="button"
                onClick={() => {
                  setMoreOpen(false);
                  setInstallOpen(true);
                }}
                className="w-full min-h-[48px] rounded-xl vg-btn-secondary text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Download className="w-4 h-4 text-[#BE123C]" />
                {t(locale, 'installApp')}
              </button>
            )}

            <div className="pt-1 flex gap-2">
              {user ? (
                <>
                  <Link
                    href="/profile"
                    onClick={() => setMoreOpen(false)}
                    className="flex-1 min-h-[48px] rounded-xl vg-btn-secondary flex items-center justify-center gap-2 text-xs"
                  >
                    <UserIcon className="w-4 h-4" /> Profile
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      clearAuthSession();
                      setMoreOpen(false);
                      router.push('/explore');
                    }}
                    className="flex-1 min-h-[48px] rounded-xl vg-btn-ghost border border-[var(--vg-border-strong)] flex items-center justify-center gap-2 text-xs cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" /> {t(locale, 'signOut')}
                  </button>
                </>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setMoreOpen(false)}
                  className="w-full min-h-[48px] rounded-xl vg-btn-primary flex items-center justify-center gap-2 text-sm"
                >
                  <LogIn className="w-4 h-4" /> {t(locale, 'signIn')} / Register
                </Link>
              )}
            </div>
          </div>
        </div>
      )}

      <CommandPalette open={cmdOpen} onClose={() => setCmdOpen(false)} />
      <InstallSheet
        open={installOpen}
        os={os}
        hasNativePrompt={Boolean(installPrompt)}
        onInstallNative={handleInstallNative}
        onClose={() => setInstallOpen(false)}
      />
    </div>
  );
}
