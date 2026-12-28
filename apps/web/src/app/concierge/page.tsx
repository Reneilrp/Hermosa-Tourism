'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Compass, Send, ShieldCheck, Sparkles, Ticket, WifiOff } from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { buildOfflineConciergeResponse, type OfflineConciergePlan } from '@/lib/touristHelpers';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { usePreferences, type TravelerPersona } from '@/components/layout/PreferencesContext';

interface ConciergeTurn {
  id: string;
  prompt: string;
  source: string;
  plan: OfflineConciergePlan;
}

const PERSONAS: Array<{ id: TravelerPersona; label: string; desc: string }> = [
  { id: 'halal_tourist', label: 'Halal Traveler', desc: 'NCMF dining, wudu & prayer windows' },
  { id: 'christian_pilgrim', label: 'Christian Pilgrim', desc: 'Fort Pilar Shrine, Cathedral & Masses' },
  { id: 'foreign_tourist', label: 'International Explorer', desc: 'Heritage, islands, culinary & culture' },
];

const QUICK_PROMPTS: Record<TravelerPersona, string[]> = {
  halal_tourist: [
    'Plan a 1-day prayer-aligned Halal food & mosque trail in Zamboanga',
    'Where is the best Tier 1 NCMF-certified Satti and Tiula Itum?',
    'Build a 2-day Zamboanga & Taluksangay heritage itinerary',
  ],
  christian_pilgrim: [
    'Plan a Fort Pilar Marian Shrine & Metropolitan Cathedral pilgrimage day',
    'What are Mass schedules and nearby heritage restaurants?',
    'Suggest a 2-day Zamboanga cultural & coastal pilgrimage route',
  ],
  foreign_tourist: [
    'Build a 2-day Zamboanga cultural, culinary & coastal itinerary',
    'What are the top must-visit landmarks and seafood spots in Zamboanga?',
    'Recommend an accredited Zamboanga tour package for first-time visitors',
  ],
};

