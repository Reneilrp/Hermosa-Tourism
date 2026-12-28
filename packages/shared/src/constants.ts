export const VINTAGO_PALETTE = {
  vintaCrimson: '#BF1F46',
  vintaCrimsonDark: '#8E1632',
  vintaRose: '#E82955',
  vintaSand: '#FFDEF6',
  vintaSandLight: '#FFF0F8',
  vintaSandDeep: '#F8CCDE',
  vintaIndigo: '#433458',
  vintaIndigoDark: '#2D223B',
  vintaGold: '#FECB00',
  vintaAqua: '#69EBFE',
  islamicGreen: '#0B6E4F',
} as const;

export const HALAL_TIERS = {
  tier1: {
    code: 'tier1',
    label: 'Certified Halal',
    shortLabel: 'NCMF Certified',
    color: '#076846',
    bg: '#E3FCEF',
    description: 'Formally certified by NCMF, JAKIM, MUI, or MUIB',
  },
  tier2: {
    code: 'tier2',
    label: 'Muslim-Owned',
    shortLabel: 'Muslim-Owned',
    color: '#1F6B2E',
    bg: '#EBFBEE',
    description: '100% Muslim-owned kitchen with verified Halal sourcing',
  },
  tier3: {
    code: 'tier3',
    label: 'Halal-Friendly Options',
    shortLabel: 'Halal Options',
    color: '#BF1F46',
    bg: '#FFF0F8',
    description: 'Pork-free / no-lard dishes with separate prep verified',
  },
  tier4: {
    code: 'tier4',
    label: 'Seafood / Plant-Based',
    shortLabel: 'Seafood / Veg',
    color: '#0369A1',
    bg: '#E0F2FE',
    description: 'Naturally Halal seafood, vegetarian, or heritage venues',
  },
} as const;

export type HalalTierCode = keyof typeof HALAL_TIERS;

export const REGIONS = ['Region IX', 'BARMM'] as const;

export const PROVINCES = [
  'Zamboanga City',
  'Zamboanga del Norte',
  'Zamboanga del Sur',
  'Zamboanga Sibugay',
  'Basilan',
  'Sulu',
  'Tawi-Tawi',
] as const;

export const ZAMBOANGA_DEFAULT_COORDS = {
  latitude: 6.9147,
  longitude: 122.06,
  city: 'Zamboanga City',
  timezone: 'Asia/Manila',
  utcOffsetHours: 8,
} as const;

export const KAABA_COORDS = {
  latitude: 21.422487,
  longitude: 39.826206,
} as const;

export const CURRENCY_RATES = {
  PHP: { code: 'PHP', symbol: '₱', rateFromPhp: 1, decimals: 0 },
  MYR: { code: 'MYR', symbol: 'RM ', rateFromPhp: 0.077, decimals: 2 },
  USD: { code: 'USD', symbol: '$', rateFromPhp: 0.0175, decimals: 2 },
} as const;

export type CurrencyCode = keyof typeof CURRENCY_RATES;

export const EMERGENCY_CONTACTS = {
  philippine_coast_guard_zam: '+63 917 815 6900',
  philippine_coast_guard_basilan: '+63 917 816 7722',
  philippine_coast_guard_sulu: '+63 917 818 9911',
  philippine_coast_guard_tawitawi: '+63 917 820 3344',
  dot_region_9_tourism: '+63 62 993 0030',
  barmm_tourism_office: '+63 64 552 0001',
  zamboanga_city_emergency: '911 / (062) 991-2999',
} as const;
