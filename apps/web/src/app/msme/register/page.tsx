'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Building2, CheckCircle2, ShieldCheck, Upload } from 'lucide-react';
import { PROVINCES } from '@vintago/shared';
import { apiFetch } from '@/lib/api';
import { uploadImage } from '@/lib/upload';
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

  const regionForProvince = (prov: string) =>
    ['Basilan', 'Sulu', 'Tawi-Tawi'].includes(prov) ? 'BARMM' : 'Region IX';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline || submitting) return;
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
        <div className="w-16 h-16 rounded-full bg-emerald-100 text-[#0B875B] flex items-center justify-center mx-auto">
          <CheckCircle2 className="w-9 h-9" />
        </div>
        <h1 className="text-2xl font-extrabold">Application Received!</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          Reference Number: <strong className="font-mono text-[#BF1F46]">{submittedRef}</strong>
        </p>
        <p className="text-xs text-[var(--vg-ink-muted)] leading-relaxed">
          Zamboanga City Tourism &amp; NCMF reviewers will verify your declaration. Once approved, your business goes live on VintaGo and you&apos;ll receive a single-use Merchant Hub claim link.
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-2">
          <Link href="/explore" className="min-h-[48px] px-5 rounded-2xl bg-[#BF1F46] text-white font-extrabold text-sm inline-flex items-center">
            Explore Directory
          </Link>
          <Link href="/msme/claim" className="min-h-[48px] px-5 rounded-2xl border border-[var(--vg-border-strong)] font-extrabold text-sm inline-flex items-center">
            Have a Claim Token?
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-6 space-y-6 vg-reveal">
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
            <input id="m-phone" required value={contactPhone} onChange={(e) => setContactPhone(e.target.value)} className="vg-input" placeholder="+63 917..." />
          </div>
          <div>
            <label htmlFor="m-email" className="block text-xs font-bold mb-1">Email (for Claim Link)</label>
            <input id="m-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="vg-input" placeholder="owner@business.ph" />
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
          <label className="block text-xs font-bold mb-1 flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5 text-[#BE123C]" /> Storefront or Kitchen Photo (Optional)
          </label>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
            className="block w-full text-xs file:mr-3 file:rounded-xl file:border file:border-[var(--vg-border-strong)] file:bg-[var(--vg-surface)] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[var(--vg-ink)] cursor-pointer"
          />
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
