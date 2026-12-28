'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { AlertCircle, ArrowLeft, Eye, EyeOff, Sparkles, Store } from 'lucide-react';
import { API_BASE, apiFetch, setAuthSession, type AuthUser } from '@/lib/api';
import { usePlatform } from '@/lib/platform';
import { BrandWordmark } from '@/components/layout/BrandWordmark';
import { useToast } from '@/components/ui/ToastProvider';

function LoginInner() {
  const router = useRouter();
  const params = useSearchParams();
  const { os, isStandalone } = usePlatform();
  const { pushToast } = useToast();

  const initialMode = params.get('mode') === 'register' ? 'register' : 'login';
  const initialRole = params.get('role') === 'merchant' ? 'merchant' : 'tourist';
  const nextPath = params.get('next') || '/explore';

  const [mode, setMode] = useState<'login' | 'register'>(initialMode);
  const [role, setRole] = useState<'tourist' | 'merchant'>(initialRole);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [googleEnabled, setGoogleEnabled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data?: { googleEnabled?: boolean } }>('/auth/providers')
      .then((res) => setGoogleEnabled(Boolean(res.data?.googleEnabled)))
      .catch(() => {});

    const oauthErr = params.get('oauth_error');
    if (oauthErr) {
      setError(`Google sign-in could not complete (${oauthErr}). Please try again or use email sign-in.`);
    }

    const ticket = params.get('oauth_ticket');
    if (ticket) {
      setBusy(true);
      apiFetch<{ success: boolean; data: { token: string; user: AuthUser } }>('/auth/google/exchange', {
        method: 'POST',
        body: JSON.stringify({ ticket }),
      })
        .then((res) => {
          setAuthSession(res.data.token, res.data.user);
          pushToast({ message: `Welcome, ${res.data.user.fullName}!`, tone: 'success' });
          routeByRole(res.data.user.role, nextPath);
        })
        .catch((err: Error) => {
          setError(err.message || 'Google sign-in ticket expired.');
          setBusy(false);
        });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const routeByRole = (userRole: AuthUser['role'], fallback: string) => {
    if (userRole === 'admin') router.replace('/admin');
    else if (userRole === 'merchant') router.replace('/merchant');
    else if (userRole === 'guide') router.replace('/guide');
    else router.replace(fallback.startsWith('/') && !fallback.startsWith('//') ? fallback : '/explore');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const endpoint = mode === 'register' ? '/auth/register' : '/auth/login';
      const payload =
        mode === 'register'
          ? { fullName, email, phone: phone || undefined, password, role }
          : { email, password };
      const res = await apiFetch<{ success: boolean; data: { token: string; user: AuthUser } }>(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setAuthSession(res.data.token, res.data.user);
      pushToast({ message: `Signed in as ${res.data.user.fullName}`, tone: 'success' });
      routeByRole(res.data.user.role, nextPath);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Authentication failed.');
      setBusy(false);
    }
  };

  const handleGoogleStart = () => {
    const url = `${API_BASE}/auth/google?redirect=${encodeURIComponent(nextPath)}&role=${role}`;
    window.location.href = url;
  };

  return (
    <div className="min-h-[100dvh] grid grid-cols-1 lg:grid-cols-2 bg-[var(--vg-bg)]">
      {/* Desktop Left Pinned Editorial Hero */}
      <aside className="hidden lg:flex flex-col justify-between sticky top-0 h-[100dvh] overflow-y-auto p-10 bg-gradient-to-br from-[#2D223B] via-[#433458] to-[#8E1632] text-white">
        <Link href="/">
          <BrandWordmark light subtitle="Zamboanga & BARMM Tourism" />
        </Link>

        <div className="space-y-5 max-w-md">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 border border-[#FECB00]/35 px-3 py-1 text-xs font-bold text-[#FECB00]">
            <Sparkles className="w-3.5 h-3.5" /> Zero-Install Regional Tourism PWA
          </span>
          <h1 className="text-4xl font-extrabold leading-tight" style={{ fontFamily: 'var(--font-hero), sans-serif' }}>
            {role === 'merchant' && mode === 'register'
              ? 'Grow your verified Halal business.'
              : 'Explore Zamboanga with confidence.'}
          </h1>
          <p className="text-sm text-[#FFDEF6]/90 leading-relaxed">
            Access saved Halal venues, write verified wudu & dining reviews, keep offline QR tour vouchers, or manage your Merchant Hub & Tour Guide manifest.
          </p>

          <div className="space-y-2.5 pt-2">
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4">
              <p className="text-xs font-extrabold text-[#FECB00]">4-Tier Halal Verification & RA 9593</p>
              <p className="text-xs text-white/85 mt-1">NCMF-certified kitchens, Muslim-owned dining, and DOT-accredited guides across 7 provinces.</p>
            </div>
            <div className="rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4">
              <p className="text-xs font-extrabold text-[#69EBFE]">Offline-Ready QR Vouchers & Qibla</p>
              <p className="text-xs text-white/85 mt-1">Works seamlessly on iPhone Safari, Android Chrome, and weak coastal signals.</p>
            </div>
          </div>
        </div>

        <p className="text-xs text-white/65">City Government of Zamboanga · Region IX & BARMM · Asia/Manila (PHT)</p>
      </aside>

      {/* Right Auth Column (Mobile Floating Top Capsule + Clean Canvas) */}
      <div className="flex flex-col min-h-[100dvh] pb-safe-bottom">
        {/* Mobile/Tablet Floating Collage Top Capsule */}
        <div className="lg:hidden pt-safe-top px-4 pt-3">
          <div className="rounded-full bg-[#1E162B] text-white px-4 py-2.5 flex items-center justify-between shadow-sm border border-white/15">
            <Link href="/explore" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200 min-h-[36px]">
              <ArrowLeft className="w-4 h-4" /> Explore
            </Link>
            <BrandWordmark light />
          </div>
        </div>

        <div className="flex-1 flex flex-col justify-center px-5 sm:px-10 py-8 max-w-md w-full mx-auto">
          <Link href="/explore" className="hidden lg:inline-flex items-center gap-1.5 text-xs font-bold text-[var(--vg-ink-muted)] hover:text-[#BF1F46] mb-6">
            <ArrowLeft className="w-4 h-4" /> Back to Explore
          </Link>

          <div className="space-y-1.5 mb-6">
            {mode === 'register' && role === 'merchant' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF0F8] dark:bg-[#2A1F3A] border border-[#FFDEF6] dark:border-[#4F3C6B] px-3 py-1 text-[11px] font-extrabold text-[#BF1F46] dark:text-[#FECB00]">
                <Store className="w-3.5 h-3.5" /> Halal Merchant Hub Account
              </span>
            )}
            <h2 className="text-2xl font-extrabold" style={{ fontFamily: 'var(--font-hero), sans-serif' }}>
              {mode === 'login' ? 'Sign in to VintaGo' : role === 'merchant' ? 'Create Merchant Account' : 'Create Traveler Account'}
            </h2>
            <p className="text-sm text-[var(--vg-ink-muted)]">
              {mode === 'login'
                ? 'Manage saved places, verified reviews, vouchers, or your operator workspace.'
                : 'Browsing is always free — sign up to save favorites, post reviews, and sync vouchers.'}
            </p>
          </div>

          {os === 'ios' && isStandalone && googleEnabled && (
            <div className="mb-4 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 p-3.5 text-xs text-amber-900 dark:text-amber-100">
              <strong>iPhone Home-Screen Tip:</strong> Use Email & Password sign-in here, or open Safari if using Google Sign-In so iOS cookies stay synced.
            </div>
          )}

          {error && (
            <div role="alert" className="mb-4 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 p-3.5 text-xs font-semibold flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            {mode === 'register' && (
              <>
                <div>
                  <label className="block text-xs font-bold mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    autoCapitalize="words"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Ahmad bin Abdullah"
                    className="vg-input"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold mb-1">Mobile Number (optional)</label>
                  <input
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+63 917 000 0000"
                    className="vg-input"
                  />
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-bold mb-1">Email</label>
              <input
                type="email"
                inputMode="email"
                autoCapitalize="none"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="vg-input"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Password</label>
              <div className="relative">
                <input
                  type={showPw ? 'text' : 'password'}
                  required
                  minLength={mode === 'register' ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="vg-input pr-11"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  aria-label={showPw ? 'Hide password' : 'Show password'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-w-[40px] min-h-[40px] flex items-center justify-center text-[var(--vg-ink-muted)] cursor-pointer"
                >
                  {showPw ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={busy}
              className="w-full min-h-[48px] rounded-xl vg-btn-primary text-sm shadow-sm transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer"
            >
              {busy ? 'Please wait…' : mode === 'login' ? 'Sign In' : role === 'merchant' ? 'Create Merchant Account' : 'Create Account'}
            </button>
          </form>

          {googleEnabled && (
            <>
              <div className="my-4 flex items-center gap-3 text-xs text-[var(--vg-ink-muted)]">
                <span className="h-px flex-1 bg-[var(--vg-border-strong)]" />
                <span>or continue with</span>
                <span className="h-px flex-1 bg-[var(--vg-border-strong)]" />
              </div>

              <button
                type="button"
                disabled={busy}
                onClick={handleGoogleStart}
                className="w-full min-h-[48px] rounded-xl vg-btn-secondary text-sm flex items-center justify-center gap-2.5 cursor-pointer"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="#4285F4"
                    d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  />
                  <path
                    fill="#34A853"
                    d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                  />
                  <path
                    fill="#EA4335"
                    d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                  />
                </svg>
                <span>Continue with Google</span>
              </button>
            </>
          )}

          <div className="mt-6 text-center space-y-2.5 text-xs">
            <p className="text-[var(--vg-ink-muted)]">
              {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode(mode === 'login' ? 'register' : 'login');
                }}
                className="font-extrabold text-[#BF1F46] dark:text-[#FECB00] underline cursor-pointer"
              >
                {mode === 'login' ? 'Create one' : 'Sign in'}
              </button>
            </p>

            <button
              type="button"
              onClick={() => {
                setMode('register');
                setRole(role === 'merchant' ? 'tourist' : 'merchant');
              }}
              className="w-full min-h-[44px] rounded-xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-3 py-2 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
            >
              <Store className="w-4 h-4 text-[#BF1F46]" />
              {role === 'merchant' && mode === 'register'
                ? 'Traveling instead? Switch to Tourist sign-up →'
                : 'Own a Halal restaurant or cafe? Merchant sign-up →'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[var(--vg-bg)]" />}>
      <LoginInner />
    </Suspense>
  );
}
