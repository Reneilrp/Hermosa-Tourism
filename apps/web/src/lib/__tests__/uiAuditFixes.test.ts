import { describe, expect, it } from 'vitest';
import {
  formatConciergeSourceLabel,
  formatEmergencyContactLabel,
  formatPoiLocation,
  normalizePackageInclusion,
  resolvePoiBadgeMeta,
  sanitizeErrorBoundaryMessage,
} from '../uiFormatters';

describe('UI/UX Audit P0 & P1 Regression Formatters', () => {
  it('normalizes TourPackage {icon, text} objects and plain strings cleanly without crashing React', () => {
    expect(normalizePackageInclusion({ icon: 'person', text: 'Accredited Bilingual Tour Guide' })).toBe(
      'Accredited Bilingual Tour Guide'
    );
    expect(normalizePackageInclusion('All entrance fees included')).toBe('All entrance fees included');
    expect(normalizePackageInclusion(null)).toBe('');
    expect(normalizePackageInclusion({ icon: 'car' })).toBe('');
  });

  it('converts snake_case emergency contact keys into human-readable agency labels', () => {
    expect(formatEmergencyContactLabel('philippine_coast_guard_zam')).toBe('Philippine Coast Guard (Zamboanga)');
    expect(formatEmergencyContactLabel('dot_region_9_tourism')).toBe('DOT Region IX Tourism Office');
    expect(formatEmergencyContactLabel('zamboanga_city_emergency')).toBe('Zamboanga City Emergency Hotline');
    expect(formatEmergencyContactLabel('barmm_tourism_office')).toBe('BARMM Tourism Office');
    expect(formatEmergencyContactLabel('Already Clean Label')).toBe('Already Clean Label');
  });

  it('replaces internal concierge source strings like grounded-fallback with traveler-facing labels', () => {
    expect(formatConciergeSourceLabel('grounded-fallback')).toBe('VintaGo Verified Guide');
    expect(formatConciergeSourceLabel('offline-bundle')).toBe('Offline Verified Guide');
    expect(formatConciergeSourceLabel('gemini-api')).toBe('VintaGo AI · Live');
  });

  it('prevents dietary Seafood/Plant-Based badges from appearing on Catholic shrines and cultural landmarks', () => {
    const shrine = resolvePoiBadgeMeta('church', 'tier4');
    expect(shrine.label).toBe('Interfaith Shrine');
    expect(shrine.label).not.toMatch(/Seafood|Plant-Based/i);

    const cultural = resolvePoiBadgeMeta('cultural', 'tier4');
    expect(cultural.label).toBe('Cultural Heritage');

    const dining = resolvePoiBadgeMeta('dining', 'tier1');
    expect(dining.useHalalTier).toBe(true);
  });

  it('deduplicates repeated cityMunicipality and province names and sanitizes React error URLs', () => {
    expect(formatPoiLocation('Zamboanga City', 'Zamboanga City', 'Region IX')).toBe('Zamboanga City · Region IX');
    expect(formatPoiLocation('Isabela City', 'Basilan', 'BARMM')).toBe('Isabela City, Basilan · BARMM');

    const rawReact =
      'Minified React error #31; visit https://react.dev/errors/31?args[]=object%20with%20keys%20%7Bicon%2C%20text%7D for the full message';
    const clean = sanitizeErrorBoundaryMessage(rawReact);
    expect(clean).not.toContain('https://react.dev');
    expect(clean).not.toContain('Minified React error');
  });
});
