'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  ArrowLeft,
  BadgeCheck,
  CheckCircle2,
  Clock,
  Heart,
  LogIn,
  MapPin,
  Navigation,
  Phone,
  Share2,
  ShieldCheck,
  Sparkles,
  Star,
  Utensils,
} from 'lucide-react';
import { convertCurrency } from '@vintago/shared';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { t } from '@/lib/i18n';
import type { OfflinePoiSummary } from '@/lib/offlineSync';
import { OptimisticToggleGuard } from '@/lib/optimisticToggle';
import { triggerHaptic } from '@/lib/platform';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface PoiDish {
  id: string;
  name: string;
  description?: string | null;
  pricePhp: number;
  isSpecialty: boolean;
  isAvailable: boolean;
  imageUrl?: string | null;
}

interface PoiSupplier {
  id: string;
  ingredientCategory: string;
  supplierName: string;
  halalCertBody?: string | null;
  certNumber?: string | null;
  verifiedByAdmin: boolean;
}

interface PoiPhoto {
  id: string;
  url: string;
  caption?: string | null;
  isCover: boolean;
}

interface PoiReview {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  verifiedVisit: boolean;
  verifiedWudu: boolean;
  verifiedFemaleArea: boolean;
  createdAt: string;
}

interface PoiDetail extends OfflinePoiSummary {
  dishes?: PoiDish[];
  suppliers?: PoiSupplier[];
  photos?: PoiPhoto[];
  reviews?: PoiReview[];
  certificates?: Array<{
    id: string;
    certBody: string;
    certNumber: string;
    status: string;
    validUntil?: string | null;
  }>;
}

