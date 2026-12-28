'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AlertTriangle,
  Award,
  Building2,
  CheckCircle2,
  ClipboardList,
  Copy,
  Download,
  FileBadge,
  MessageSquare,
  Plus,
  Settings,
  ShieldCheck,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react';
import { PROVINCES } from '@vintago/shared';
import { API_BASE, ApiError, apiFetch, getToken, resolveAssetUrl } from '@/lib/api';
import { uploadImage } from '@/lib/upload';
import { canAccessPortal, isMutationAllowedOffline } from '@/lib/workflowHelpers';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { InlineConfirmDelete } from '@/components/ui/InlineConfirmDelete';
import { ProgressButton } from '@/components/ui/ProgressButton';
import { useToast } from '@/components/ui/ToastProvider';
import { usePreferences } from '@/components/layout/PreferencesContext';

type AdminTab =
  | 'overview'
  | 'pois'
  | 'msme'
  | 'bookings'
  | 'certs'
  | 'packages'
  | 'reviews'
  | 'users'
  | 'settings'
  | 'audit';

interface AdminOverview {
  totalPois: number;
  ra9593CompliantPois: number;
  promotedPois: number;
  pendingMsmeApps: number;
  pendingPaymentProofs: number;
  totalBookings: number;
  verifiedRevenuePhp: number;
  activeGuides: number;
  pendingCerts: number;
}

interface AdminPoi {
  id: string;
  customId: string;
  name: string;
  category: string;
  tier: string;
  region: string;
  province: string;
  address: string;
  ra9593Compliant: boolean;
  isPromoted: boolean;
  promotionTier: string;
  accreditationNumber?: string | null;
  mayorsPermitNumber?: string | null;
}

interface AdminMsmeApp {
  id: string;
  applicationNumber: string;
  businessName: string;
  ownerName: string;
  contactPhone: string;
  email?: string | null;
  province: string;
  targetTier: string;
  status: string;
  kitchenPracticesDescription: string;
  createdPoi?: { customId: string; name: string } | null;
}

interface AdminBooking {
  id: string;
  bookingReference: string;
  userName: string;
  userEmail: string;
  paxCount: number;
  travelDate: string;
  paymentChannel: string;
  paymentStatus: string;
  paymentReference?: string | null;
  proofOfPaymentUrl?: string | null;
  totalAmountPaid: number;
  status: string;
  voucherCode?: string | null;
  package: { title: string; codeLabel: string };
  assignedGuide?: { id: string; name: string } | null;
}

interface AdminCert {
  id: string;
  certBody: string;
  certNumber: string;
  status: string;
  validUntil?: string | null;
  documentUrl?: string | null;
  poi: { customId: string; name: string; province: string };
}

interface AdminPackage {
  id: string;
  packageCode: string;
  codeLabel: string;
  title: string;
  pricePhp: number;
  duration: string;
  isActive: boolean;
}

interface AdminReview {
  id: string;
  authorName: string;
  rating: number;
  comment: string;
  moderationStatus: string;
  poi: { customId: string; name: string };
}

interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: 'tourist' | 'merchant' | 'guide' | 'admin';
  isActive: boolean;
}

interface AdminGuide {
  id: string;
  name: string;
  accreditationNumber: string;
  languages: string[];
  status: string;
}

interface AdminSettings {
  qrPhImageKey: string | null;
  gcashAccountName: string;
  gcashNumber: string;
  mayaAccountName: string;
  mayaNumber: string;
  landbankAccountName: string;
  landbankAccountNumber: string;
  landbankInstructions: string;
  tourismDeskHotline: string;
}

interface AdminAuditLog {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  createdAt: string;
  actor?: { email: string; fullName: string; role: string };
}

