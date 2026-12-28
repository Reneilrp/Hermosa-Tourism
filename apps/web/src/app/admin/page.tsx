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
  ChevronDown,
  ClipboardList,
  Copy,
  Download,
  FileBadge,
  MessageSquare,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Ticket,
  Upload,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { PROVINCES } from '@vintago/shared';
import { API_BASE, ApiError, apiFetch, getToken, resolveAssetUrl } from '@/lib/api';
import { formatAuditActionMeta, formatShortAuditRef } from '@/lib/interactiveHelpers';
import { uploadImage } from '@/lib/upload';
import { useModalBackButton } from '@/lib/useModalBackButton';
import { canAccessPortal, isMutationAllowedOffline } from '@/lib/workflowHelpers';
import { HalalBadge } from '@/components/ui/HalalBadge';
import { InlineConfirmDelete } from '@/components/ui/InlineConfirmDelete';
import { ProgressButton } from '@/components/ui/ProgressButton';
import { AuditLogRowSkeleton } from '@/components/ui/Skeleton';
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
  const [failedDatasets, setFailedDatasets] = useState<string[]>([]);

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
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  useModalBackButton(mobileNavOpen, () => setMobileNavOpen(false), 'admin-mobile-nav');

  const allowed = canAccessPortal('/admin', user?.role);
  const canMutate = isMutationAllowedOffline(isOnline, 'admin_approve');

  const refreshAll = useCallback(async () => {
    if (!allowed) {
      setLoading(false);
      return;
    }
    const entries = [
      { key: 'Overview', req: apiFetch<{ data: AdminOverview }>('/admin/overview') },
      { key: 'POIs', req: apiFetch<{ data: AdminPoi[] }>('/admin/pois') },
      { key: 'MSME Queue', req: apiFetch<{ data: AdminMsmeApp[] }>('/admin/msme/applications') },
      { key: 'Bookings', req: apiFetch<{ data: AdminBooking[] }>('/admin/bookings') },
      { key: 'Certificates', req: apiFetch<{ data: AdminCert[] }>('/admin/certificates') },
      { key: 'Packages', req: apiFetch<{ data: AdminPackage[] }>('/packages') },
      { key: 'Reviews', req: apiFetch<{ data: AdminReview[] }>('/admin/reviews') },
      { key: 'Users', req: apiFetch<{ data: AdminUser[] }>('/admin/users') },
      { key: 'Tour Guides', req: apiFetch<{ data: AdminGuide[] }>('/tour-guides') },
      { key: 'Treasury', req: apiFetch<{ data: AdminSettings }>('/admin/settings') },
      { key: 'Audit Log', req: apiFetch<{ data: AdminAuditLog[] }>('/admin/audit-logs') },
    ] as const;

    const results = await Promise.allSettled(entries.map((e) => e.req));
    const failed: string[] = [];

    if (results[0].status === 'fulfilled') setOverview((results[0].value as { data: AdminOverview }).data);
    else failed.push(entries[0].key);
    if (results[1].status === 'fulfilled') setPois((results[1].value as { data: AdminPoi[] }).data);
    else failed.push(entries[1].key);
    if (results[2].status === 'fulfilled') setMsmeApps((results[2].value as { data: AdminMsmeApp[] }).data);
    else failed.push(entries[2].key);
    if (results[3].status === 'fulfilled') setBookings((results[3].value as { data: AdminBooking[] }).data);
    else failed.push(entries[3].key);
    if (results[4].status === 'fulfilled') setCerts((results[4].value as { data: AdminCert[] }).data);
    else failed.push(entries[4].key);
    if (results[5].status === 'fulfilled') setPackages((results[5].value as { data: AdminPackage[] }).data);
    else failed.push(entries[5].key);
    if (results[6].status === 'fulfilled') setReviews((results[6].value as { data: AdminReview[] }).data);
    else failed.push(entries[6].key);
    if (results[7].status === 'fulfilled') setUsers((results[7].value as { data: AdminUser[] }).data);
    else failed.push(entries[7].key);
    if (results[8].status === 'fulfilled') setGuides((results[8].value as { data: AdminGuide[] }).data);
    else failed.push(entries[8].key);
    if (results[9].status === 'fulfilled') setSettings((results[9].value as { data: AdminSettings }).data);
    else failed.push(entries[9].key);
    if (results[10].status === 'fulfilled') setAuditLogs((results[10].value as { data: AdminAuditLog[] }).data);
    else failed.push(entries[10].key);

    setFailedDatasets(failed);
    if (failed.length > 0) {
      pushToast({ message: `Some governance datasets could not load (${failed.join(', ')}).`, tone: 'error' });
    }
    setLoading(false);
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
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        <div className="h-12 w-72 rounded-2xl vg-skeleton" />
        <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6">
          <div className="hidden lg:block h-96 rounded-2xl vg-skeleton" />
          <div className="space-y-4">
            <div className="grid grid-cols-2 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map((k) => (
                <div key={k} className="h-28 rounded-2xl vg-skeleton" />
              ))}
            </div>
            <div className="space-y-2">
              <AuditLogRowSkeleton />
              <AuditLogRowSkeleton />
              <AuditLogRowSkeleton />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!allowed) {
    return (
      <div className="max-w-lg mx-auto px-4 py-16 text-center space-y-4">
        <ShieldCheck className="w-10 h-10 text-[#BE123C] mx-auto" />
        <h1 className="text-2xl font-extrabold">City Tourism &amp; NCMF Admin Only</h1>
        <p className="text-sm text-[var(--vg-ink-muted)]">
          Sign in with an authorized LGU / DOT-IX / NCMF Administrator account to access RA 9593 governance tools.
        </p>
        <Link href="/login?next=/admin" className="min-h-[48px] px-5 rounded-2xl vg-btn-primary text-sm inline-flex items-center">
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

  const TABS: Array<{ id: AdminTab; label: string; count?: number; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'overview', label: 'Overview', icon: ShieldCheck },
    { id: 'pois', label: 'POIs & RA 9593', count: pois.length, icon: Award },
    { id: 'msme', label: 'MSME Queue', count: overview?.pendingMsmeApps ?? msmeApps.filter((m) => m.status === 'pending').length, icon: Building2 },
    { id: 'bookings', label: 'Bookings', count: overview?.pendingPaymentProofs ?? 0, icon: Ticket },
    { id: 'certs', label: 'Certs', count: certs.length, icon: FileBadge },
    { id: 'packages', label: 'Packages', count: packages.length, icon: Ticket },
    { id: 'reviews', label: 'Reviews', count: reviews.length, icon: MessageSquare },
    { id: 'users', label: 'Users & Guides', icon: Users },
    { id: 'settings', label: 'Treasury', icon: Settings },
    { id: 'audit', label: 'Audit Log', count: auditLogs.length, icon: ClipboardList },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6 vg-reveal">
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#BE123C] dark:text-[#FECB00]">
            <ShieldCheck className="w-4 h-4" /> Zamboanga City LGU · DOT Region IX · NCMF
          </span>
          <h1 className="text-2xl sm:text-3xl font-extrabold mt-0.5">Tourism Governance Command Center</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => void downloadExport('csv')}
            className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4 text-[#BE123C]" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => void downloadExport('json')}
            className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" /> Export JSON
          </button>
        </div>
      </header>

      {failedDatasets.length > 0 && (
        <div role="alert" className="rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-300 dark:border-amber-700 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2 font-bold text-amber-900 dark:text-amber-200">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Could not refresh: {failedDatasets.join(', ')}. Other datasets remain available.</span>
          </div>
          <button
            type="button"
            onClick={() => void refreshAll()}
            className="min-h-[38px] px-3.5 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Retry Datasets
          </button>
        </div>
      )}

      {/* Desktop 220px Persistent Left Sidebar + Mobile Single Full-Width Bottom-Sheet Trigger */}
      <div className="grid grid-cols-1 lg:grid-cols-[220px_1fr] gap-6 items-start">
        {/* Mobile Outlined Module Switcher (< lg) */}
        {(() => {
          const activeTabObj = TABS.find((tItem) => tItem.id === tab) ?? TABS[0];
          const ActiveIcon = activeTabObj.icon;
          const summaryBadge =
            tab === 'overview'
              ? `${pois.length} POIs`
              : typeof activeTabObj.count === 'number'
                ? String(activeTabObj.count)
                : null;
          return (
            <div className="lg:hidden">
              <button
                type="button"
                aria-label="Open governance sections menu"
                aria-expanded={mobileNavOpen}
                onClick={() => setMobileNavOpen(true)}
                className="w-full min-h-[48px] px-4 rounded-xl vg-btn-secondary text-xs flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2 font-extrabold">
                  <ActiveIcon className="w-4 h-4 text-[#BE123C]" />
                  <span>{activeTabObj.label}</span>
                  {summaryBadge && (
                    <span className="rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-2 py-0.5 text-[10px] font-bold text-[var(--vg-ink-muted)]">
                      {summaryBadge}
                    </span>
                  )}
                </span>
                <ChevronDown className="w-4 h-4 text-[var(--vg-ink-muted)]" />
              </button>
            </div>
          );
        })()}

        {/* Desktop Persistent 220px Left Sidebar */}
        <nav
          aria-label="Admin Governance Sections"
          className="hidden lg:flex lg:flex-col gap-1 lg:sticky lg:top-20 bg-[var(--vg-surface)] border border-[var(--vg-border)] rounded-2xl p-2"
        >
          {TABS.map((tItem) => {
            const Icon = tItem.icon;
            const active = tab === tItem.id;
            return (
              <button
                key={tItem.id}
                type="button"
                onClick={() => setTab(tItem.id)}
                className={`min-h-[42px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-between gap-2 transition-colors cursor-pointer w-full ${
                  active
                    ? 'bg-[var(--vg-accent-tint)] text-[#BE123C] dark:text-[#FECB00] border border-[#FECDD3] dark:border-[#BE123C]/40 font-extrabold'
                    : 'bg-transparent border border-transparent text-[var(--vg-ink)] hover:bg-[var(--vg-surface-tint)]'
                }`}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">{tItem.label}</span>
                </span>
                {typeof tItem.count === 'number' && (
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold tabular-nums ${
                      active
                        ? 'bg-[#BE123C] text-white'
                        : 'bg-[var(--vg-surface-tint)] text-[var(--vg-ink-muted)]'
                    }`}
                  >
                    {tItem.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Mobile Governance Modules Bottom Sheet */}
        {mobileNavOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Select Governance Section"
            className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-end justify-center lg:hidden touch-none"
            onClick={() => setMobileNavOpen(false)}
          >
            <div
              className="vg-sheet-enter w-full max-w-lg rounded-t-3xl bg-[var(--vg-surface)] border-t border-[var(--vg-border)] p-5 pt-2.5 pb-safe-bottom max-h-[82dvh] overflow-y-auto touch-pan-y overscroll-contain space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="w-9 h-1 rounded-full bg-slate-300 dark:bg-slate-600 mx-auto mb-1" />
              <div className="flex items-center justify-between">
                <h2 className="text-base font-extrabold">Governance Modules</h2>
                <button
                  type="button"
                  onClick={() => setMobileNavOpen(false)}
                  aria-label="Close governance modules"
                  className="min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="space-y-1">
                {TABS.map((tItem) => {
                  const Icon = tItem.icon;
                  const active = tab === tItem.id;
                  return (
                    <button
                      key={tItem.id}
                      type="button"
                      onClick={() => {
                        setTab(tItem.id);
                        setMobileNavOpen(false);
                      }}
                      className={`w-full min-h-[46px] px-3.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 cursor-pointer ${
                        active
                          ? 'bg-[var(--vg-accent-tint)] text-[#BE123C] dark:text-[#FECB00] border border-[#FECDD3] font-extrabold'
                          : 'bg-[var(--vg-surface-tint)]/50 text-[var(--vg-ink)]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{tItem.label}</span>
                      </span>
                      {typeof tItem.count === 'number' && (
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[10px] font-extrabold tabular-nums ${
                            active ? 'bg-[#BE123C] text-white' : 'bg-[var(--vg-surface)] border border-[var(--vg-border)] text-[var(--vg-ink-muted)]'
                          }`}
                        >
                          {tItem.count}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        <div className="min-w-0 space-y-6">
          {/* TAB 1: OVERVIEW */}
          {tab === 'overview' && overview && (
            <div className="space-y-6">
              <section className="grid grid-cols-2 xl:grid-cols-4 gap-4">
                {[
                  { label: 'Verified Regional POIs', value: overview.totalPois, pill: `${overview.ra9593CompliantPois} RA 9593` },
                  { label: 'Verified Tour Revenue', value: `₱${overview.verifiedRevenuePhp.toLocaleString()}`, pill: `${overview.totalBookings} bookings` },
                  { label: 'Pending Payment Proofs', value: overview.pendingPaymentProofs, pill: 'Treasury Queue' },
                  { label: 'Pending MSME Declarations', value: overview.pendingMsmeApps, pill: `${overview.activeGuides} DOT-IX Guides` },
                ].map((kpi) => (
                  <div key={kpi.label} className="vg-card rounded-2xl p-5 space-y-2">
                    <p className="text-xs font-bold text-[var(--vg-ink-muted)]">{kpi.label}</p>
                    <p className="text-2xl sm:text-3xl font-extrabold text-[var(--vg-ink)] tabular-nums">{kpi.value}</p>
                    <span className="inline-block rounded-full bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200 px-2.5 py-0.5 text-[11px] font-bold">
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
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="tier" tick={{ fontSize: 11, fill: '#475569' }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#475569' }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#BE123C" radius={[8, 8, 0, 0]} />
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
                <form onSubmit={submitPromotion} className="vg-card rounded-3xl p-5 border-2 border-[#BE123C] space-y-3">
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
                    <div role="alert" className="rounded-2xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 text-rose-900 dark:text-rose-200 p-3.5 text-xs font-bold flex items-start gap-2">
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
                      <input type="checkbox" checked={promoIsPromoted} onChange={(e) => setPromoIsPromoted(e.target.checked)} className="accent-[#BE123C]" />
                      Enable Official Marketing Promotion
                    </label>
                    <button type="submit" disabled={!canMutate} className="min-h-[44px] px-5 rounded-xl vg-btn-primary text-xs cursor-pointer">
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
                <button
                  type="submit"
                  disabled={!canMutate}
                  className={`min-h-[44px] px-4 rounded-xl text-xs sm:col-span-2 inline-flex items-center justify-center gap-1.5 cursor-pointer ${
                    promoPoi ? 'vg-btn-secondary' : 'vg-btn-primary'
                  }`}
                >
                  <Plus className="w-4 h-4" /> Add Verified POI
                </button>
              </form>

              <div className="space-y-2.5">
                {pois.map((poi) => (
                  <div key={poi.id} className="vg-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-extrabold">{poi.name}</h3>
                        <HalalBadge tier={poi.tier} category={poi.category} compact />
                        {poi.isPromoted && (
                          <span className="rounded-full bg-amber-100 text-amber-900 border border-amber-300 px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                            ★ {poi.promotionTier}
                          </span>
                        )}
                        {poi.ra9593Compliant && (
                          <span className="rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-extrabold">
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
                        className="min-h-[44px] px-3.5 rounded-xl vg-btn-secondary text-xs cursor-pointer"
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
              {msmeApps.length === 0 ? (
                <div className="vg-card rounded-2xl p-8 text-center text-xs text-[var(--vg-ink-muted)]">
                  No MSME Halal self-declarations submitted yet.
                </div>
              ) : msmeApps.map((app) => {
                const claimTok = issuedTokens[app.id];
                return (
                  <article key={app.id} className="vg-card rounded-3xl p-5 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <span className="text-xs font-mono font-extrabold text-[#BE123C]">{app.applicationNumber}</span>
                        <h3 className="text-base font-extrabold">{app.businessName}</h3>
                        <p className="text-xs text-[var(--vg-ink-muted)]">
                          Owner: {app.ownerName} · {app.contactPhone} · {app.province} · Target {app.targetTier.toUpperCase()}
                        </p>
                        <p className="text-xs mt-1.5">{app.kitchenPracticesDescription}</p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-3 py-1 text-xs font-extrabold uppercase">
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
                            className="min-h-[40px] px-3 rounded-xl bg-[#076846] text-white font-bold inline-flex items-center gap-1 cursor-pointer"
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
                          className="min-h-[44px] px-4 rounded-xl bg-[#076846] hover:bg-[#055237] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" /> Approve &amp; Auto-Publish POI
                        </button>
                        <button
                          type="button"
                          disabled={!canMutate}
                          onClick={() => void decideMsme(app.id, 'rejected')}
                          className="min-h-[44px] px-4 rounded-xl vg-btn-destructive text-xs inline-flex items-center gap-1.5 cursor-pointer"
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
              {bookings.length === 0 ? (
                <div className="vg-card rounded-2xl p-8 text-center text-xs text-[var(--vg-ink-muted)]">
                  No package bookings recorded yet.
                </div>
              ) : bookings.map((b) => (
                <article key={b.id} className="vg-card rounded-3xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-extrabold text-[#BE123C]">{b.bookingReference}</span>
                      <span className="rounded-full bg-[var(--vg-surface-tint)] border border-[var(--vg-border)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
                        {b.paymentStatus.replace(/_/g, ' ')}
                      </span>
                      <span className="rounded-full bg-slate-100 dark:bg-slate-800 text-[var(--vg-ink)] px-2.5 py-0.5 text-[10px] font-extrabold uppercase">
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
                        className="min-h-[44px] px-3.5 rounded-xl vg-btn-secondary text-xs cursor-pointer"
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
                          className="min-h-[44px] px-4 rounded-xl bg-[#076846] hover:bg-[#055237] text-white text-xs font-extrabold cursor-pointer"
                        >
                          Verify &amp; Issue QR
                        </button>
                        <button
                          type="button"
                          disabled={!canMutate}
                          onClick={() => void verifyPayment(b.id, 'reject')}
                          className="min-h-[44px] px-3.5 rounded-xl vg-btn-destructive text-xs cursor-pointer"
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
              {certs.length === 0 ? (
                <div className="vg-card rounded-2xl p-8 text-center text-xs text-[var(--vg-ink-muted)]">
                  No Halal certificates submitted yet.
                </div>
              ) : certs.map((c) => (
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
                        className="min-h-[40px] px-3 rounded-xl vg-btn-secondary text-xs cursor-pointer"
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
                      className="min-h-[40px] px-3 rounded-xl bg-[#076846] hover:bg-[#055237] text-white text-xs font-extrabold cursor-pointer"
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
                      className="min-h-[40px] px-3 rounded-xl vg-btn-destructive text-xs cursor-pointer"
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
                  <span className="text-xs font-extrabold text-[#BE123C]">{pkg.codeLabel}</span>
                  <input name="title" defaultValue={pkg.title} className="vg-input text-xs font-bold" />
                  <input name="pricePhp" type="number" defaultValue={pkg.pricePhp} className="vg-input text-xs" />
                  <input name="duration" defaultValue={pkg.duration} className="vg-input text-xs" />
                  <button type="submit" disabled={!canMutate} className="w-full min-h-[44px] rounded-xl vg-btn-primary text-xs cursor-pointer">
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
                    <p className="text-xs font-extrabold text-[#BE123C]">{rev.poi.name} · {rev.rating}/5 ★</p>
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
                      className="min-h-[40px] px-3.5 rounded-xl vg-btn-secondary text-xs cursor-pointer"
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
            <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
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
                  <button type="submit" disabled={!canMutate} className="w-full min-h-[44px] rounded-xl vg-btn-primary text-xs cursor-pointer">
                    Create Account
                  </button>
                </form>

                <div className="space-y-2">
                  {users.map((u) => (
                    <div key={u.id} className="vg-card rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-extrabold">{u.fullName} <span className="uppercase text-[#BE123C]">({u.role})</span></p>
                        <p className="text-[var(--vg-ink-muted)]">{u.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className={`font-extrabold ${u.isActive ? 'text-[#076846]' : 'text-red-700'}`}>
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
                            className="min-h-[36px] px-2.5 rounded-xl vg-btn-secondary text-xs cursor-pointer"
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
                  <button type="submit" disabled={!canMutate} className="w-full min-h-[44px] rounded-xl vg-btn-secondary text-xs cursor-pointer">
                    Add Guide Profile
                  </button>
                </form>

                <div className="space-y-2">
                  {guides.map((g) => (
                    <div key={g.id} className="vg-card rounded-2xl p-3.5 flex items-center justify-between gap-2 text-xs">
                      <div>
                        <p className="font-extrabold">{g.name}</p>
                        <p className="font-mono text-[#076846]">{g.accreditationNumber}</p>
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
                  <span className="block text-xs font-bold mb-1">Official QR Ph Image (Optional)</span>
                  {qrFile ? (
                    <div className="min-h-[44px] flex items-center justify-between gap-2 rounded-xl border border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 px-3 py-2 text-xs">
                      <span className="font-bold truncate">{qrFile.name}</span>
                      <button
                        type="button"
                        aria-label="Remove QR Ph image"
                        onClick={() => setQrFile(null)}
                        className="min-w-[32px] min-h-[32px] rounded-lg flex items-center justify-center hover:bg-black/5 cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <label className="min-h-[44px] w-full rounded-xl border border-dashed border-[var(--vg-border-strong)] bg-[var(--vg-surface-tint)] hover:bg-slate-100 dark:hover:bg-[var(--vg-surface)] px-3.5 py-2.5 flex items-center justify-center gap-2 text-xs font-bold cursor-pointer">
                      <Upload className="w-4 h-4 text-[#BE123C]" />
                      <span>Upload QR Ph Image</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        onChange={(e) => setQrFile(e.target.files?.[0] ?? null)}
                        className="sr-only"
                      />
                    </label>
                  )}
                </div>
              </div>

              <ProgressButton type="submit" disabled={!canMutate} progress={qrProgress} className="px-6 vg-btn-primary text-xs">
                Save Treasury Settings
              </ProgressButton>
            </form>
          )}

          {/* TAB 10: AUDIT LOG */}
          {tab === 'audit' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold">Governance Audit Ledger</h2>
                  <p className="text-xs text-[var(--vg-ink-muted)]">
                    Chronological log of RA 9593 approvals, Treasury payment verifications, and MSME reviews.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void refreshAll()}
                  className="min-h-[40px] px-3.5 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Refresh
                </button>
              </div>

              {auditLogs.length === 0 ? (
                <div className="vg-card rounded-3xl p-8 text-center space-y-3">
                  <ClipboardList className="w-8 h-8 text-[var(--vg-ink-muted)] mx-auto" />
                  <p className="text-sm font-extrabold">No governance audit entries recorded yet</p>
                  <p className="text-xs text-[var(--vg-ink-muted)] max-w-md mx-auto">
                    Actions performed in POIs &amp; RA 9593, MSME Queue, Bookings, or Treasury Settings appear here automatically.
                  </p>
                  <button
                    type="button"
                    onClick={() => void refreshAll()}
                    className="min-h-[44px] px-4 rounded-xl vg-btn-secondary text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" /> Reload Audit Log
                  </button>
                </div>
              ) : (
                <div className="space-y-2">
                  {auditLogs.map((log) => {
                    const meta = formatAuditActionMeta(log.action);
                    const refLabel = formatShortAuditRef(log.targetId);
                    return (
                      <div key={log.id} className="vg-card rounded-2xl px-4 py-3.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className={`rounded-full px-2.5 py-0.5 font-extrabold text-[11px] ${meta.tone}`}>
                              {meta.label}
                            </span>
                            <span className="font-bold text-[var(--vg-ink)]">{log.targetType}</span>
                            <button
                              type="button"
                              title={`Click to copy full ID: ${log.targetId}`}
                              onClick={() => {
                                void navigator.clipboard?.writeText(log.targetId);
                                pushToast({ message: `Copied ID: ${log.targetId}` });
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-[var(--vg-surface-tint)] hover:bg-slate-200 dark:hover:bg-slate-700 px-2 py-0.5 font-mono text-[11px] text-[var(--vg-ink-muted)] cursor-pointer"
                            >
                              <span>{refLabel}</span>
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                          {log.actor && (
                            <p className="text-[11px] text-[var(--vg-ink-muted)]">
                              By {log.actor.fullName} ({log.actor.email})
                            </p>
                          )}
                        </div>
                        <span className="text-[11px] font-medium text-[var(--vg-ink-muted)] tabular-nums shrink-0">
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
