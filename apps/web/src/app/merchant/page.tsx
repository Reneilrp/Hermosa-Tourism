'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FileBadge,
  Plus,
  ShieldCheck,
  Star,
  Store,
  Utensils,
} from 'lucide-react';
import { apiFetch, resolveAssetUrl } from '@/lib/api';
import { uploadImage } from '@/lib/upload';
import { canAccessPortal, isMutationAllowedOffline } from '@/lib/workflowHelpers';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { InlineConfirmDelete } from '@/components/ui/InlineConfirmDelete';
import { ProgressButton } from '@/components/ui/ProgressButton';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

interface MerchantPoi {
  id: string;
  customId: string;
  name: string;
  tier: string;
  province: string;
  address: string;
  operatingHours?: string | null;
  phone?: string | null;
  cuisine?: string | null;
  isOpen: boolean;
  isJumuahBreak: boolean;
  rating: number;
  reviewCount: number;
  dishes: Array<{ id: string; name: string; pricePhp: number; description?: string | null; isSpecialty: boolean; isAvailable: boolean; imageUrl?: string | null }>;
  suppliers: Array<{ id: string; supplierName: string; ingredientCategory: string; halalCertNumber?: string | null; location?: string | null; isVerified: boolean }>;
  photos: Array<{ id: string; title: string; category: string; url: string; isCover: boolean }>;
  certificates: Array<{ id: string; certBody: string; certNumber: string; status: string; validUntil?: string | null }>;
}

