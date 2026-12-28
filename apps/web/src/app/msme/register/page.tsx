'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Building2, Copy, ShieldCheck, Upload, X } from 'lucide-react';
import { PROVINCES } from '@vintago/shared';
import { apiFetch } from '@/lib/api';
import {
  computeMsmeGoalProgress,
  validateEmailField,
  validatePhoneField,
} from '@/lib/interactiveHelpers';
import { uploadImage } from '@/lib/upload';
import { PeakCheckmark } from '@/components/ui/PeakCheckmark';
import { ProgressButton } from '@/components/ui/ProgressButton';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

export default function MsmeRegisterPage() {
  const { user, isOnline } = usePreferences();
  const { pushToast } = useToast();

  const [businessName, setBusinessName] = useState('');
  const [ownerName, setOwnerName] = useState(user?.fullName ?? '');
  const [contactPhone, setContactPhone] = useState(user?.phone ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [province, setProvince] = useState('Zamboanga City');
  const [cityMunicipality, setCityMunicipality] = useState('Zamboanga City');
  const [address, setAddress] = useState('');
  const [category, setCategory] = useState<'dining' | 'market' | 'lodging' | 'cultural'>('dining');
  const [targetTier, setTargetTier] = useState<'tier2' | 'tier3'>('tier2');
  const [cuisineSpecialty, setCuisineSpecialty] = useState('');
  const [meatSupplierName, setMeatSupplierName] = useState('');
  const [strictlyNoPorkAlcohol, setStrictlyNoPorkAlcohol] = useState(true);
  const [hasPrayerCorner, setHasPrayerCorner] = useState(true);
  const [kitchenPracticesDescription, setKitchenPracticesDescription] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submittedRef, setSubmittedRef] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<{ phone?: string; email?: string }>({});

  const goalProgress = useMemo(
    () =>
      computeMsmeGoalProgress({
        businessName,
        ownerName,
        contactPhone,
        cityMunicipality,
        address,
        kitchenPracticesDescription,
        strictlyNoPorkAlcohol,
        hasPhoto: Boolean(photoFile),
      }),
    [
      businessName,
      ownerName,
      contactPhone,
      cityMunicipality,
      address,
      kitchenPracticesDescription,
      strictlyNoPorkAlcohol,
      photoFile,
    ]
  );

  const regionForProvince = (prov: string) =>
    ['Basilan', 'Sulu', 'Tawi-Tawi'].includes(prov) ? 'BARMM' : 'Region IX';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline || submitting) return;
    const phoneErr = validatePhoneField(contactPhone);
    const emailErr = email.trim() ? validateEmailField(email) : null;
    if (phoneErr || emailErr) {
      setFieldErrors({ phone: phoneErr ?? undefined, email: emailErr ?? undefined });
      return;
    }
    setSubmitting(true);
    try {
      const photoAttachments: string[] = [];
      if (photoFile) {
        const up = await uploadImage(photoFile, 'msme', { onProgress: setUploadPct });
        photoAttachments.push(up.fileUrl);
      }

      const res = await apiFetch<{ success: boolean; data: { applicationNumber: string } }>('/msme/register', {
        method: 'POST',
        body: JSON.stringify({
          businessName: businessName.trim(),
          ownerName: ownerName.trim(),
          contactPhone: contactPhone.trim(),
          email: email.trim(),
          region: regionForProvince(province),
          province,
          cityMunicipality: cityMunicipality.trim(),
          address: address.trim(),
          category,
          targetTier,
          cuisineSpecialty: cuisineSpecialty.trim() || undefined,
          meatSupplierName: meatSupplierName.trim() || undefined,
          strictlyNoPorkAlcohol,
          hasPrayerCorner,
          kitchenPracticesDescription: kitchenPracticesDescription.trim(),
          photoAttachments,
        }),
      });
      if (res.success && res.data?.applicationNumber) {
        setSubmittedRef(res.data.applicationNumber);
        pushToast({ message: 'Halal Self-Declaration submitted for LGU/NCMF review!', tone: 'success' });
      }
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Submission failed.', tone: 'error' });
    } finally {
      setSubmitting(false);
      setUploadPct(null);
    }
  };

  if (submittedRef) {
    return (
      <div className="max-w-xl mx-auto px-4 py-12 text-center space-y-4 vg-reveal">
        <PeakCheckmark size="lg" className="mx-auto" />
        <h1 className="text-2xl font-extrabold">Application Received!</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          Reference Number: <strong className="font-mono text-[#BE123C]">{submittedRef}</strong>
        </p>
        <p className="text-xs text-[var(--vg-ink-muted)] leading-relaxed">
          Zamboanga City Tourism &amp; NCMF reviewers will verify your declaration. Once approved, your business goes live on VintaGo and you&apos;ll receive a single-use Merchant Hub claim link.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(submittedRef);
              pushToast({ message: `Copied tracking reference ${submittedRef}`, tone: 'success' });
            }}
            className="min-h-[48px] px-5 rounded-2xl vg-btn-primary text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Copy className="w-4 h-4" /> Copy Tracking Ref
          </button>
          <Link href="/explore" className="min-h-[48px] px-5 rounded-2xl vg-btn-secondary text-sm inline-flex items-center">
            Explore Directory
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-5 vg-reveal">
      <header className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--vg-surface)] border border-[var(--vg-border)] text-[var(--vg-ink)] px-3 py-1 text-xs font-extrabold">
            <Building2 className="w-3.5 h-3.5 text-[#076846]" /> Free LGU &amp; MSME Onboarding
          </span>
          <Link href="/msme/claim" className="text-xs font-extrabold text-[#BE123C] underline">
            Already approved? Claim Merchant Hub →
          </Link>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold">List Your Halal-Friendly Business</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          No account required to apply. Submit your Halal kitchen declaration for Zamboanga Peninsula &amp; BARMM tourists.
        </p>
      </header>

      {/* Goal-Gradient 3-Segment Progress Bar */}
      <section
        aria-label="Application progress"
        className="vg-card rounded-2xl px-4 py-3 space-y-2"
      >
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-extrabold text-[var(--vg-ink)]">
            Step {Math.min(3, goalProgress.completedSegments + 1)} of 3
          </span>
          <span className="font-bold text-[#076846] dark:text-emerald-400">
            {goalProgress.helperText}
          </span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {[
            { label: '1. Business Details', done: goalProgress.segments[0] },
            { label: '2. Halal Attestation', done: goalProgress.segments[1] },
            { label: '3. Storefront Photo', done: goalProgress.segments[2] },
          ].map((seg) => (
            <div key={seg.label} className="space-y-1">
              <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    seg.done ? 'w-full bg-[#076846]' : 'w-0 bg-[#BE123C]'
                  }`}
                />
              </div>
              <p className={`text-[10px] font-bold truncate ${seg.done ? 'text-[#076846] dark:text-emerald-400' : 'text-[var(--vg-ink-muted)]'}`}>
                {seg.label}
              </p>
            </div>
          ))}
        </div>
      </section>

      <form onSubmit={handleSubmit} className="vg-card rounded-3xl p-6 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="m-bname" className="block text-xs font-bold mb-1">Business Name *</label>
            <input id="m-bname" required value={businessName} onChange={(e) => setBusinessName(e.target.value)} className="vg-input" placeholder="e.g. Salamat Satti House" />
          </div>
          <div>
            <label htmlFor="m-owner" className="block text-xs font-bold mb-1">Owner / Representative *</label>
            <input id="m-owner" required value={ownerName} onChange={(e) => setOwnerName(e.target.value)} className="vg-input" placeholder="Full Name" />
          </div>
          <div>
            <label htmlFor="m-phone" className="block text-xs font-bold mb-1">Contact Phone *</label>
            <input
              id="m-phone"
              required
              value={contactPhone}
              onBlur={() => setFieldErrors((f) => ({ ...f, phone: validatePhoneField(contactPhone) ?? undefined }))}
              onChange={(e) => {
                const val = e.target.value;
                setContactPhone(val);
                if (fieldErrors.phone && !validatePhoneField(val)) {
                  setFieldErrors((f) => ({ ...f, phone: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.phone)}
              className={`vg-input ${fieldErrors.phone ? '!border-red-500' : ''}`}
              placeholder="+63 917 882 2656"
            />
            {fieldErrors.phone && <p className="text-[11px] font-semibold text-red-600 mt-1">{fieldErrors.phone}</p>}
          </div>
          <div>
            <label htmlFor="m-email" className="block text-xs font-bold mb-1">Email (for Claim Link)</label>
            <input
              id="m-email"
              type="email"
              value={email}
              onBlur={() =>
                setFieldErrors((f) => ({
                  ...f,
                  email: email.trim() ? (validateEmailField(email) ?? undefined) : undefined,
                }))
              }
              onChange={(e) => {
                const val = e.target.value;
                setEmail(val);
                if (fieldErrors.email && (!val.trim() || !validateEmailField(val))) {
                  setFieldErrors((f) => ({ ...f, email: undefined }));
                }
              }}
              aria-invalid={Boolean(fieldErrors.email)}
              className={`vg-input ${fieldErrors.email ? '!border-red-500' : ''}`}
              placeholder="owner@business.ph"
            />
            {fieldErrors.email && <p className="text-[11px] font-semibold text-red-600 mt-1">{fieldErrors.email}</p>}
          </div>
          <div>
            <label htmlFor="m-prov" className="block text-xs font-bold mb-1">Province *</label>
            <select id="m-prov" value={province} onChange={(e) => setProvince(e.target.value)} className="vg-input">
              {PROVINCES.map((p) => (
                <option key={p} value={p}>{p}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="m-city" className="block text-xs font-bold mb-1">City / Municipality *</label>
            <input id="m-city" required value={cityMunicipality} onChange={(e) => setCityMunicipality(e.target.value)} className="vg-input" />
          </div>
        </div>

        <div>
          <label htmlFor="m-addr" className="block text-xs font-bold mb-1">Complete Street / Barangay Address *</label>
          <input id="m-addr" required value={address} onChange={(e) => setAddress(e.target.value)} className="vg-input" placeholder="Barangay, street landmark…" />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="m-cat" className="block text-xs font-bold mb-1">Category</label>
            <select id="m-cat" value={category} onChange={(e) => setCategory(e.target.value as 'dining' | 'market' | 'lodging' | 'cultural')} className="vg-input">
              <option value="dining">Halal Restaurant / Eatery</option>
              <option value="market">Souk / Artisan / Pasalubong</option>
              <option value="lodging">Muslim-Friendly Hotel / Homestay</option>
              <option value="cultural">Cultural / Heritage Hub</option>
            </select>
          </div>
          <div>
            <label htmlFor="m-tier" className="block text-xs font-bold mb-1">Target Halal Tier</label>
            <select id="m-tier" value={targetTier} onChange={(e) => setTargetTier(e.target.value as 'tier2' | 'tier3')} className="vg-input">
              <option value="tier2">Tier 2 — 100% Muslim-Owned</option>
              <option value="tier3">Tier 3 — Halal-Friendly / Dedicated Options</option>
            </select>
          </div>
          <div>
            <label htmlFor="m-cuis" className="block text-xs font-bold mb-1">Signature Dishes / Products</label>
            <input id="m-cuis" value={cuisineSpecialty} onChange={(e) => setCuisineSpecialty(e.target.value)} className="vg-input" placeholder="e.g. Beef Satti, Tiula Itum, Kahawa Sug" />
          </div>
          <div>
            <label htmlFor="m-sup" className="block text-xs font-bold mb-1">Primary Halal Meat Supplier</label>
            <input id="m-sup" value={meatSupplierName} onChange={(e) => setMeatSupplierName(e.target.value)} className="vg-input" placeholder="e.g. Zamboanga Halal Abattoir" />
          </div>
        </div>

        <div className="rounded-2xl bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] p-4 space-y-2.5 text-xs font-bold">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" checked={strictlyNoPorkAlcohol} onChange={(e) => setStrictlyNoPorkAlcohol(e.target.checked)} className="mt-0.5 accent-[#0B875B]" />
            <span>We solemnly declare strictly zero pork, lard, or alcohol ingredients in our kitchen.</span>
          </label>
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input type="checkbox" checked={hasPrayerCorner} onChange={(e) => setHasPrayerCorner(e.target.checked)} className="mt-0.5 accent-[#0B875B]" />
            <span>We provide a clean prayer space (musalla) or wudu-accessible wash area for guests.</span>
          </label>
        </div>

        <div>
          <label htmlFor="m-desc" className="block text-xs font-bold mb-1">Kitchen &amp; Halal Assurance Description *</label>
          <textarea
            id="m-desc"
            required
            minLength={10}
            rows={3}
            value={kitchenPracticesDescription}
            onChange={(e) => setKitchenPracticesDescription(e.target.value)}
            className="vg-input !min-h-[90px]"
            placeholder="Describe your sourcing, separate utensils, staff handling, and hospitality…"
          />
        </div>

        <div>
          <span className="block text-xs font-bold mb-1.5 flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5 text-[#BE123C]" /> Storefront or Kitchen Photo (Optional)
          </span>
          {photoFile ? (
            <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 px-3.5 py-2.5 text-xs">
              <span className="font-bold truncate">{photoFile.name}</span>
              <button
                type="button"
                aria-label="Remove storefront photo"
                onClick={() => setPhotoFile(null)}
                className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <label className="min-h-[48px] w-full rounded-xl border border-dashed border-[var(--vg-border-strong)] bg-[var(--vg-surface-tint)] hover:bg-slate-100 dark:hover:bg-[var(--vg-surface)] px-4 py-3 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer">
              <Upload className="w-4 h-4 text-[#BE123C]" />
              <span>Upload Storefront or Kitchen Photo (JPG/PNG/WebP)</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>
          )}
        </div>

        <ProgressButton
          type="submit"
          disabled={!isOnline || submitting}
          progress={uploadPct}
          progressLabel="Uploading photo…"
          className="w-full vg-btn-primary text-sm"
        >
          <ShieldCheck className="w-4 h-4" />
          {submitting ? 'Submitting Declaration…' : 'Submit Halal Self-Declaration'}
        </ProgressButton>
      </form>
    </div>
  );
}