export default function AdminConsolePage() {
  const { user, authReady, isOnline } = usePreferences();
  const { pushToast } = useToast();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [pois, setPois] = useState<AdminPoi[]>([]);
  const [msmeApps, setMsmeApps] = useState<AdminMsmeApp[]>([]);
  const [bookings, setBookings] = useState<AdminBooking[]>([]);
  const [certs, setCerts] = useState<AdminCert[]>([]);
  const [packages, setPackages] = useState<AdminPackage[]>([]);
  const [reviews, setReviews] = useState<AdminReview[]>([]);
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [guides, setGuides] = useState<AdminGuide[]>([]);
  const [settings, setSettings] = useState<AdminSettings | null>(null);
  const [auditLogs, setAuditLogs] = useState<AdminAuditLog[]>([]);

  // RA 9593 Promotion Editor state
  const [promoPoi, setPromoPoi] = useState<AdminPoi | null>(null);
  const [promoAcc, setPromoAcc] = useState('');
  const [promoMayor, setPromoMayor] = useState('');
  const [promoTier, setPromoTier] = useState<'organic' | 'featured' | 'sponsored'>('featured');
  const [promoIsPromoted, setPromoIsPromoted] = useState(true);
  const [ra9593Error, setRa9593Error] = useState<string | null>(null);

  // Issued MSME Claim Tokens map (one-time display upon approval)
  const [issuedTokens, setIssuedTokens] = useState<Record<string, string>>({});

  // Quick New POI form
  const [newPoiName, setNewPoiName] = useState('');
  const [newPoiProv, setNewPoiProv] = useState('Zamboanga City');
  const [newPoiCat, setNewPoiCat] = useState<'dining' | 'worship' | 'church' | 'cultural' | 'market' | 'lodging'>('dining');
  const [newPoiTier, setNewPoiTier] = useState<'tier1' | 'tier2' | 'tier3' | 'tier4'>('tier2');
  const [newPoiAddr, setNewPoiAddr] = useState('');

  // New User & Guide forms
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserPass, setNewUserPass] = useState('');
  const [newUserRole, setNewUserRole] = useState<'merchant' | 'guide' | 'admin' | 'tourist'>('guide');
  const [newGuideName, setNewGuideName] = useState('');
  const [newGuideAcc, setNewGuideAcc] = useState('');
  const [newGuidePhone, setNewGuidePhone] = useState('');

  // QR Ph upload state
  const [qrFile, setQrFile] = useState<File | null>(null);
  const [qrProgress, setQrProgress] = useState<number | null>(null);

  const allowed = canAccessPortal('/admin', user?.role);
  const canMutate = isMutationAllowedOffline(isOnline, 'admin_approve');

  const refreshAll = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    try {
      const [ov, p, m, b, c, pkg, rev, u, g, s, log] = await Promise.all([
        apiFetch<{ data: AdminOverview }>('/admin/overview'),
        apiFetch<{ data: AdminPoi[] }>('/admin/pois'),
        apiFetch<{ data: AdminMsmeApp[] }>('/admin/msme/applications'),
        apiFetch<{ data: AdminBooking[] }>('/admin/bookings'),
        apiFetch<{ data: AdminCert[] }>('/admin/certificates'),
        apiFetch<{ data: AdminPackage[] }>('/packages'),
        apiFetch<{ data: AdminReview[] }>('/admin/reviews'),
        apiFetch<{ data: AdminUser[] }>('/admin/users'),
        apiFetch<{ data: AdminGuide[] }>('/tour-guides'),
        apiFetch<{ data: AdminSettings }>('/admin/settings'),
        apiFetch<{ data: AdminAuditLog[] }>('/admin/audit-logs'),
      ]);
      setOverview(ov.data);
      setPois(p.data);
      setMsmeApps(m.data);
      setBookings(b.data);
      setCerts(c.data);
      setPackages(pkg.data);
      setReviews(rev.data);
      setUsers(u.data);
      setGuides(g.data);
      setSettings(s.data);
      setAuditLogs(log.data);
    } catch {
      pushToast({ message: 'Failed to load some admin governance datasets.', tone: 'error' });
    } finally {
      setLoading(false);
    }
  }, [allowed, pushToast]);

  useEffect(() => {
    if (authReady) void refreshAll();
  }, [authReady, refreshAll]);

  const tierChartData = useMemo(() => {
    const counts: Record<string, number> = { tier1: 0, tier2: 0, tier3: 0, tier4: 0 };
    for (const p of pois) {
      if (p.tier in counts) counts[p.tier] += 1;
    }
    return [
      { tier: 'Tier 1 Certified', count: counts.tier1 },
      { tier: 'Tier 2 Muslim-Owned', count: counts.tier2 },
      { tier: 'Tier 3 Options', count: counts.tier3 },
      { tier: 'Tier 4 Heritage', count: counts.tier4 },
    ];
  }, [pois]);

  if (!authReady || loading) {
    return (
      <div className="max-w-7xl mx-auto px-4 py-8 space-y-4">
        <div className="h-14 w-1/3 rounded-2xl vg-skeleton" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((k) => (
            <div key={k} className="h-28 rounded-3xl vg-skeleton" />
          ))}
        </div>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-[#BF1F46] mx-auto" />
        <h1 className="text-2xl font-extrabold">City Tourism &amp; NCMF Admin Only</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          Sign in with an authorized LGU / DOT-IX / NCMF Administrator account to access RA 9593 governance tools.
        </p>
        <Link href="/login?next=/admin" className="min-h-[48px] px-5 rounded-2xl bg-[#BF1F46] text-white font-extrabold text-sm inline-flex items-center">
          Admin Sign In
        </Link>
      </div>
    );
  }

  const downloadExport = async (format: 'csv' | 'json') => {
    const token = getToken();
    const res = await fetch(`${API_BASE}/admin/export/registry?format=${format}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
    if (!res.ok) {
      pushToast({ message: 'Registry export failed.', tone: 'error' });
      return;
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `vintago-regional-registry.${format}`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast({ message: `Exported ${format.toUpperCase()} regional registry.`, tone: 'success' });
  };

  const openPromoEditor = (poi: AdminPoi) => {
    setPromoPoi(poi);
    setPromoAcc(poi.accreditationNumber ?? '');
    setPromoMayor(poi.mayorsPermitNumber ?? '');
    setPromoIsPromoted(true);
    setPromoTier(poi.promotionTier === 'sponsored' ? 'sponsored' : 'featured');
    setRa9593Error(null);
  };

  const submitPromotion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!promoPoi || !canMutate) return;
    setRa9593Error(null);
    try {
      await apiFetch(`/admin/pois/${promoPoi.id}/promotion`, {
        method: 'PUT',
        body: JSON.stringify({
          isPromoted: promoIsPromoted,
          promotionTier: promoIsPromoted ? promoTier : 'organic',
          accreditationNumber: promoAcc.trim() || null,
          mayorsPermitNumber: promoMayor.trim() || null,
        }),
      });
      pushToast({ message: `RA 9593 compliance & promotion updated for ${promoPoi.name}.`, tone: 'success' });
      setPromoPoi(null);
      await refreshAll();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'RA_9593_COMPLIANCE_ERROR') {
        setRa9593Error(err.message);
      } else {
        pushToast({ message: err instanceof Error ? err.message : 'Promotion update failed.', tone: 'error' });
      }
    }
  };

  const PROVINCE_CENTERS: Record<string, { lat: number; lng: number }> = {
    'Zamboanga City': { lat: 6.9147, lng: 122.06 },
    'Zamboanga del Norte': { lat: 8.5833, lng: 123.34 },
    'Zamboanga del Sur': { lat: 7.825, lng: 123.437 },
    'Zamboanga Sibugay': { lat: 7.7844, lng: 122.5847 },
    Basilan: { lat: 6.7042, lng: 121.9715 },
    Sulu: { lat: 6.0545, lng: 121.002 },
    'Tawi-Tawi': { lat: 5.031, lng: 119.7735 },
  };

  const handleCreatePoi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canMutate) return;
    const center = PROVINCE_CENTERS[newPoiProv] ?? PROVINCE_CENTERS['Zamboanga City'];
    try {
      await apiFetch('/admin/pois', {
        method: 'POST',
        body: JSON.stringify({
          name: newPoiName.trim(),
          category: newPoiCat,
          tier: newPoiTier,
          region: ['Basilan', 'Sulu', 'Tawi-Tawi'].includes(newPoiProv) ? 'BARMM' : 'Region IX',
          province: newPoiProv,
          cityMunicipality: newPoiProv,
          latitude: center.lat,
          longitude: center.lng,
          address: newPoiAddr.trim(),
        }),
      });
      setNewPoiName('');
      setNewPoiAddr('');
      pushToast({ message: 'Destination created in registry.', tone: 'success' });
      await refreshAll();
    } catch (err) {
      pushToast({ message: err instanceof Error ? err.message : 'Failed to create POI.', tone: 'error' });
    }
  };

  const decideMsme = async (appId: string, status: 'approved' | 'rejected') => {
    if (!canMutate) return;
    try {
      const res = await apiFetch<{
        success: boolean;
        data: { application: AdminMsmeApp; claimToken: string | null };
      }>(`/admin/msme/applications/${appId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      if (res.data?.claimToken) {
        setIssuedTokens((prev) => ({ ...prev, [appId]: res.data.claimToken! }));
      }
      pushToast({
        message:
          status === 'approved'
            ? 'MSME approved! Live POI & Halal certificate published.'
            : 'MSME application rejected.',
        tone: status === 'approved' ? 'success' : 'default',
      });
      await refreshAll();
    } catch {
      pushToast({ message: 'Failed to update MSME status.', tone: 'error' });
    }
  };

  const verifyPayment = async (bookingId: string, decision: 'approve' | 'reject') => {
    if (!canMutate) return;
    try {
      await apiFetch(`/admin/bookings/${bookingId}/verify-payment`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      pushToast({
        message: decision === 'approve' ? 'Payment verified & HMAC QR Voucher issued!' : 'Payment proof returned.',
        tone: decision === 'approve' ? 'success' : 'default',
      });
      await refreshAll();
    } catch {
      pushToast({ message: 'Unable to update booking verification.', tone: 'error' });
    }
  };

  const openPrivateProof = async (url: string) => {
    const token = getToken();
    const resolved = resolveAssetUrl(url);
    const res = await fetch(resolved, { headers: token ? { Authorization: `Bearer ${token}` } : {} });
    if (!res.ok) {
      pushToast({ message: 'Could not open receipt proof image.', tone: 'error' });
      return;
    }
    const blob = await res.blob();
    const objUrl = URL.createObjectURL(blob);
    window.open(objUrl, '_blank', 'noopener,noreferrer');
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings || !canMutate) return;
    try {
      let qrPhImageKey = settings.qrPhImageKey;
      if (qrFile) {
        const up = await uploadImage(qrFile, 'settings', { onProgress: setQrProgress });
        qrPhImageKey = up.key;
      }
      const res = await apiFetch<{ data: AdminSettings }>('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({ ...settings, qrPhImageKey }),
      });
      setSettings(res.data);
      setQrFile(null);
      pushToast({ message: 'Treasury payment channels updated live.', tone: 'success' });
    } catch {
      pushToast({ message: 'Failed to save Treasury settings.', tone: 'error' });
    } finally {
      setQrProgress(null);
    }
  };

  const TABS: Array<{ id: AdminTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'pois', label: `POIs & RA 9593 (${pois.length})`, icon: Award },
    { id: 'msme', label: `MSME Queue (${overview?.pendingMsmeApps ?? 0})`, icon: Building2 },
    { id: 'bookings', label: `Bookings (${overview?.pendingPaymentProofs ?? 0} pending)`, icon: Ticket },
    { id: 'certs', label: `Certs (${certs.length})`, icon: FileBadge },
    { id: 'packages', label: 'Packages', icon: Ticket },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare },
    { id: 'users', label: 'Users & Guides', icon: Users },
    { id: 'settings', label: 'Treasury', icon: Settings },
    { id: 'audit', label: 'Audit Log', icon: ClipboardList },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 vg-reveal">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#BF1F46] dark:text-[#FECB00]">
            <ShieldCheck className="w-4 h-4" /> Zamboanga City LGU · DOT Region IX · NCMF
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-0.5">Tourism Governance Command Center</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void downloadExport('csv')}
            className="min-h-[44px] px-4 rounded-2xl bg-[#433458] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#FECB00]" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => void downloadExport('json')}
            className="min-h-[44px] px-4 rounded-2xl border border-[var(--vg-border-strong)] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export JSON
          </button>
        </div>
      </header>

      {/* Scrollable Tab Bar */}
      <nav aria-label="Admin Governance Sections" className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        {TABS.map((tItem) => {
          const Icon = tItem.icon;
          const active = tab === tItem.id;
          return (
            <button
              key={tItem.id}
              type="button"
              onClick={() => setTab(tItem.id)}
              className={`shrink-0 min-h-[44px] px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer ${
                active
                  ? 'bg-[#BF1F46] text-white shadow-sm'
                  : 'bg-[var(--vg-surface)] border border-[var(--vg-border-strong)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tItem.label}</span>
            </button>
          );
        })}
      </nav>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && overview && (
        <div className="space-y-6">
          <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: 'Verified Regional POIs', value: overview.totalPois, pill: `${overview.ra9593CompliantPois} RA 9593` },
              { label: 'Verified Tour Revenue', value: `₱${overview.verifiedRevenuePhp.toLocaleString()}`, pill: `${overview.totalBookings} bookings` },
              { label: 'Pending Payment Proofs', value: overview.pendingPaymentProofs, pill: 'Treasury Queue' },
              { label: 'Pending MSME Declarations', value: overview.pendingMsmeApps, pill: `${overview.activeGuides} DOT-IX Guides` },
            ].map((kpi) => (
              <div key={kpi.label} className="vg-card rounded-3xl p-5 space-y-2">
                <p className="text-xs font-bold text-[var(--vg-ink-muted)]">{kpi.label}</p>
                <p className="text-2xl sm:text-3xl font-extrabold text-[#433458] dark:text-[#FFF0F8]">{kpi.value}</p>
                <span className="inline-block rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[11px] font-extrabold">
                  {kpi.pill}
                </span>
              </div>
            ))}
          </section>

          <section className="vg-card rounded-3xl p-6 space-y-4">
            <h2 className="text-base font-extrabold">Regional Registry by Halal Assurance Tier</h2>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={tierChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(67,52,88,0.12)" />
                  <XAxis dataKey="tier" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="count" fill="#BF1F46" radius={[10, 10, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: POIs & RA 9593 PROMOTION GATE */}
      {tab === 'pois' && (
        <div className="space-y-5">
          {promoPoi && (
            <form onSubmit={submitPromotion} className="vg-card rounded-3xl p-5 border-2 border-[#BF1F46] space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-base font-extrabold">RA 9593 Statutory Promotion Gate — {promoPoi.name}</h2>
                <button type="button" onClick={() => setPromoPoi(null)} className="text-xs font-bold underline cursor-pointer">
                  Close
                </button>
              </div>
              <p className="text-xs text-[var(--vg-ink-muted)]">
                Republic Act No. 9593 requires a valid DOT Accreditation Number or LGU Mayor&apos;s Business Permit before enabling featured or sponsored placement.
              </p>

              {ra9593Error && (
                <div role="alert" className="rounded-2xl bg-rose-100 border border-rose-300 text-rose-900 p-3.5 text-xs font-bold flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{ra9593Error}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input value={promoAcc} onChange={(e) => setPromoAcc(e.target.value)} className="vg-input text-xs" placeholder="DOT Accreditation No. (e.g. DOT-IX-2026-088)" />
                <input value={promoMayor} onChange={(e) => setPromoMayor(e.target.value)} className="vg-input text-xs" placeholder="LGU Mayor's Permit No." />
                <select value={promoTier} onChange={(e) => setPromoTier(e.target.value as 'organic' | 'featured' | 'sponsored')} className="vg-input text-xs font-bold">
                  <option value="featured">Featured Tier</option>
                  <option value="sponsored">Sponsored Spotlight</option>
                  <option value="organic">Organic (No Promotion)</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="inline-flex items-center gap-2 text-xs font-extrabold cursor-pointer">
                  <input type="checkbox" checked={promoIsPromoted} onChange={(e) => setPromoIsPromoted(e.target.checked)} className="accent-[#BF1F46]" />
                  Enable Official Marketing Promotion
                </label>
                <button type="submit" disabled={!canMutate} className="min-h-[44px] px-5 rounded-xl bg-[#BF1F46] text-white text-xs font-extrabold cursor-pointer">
                  Validate &amp; Save Promotion
                </button>
              </div>
            </form>
          )}

          {/* Quick Add POI */}
          <form onSubmit={handleCreatePoi} className="vg-card rounded-3xl p-5 grid grid-cols-1 sm:grid-cols-6 gap-2.5 items-end">
            <input required value={newPoiName} onChange={(e) => setNewPoiName(e.target.value)} placeholder="New POI Name" className="vg-input text-xs sm:col-span-2" />
            <select value={newPoiProv} onChange={(e) => setNewPoiProv(e.target.value)} className="vg-input text-xs">
              {PROVINCES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
            <select value={newPoiCat} onChange={(e) => setNewPoiCat(e.target.value as typeof newPoiCat)} className="vg-input text-xs">
              <option value="dining">Dining</option>
              <option value="worship">Mosque</option>
              <option value="church">Church/Shrine</option>
              <option value="cultural">Cultural</option>
              <option value="market">Market</option>
              <option value="lodging">Lodging</option>
            </select>
            <select value={newPoiTier} onChange={(e) => setNewPoiTier(e.target.value as typeof newPoiTier)} className="vg-input text-xs">
              <option value="tier1">Tier 1</option>
              <option value="tier2">Tier 2</option>
              <option value="tier3">Tier 3</option>
              <option value="tier4">Tier 4</option>
            </select>
            <input required value={newPoiAddr} onChange={(e) => setNewPoiAddr(e.target.value)} placeholder="Street Address" className="vg-input text-xs sm:col-span-4" />
            <button type="submit" disabled={!canMutate} className="min-h-[44px] px-4 rounded-xl bg-[#433458] text-white text-xs font-extrabold sm:col-span-2 inline-flex items-center justify-center gap-1.5 cursor-pointer">
              <Plus className="w-4 h-4 text-[#FECB00]" /> Add Verified POI
            </button>
          </form>

          <div className="space-y-2.5">
            {pois.map((poi) => (
              <div key={poi.id} className="vg-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-extrabold">{poi.name}</h3>
                    <HalalBadge tier={poi.tier} compact />
                    {poi.isPromoted && (
                      <span className="rounded-full bg-[#FECB00] text-[#433458] px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                        ★ {poi.promotionTier}
                      </span>
                    )}
                    {poi.ra9593Compliant && (
                      <span className="rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-0.5 text-[10px] font-extrabold">
                        RA 9593 Compliant
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-[var(--vg-ink-muted)]">
                    {poi.province} · {poi.accreditationNumber || poi.mayorsPermitNumber || 'No DOT/Mayor Permit on file'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openPromoEditor(poi)}
                    className="min-h-[44px] px-3.5 rounded-xl bg-[#433458] text-white text-xs font-extrabold cursor-pointer"
                  >
                    RA 9593 / Promote
                  </button>
                  <InlineConfirmDelete
                    label={`Delete ${poi.name}`}
                    onConfirm={async () => {
                      await apiFetch(`/admin/pois/${poi.id}`, { method: 'DELETE' });
                      await refreshAll();
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: MSME APPROVAL QUEUE */}
      {tab === 'msme' && (
        <div className="space-y-3">
          {msmeApps.map((app) => {
            const claimTok = issuedTokens[app.id];
            return (
              <article key={app.id} className="vg-card rounded-3xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-mono font-extrabold text-[#BF1F46]">{app.applicationNumber}</span>
                    <h3 className="text-base font-extrabold">{app.businessName}</h3>
                    <p className="text-xs text-[var(--vg-ink-muted)]">
                      Owner: {app.ownerName} · {app.contactPhone} · {app.province} · Target {app.targetTier.toUpperCase()}
                    </p>
                    <p className="text-xs mt-1.5">{app.kitchenPracticesDescription}</p>
                  </div>
                  <span className="rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-3 py-1 text-xs font-extrabold uppercase">
                    {app.status}
                  </span>
                </div>

                {claimTok && (
                  <div className="rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 p-3.5 space-y-1.5 text-xs">
                    <p className="font-extrabold text-emerald-800 dark:text-emerald-200">
                      One-Time Guest MSME Claim Token Generated (share securely with owner):
                    </p>
                    <div className="flex items-center gap-2">
                      <code className="flex-1 rounded-lg bg-white/80 dark:bg-black/30 px-2.5 py-1.5 font-mono text-[11px] break-all">
                        {claimTok}
                      </code>
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard?.writeText(claimTok);
                          pushToast({ message: 'Claim token copied.' });
                        }}
                        aria-label="Copy claim token"
                        className="min-h-[40px] px-3 rounded-xl bg-[#0B875B] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copy
                      </button>
                    </div>
                  </div>
                )}

                {app.status === 'pending' && (
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={!canMutate}
                      onClick={() => void decideMsme(app.id, 'approved')}
                      className="min-h-[44px] px-4 rounded-xl bg-[#0B875B] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <CheckCircle2 className="w-4 h-4" /> Approve &amp; Auto-Publish POI
                    </button>
                    <button
                      type="button"
                      disabled={!canMutate}
                      onClick={() => void decideMsme(app.id, 'rejected')}
                      className="min-h-[44px] px-4 rounded-xl bg-rose-600 text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <XCircle className="w-4 h-4" /> Reject
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* TAB 4: BOOKINGS & PAYMENT VERIFICATION */}
      {tab === 'bookings' && (
        <div className="space-y-3">
          {bookings.map((b) => (
            <article key={b.id} className="vg-card rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-mono font-extrabold text-[#BF1F46]">{b.bookingReference}</span>
                  <span className="rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                    {b.paymentStatus.replace(/_/g, ' ')}
                  </span>
                  <span className="rounded-full bg-[#433458] text-[#FECB00] px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                    {b.paymentChannel}
                  </span>
                </div>
                <h3 className="text-sm font-extrabold">
                  {b.userName} ({b.paxCount} pax) — {b.package.title}
                </h3>
                <p className="text-xs text-[var(--vg-ink-muted)]">
                  Total: <strong>₱{b.totalAmountPaid.toLocaleString()}</strong> · Date: {new Date(b.travelDate).toLocaleDateString()}
                  {b.paymentReference ? ` · Ref: ${b.paymentReference}` : ''}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {b.proofOfPaymentUrl && (
                  <button
                    type="button"
                    onClick={() => void openPrivateProof(b.proofOfPaymentUrl!)}
                    className="min-h-[44px] px-3.5 rounded-xl border border-[var(--vg-border-strong)] text-xs font-extrabold cursor-pointer"
                  >
                    View Receipt
                  </button>
                )}
                {b.paymentStatus !== 'paid' && (
                  <>
                    <button
                      type="button"
                      disabled={!canMutate}
                      onClick={() => void verifyPayment(b.id, 'approve')}
                      className="min-h-[44px] px-4 rounded-xl bg-[#0B875B] text-white text-xs font-extrabold cursor-pointer"
                    >
                      Verify &amp; Issue QR
                    </button>
                    <button
                      type="button"
                      disabled={!canMutate}
                      onClick={() => void verifyPayment(b.id, 'reject')}
                      className="min-h-[44px] px-3.5 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                    >
                      Return Proof
                    </button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      {/* TAB 5: CERTIFICATES */}
      {tab === 'certs' && (
        <div className="space-y-3">
          {certs.map((c) => (
            <div key={c.id} className="vg-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-extrabold">{c.poi.name} ({c.poi.province})</p>
                <p className="text-xs text-[var(--vg-ink-muted)]">{c.certBody} · #{c.certNumber} · Status: <strong>{c.status}</strong></p>
              </div>
              <div className="flex flex-wrap gap-2">
                {c.documentUrl && (
                  <button
                    type="button"
                    onClick={() => void openPrivateProof(c.documentUrl!)}
                    className="min-h-[40px] px-3 rounded-xl border border-[var(--vg-border-strong)] text-xs font-extrabold cursor-pointer"
                  >
                    View Document
                  </button>
                )}
                <button
                  type="button"
                  disabled={!canMutate}
                  onClick={async () => {
                    await apiFetch(`/admin/certificates/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'approved' }) });
                    pushToast({ message: 'Certificate approved.', tone: 'success' });
                    await refreshAll();
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-[#0B875B] text-white text-xs font-extrabold cursor-pointer"
                >
                  Approve
                </button>
                <button
                  type="button"
                  disabled={!canMutate}
                  onClick={async () => {
                    await apiFetch(`/admin/certificates/${c.id}`, { method: 'PATCH', body: JSON.stringify({ status: 'rejected' }) });
                    await refreshAll();
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
                >
                  Reject
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: PACKAGES EDITOR */}
      {tab === 'packages' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {packages.map((pkg) => (
            <form
              key={pkg.id}
              onSubmit={async (e) => {
                e.preventDefault();
                const fd = new FormData(e.currentTarget);
                await apiFetch(`/admin/packages/${pkg.id}`, {
                  method: 'PUT',
                  body: JSON.stringify({
                    title: String(fd.get('title') || pkg.title),
                    pricePhp: Number(fd.get('pricePhp') || pkg.pricePhp),
                    duration: String(fd.get('duration') || pkg.duration),
                  }),
                });
                pushToast({ message: `Updated ${pkg.codeLabel}.`, tone: 'success' });
                await refreshAll();
              }}
              className="vg-card rounded-3xl p-5 space-y-3"
            >
              <span className="text-xs font-extrabold text-[#BF1F46]">{pkg.codeLabel}</span>
              <input name="title" defaultValue={pkg.title} className="vg-input text-xs font-bold" />
              <input name="pricePhp" type="number" defaultValue={pkg.pricePhp} className="vg-input text-xs" />
              <input name="duration" defaultValue={pkg.duration} className="vg-input text-xs" />
              <button type="submit" disabled={!canMutate} className="w-full min-h-[44px] rounded-xl bg-[#433458] text-white text-xs font-extrabold cursor-pointer">
                Save Package
              </button>
            </form>
          ))}
        </div>
      )}

      {/* TAB 7: REVIEWS MODERATION */}
      {tab === 'reviews' && (
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div key={rev.id} className="vg-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-extrabold text-[#BF1F46]">{rev.poi.name} · {rev.rating}/5 ★</p>
                <p className="text-sm font-bold">{rev.authorName}</p>
                <p className="text-xs text-[var(--vg-ink-muted)]">{rev.comment}</p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={!canMutate}
                  onClick={async () => {
                    const next = rev.moderationStatus === 'published' ? 'hidden' : 'published';
                    await apiFetch(`/admin/reviews/${rev.id}`, { method: 'PATCH', body: JSON.stringify({ moderationStatus: next }) });
                    pushToast({ message: `Review marked ${next}.` });
                    await refreshAll();
                  }}
                  className="min-h-[40px] px-3.5 rounded-xl border border-[var(--vg-border-strong)] text-xs font-extrabold cursor-pointer"
                >
                  {rev.moderationStatus === 'published' ? 'Hide Review' : 'Restore Review'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 8: USERS & GUIDES */}
      {tab === 'users' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/admin/users', {
                  method: 'POST',
                  body: JSON.stringify({
                    fullName: newUserName.trim(),
                    email: newUserEmail.trim(),
                    password: newUserPass,
                    role: newUserRole,
                  }),
                });
                setNewUserName('');
                setNewUserEmail('');
                setNewUserPass('');
                pushToast({ message: 'Staff / role account provisioned.', tone: 'success' });
                await refreshAll();
              }}
              className="vg-card rounded-3xl p-5 space-y-3"
            >
              <h2 className="text-base font-extrabold">Provision Staff / Guide / Merchant Account</h2>
              <input required value={newUserName} onChange={(e) => setNewUserName(e.target.value)} className="vg-input text-xs" placeholder="Full Name" />
              <input required type="email" value={newUserEmail} onChange={(e) => setNewUserEmail(e.target.value)} className="vg-input text-xs" placeholder="Email" />
              <input required type="password" minLength={8} value={newUserPass} onChange={(e) => setNewUserPass(e.target.value)} className="vg-input text-xs" placeholder="Temporary Password (min 8 chars)" />
              <select value={newUserRole} onChange={(e) => setNewUserRole(e.target.value as typeof newUserRole)} className="vg-input text-xs font-bold">
                <option value="guide">Tour Guide</option>
                <option value="merchant">Merchant</option>
                <option value="admin">Admin</option>
                <option value="tourist">Tourist</option>
              </select>
              <button type="submit" disabled={!canMutate} className="w-full min-h-[44px] rounded-xl bg-[#BF1F46] text-white text-xs font-extrabold cursor-pointer">
                Create Account
              </button>
            </form>

            <div className="space-y-2">
              {users.map((u) => (
                <div key={u.id} className="vg-card rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-extrabold">{u.fullName} <span className="uppercase text-[#BF1F46]">({u.role})</span></p>
                    <p className="text-[var(--vg-ink-muted)]">{u.email}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className={`font-extrabold ${u.isActive ? 'text-[#0B875B]' : 'text-rose-600'}`}>
                      {u.isActive ? 'Active' : 'Disabled'}
                    </span>
                    {u.id !== user?.id && (
                      <button
                        type="button"
                        disabled={!canMutate}
                        onClick={async () => {
                          await apiFetch(`/admin/users/${u.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !u.isActive }),
                          });
                          pushToast({ message: `${u.fullName} ${u.isActive ? 'disabled' : 're-enabled'}.` });
                          await refreshAll();
                        }}
                        className="min-h-[36px] px-2.5 rounded-xl border border-[var(--vg-border-strong)] font-bold cursor-pointer"
                      >
                        {u.isActive ? 'Disable' : 'Enable'}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                await apiFetch('/admin/guides', {
                  method: 'POST',
                  body: JSON.stringify({
                    name: newGuideName.trim(),
                    accreditationNumber: newGuideAcc.trim(),
                    contactPhone: newGuidePhone.trim() || undefined,
                    languages: ['English', 'Chavacano', 'Tausug'],
                  }),
                });
                setNewGuideName('');
                setNewGuideAcc('');
                setNewGuidePhone('');
                pushToast({ message: 'DOT-IX guide added to roster.', tone: 'success' });
                await refreshAll();
              }}
              className="vg-card rounded-3xl p-5 space-y-3"
            >
              <h2 className="text-base font-extrabold">Register Accredited DOT-IX Tour Guide</h2>
              <input required value={newGuideName} onChange={(e) => setNewGuideName(e.target.value)} className="vg-input text-xs" placeholder="Guide Full Name" />
              <input required value={newGuideAcc} onChange={(e) => setNewGuideAcc(e.target.value)} className="vg-input text-xs" placeholder="DOT-IX-TG-2026-XXX" />
              <input value={newGuidePhone} onChange={(e) => setNewGuidePhone(e.target.value)} className="vg-input text-xs" placeholder="Contact Phone" />
              <button type="submit" disabled={!canMutate} className="w-full min-h-[44px] rounded-xl bg-[#433458] text-white text-xs font-extrabold cursor-pointer">
                Add Guide Profile
              </button>
            </form>

            <div className="space-y-2">
              {guides.map((g) => (
                <div key={g.id} className="vg-card rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
                  <div>
                    <p className="font-extrabold">{g.name}</p>
                    <p className="font-mono text-[#0B875B]">{g.accreditationNumber}</p>
                  </div>
                  <span className="uppercase font-extrabold text-[var(--vg-ink-muted)]">{g.status}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: TREASURY PAYMENT SETTINGS */}
      {tab === 'settings' && settings && (
        <form onSubmit={saveSettings} className="vg-card rounded-3xl p-6 space-y-4 max-w-3xl">
          <h2 className="text-lg font-extrabold">Zamboanga City Tourism Treasury Receiving Details</h2>
          <p className="text-xs text-[var(--vg-ink-muted)]">
            Changes update live on all package checkout pages (GCash, Maya, LandBank SOA, and official QR Ph image).
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold mb-1">GCash Account Name</label>
              <input value={settings.gcashAccountName} onChange={(e) => setSettings({ ...settings, gcashAccountName: e.target.value })} className="vg-input text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">GCash Mobile Number</label>
              <input value={settings.gcashNumber} onChange={(e) => setSettings({ ...settings, gcashNumber: e.target.value })} className="vg-input text-xs font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Maya Account Name</label>
              <input value={settings.mayaAccountName} onChange={(e) => setSettings({ ...settings, mayaAccountName: e.target.value })} className="vg-input text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Maya Mobile Number</label>
              <input value={settings.mayaNumber} onChange={(e) => setSettings({ ...settings, mayaNumber: e.target.value })} className="vg-input text-xs font-mono" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">LandBank Account Name</label>
              <input value={settings.landbankAccountName} onChange={(e) => setSettings({ ...settings, landbankAccountName: e.target.value })} className="vg-input text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">LandBank Account Number</label>
              <input value={settings.landbankAccountNumber} onChange={(e) => setSettings({ ...settings, landbankAccountNumber: e.target.value })} className="vg-input text-xs font-mono" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">LandBank Deposit / SOA Instructions</label>
              <textarea rows={2} value={settings.landbankInstructions} onChange={(e) => setSettings({ ...settings, landbankInstructions: e.target.value })} className="vg-input !min-h-[68px] text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Tourism Desk Hotline</label>
              <input value={settings.tourismDeskHotline} onChange={(e) => setSettings({ ...settings, tourismDeskHotline: e.target.value })} className="vg-input text-xs" />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Official QR Ph Image (Optional)</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setQrFile(e.target.files?.[0] ?? null)}
                className="block w-full text-xs file:mr-2 file:rounded-xl file:border-0 file:bg-[#433458] file:px-3 file:py-2 file:text-xs file:font-bold file:text-white cursor-pointer"
              />
            </div>
          </div>

          <ProgressButton type="submit" disabled={!canMutate} progress={qrProgress} className="px-6 bg-[#BF1F46] text-white text-xs">
            Save Treasury Settings
          </ProgressButton>
        </form>
      )}

      {/* TAB 10: AUDIT LOG */}
      {tab === 'audit' && (
        <div className="space-y-2">
          {auditLogs.map((log) => (
            <div key={log.id} className="vg-card rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <span className="font-mono font-extrabold text-[#BF1F46]">{log.action}</span>
                <span className="text-[var(--vg-ink-muted)]"> · {log.targetType} ({log.targetId})</span>
                {log.actor && <p className="text-[11px] text-[var(--vg-ink-muted)]">By {log.actor.fullName} ({log.actor.email})</p>}
              </div>
              <span className="text-[11px] text-[var(--vg-ink-muted)]">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