export default function PlaceDetailPage() {
  const params = useParams<{ id: string }>();
  const id = params?.id ?? '';
  const { user, locale, currency, isOnline, offlineBundle, favoriteIds, setFavoriteIds } = usePreferences();
  const { pushToast } = useToast();

  const [poi, setPoi] = useState<PoiDetail | null>(() => {
    const cached = offlineBundle?.pois?.find((p) => p.customId === id || p.slug === id || p.id === id);
    return cached ?? null;
  });
  const [loading, setLoading] = useState(!poi);
  const [notFound, setNotFound] = useState(false);
  const [activePhoto, setActivePhoto] = useState<string | null>(null);

  // Review state
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [verifiedWudu, setVerifiedWudu] = useState(false);
  const [verifiedFemaleArea, setVerifiedFemaleArea] = useState(false);
  const [submittingReview, setSubmittingReview] = useState(false);

  const guardRef = useRef(new OptimisticToggleGuard());

  const loadPoi = useCallback(async () => {
    if (!id) return;
    try {
      const res = await apiFetch<{ success: boolean; data: PoiDetail }>(`/pois/${encodeURIComponent(id)}`);
      if (res.success && res.data) {
        setPoi(res.data);
        setActivePhoto(res.data.photos?.[0]?.url ?? res.data.imageUrl ?? null);
        setNotFound(false);
      }
    } catch {
      const cached = offlineBundle?.pois?.find((p) => p.customId === id || p.slug === id || p.id === id);
      if (cached) {
        setPoi(cached);
        setActivePhoto(cached.imageUrl ?? null);
      } else {
        setNotFound(true);
      }
    } finally {
      setLoading(false);
    }
  }, [id, offlineBundle]);

  useEffect(() => {
    void loadPoi();
  }, [loadPoi]);

  const isFav = poi ? favoriteIds.includes(poi.id) : false;

  const toggleFavorite = async () => {
    if (!poi) return;
    triggerHaptic(10);
    const nextFav = !isFav;
    const applyLocal = (val: boolean) => {
      setFavoriteIds((prev) => (val ? Array.from(new Set([...prev, poi.id])) : prev.filter((fid) => fid !== poi.id)));
    };

    if (!user) {
      applyLocal(nextFav);
      pushToast({
        message: nextFav ? `Saved ${poi.name}` : `Removed ${poi.name}`,
        undoLabel: 'Undo',
        onUndo: () => applyLocal(!nextFav),
      });
      return;
    }

    await guardRef.current.run({
      key: poi.id,
      optimisticNext: nextFav,
      previous: isFav,
      apply: applyLocal,
      request: () => apiFetch(`/my/favorites/${poi.id}`, { method: nextFav ? 'PUT' : 'DELETE' }),
      onError: () => pushToast({ message: 'Could not update saved place while offline.', tone: 'error' }),
    });
  };

  const handleShare = async () => {
    if (!poi) return;
    const shareUrl = typeof window !== 'undefined' ? window.location.href : '';
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${poi.name} · VintaGo Zamboanga`,
          text: `${poi.name} (${poi.province}) — Verified on VintaGo`,
          url: shareUrl,
        });
      } else if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl);
        pushToast({ message: 'Place link copied to clipboard.' });
      }
    } catch {
      // User dismissed share sheet
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!poi || !user || comment.trim().length < 5) return;
    setSubmittingReview(true);
    try {
      const res = await apiFetch<{ success: boolean; data: PoiReview }>(`/pois/${poi.customId}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating,
          comment: comment.trim(),
          verifiedWudu,
          verifiedFemaleArea,
        }),
      });
      if (res.success && res.data) {
        setPoi((prev) =>
          prev
            ? {
                ...prev,
                reviewCount: (prev.reviewCount ?? 0) + 1,
                reviews: [res.data, ...(prev.reviews ?? [])],
              }
            : prev
        );
        setComment('');
        setVerifiedWudu(false);
        setVerifiedFemaleArea(false);
        pushToast({ message: 'Verified review published. Salamat!' });
      }
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Unable to post review.', tone: 'error' });
    } finally {
      setSubmittingReview(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-5xl mx-auto px-4 py-6 space-y-5">
        <div className="aspect-[4/3] sm:aspect-[16/9] rounded-3xl vg-skeleton" />
        <div className="h-8 w-2/3 rounded-xl vg-skeleton" />
        <div className="h-24 w-full rounded-2xl vg-skeleton" />
      </div>
    );
  }

  if (notFound || !poi) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="text-2xl font-extrabold">Place not found</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          This listing may have moved or is not included in your offline cache yet.
        </p>
        <Link
          href="/explore"
          className="inline-flex items-center gap-2 min-h-[48px] px-5 rounded-2xl bg-[#BF1F46] text-white font-extrabold text-sm"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Explore
        </Link>
      </div>
    );
  }

  const gallery = [
    ...(poi.photos ?? []).map((p) => ({ url: p.url, caption: p.caption ?? poi.name })),
    ...(poi.imageUrl && !(poi.photos ?? []).some((p) => p.url === poi.imageUrl)
      ? [{ url: poi.imageUrl, caption: poi.name }]
      : []),
  ];
  const heroPhoto = resolveAssetUrl(activePhoto || gallery[0]?.url || poi.imageUrl);
  const directionsUrl = `https://www.google.com/maps/dir/?api=1&destination=${poi.latitude},${poi.longitude}`;
  const activeCert = poi.activeCertificate ?? poi.certificates?.find((c) => c.status === 'approved') ?? null;

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-5 pb-32 lg:pb-12 space-y-6 vg-reveal">
      {/* Back breadcrumb */}
      <div className="flex items-center justify-between gap-2">
        <Link
          href="/explore"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full bg-[var(--vg-surface)] border border-[var(--vg-border)] text-xs font-extrabold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Explore
        </Link>
        <Link
          href="/map"
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-full bg-[#433458] text-white text-xs font-extrabold"
        >
          <MapPin className="w-3.5 h-3.5 text-[#FECB00]" /> View on Map
        </Link>
      </div>

      {/* Photo-First Hero Gallery */}
      <section className="space-y-3">
        <div className="relative aspect-[4/3] sm:aspect-[16/9] rounded-[24px] overflow-hidden bg-[#433458] shadow-xl">
          <img src={heroPhoto} alt={poi.name} className="w-full h-full object-cover" />
          <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/75 via-black/30 to-transparent" />
          <div className="absolute top-4 left-4 flex flex-wrap gap-2">
            <HalalBadge tier={poi.tier} />
            {poi.ra9593Compliant && (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#433458]/90 text-[#FECB00] px-3 py-1 text-xs font-extrabold">
                <ShieldCheck className="w-3.5 h-3.5" /> DOT / LGU Accredited
              </span>
            )}
            {poi.isJumuahBreak ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-amber-500 text-[#433458] px-3 py-1 text-xs font-extrabold">
                Jumu&apos;ah Prayer Break
              </span>
            ) : poi.isOpen === false ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-700 text-white px-3 py-1 text-xs font-extrabold">
                Currently Closed
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-600 text-white px-3 py-1 text-xs font-extrabold">
                Open Today
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => void toggleFavorite()}
            aria-label={isFav ? `Remove ${poi.name} from saved` : `Save ${poi.name}`}
            aria-pressed={isFav}
            className="absolute top-4 right-4 min-w-[48px] min-h-[48px] rounded-full bg-black/50 backdrop-blur-md text-white flex items-center justify-center active:scale-90 transition-transform cursor-pointer"
          >
            <Heart className={`w-5 h-5 ${isFav ? 'fill-[#BF1F46] text-[#BF1F46]' : 'text-white'}`} />
          </button>
          <div className="absolute bottom-4 left-4 right-4 flex items-end justify-between gap-3 text-white">
            <div>
              <p className="text-xs font-bold text-[#FECB00]">
                {poi.cityMunicipality}, {poi.province} · {poi.region}
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">{poi.name}</h1>
            </div>
            <div className="shrink-0 rounded-2xl bg-black/55 backdrop-blur-md px-3 py-2 text-right">
              <div className="inline-flex items-center gap-1 text-sm font-extrabold">
                <Star className="w-4 h-4 fill-[#FECB00] text-[#FECB00]" />
                <span>{poi.rating.toFixed(1)}</span>
              </div>
              <p className="text-[11px] text-white/80">{poi.reviewCount} reviews</p>
            </div>
          </div>
        </div>

        {gallery.length > 1 && (
          <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
            {gallery.map((item, idx) => (
              <button
                key={`${item.url}-${idx}`}
                type="button"
                onClick={() => setActivePhoto(item.url)}
                aria-label={`View photo ${idx + 1}: ${item.caption}`}
                className={`shrink-0 w-24 h-18 rounded-2xl overflow-hidden border-2 cursor-pointer ${
                  resolveAssetUrl(item.url) === heroPhoto ? 'border-[#BF1F46]' : 'border-transparent opacity-80'
                }`}
              >
                <img src={resolveAssetUrl(item.url)} alt={item.caption} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}
      </section>

      {/* Main Details + Verification Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Overview & Practical Info */}
          <section className="vg-card rounded-3xl p-5 space-y-4">
            <div className="flex flex-wrap items-center gap-3 text-xs font-bold text-[var(--vg-ink-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-4 h-4 text-[#BF1F46]" /> {poi.address}
              </span>
              {poi.operatingHours && (
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-[#433458] dark:text-[#FECB00]" /> {poi.operatingHours}
                </span>
              )}
              <span className="rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-2.5 py-1 text-[var(--vg-ink)]">
                {poi.priceRange}
              </span>
            </div>

            {poi.cuisine && <p className="text-sm font-extrabold text-[#BF1F46] dark:text-[#FECB00]">{poi.cuisine}</p>}
            {poi.description && <p className="text-sm leading-relaxed text-[var(--vg-ink)]">{poi.description}</p>}

            {/* Wudu / Prayer / Accessibility Amenities */}
            {poi.amenities && poi.amenities.length > 0 && (
              <div className="pt-2 border-t border-[var(--vg-border)] space-y-2">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--vg-ink-muted)]">
                  Verified Amenities &amp; Muslim-Friendly Facilities
                </h2>
                <div className="flex flex-wrap gap-2">
                  {poi.amenities.map((am) => (
                    <span
                      key={am.code}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border-strong)] px-3 py-1.5 text-xs font-bold"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0B875B]" />
                      <span>{am.label}</span>
                    </span>
                  ))}
                </div>
              </div>
            )}
          </section>

          {/* Persisted Merchant Signature Menu */}
          {poi.dishes && poi.dishes.length > 0 && (
            <section className="vg-card rounded-3xl p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold flex items-center gap-2">
                  <Utensils className="w-5 h-5 text-[#BF1F46]" /> Signature Menu
                </h2>
                <span className="text-xs font-bold text-[var(--vg-ink-muted)]">Live Merchant Catalog</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {poi.dishes.map((dish) => (
                  <div
                    key={dish.id}
                    className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-3.5 flex gap-3 items-start"
                  >
                    {dish.imageUrl && (
                      <img
                        src={resolveAssetUrl(dish.imageUrl)}
                        alt={dish.name}
                        className="w-16 h-16 rounded-xl object-cover shrink-0"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <h3 className="text-sm font-extrabold leading-snug">{dish.name}</h3>
                        <span className="text-xs font-extrabold text-[#BF1F46] dark:text-[#FECB00] shrink-0">
                          {convertCurrency(dish.pricePhp, currency).formatted}
                        </span>
                      </div>
                      {dish.description && (
                        <p className="text-xs text-[var(--vg-ink-muted)] mt-1 line-clamp-2">{dish.description}</p>
                      )}
                      <div className="flex gap-1.5 mt-2">
                        {dish.isSpecialty && (
                          <span className="rounded-full bg-[#FECB00]/30 text-[#433458] dark:text-[#FECB00] px-2 py-0.5 text-[10px] font-extrabold">
                            House Specialty
                          </span>
                        )}
                        {!dish.isAvailable && (
                          <span className="rounded-full bg-rose-100 text-rose-700 px-2 py-0.5 text-[10px] font-bold">
                            Sold out today
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Halal Supplier Traceability */}
          {poi.suppliers && poi.suppliers.length > 0 && (
            <section className="vg-card rounded-3xl p-5 space-y-3">
              <h2 className="text-lg font-extrabold flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-[#0B875B]" /> Halal Supply Chain Traceability
              </h2>
              <p className="text-xs text-[var(--vg-ink-muted)]">
                Merchant-disclosed ingredient sourcing audited for Muslim travelers.
              </p>
              <div className="space-y-2">
                {poi.suppliers.map((sup) => (
                  <div
                    key={sup.id}
                    className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-4 py-3 flex items-center justify-between gap-3"
                  >
                    <div>
                      <p className="text-xs font-extrabold text-[#0B875B]">{sup.ingredientCategory}</p>
                      <p className="text-sm font-bold">{sup.supplierName}</p>
                      {(sup.halalCertBody || sup.certNumber) && (
                        <p className="text-[11px] text-[var(--vg-ink-muted)]">
                          {[sup.halalCertBody, sup.certNumber].filter(Boolean).join(' · ')}
                        </p>
                      )}
                    </div>
                    {sup.verifiedByAdmin && (
                      <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-1 text-[11px] font-extrabold">
                        <BadgeCheck className="w-3.5 h-3.5" /> Audited
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Verified Reviews */}
          <section className="vg-card rounded-3xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Traveler Reviews ({poi.reviews?.length ?? poi.reviewCount})</h2>
              <span className="inline-flex items-center gap-1 text-sm font-extrabold">
                <Star className="w-4 h-4 fill-[#FECB00] text-[#FECB00]" /> {poi.rating.toFixed(1)}
              </span>
            </div>

            {user ? (
              <form
                onSubmit={handleReviewSubmit}
                className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border-strong)] p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-extrabold">Share your verified experience</p>
                  <div className="flex items-center gap-1" role="radiogroup" aria-label="Star rating">
                    {[1, 2, 3, 4, 5].map((starVal) => (
                      <button
                        key={starVal}
                        type="button"
                        onClick={() => setRating(starVal)}
                        aria-label={`Rate ${starVal} star${starVal === 1 ? '' : 's'}`}
                        className="p-1 cursor-pointer"
                      >
                        <Star
                          className={`w-5 h-5 ${starVal <= rating ? 'fill-[#FECB00] text-[#FECB00]' : 'text-gray-300'}`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={3}
                  required
                  minLength={5}
                  disabled={!isOnline || submittingReview}
                  placeholder="How was the Halal assurance, cleanliness, hospitality, or food?"
                  className="vg-input !min-h-[84px]"
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-4 text-xs font-bold">
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={verifiedWudu}
                        onChange={(e) => setVerifiedWudu(e.target.checked)}
                        className="rounded accent-[#0B875B]"
                      />
                      Wudu area verified
                    </label>
                    <label className="inline-flex items-center gap-1.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={verifiedFemaleArea}
                        onChange={(e) => setVerifiedFemaleArea(e.target.checked)}
                        className="rounded accent-[#0B875B]"
                      />
                      Female prayer area verified
                    </label>
                  </div>
                  <button
                    type="submit"
                    disabled={!isOnline || submittingReview || comment.trim().length < 5}
                    className="min-h-[44px] px-5 rounded-xl bg-[#BF1F46] text-white text-xs font-extrabold disabled:opacity-50 cursor-pointer"
                  >
                    {submittingReview ? 'Publishing…' : 'Publish Verified Review'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border-strong)] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-extrabold">Sign in to post a verified review</p>
                  <p className="text-xs text-[var(--vg-ink-muted)]">
                    Keeping reviews authenticated prevents spam and protects Zamboanga MSMEs.
                  </p>
                </div>
                <Link
                  href={`/login?next=${encodeURIComponent(`/places/${poi.customId}`)}`}
                  className="shrink-0 min-h-[44px] px-4 rounded-xl bg-[#BF1F46] text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                >
                  <LogIn className="w-4 h-4" /> Sign In to Review
                </Link>
              </div>
            )}

            <div className="space-y-3">
              {(poi.reviews ?? []).length === 0 ? (
                <p className="text-xs text-[var(--vg-ink-muted)]">No written reviews yet. Be the first traveler to share tips!</p>
              ) : (
                (poi.reviews ?? []).map((rev) => (
                  <article key={rev.id} className="rounded-2xl border border-[var(--vg-border)] p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="w-8 h-8 rounded-full bg-[#433458] text-[#FECB00] text-xs font-extrabold flex items-center justify-center">
                          {rev.authorName.slice(0, 1).toUpperCase()}
                        </span>
                        <div>
                          <p className="text-xs font-extrabold">{rev.authorName}</p>
                          <p className="text-[11px] text-[var(--vg-ink-muted)]">
                            {new Date(rev.createdAt).toLocaleDateString()}
                          </p>
                        </div>
                      </div>
                      <span className="inline-flex items-center gap-1 text-xs font-extrabold">
                        <Star className="w-3.5 h-3.5 fill-[#FECB00] text-[#FECB00]" /> {rev.rating}.0
                      </span>
                    </div>
                    <p className="text-sm leading-relaxed">{rev.comment}</p>
                    {(rev.verifiedWudu || rev.verifiedFemaleArea) && (
                      <div className="flex flex-wrap gap-1.5">
                        {rev.verifiedWudu && (
                          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[10px] font-bold">
                            ✓ Verified Wudu
                          </span>
                        )}
                        {rev.verifiedFemaleArea && (
                          <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[10px] font-bold">
                            ✓ Female Prayer Hall
                          </span>
                        )}
                      </div>
                    )}
                  </article>
                ))
              )}
            </div>
          </section>
        </div>

        {/* Right Sidebar (Desktop Actions & Halal Cert Card) */}
        <aside className="space-y-4">
          <div className="vg-card rounded-3xl p-5 space-y-3">
            <h2 className="text-sm font-extrabold flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0B875B]" /> Verification Record
            </h2>
            {activeCert ? (
              <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 p-3.5 space-y-1">
                <p className="text-xs font-extrabold text-emerald-800 dark:text-emerald-300">{activeCert.certBody}</p>
                <p className="text-xs font-mono font-bold">Cert No: {activeCert.certNumber}</p>
                {activeCert.validUntil && (
                  <p className="text-[11px] text-[var(--vg-ink-muted)]">
                    Valid until {new Date(activeCert.validUntil).toLocaleDateString()}
                  </p>
                )}
              </div>
            ) : (
              <p className="text-xs text-[var(--vg-ink-muted)]">
                Community &amp; LGU verified listing ({poi.tier.toUpperCase()}). Always confirm live kitchen practices on site.
              </p>
            )}

            <div className="hidden lg:flex flex-col gap-2.5 pt-2">
              <a
                href={directionsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full min-h-[48px] rounded-2xl bg-[#BF1F46] hover:bg-[#8E1632] text-white font-extrabold text-sm flex items-center justify-center gap-2"
              >
                <Navigation className="w-4 h-4" /> {t(locale, 'directions')}
              </a>
              {poi.phone && (
                <a
                  href={`tel:${poi.phone}`}
                  className="w-full min-h-[48px] rounded-2xl bg-[#433458] text-white font-extrabold text-sm flex items-center justify-center gap-2"
                >
                  <Phone className="w-4 h-4 text-[#FECB00]" /> {poi.phone}
                </a>
              )}
              <button
                type="button"
                onClick={() => void handleShare()}
                className="w-full min-h-[48px] rounded-2xl border border-[var(--vg-border-strong)] font-extrabold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Share2 className="w-4 h-4" /> {t(locale, 'share')}
              </button>
            </div>
          </div>

          <div className="vg-card rounded-3xl p-5 bg-gradient-to-br from-[#433458] to-[#261B35] text-white space-y-3">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#FECB00]">
              <Sparkles className="w-3.5 h-3.5" /> Pair With Accredited Tours
            </span>
            <p className="text-sm font-bold leading-snug">
              Want a DOT-IX guide and van transfer covering {poi.name} plus nearby mosques or shrines?
            </p>
            <div className="flex flex-col gap-2">
              <Link
                href="/packages"
                className="min-h-[44px] rounded-xl bg-[#FECB00] text-[#433458] font-extrabold text-xs flex items-center justify-center"
              >
                Browse Official Tour Packages
              </Link>
              <Link
                href="/concierge"
                className="min-h-[44px] rounded-xl bg-white/15 hover:bg-white/25 text-white font-bold text-xs flex items-center justify-center"
              >
                Plan Route with VintaGo AI
              </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Mobile Sticky Thumb-Zone CTA Dock (replaces bottom tab nav on /places/[id]) */}
      <div
        className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-[var(--vg-surface)]/95 backdrop-blur-xl border-t border-[var(--vg-border-strong)] px-4 pt-3 shadow-[0_-8px_24px_-8px_rgba(67,52,88,0.2)]"
        style={{ paddingBottom: 'max(0.85rem, env(safe-area-inset-bottom, 0.85rem))' }}
      >
        <div className="max-w-lg mx-auto flex items-center gap-2">
          <a
            href={directionsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[48px] rounded-2xl bg-[#BF1F46] text-white font-extrabold text-sm flex items-center justify-center gap-2 active:scale-95 transition-transform"
          >
            <Navigation className="w-4 h-4" /> {t(locale, 'directions')}
          </a>
          {poi.phone && (
            <a
              href={`tel:${poi.phone}`}
              aria-label={`Call ${poi.name}`}
              className="min-w-[48px] min-h-[48px] rounded-2xl bg-[#433458] text-white flex items-center justify-center active:scale-95 transition-transform"
            >
              <Phone className="w-5 h-5 text-[#FECB00]" />
            </a>
          )}
          <button
            type="button"
            onClick={() => void toggleFavorite()}
            aria-label={isFav ? 'Remove from saved' : 'Save place'}
            className="min-w-[48px] min-h-[48px] rounded-2xl border border-[var(--vg-border-strong)] bg-[var(--vg-surface-tint)] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <Heart className={`w-5 h-5 ${isFav ? 'fill-[#BF1F46] text-[#BF1F46]' : 'text-[var(--vg-ink)]'}`} />
          </button>
          <button
            type="button"
            onClick={() => void handleShare()}
            aria-label="Share place"
            className="min-w-[48px] min-h-[48px] rounded-2xl border border-[var(--vg-border-strong)] bg-[var(--vg-surface-tint)] flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
          >
            <Share2 className="w-5 h-5 text-[var(--vg-ink)]" />
          </button>
        </div>
      </div>
    </div>
  );
}