export default function ConciergePage() {
  const { persona, setPersona, isOnline, offlineBundle } = usePreferences();
  const [prompt, setPrompt] = useState('');
  const [days, setDays] = useState(1);
  const [vibe, setVibe] = useState<'balanced' | 'cultural' | 'food' | 'mosque' | 'shrine'>('balanced');
  const [halalStrict, setHalalStrict] = useState(persona === 'halal_tourist');
  const [loading, setLoading] = useState(false);
  const [turns, setTurns] = useState<ConciergeTurn[]>([]);

  const submitPrompt = async (text: string) => {
    const clean = text.trim();
    if (clean.length < 2 || loading) return;
    setLoading(true);
    setPrompt('');

    try {
      if (!isOnline) throw new Error('offline');
      const history = turns.flatMap((turn) => [
        { role: 'user' as const, text: turn.prompt },
        { role: 'model' as const, text: turn.plan.summary },
      ]);
      const res = await apiFetch<{ success: boolean; source: string; data: OfflineConciergePlan }>('/concierge', {
        method: 'POST',
        body: JSON.stringify({
          prompt: clean,
          days,
          vibe,
          halalStrict,
          persona,
          mode: 'auto',
          history: history.slice(-6),
        }),
      });
      if (res.success && res.data) {
        setTurns((prev) => [
          ...prev,
          { id: `${Date.now()}`, prompt: clean, source: res.source || 'gemini-api', plan: res.data },
        ]);
        return;
      }
    } catch {
      const offlinePlan = buildOfflineConciergeResponse(offlineBundle?.pois ?? [], {
        prompt: clean,
        persona,
        halalStrict,
        days,
      });
      setTurns((prev) => [
        ...prev,
        { id: `${Date.now()}`, prompt: clean, source: 'offline-bundle', plan: offlinePlan },
      ]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 vg-reveal">
      <header className="space-y-2">
        <div className="inline-flex items-center gap-1.5 rounded-full bg-[#433458] text-[#FECB00] px-3 py-1 text-xs font-extrabold">
          <Sparkles className="w-3.5 h-3.5" /> Grounded in Verified Zamboanga &amp; BARMM POIs
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">VintaGo AI Travel Concierge</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          Ask for instant dining picks, shrine &amp; mosque schedules, or multi-day itineraries — every stop links directly to verified places.
        </p>
      </header>

      {/* Traveler Persona Selector */}
      <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5" aria-label="Traveler Persona">
        {PERSONAS.map((item) => {
          const active = persona === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setPersona(item.id);
                setHalalStrict(item.id === 'halal_tourist');
              }}
              className={`rounded-2xl p-3.5 text-left border transition-all cursor-pointer ${
                active
                  ? 'bg-[#BF1F46] text-white border-[#BF1F46] shadow-md'
                  : 'bg-[var(--vg-surface)] border-[var(--vg-border-strong)] hover:border-[#BF1F46]'
              }`}
            >
              <p className="text-sm font-extrabold">{item.label}</p>
              <p className={`text-[11px] mt-0.5 ${active ? 'text-white/85' : 'text-[var(--vg-ink-muted)]'}`}>{item.desc}</p>
            </button>
          );
        })}
      </section>

      {/* Trip Controls */}
      <section className="vg-card rounded-3xl p-4 flex flex-wrap items-center gap-3 justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs font-bold flex items-center gap-1.5">
            Days:
            <select
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              className="rounded-xl border border-[var(--vg-border-strong)] bg-[var(--vg-surface)] px-2.5 py-1.5 text-xs font-bold min-h-[36px]"
            >
              <option value={1}>1 Day</option>
              <option value={2}>2 Days</option>
              <option value={3}>3 Days</option>
            </select>
          </label>
          <label className="text-xs font-bold flex items-center gap-1.5">
            Vibe:
            <select
              value={vibe}
              onChange={(e) => setVibe(e.target.value as 'balanced' | 'cultural' | 'food' | 'mosque' | 'shrine')}
              className="rounded-xl border border-[var(--vg-border-strong)] bg-[var(--vg-surface)] px-2.5 py-1.5 text-xs font-bold min-h-[36px]"
            >
              <option value="balanced">Balanced Mix</option>
              <option value="cultural">Heritage &amp; Culture</option>
              <option value="food">Culinary &amp; Satti</option>
              <option value="mosque">Mosques &amp; Wudu</option>
              <option value="shrine">Shrines &amp; Pilgrimage</option>
            </select>
          </label>
        </div>

        <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
          <input
            type="checkbox"
            checked={halalStrict}
            onChange={(e) => setHalalStrict(e.target.checked)}
            className="w-4 h-4 accent-[#0B875B]"
          />
          Strict Tier 1–2 Halal Only
        </label>
      </section>

      {/* Prompt Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitPrompt(prompt);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Ask about Satti spots, prayer-friendly itineraries, Fort Pilar Masses…"
          className="vg-input flex-1"
          minLength={2}
          maxLength={600}
        />
        <button
          type="submit"
          disabled={loading || prompt.trim().length < 2}
          aria-label="Send concierge question"
          className="min-w-[52px] min-h-[48px] px-5 rounded-2xl bg-[#BF1F46] hover:bg-[#8E1632] text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 disabled:opacity-50 cursor-pointer"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">{loading ? 'Planning…' : 'Ask'}</span>
        </button>
      </form>

      {/* Starter Prompt Chips */}
      {turns.length === 0 && (
        <div className="space-y-2">
          <p className="text-xs font-extrabold text-[var(--vg-ink-muted)]">Try a curated prompt:</p>
          <div className="flex flex-wrap gap-2">
            {QUICK_PROMPTS[persona].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => void submitPrompt(q)}
                className="rounded-2xl bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] px-3.5 py-2.5 text-xs font-bold text-left hover:border-[#BF1F46] cursor-pointer"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Results Timeline */}
      <div className="space-y-6">
        {turns.map((turn) => (
          <article key={turn.id} className="vg-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[var(--vg-border)]">
              <p className="text-xs font-bold text-[var(--vg-ink-muted)]">&ldquo;{turn.prompt}&rdquo;</p>
              <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-2.5 py-0.5 text-[10px] font-extrabold">
                {turn.source === 'offline-bundle' ? (
                  <>
                    <WifiOff className="w-3 h-3 text-amber-600" /> Offline Grounded Cache
                  </>
                ) : (
                  <>
                    <Sparkles className="w-3 h-3 text-[#BF1F46]" /> {turn.source}
                  </>
                )}
              </span>
            </div>

            <div>
              <h2 className="text-xl font-extrabold">{turn.plan.title}</h2>
              <p className="text-sm text-[var(--vg-ink-muted)] mt-1 leading-relaxed">{turn.plan.summary}</p>
            </div>

            <div className="space-y-2.5">
              {turn.plan.stops.map((stop, idx) => (
                <Link
                  key={`${stop.poi_id}-${idx}`}
                  href={`/places/${stop.poi_id}`}
                  className="block rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] hover:border-[#BF1F46] p-4 transition-colors"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-[#BF1F46] dark:text-[#FECB00]">{stop.time}</span>
                    <HalalBadge tier={stop.tier} compact />
                  </div>
                  <div className="flex items-center justify-between gap-3 mt-1">
                    <div>
                      <h3 className="text-base font-extrabold">{stop.poi_name}</h3>
                      <p className="text-xs text-[#0B875B] font-bold mt-0.5">{stop.prayer_note}</p>
                      <p className="text-xs text-[var(--vg-ink-muted)] mt-1">{stop.tip}</p>
                    </div>
                    <ArrowRight className="w-4 h-4 shrink-0 text-[var(--vg-ink-muted)]" />
                  </div>
                </Link>
              ))}
            </div>

            <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800 p-3.5 flex items-start gap-2.5 text-xs">
              <ShieldCheck className="w-4 h-4 text-[#0B875B] shrink-0 mt-0.5" />
              <p className="font-semibold text-emerald-900 dark:text-emerald-200">{turn.plan.halal_assurance_note}</p>
            </div>

            {turn.plan.recommended_package?.package_code && (
              <div className="rounded-2xl bg-[#433458] text-white p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <Ticket className="w-5 h-5 text-[#FECB00] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-xs font-extrabold text-[#FECB00]">Recommended DOT-IX Package</p>
                    <p className="text-xs text-white/90 mt-0.5">{turn.plan.recommended_package.reason}</p>
                  </div>
                </div>
                <Link
                  href={`/packages/${turn.plan.recommended_package.package_code}`}
                  className="shrink-0 min-h-[44px] px-4 rounded-xl bg-[#FECB00] text-[#433458] font-extrabold text-xs inline-flex items-center justify-center gap-1"
                >
                  View Package <Compass className="w-3.5 h-3.5" />
                </Link>
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}
