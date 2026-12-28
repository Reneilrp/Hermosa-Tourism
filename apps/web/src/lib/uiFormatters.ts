export type PackageInclusionItem = string | { icon?: string; text?: string } | null | undefined;

export function normalizePackageInclusion(item: PackageInclusionItem): string {
  if (!item) return '';
  if (typeof item === 'string') return item.trim();
  if (typeof item === 'object' && typeof item.text === 'string') {
    return item.text.trim();
  }
  return '';
}

const EMERGENCY_LABELS: Record<string, string> = {
  philippine_coast_guard_zam: 'Philippine Coast Guard (Zamboanga)',
  philippine_coast_guard_basilan: 'Philippine Coast Guard (Basilan)',
  philippine_coast_guard_sulu: 'Philippine Coast Guard (Sulu)',
  philippine_coast_guard_tawitawi: 'Philippine Coast Guard (Tawi-Tawi)',
  dot_region_9_tourism: 'DOT Region IX Tourism Office',
  barmm_tourism_office: 'BARMM Tourism Office',
  zamboanga_city_emergency: 'Zamboanga City Emergency Hotline',
};

export function formatEmergencyContactLabel(key: string): string {
  if (key in EMERGENCY_LABELS) return EMERGENCY_LABELS[key];
  if (!key.includes('_')) return key;
  return key
    .split('_')
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

export function formatConciergeSourceLabel(source: string): string {
  const s = source.trim().toLowerCase();
  if (s === 'gemini-api') return 'VintaGo AI · Live';
  if (s === 'offline-bundle') return 'Offline Verified Guide';
  return 'VintaGo Verified Guide';
}

export function resolvePoiBadgeMeta(
  category: string | undefined,
  tier: string
): { useHalalTier: boolean; label?: string; bg?: string; color?: string } {
  if (category === 'church') {
    return {
      useHalalTier: false,
      label: 'Interfaith Shrine',
      bg: '#F1F5F9',
      color: '#334155',
    };
  }
  if ((category === 'cultural' || category === 'market') && tier === 'tier4') {
    return {
      useHalalTier: false,
      label: 'Cultural Heritage',
      bg: '#F1F5F9',
      color: '#334155',
    };
  }
  return { useHalalTier: true };
}

export function formatPoiLocation(cityMunicipality: string, province: string, region: string): string {
  const city = (cityMunicipality || '').trim();
  const prov = (province || '').trim();
  const reg = (region || '').trim();
  const loc = city && prov && city.toLowerCase() !== prov.toLowerCase() ? `${city}, ${prov}` : prov || city;
  return reg ? `${loc} · ${reg}` : loc;
}

export function sanitizeErrorBoundaryMessage(message: string | undefined): string {
  if (!message) return 'An unexpected error occurred. Please reload or try again.';
  if (/minified react error|https?:\/\/react\.dev/i.test(message)) {
    return 'We ran into a display issue on this screen. Tap Try Again to reload cleanly.';
  }
  return message.length > 180 ? `${message.slice(0, 177)}…` : message;
}
