'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { KeyRound, LogIn, Store } from 'lucide-react';
import { apiFetch, setAuthSession, type AuthUser } from '@/lib/api';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

function MsmeClaimInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const { user } = usePreferences();
  const { pushToast } = useToast();

  const [claimToken, setClaimToken] = useState(searchParams.get('token') ?? '');
  const [submitting, setSubmitting] = useState(false);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !claimToken.trim() || submitting) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{
        success: boolean;
        message: string;
        data: { token: string; user: AuthUser };
      }>('/msme/claim', {
        method: 'POST',
        body: JSON.stringify({ claimToken: claimToken.trim() }),
      });
      if (res.success && res.data?.token && res.data?.user) {
        setAuthSession(res.data.token, res.data.user);
        pushToast({ message: res.message, tone: 'success' });
        router.replace('/merchant');
      }
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Claim failed.', tone: 'error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-lg mx-auto px-4 py-12 space-y-5 vg-reveal">
      <div className="vg-card rounded-3xl p-6 space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-[var(--vg-accent-tint)] border border-[#FECDD3] dark:border-[#BE123C]/40 text-[#BE123C] dark:text-[#FECB00] flex items-center justify-center">
          <Store className="w-6 h-6" />
        </div>
        <div>
          <h1 className="text-2xl font-extrabold">Claim Your Approved MSME Listing</h1>
          <p className="text-xs text-[var(--vg-ink-muted)] mt-1">
            Paste the single-use claim token emailed by Zamboanga City Tourism Admin to unlock your Merchant Hub.
          </p>
        </div>

        {!user ? (
          <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border-strong)] p-4 space-y-3">
            <p className="text-xs font-bold">Sign in or create an account first so we can link ownership to you.</p>
            <Link
              href={`/login?next=${encodeURIComponent(`/msme/claim${claimToken ? `?token=${claimToken}` : ''}`)}`}
              className="w-full min-h-[48px] rounded-2xl vg-btn-primary text-sm flex items-center justify-center gap-2"
            >
              <LogIn className="w-4 h-4" /> Sign In to Claim Listing
            </Link>
          </div>
        ) : (
          <form onSubmit={handleClaim} className="space-y-3">
            <div>
              <label htmlFor="claim-tok" className="block text-xs font-bold mb-1">Single-Use Claim Token</label>
              <div className="relative">
                <KeyRound className="w-4 h-4 text-[#BE123C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  id="claim-tok"
                  required
                  minLength={16}
                  value={claimToken}
                  onChange={(e) => setClaimToken(e.target.value)}
                  className="vg-input pl-10 font-mono text-xs"
                  placeholder="Paste token from approval email…"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-[48px] rounded-2xl vg-btn-primary text-sm cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Linking Ownership…' : 'Claim Establishment & Open Merchant Hub'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export default function MsmeClaimPage() {
  return (
    <Suspense fallback={<div className="max-w-lg mx-auto px-4 py-12"><div className="h-64 rounded-3xl vg-skeleton" /></div>}>
      <MsmeClaimInner />
    </Suspense>
  );
}
