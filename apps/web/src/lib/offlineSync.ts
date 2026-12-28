import type { DailyPrayerSchedule } from '@vintago/shared';

const BUNDLE_KEY = 'vintago_offline_bundle_v1';
const PASSES_KEY = 'vintago_offline_passes_v1';
const GUEST_PASSES_KEY = 'vintago_guest_passes_v1';
const PASS_TTL_MS = 14 * 24 * 60 * 60 * 1000;

export interface OfflinePoiSummary {
  id: string;
  customId: string;
  slug: string;
  name: string;
  category: string;
  tier: string;
  region: string;
  province: string;
  cityMunicipality: string;
  latitude: number;
  longitude: number;
  address: string;
  phone?: string | null;
  cuisine?: string | null;
  priceRange: string;
  operatingHours?: string | null;
  imageUrl?: string | null;
  description?: string | null;
  rating: number;
  reviewCount: number;
  isPromoted?: boolean;
  promotionTier?: string;
  ra9593Compliant?: boolean;
  hasPrayerRoom?: boolean;
  isOpen?: boolean;
  isJumuahBreak?: boolean;
  amenities?: Array<{ code: string; label: string; icon: string }>;
  activeCertificate?: { certBody: string; certNumber: string; validUntil?: string | null } | null;
  distanceKm?: number;
}

export interface OfflineBundle {
  version: string;
  syncedAt: string;
  regionsCovered: string[];
  pois: OfflinePoiSummary[];
  packages: Array<Record<string, unknown>>;
  tourGuides: Array<Record<string, unknown>>;
  prayerSchedule: DailyPrayerSchedule[];
  emergencyContacts: Record<string, string>;
}

export interface OfflineTourPass {
  bookingReference: string;
  voucherCode: string | null;
  qrCodePayload: string | null;
  packageTitle: string;
  travelDate: string;
  paxCount: number;
  status: string;
  paymentStatus: string;
  leadTouristName: string;
  guestAccessToken?: string;
}

interface StoredPassesPayload {
  userId: string;
  savedAt: number;
  passes: OfflineTourPass[];
}

function getStorage(): Storage | null {
  try {
    return typeof globalThis !== 'undefined' && 'localStorage' in globalThis ? globalThis.localStorage : null;
  } catch {
    return null;
  }
}

export function saveOfflineBundle(bundle: OfflineBundle): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.setItem(BUNDLE_KEY, JSON.stringify(bundle));
  } catch {
    // Ignore QuotaExceededError safely
  }
}

export function readOfflineBundle(): OfflineBundle | null {
  const storage = getStorage();
  if (!storage) return null;
  try {
    const raw = storage.getItem(BUNDLE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as OfflineBundle;
    if (!parsed || !Array.isArray(parsed.pois)) return null;
    return parsed;
  } catch {
    storage.removeItem(BUNDLE_KEY);
    return null;
  }
}

export function saveOfflinePasses(userId: string, passes: OfflineTourPass[]): void {
  const storage = getStorage();
  if (!storage || !userId) return;
  try {
    const payload: StoredPassesPayload = {
      userId,
      savedAt: Date.now(),
      passes: passes.slice(0, 25),
    };
    storage.setItem(PASSES_KEY, JSON.stringify(payload));
  } catch {
    // Self-heal on storage quota issues
  }
}

export function readOfflinePasses(userId: string): { savedAt: number; passes: OfflineTourPass[] } | null {
  const storage = getStorage();
  if (!storage || !userId) return null;
  try {
    const raw = storage.getItem(PASSES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredPassesPayload;
    if (
      !parsed ||
      parsed.userId !== userId ||
      !Number.isFinite(parsed.savedAt) ||
      Date.now() - parsed.savedAt > PASS_TTL_MS ||
      !Array.isArray(parsed.passes)
    ) {
      return null;
    }
    return { savedAt: parsed.savedAt, passes: parsed.passes };
  } catch {
    storage.removeItem(PASSES_KEY);
    return null;
  }
}

export function clearOfflinePasses(): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    storage.removeItem(PASSES_KEY);
    storage.removeItem(GUEST_PASSES_KEY);
  } catch {
    // Ignore
  }
}

interface StoredGuestPassesPayload {
  savedAt: number;
  passes: OfflineTourPass[];
}

export function saveGuestPass(pass: OfflineTourPass): void {
  const storage = getStorage();
  if (!storage) return;
  try {
    const existing = readGuestPasses();
    const filtered = existing.filter((p) => p.bookingReference !== pass.bookingReference);
    const payload: StoredGuestPassesPayload = {
      savedAt: Date.now(),
      passes: [pass, ...filtered].slice(0, 10),
    };
    storage.setItem(GUEST_PASSES_KEY, JSON.stringify(payload));
  } catch {
    // Ignore
  }
}

export function readGuestPasses(): OfflineTourPass[] {
  const storage = getStorage();
  if (!storage) return [];
  try {
    const raw = storage.getItem(GUEST_PASSES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as StoredGuestPassesPayload | OfflineTourPass[];
    if (Array.isArray(parsed)) {
      return parsed;
    }
    if (
      !parsed ||
      !Number.isFinite(parsed.savedAt) ||
      Date.now() - parsed.savedAt > PASS_TTL_MS ||
      !Array.isArray(parsed.passes)
    ) {
      storage.removeItem(GUEST_PASSES_KEY);
      return [];
    }
    return parsed.passes;
  } catch {
    storage.removeItem(GUEST_PASSES_KEY);
    return [];
  }
}