export default function MerchantHubPage() {
  const { user, authReady, isOnline } = usePreferences();
  const { pushToast } = useToast();

  const [pois, setPois] = useState<MerchantPoi[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<'overview' | 'menu' | 'suppliers' | 'photos' | 'certs'>('overview');

  // New dish form
  const [dishName, setDishName] = useState('');
  const [dishPrice, setDishPrice] = useState('180');
  const [dishDesc, setDishDesc] = useState('');
  const [dishSpecialty, setDishSpecialty] = useState(true);

  // New supplier form
  const [supName, setSupName] = useState('');
  const [supCat, setSupCat] = useState('Halal Beef & Poultry');
  const [supCert, setSupCert] = useState('');
  const [supLoc, setSupLoc] = useState('Zamboanga City');

  // Photo upload
  const [photoTitle, setPhotoTitle] = useState('');
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoProgress, setPhotoProgress] = useState<number | null>(null);

  // Cert submission
  const [certBody, setCertBody] = useState('NCMF Halal Certification');
  const [certNumber, setCertNumber] = useState('');
  const [certValid, setCertValid] = useState('');
  const [certFile, setCertFile] = useState<File | null>(null);
  const [certProgress, setCertProgress] = useState<number | null>(null);

  const allowed = canAccessPortal('/merchant', user?.role);
  const canMutate = isMutationAllowedOffline(isOnline, 'merchant_mutate');

  const loadPois = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    try {
      const res = await apiFetch<{ success: boolean; data: MerchantPoi[] }>('/merchant/pois');
      if (res.success && Array.isArray(res.data)) {
        setPois(res.data);
        setSelectedId((prev) => (prev && res.data.some((p) => p.id === prev) ? prev : res.data[0]?.id ?? ''));
      }
    } catch {
      pushToast({ message: 'Unable to load merchant establishments.', tone: 'error' });
    } finally {
      setLoading(false);
    }
  }, [allowed, pushToast]);

  useEffect(() => {
    if (authReady) void loadPois();
  }, [authReady, loadPois]);

  if (!authReady || loading) {
    return (
      <div className="max-w-6xl mx-auto px-4 py-8 space-y-4">
        <div className="h-12 w-1/3 rounded-2xl vg-skeleton" />
        <div className="h-64 rounded-3xl vg-skeleton" />
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <Store className="w-10 h-10 text-[#BE123C] mx-auto" />
        <h1 className="text-2xl font-extrabold">Merchant Hub Access Required</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          Sign in with a verified Merchant account or claim an approved MSME listing to manage your storefront.
        </p>
        <div className="flex justify-center gap-2">
          <Link href="/login?next=/merchant" className="min-h-[48px] px-5 rounded-2xl vg-btn-primary text-sm inline-flex items-center">
            Merchant Sign In
          </Link>
          <Link href="/msme/register" className="min-h-[48px] px-5 rounded-2xl vg-btn-secondary text-sm inline-flex items-center">
            Apply as MSME
          </Link>
        </div>
      </div>
    );
  }

  const activePoi = pois.find((p) => p.id === selectedId) ?? pois[0] ?? null;

  const toggleStatus = async (field: 'isOpen' | 'isJumuahBreak') => {
    if (!activePoi || !canMutate) return;
    const nextVal = !activePoi[field];
    setPois((prev) => prev.map((p) => (p.id === activePoi.id ? { ...p, [field]: nextVal } : p)));
    try {
      await apiFetch(`/merchant/pois/${activePoi.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ [field]: nextVal }),
      });
      pushToast({
        message:
          field === 'isOpen'
            ? nextVal
              ? 'Storefront marked OPEN now'
              : 'Storefront marked CLOSED'
            : nextVal
              ? "Jumu'ah Friday Prayer Break active"
              : "Jumu'ah break cleared",
        tone: 'success',
      });
    } catch {
      setPois((prev) => prev.map((p) => (p.id === activePoi.id ? { ...p, [field]: !nextVal } : p)));
      pushToast({ message: 'Failed to update status.', tone: 'error' });
    }
  };

  const addDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePoi || !canMutate) return;
    try {
      const res = await apiFetch<{ success: boolean; data: MerchantPoi['dishes'][number] }>(
        `/merchant/pois/${activePoi.id}/dishes`,
        {
          method: 'POST',
          body: JSON.stringify({
            name: dishName.trim(),
            pricePhp: Number(dishPrice) || 0,
            description: dishDesc.trim() || undefined,
            isSpecialty: dishSpecialty,
          }),
        }
      );
      if (res.data) {
        setPois((prev) => prev.map((p) => (p.id === activePoi.id ? { ...p, dishes: [res.data, ...p.dishes] } : p)));
        setDishName('');
        setDishDesc('');
        pushToast({ message: 'Dish added to live menu.', tone: 'success' });
      }
    } catch {
      pushToast({ message: 'Could not add dish.', tone: 'error' });
    }
  };

  const deleteDish = async (dishId: string) => {
    if (!activePoi || !canMutate) return;
    await apiFetch(`/merchant/pois/${activePoi.id}/dishes/${dishId}`, { method: 'DELETE' });
    setPois((prev) =>
      prev.map((p) => (p.id === activePoi.id ? { ...p, dishes: p.dishes.filter((d) => d.id !== dishId) } : p))
    );
    pushToast({ message: 'Dish removed.' });
  };

  const addSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePoi || !canMutate) return;
    try {
      const res = await apiFetch<{ success: boolean; data: MerchantPoi['suppliers'][number] }>(
        `/merchant/pois/${activePoi.id}/suppliers`,
        {
          method: 'POST',
          body: JSON.stringify({
            supplierName: supName.trim(),
            ingredientCategory: supCat.trim(),
            halalCertNumber: supCert.trim() || undefined,
            location: supLoc.trim() || undefined,
          }),
        }
      );
      if (res.data) {
        setPois((prev) =>
          prev.map((p) => (p.id === activePoi.id ? { ...p, suppliers: [res.data, ...p.suppliers] } : p))
        );
        setSupName('');
        setSupCert('');
        pushToast({ message: 'Halal supplier added to traceability log.', tone: 'success' });
      }
    } catch {
      pushToast({ message: 'Could not add supplier.', tone: 'error' });
    }
  };

  const deleteSupplier = async (supId: string) => {
    if (!activePoi || !canMutate) return;
    await apiFetch(`/merchant/pois/${activePoi.id}/suppliers/${supId}`, { method: 'DELETE' });
    setPois((prev) =>
      prev.map((p) => (p.id === activePoi.id ? { ...p, suppliers: p.suppliers.filter((s) => s.id !== supId) } : p))
    );
    pushToast({ message: 'Supplier removed.' });
  };

  const uploadGalleryPhoto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePoi || !photoFile || !canMutate) return;
    try {
      const up = await uploadImage(photoFile, 'pois', { onProgress: setPhotoProgress });
      const res = await apiFetch<{ success: boolean; data: MerchantPoi['photos'][number] }>(
        `/merchant/pois/${activePoi.id}/photos`,
        {
          method: 'POST',
          body: JSON.stringify({
            title: photoTitle.trim() || activePoi.name,
            category: 'dining',
            url: up.fileUrl,
            isCover: activePoi.photos.length === 0,
          }),
        }
      );
      if (res.data) {
        setPois((prev) => prev.map((p) => (p.id === activePoi.id ? { ...p, photos: [res.data, ...p.photos] } : p)));
        setPhotoTitle('');
        setPhotoFile(null);
        pushToast({ message: 'Photo published to storefront gallery!', tone: 'success' });
      }
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Photo upload failed.', tone: 'error' });
    } finally {
      setPhotoProgress(null);
    }
  };

  const submitCert = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePoi || !canMutate) return;
    try {
      let documentUrl: string | undefined;
      if (certFile) {
        const up = await uploadImage(certFile, 'certificates', { onProgress: setCertProgress });
        documentUrl = up.fileUrl;
      }
      const res = await apiFetch<{ success: boolean; data: MerchantPoi['certificates'][number] }>(
        `/merchant/pois/${activePoi.id}/certificates`,
        {
          method: 'POST',
          body: JSON.stringify({
            certBody: certBody.trim(),
            certNumber: certNumber.trim(),
            validUntil: certValid || undefined,
            documentUrl,
          }),
        }
      );
      if (res.data) {
        setPois((prev) =>
          prev.map((p) => (p.id === activePoi.id ? { ...p, certificates: [res.data, ...p.certificates] } : p))
        );
        setCertNumber('');
        setCertFile(null);
        pushToast({ message: 'Halal certificate submitted for NCMF/Admin audit.', tone: 'success' });
      }
    } catch {
      pushToast({ message: 'Failed to submit certificate.', tone: 'error' });
    } finally {
      setCertProgress(null);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-5 space-y-5 vg-reveal">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#BE123C] dark:text-[#FECB00]">
            <Store className="w-4 h-4" /> VintaGo Merchant Partner Hub
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-0.5">
            {activePoi ? activePoi.name : 'My Halal Establishments'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pois.length > 1 && (
            <select
              aria-label="Switch managed establishment"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              className="vg-input !w-auto text-xs font-extrabold"
            >
              {pois.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          )}
          {activePoi && (
            <Link
              href={`/places/${activePoi.customId}`}
              className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5"
            >
              <ExternalLink className="w-3.5 h-3.5 text-[#BE123C]" /> Live Public Page
            </Link>
          )}
        </div>
      </header>

      {!activePoi ? (
        <div className="vg-card rounded-3xl p-8 text-center space-y-3">
          <p className="text-base font-extrabold">No establishments linked to your merchant account yet</p>
          <p className="text-xs text-[var(--vg-ink-muted)]">Apply via MSME self-declaration or paste an approved claim token.</p>
          <div className="flex justify-center gap-2">
            <Link href="/msme/register" className="min-h-[44px] px-4 rounded-xl vg-btn-primary text-xs inline-flex items-center">
              Register Business
            </Link>
            <Link href="/msme/claim" className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center">
              Claim Approved POI
            </Link>
          </div>
        </div>
      ) : (
        <>
          {/* Compact 2-Column Live Toggle Strip with Explicit Visual Switch Controls */}
          <section className="grid grid-cols-2 gap-2.5 sm:gap-4">
            <button
              type="button"
              role="switch"
              aria-checked={activePoi.isOpen}
              onClick={() => void toggleStatus('isOpen')}
              disabled={!canMutate}
              className={`vg-card rounded-2xl px-3.5 py-3 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                activePoi.isOpen ? 'border-emerald-300 dark:border-emerald-800' : 'border-red-300 dark:border-red-800'
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[var(--vg-ink-muted)] truncate">Store Status</p>
                <p className={`text-sm font-extrabold mt-0.5 ${activePoi.isOpen ? 'text-[#076846] dark:text-emerald-400' : 'text-red-700 dark:text-red-400'}`}>
                  {activePoi.isOpen ? 'Open Now' : 'Closed'}
                </p>
              </div>
              <span
                aria-hidden="true"
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                  activePoi.isOpen ? 'bg-[#076846] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </span>
            </button>

            <button
              type="button"
              role="switch"
              aria-checked={activePoi.isJumuahBreak}
              onClick={() => void toggleStatus('isJumuahBreak')}
              disabled={!canMutate}
              className={`vg-card rounded-2xl px-3.5 py-3 text-left transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                activePoi.isJumuahBreak ? 'border-amber-300 dark:border-amber-700' : ''
              }`}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-bold text-[var(--vg-ink-muted)] truncate">Jumu&apos;ah Break</p>
                <p className={`text-sm font-extrabold mt-0.5 truncate ${activePoi.isJumuahBreak ? 'text-amber-700 dark:text-amber-300' : 'text-[var(--vg-ink)]'}`}>
                  {activePoi.isJumuahBreak ? 'On Break' : 'Regular'}
                </p>
              </div>
              <span
                aria-hidden="true"
                className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 flex items-center ${
                  activePoi.isJumuahBreak ? 'bg-[#D97706] justify-end' : 'bg-slate-300 dark:bg-slate-700 justify-start'
                }`}
              >
                <span className="w-5 h-5 rounded-full bg-white shadow-xs" />
              </span>
            </button>
          </section>

          {/* Sub-Tab Bar (pinned right under compact toggle strip so Menu & Suppliers stay above the fold) */}
          <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
            {[
              { id: 'overview', label: 'Overview' },
              { id: 'menu', label: `Menu (${activePoi.dishes.length})` },
              { id: 'suppliers', label: `Halal Suppliers (${activePoi.suppliers.length})` },
              { id: 'photos', label: `Photos (${activePoi.photos.length})` },
              { id: 'certs', label: `Certificates (${activePoi.certificates.length})` },
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id as typeof tab)}
                className={`shrink-0 min-h-[42px] px-4 rounded-full text-xs font-extrabold cursor-pointer ${
                  tab === item.id
                    ? 'bg-[#BE123C] text-white'
                    : 'bg-[var(--vg-surface)] border border-[var(--vg-border-strong)] text-[var(--vg-ink)]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>

          {tab === 'overview' && (
            <div className="space-y-4">
              <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="vg-card rounded-2xl p-4 space-y-1.5">
                  <p className="text-[11px] font-bold text-[var(--vg-ink-muted)]">Halal Trust Tier</p>
                  <HalalBadge tier={activePoi.tier} />
                  <p className="text-xs text-[var(--vg-ink-muted)] pt-0.5">{activePoi.province}</p>
                </div>
                <div className="vg-card rounded-2xl p-4 space-y-1">
                  <p className="text-[11px] font-bold text-[var(--vg-ink-muted)]">Traveler Rating</p>
                  <p className="text-2xl font-extrabold flex items-center gap-1.5">
                    <Star className="w-5 h-5 fill-[#D97706] text-[#D97706]" /> {activePoi.rating.toFixed(1)}
                  </p>
                  <p className="text-xs text-[#076846] font-bold">{activePoi.reviewCount} verified reviews</p>
                </div>
              </section>

              <section className="vg-card rounded-3xl p-6 space-y-3 text-sm">
                <h2 className="text-lg font-extrabold">Establishment Profile</h2>
                <p className="text-xs text-[var(--vg-ink-muted)]">{activePoi.address}</p>
                <p className="font-semibold">Operating Hours: {activePoi.operatingHours || 'Not set'}</p>
                <p className="font-semibold">Cuisine / Specialty: {activePoi.cuisine || 'Not set'}</p>
                <p className="text-xs text-[var(--vg-ink-muted)]">
                  Changes made in Menu, Suppliers, Photos, and Live Status publish immediately to Zamboanga &amp; BIMP-EAGA travelers.
                </p>
              </section>
            </div>
          )}

          {tab === 'menu' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <form onSubmit={addDish} className="vg-card rounded-3xl p-5 space-y-3">
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <Plus className="w-4 h-4 text-[#BE123C]" /> Add Signature Dish
                </h2>
                <input required value={dishName} onChange={(e) => setDishName(e.target.value)} className="vg-input text-xs" placeholder="Dish name (e.g. Beef Tiula Itum)" />
                <input required type="number" min={0} value={dishPrice} onChange={(e) => setDishPrice(e.target.value)} className="vg-input text-xs" placeholder="Price (PHP)" />
                <textarea rows={2} value={dishDesc} onChange={(e) => setDishDesc(e.target.value)} className="vg-input !min-h-[68px] text-xs" placeholder="Short description…" />
                <label className="flex items-center gap-2 text-xs font-bold cursor-pointer">
                  <input type="checkbox" checked={dishSpecialty} onChange={(e) => setDishSpecialty(e.target.checked)} className="accent-[#BE123C]" />
                  Feature as House Specialty
                </label>
                <button type="submit" disabled={!canMutate} className="w-full min-h-[48px] rounded-2xl vg-btn-primary text-xs cursor-pointer">
                  Publish Dish
                </button>
              </form>

              <div className="lg:col-span-2 space-y-2.5">
                {activePoi.dishes.map((dish) => (
                  <div key={dish.id} className="vg-card rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold flex items-center gap-2">
                        <Utensils className="w-3.5 h-3.5 text-[#BE123C]" /> {dish.name}
                      </p>
                      <p className="text-xs font-extrabold text-[#076846]">₱{dish.pricePhp.toLocaleString()}</p>
                      {dish.description && <p className="text-xs text-[var(--vg-ink-muted)] mt-0.5">{dish.description}</p>}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={!canMutate}
                        onClick={async () => {
                          const prevAvail = dish.isAvailable;
                          const nextAvail = !prevAvail;
                          setPois((prev) =>
                            prev.map((p) =>
                              p.id === activePoi.id
                                ? { ...p, dishes: p.dishes.map((d) => (d.id === dish.id ? { ...d, isAvailable: nextAvail } : d)) }
                                : p
                            )
                          );
                          try {
                            await apiFetch(`/merchant/pois/${activePoi.id}/dishes/${dish.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isAvailable: nextAvail }),
                            });
                            pushToast({ message: `${dish.name} marked ${nextAvail ? 'Available' : 'Sold Out'}.`, tone: 'success' });
                          } catch {
                            setPois((prev) =>
                              prev.map((p) =>
                                p.id === activePoi.id
                                  ? { ...p, dishes: p.dishes.map((d) => (d.id === dish.id ? { ...d, isAvailable: prevAvail } : d)) }
                                  : p
                              )
                            );
                            pushToast({ message: `Couldn't update ${dish.name}. Check connection and retry.`, tone: 'error' });
                          }
                        }}
                        className={`min-h-[40px] px-3 rounded-xl text-[11px] font-extrabold cursor-pointer ${
                          dish.isAvailable
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-amber-50 text-amber-800 border border-amber-200'
                        }`}
                      >
                        {dish.isAvailable ? 'Available' : 'Sold Out'}
                      </button>
                      <InlineConfirmDelete label={`Delete ${dish.name}`} onConfirm={() => deleteDish(dish.id)} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'suppliers' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <form onSubmit={addSupplier} className="vg-card rounded-3xl p-5 space-y-3">
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#076846]" /> Add Halal Supplier
                </h2>
                <input required value={supName} onChange={(e) => setSupName(e.target.value)} className="vg-input text-xs" placeholder="Supplier name" />
                <input required value={supCat} onChange={(e) => setSupCat(e.target.value)} className="vg-input text-xs" placeholder="Ingredient category" />
                <input value={supCert} onChange={(e) => setSupCert(e.target.value)} className="vg-input text-xs" placeholder="NCMF / Halal Cert No. (optional)" />
                <input value={supLoc} onChange={(e) => setSupLoc(e.target.value)} className="vg-input text-xs" placeholder="Location" />
                <button type="submit" disabled={!canMutate} className="w-full min-h-[48px] rounded-2xl vg-btn-primary text-xs cursor-pointer">
                  Save Traceability Record
                </button>
              </form>

              <div className="lg:col-span-2 space-y-2.5">
                {activePoi.suppliers.map((sup) => (
                  <div key={sup.id} className="vg-card rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-extrabold text-[#076846]">{sup.ingredientCategory}</p>
                      <p className="text-sm font-extrabold">{sup.supplierName}</p>
                      <p className="text-xs text-[var(--vg-ink-muted)]">
                        {[sup.halalCertNumber, sup.location].filter(Boolean).join(' · ')}
                      </p>
                    </div>
                    <InlineConfirmDelete label={`Remove ${sup.supplierName}`} onConfirm={() => deleteSupplier(sup.id)} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'photos' && (
            <div className="space-y-4">
              <form onSubmit={uploadGalleryPhoto} className="vg-card rounded-3xl p-5 flex flex-col sm:flex-row gap-3 items-end">
                <div className="flex-1 w-full">
                  <label className="block text-xs font-bold mb-1">Photo Caption</label>
                  <input value={photoTitle} onChange={(e) => setPhotoTitle(e.target.value)} className="vg-input text-xs" placeholder="e.g. Dining Hall & Wudu Area" />
                </div>
                <div className="flex-1 w-full">
                  <label className="block text-xs font-bold mb-1">Image (JPG/PNG/WebP)</label>
                  <input
                    type="file"
                    required
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                    className="block w-full text-xs file:mr-2 file:rounded-xl file:border file:border-[var(--vg-border-strong)] file:bg-[var(--vg-surface)] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[var(--vg-ink)] cursor-pointer"
                  />
                </div>
                <ProgressButton type="submit" disabled={!canMutate || !photoFile} progress={photoProgress} className="px-5 vg-btn-primary text-xs shrink-0">
                  <Camera className="w-4 h-4" /> Upload
                </ProgressButton>
              </form>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
                {activePoi.photos.map((photo) => (
                  <div key={photo.id} className="vg-card rounded-2xl overflow-hidden">
                    <div className="aspect-[4/3] bg-slate-900">
                      <img src={resolveAssetUrl(photo.url)} alt={photo.title} className="w-full h-full object-cover" />
                    </div>
                    <div className="p-2.5 flex items-center justify-between gap-2 text-xs">
                      <span className="font-bold truncate">{photo.title}</span>
                      <div className="flex items-center gap-1 shrink-0">
                        {photo.isCover ? (
                          <span className="text-[10px] font-extrabold text-[#076846]">Cover</span>
                        ) : (
                          <button
                            type="button"
                            disabled={!canMutate}
                            onClick={async () => {
                              await apiFetch(`/merchant/pois/${activePoi.id}/photos/${photo.id}/cover`, { method: 'PATCH' });
                              setPois((prev) =>
                                prev.map((p) =>
                                  p.id === activePoi.id
                                    ? { ...p, photos: p.photos.map((ph) => ({ ...ph, isCover: ph.id === photo.id })) }
                                    : p
                                )
                              );
                              pushToast({ message: 'Cover photo updated.', tone: 'success' });
                            }}
                            className="text-[10px] font-extrabold text-[#BE123C] underline cursor-pointer px-1"
                          >
                            Set Cover
                          </button>
                        )}
                        <InlineConfirmDelete
                          label={`Delete photo ${photo.title}`}
                          onConfirm={async () => {
                            await apiFetch(`/merchant/pois/${activePoi.id}/photos/${photo.id}`, { method: 'DELETE' });
                            setPois((prev) =>
                              prev.map((p) =>
                                p.id === activePoi.id ? { ...p, photos: p.photos.filter((ph) => ph.id !== photo.id) } : p
                              )
                            );
                          }}
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'certs' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
              <form onSubmit={submitCert} className="vg-card rounded-3xl p-5 space-y-3">
                <h2 className="text-base font-extrabold flex items-center gap-2">
                  <FileBadge className="w-4 h-4 text-[#BE123C]" /> Submit Halal Certificate
                </h2>
                <input required value={certBody} onChange={(e) => setCertBody(e.target.value)} className="vg-input text-xs" placeholder="Certifying Body (NCMF, IDCP, HDIP)" />
                <input required value={certNumber} onChange={(e) => setCertNumber(e.target.value)} className="vg-input text-xs" placeholder="Certificate Number" />
                <input type="date" value={certValid} onChange={(e) => setCertValid(e.target.value)} className="vg-input text-xs" />
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => setCertFile(e.target.files?.[0] ?? null)}
                  className="block w-full text-xs file:mr-2 file:rounded-xl file:border file:border-[var(--vg-border-strong)] file:bg-[var(--vg-surface)] file:px-3 file:py-2 file:text-xs file:font-bold file:text-[var(--vg-ink)] cursor-pointer"
                />
                <ProgressButton type="submit" disabled={!canMutate} progress={certProgress} className="w-full vg-btn-primary text-xs">
                  Submit for Admin Audit
                </ProgressButton>
              </form>

              <div className="lg:col-span-2 space-y-2.5">
                {activePoi.certificates.map((c) => (
                  <div key={c.id} className="vg-card rounded-2xl p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-extrabold">{c.certBody}</p>
                      <p className="text-xs font-mono text-[var(--vg-ink-muted)]">{c.certNumber}</p>
                    </div>
                    <span className="inline-flex items-center gap-1 rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-3 py-1 text-xs font-extrabold uppercase">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#076846]" /> {c.status.replace('_', ' ')}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
