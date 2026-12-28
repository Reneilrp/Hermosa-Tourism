import { describe, expect, it } from 'vitest';
import { t, translatePrayerName, translatePriceRange } from '../i18n';
import {
  computeMsmeGoalProgress,
  formatAuditActionMeta,
  formatShortAuditRef,
  getReceiptUploadStageLabel,
  pickAlternativeStopPoi,
  validateEmailField,
  validatePaxField,
  validatePhoneField,
} from '../interactiveHelpers';

describe('Interactive UI & Component Specification Helpers', () => {
  it('maps raw Admin audit enums into scannable human labels & semantic tones and truncates CUIDs', () => {
    expect(formatAuditActionMeta('GUIDE_CHECK_IN')).toEqual({
      label: 'Guide Check-In',
      tone: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200',
    });
    expect(formatAuditActionMeta('PAYMENT_VERIFIED').label).toBe('Payment Verified');
    expect(formatAuditActionMeta('PAYMENT_VERIFIED').tone).toContain('emerald');
    expect(formatAuditActionMeta('MSME_APPLICATION_APPROVED').label).toBe('MSME Approved');
    expect(formatAuditActionMeta('RA9593_PROMOTION_UPDATED').label).toBe('RA 9593 Promotion');
    expect(formatAuditActionMeta('RA9593_PROMOTION_UPDATED').tone).toContain('amber');
    expect(formatAuditActionMeta('POI_CREATED').label).toBe('POI Created');
    expect(formatAuditActionMeta('POI_CREATED').tone).toContain('blue');

    expect(formatShortAuditRef('cmy7g7b9m0003rc2nm0e0det5')).toBe('Ref: …0e0det5');
    expect(formatShortAuditRef('PKG-2026-8849')).toBe('Ref: PKG-2026-8849');
  });

  it('validates email, Philippine/international mobile phone, and pax count for onBlur inline validation', () => {
    expect(validateEmailField('amina@vintago.ph')).toBeNull();
    expect(validateEmailField('not-an-email')).toMatch(/valid email/i);

    expect(validatePhoneField('+63 917 882 2656')).toBeNull();
    expect(validatePhoneField('09178822656')).toBeNull();
    expect(validatePhoneField('123')).toMatch(/mobile/i);

    expect(validatePaxField(2)).toBeNull();
    expect(validatePaxField(0)).toMatch(/1 and 50/i);
    expect(validatePaxField(55)).toMatch(/1 and 50/i);
  });

  it('computes Goal-Gradient 3-segment progress and time remaining for /msme/register', () => {
    const empty = computeMsmeGoalProgress({
      businessName: '',
      ownerName: '',
      contactPhone: '',
      cityMunicipality: 'Zamboanga City',
      address: '',
      kitchenPracticesDescription: '',
      strictlyNoPorkAlcohol: true,
      hasPhoto: false,
    });
    expect(empty.completedSegments).toBe(0);
    expect(empty.helperText).toBe('~2 min left');

    const step1Done = computeMsmeGoalProgress({
      businessName: 'Salamat Satti House',
      ownerName: 'Ustadz Ibrahim',
      contactPhone: '+63 917 112 3344',
      cityMunicipality: 'Zamboanga City',
      address: 'Pilar Street',
      kitchenPracticesDescription: '',
      strictlyNoPorkAlcohol: true,
      hasPhoto: false,
    });
    expect(step1Done.completedSegments).toBe(1);
    expect(step1Done.helperText).toBe('~1 min left');

    const step2Done = computeMsmeGoalProgress({
      businessName: 'Salamat Satti House',
      ownerName: 'Ustadz Ibrahim',
      contactPhone: '+63 917 112 3344',
      cityMunicipality: 'Zamboanga City',
      address: 'Pilar Street',
      kitchenPracticesDescription: '100% Muslim-owned kitchen with certified Halal meat suppliers.',
      strictlyNoPorkAlcohol: true,
      hasPhoto: false,
    });
    expect(step2Done.completedSegments).toBe(2);
    expect(step2Done.helperText).toBe('Almost done — optional photo');

    const allDone = computeMsmeGoalProgress({
      businessName: 'Salamat Satti House',
      ownerName: 'Ustadz Ibrahim',
      contactPhone: '+63 917 112 3344',
      cityMunicipality: 'Zamboanga City',
      address: 'Pilar Street',
      kitchenPracticesDescription: '100% Muslim-owned kitchen with certified Halal meat suppliers.',
      strictlyNoPorkAlcohol: true,
      hasPhoto: true,
    });
    expect(allDone.completedSegments).toBe(3);
    expect(allDone.helperText).toBe('Ready to submit');
  });

  it('swaps an AI Concierge stop with an alternative verified POI of matching category without duplicating stops', () => {
    const catalog = [
      { id: '1', customId: 'poi-satti-1', name: 'Ymmij Satti', category: 'dining', tier: 'tier2', cuisine: 'Satti', address: 'Pilar St' },
      { id: '2', customId: 'poi-bistro-2', name: 'Baitul Maal', category: 'dining', tier: 'tier1', cuisine: 'Tiula Itum', address: 'Mayor Jaldon' },
      { id: '3', customId: 'poi-coffee-3', name: 'Sinned Coffee', category: 'dining', tier: 'tier2', cuisine: 'Kahawa Sug', address: 'San Jose' },
      { id: '4', customId: 'poi-mosque-1', name: 'Sadik Mosque', category: 'worship', tier: 'tier1', cuisine: null, address: 'Mercedes' },
    ];

    const alt = pickAlternativeStopPoi(
      catalog,
      { poi_id: 'poi-satti-1', category: 'dining', tier: 'tier2' },
      ['poi-satti-1', 'poi-mosque-1'],
      true
    );
    expect(alt?.customId).toBe('poi-coffee-3');
  });

  it('returns honest discrete stage labels for receipt uploads', () => {
    expect(getReceiptUploadStageLabel(20)).toBe('Uploading image…');
    expect(getReceiptUploadStageLabel(82)).toBe('Checking file format…');
    expect(getReceiptUploadStageLabel(100)).toBe('Attached to booking ref');
  });

  it('translates residual Arabic RTL prayer names, Free price tag, and DOT/LGU & Halal badge labels', () => {
    expect(translatePrayerName('ar', 'Fajr')).toBe('الفجر');
    expect(translatePrayerName('ar', 'Maghrib')).toBe('المغرب');
    expect(translatePrayerName('en', 'Fajr')).toBe('Fajr');
    expect(translatePriceRange('ar', 'Free')).toBe('مجاني');
    expect(translatePriceRange('ar', '₱₱')).toBe('₱₱');
    expect(t('ar', 'dotLgu')).toBe('معتمد رسمياً');
    expect(t('ar', 'tier1Compact')).toBe('معتمد حلال');
  });
});
