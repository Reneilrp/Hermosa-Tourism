export interface AuditActionMeta {
  label: string;
  tone: string;
}

const AUDIT_META: Record<string, AuditActionMeta> = {
  GUIDE_CHECK_IN: {
    label: 'Guide Check-In',
    tone: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  },
  PAYMENT_VERIFIED: {
    label: 'Payment Verified',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  PAYMENT_REJECTED: {
    label: 'Payment Returned',
    tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  MSME_APPLICATION_APPROVED: {
    label: 'MSME Approved',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  MSME_APPLICATION_REJECTED: {
    label: 'MSME Rejected',
    tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  MSME_APPLICATION_QUEUED: {
    label: 'MSME Queued',
    tone: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  RA9593_PROMOTION_UPDATED: {
    label: 'RA 9593 Promotion',
    tone: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
  },
  POI_CREATED: {
    label: 'POI Created',
    tone: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
  POI_DELETED: {
    label: 'POI Removed',
    tone: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  },
  TREASURY_SETTINGS_VERIFIED: {
    label: 'Treasury Verified',
    tone: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
  },
  TREASURY_SETTINGS_UPDATED: {
    label: 'Treasury Updated',
    tone: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
  },
};

export function formatAuditActionMeta(action: string): AuditActionMeta {
  const key = (action || '').trim().toUpperCase();
  if (key in AUDIT_META) return AUDIT_META[key];
  const label = key
    .split('_')
    .filter(Boolean)
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
  return {
    label: label || 'Governance Event',
    tone: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
  };
}

export function formatShortAuditRef(id: string): string {
  const clean = (id || '').trim();
  if (!clean) return 'Ref: —';
  if (clean.length > 14) {
    return `Ref: …${clean.slice(-7)}`;
  }
  return `Ref: ${clean}`;
}

export function validateEmailField(value: string): string | null {
  const clean = value.trim();
  if (!clean) return 'Please enter an email address.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean)) {
    return 'Enter a valid email address (e.g. you@example.com).';
  }
  return null;
}

export function validatePhoneField(value: string): string | null {
  const digits = value.replace(/[^\d]/g, '');
  if (digits.length < 10 || digits.length > 15) {
    return 'Enter a valid mobile number (e.g. +63 917 882 2656 or 0917…).';
  }
  return null;
}

export function validatePaxField(value: number): string | null {
  if (!Number.isFinite(value) || value < 1 || value > 50) {
    return 'Guest count must be between 1 and 50.';
  }
  return null;
}

export interface MsmeGoalProgressInput {
  businessName: string;
  ownerName: string;
  contactPhone: string;
  cityMunicipality: string;
  address: string;
  kitchenPracticesDescription: string;
  strictlyNoPorkAlcohol: boolean;
  hasPhoto: boolean;
}

export interface MsmeGoalProgress {
  segments: [boolean, boolean, boolean];
  completedSegments: number;
  pct: number;
  helperText: string;
}

export function computeMsmeGoalProgress(input: MsmeGoalProgressInput): MsmeGoalProgress {
  const step1 =
    input.businessName.trim().length >= 2 &&
    input.ownerName.trim().length >= 2 &&
    validatePhoneField(input.contactPhone) === null &&
    input.cityMunicipality.trim().length >= 2 &&
    input.address.trim().length >= 4;

  const step2 = input.strictlyNoPorkAlcohol && input.kitchenPracticesDescription.trim().length >= 10;
  const step3 = step1 && step2 && input.hasPhoto;

  const completedSegments = (step1 ? 1 : 0) + (step2 ? 1 : 0) + (step3 ? 1 : 0);
  const pct = Math.round((completedSegments / 3) * 100);

  let helperText = '~2 min left';
  if (step3) helperText = 'Ready to submit';
  else if (step1 && step2) helperText = 'Almost done — optional photo';
  else if (step1) helperText = '~1 min left';

  return {
    segments: [step1, step2, step3],
    completedSegments,
    pct,
    helperText,
  };
}

export interface SwappablePoiCandidate {
  id: string;
  customId: string;
  name: string;
  category: string;
  tier: string;
  cuisine?: string | null;
  address?: string;
}

export function pickAlternativeStopPoi(
  catalog: SwappablePoiCandidate[],
  currentStop: { poi_id: string; category?: string; tier?: string },
  existingStopIds: string[],
  halalStrict = false
): SwappablePoiCandidate | null {
  const used = new Set(existingStopIds);
  used.add(currentStop.poi_id);

  const eligible = catalog.filter((p) => {
    if (used.has(p.customId) || used.has(p.id)) return false;
    if (halalStrict && p.category === 'dining' && p.tier !== 'tier1' && p.tier !== 'tier2') {
      return false;
    }
    return true;
  });

  if (eligible.length === 0) return null;

  // Prefer exact category + same Halal tier, then exact category, then any eligible POI
  const exactBoth = eligible.find(
    (p) =>
      (!currentStop.category || p.category === currentStop.category) &&
      (!currentStop.tier || p.tier === currentStop.tier)
  );
  if (exactBoth) return exactBoth;

  const sameCat = eligible.find((p) => !currentStop.category || p.category === currentStop.category);
  if (sameCat) return sameCat;

  return eligible[0];
}

export function getReceiptUploadStageLabel(progressPct: number | null): string {
  if (progressPct === null || progressPct <= 0) return 'Uploading image…';
  if (progressPct < 70) return 'Uploading image…';
  if (progressPct < 100) return 'Checking file format…';
  return 'Attached to booking ref';
}
