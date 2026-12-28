import { z } from 'zod';

export function isSafeAssetUrl(value: string): boolean {
  const s = value.trim();
  if (!s) return false;
  if (s.startsWith('/api/v1/uploads/local/') || s.startsWith('/images/')) {
    return !s.includes('..') && !/[\r\n]/.test(s);
  }
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'https:') return true;
    if (parsed.protocol === 'http:' && (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

const safeAssetUrlSchema = z
  .string()
  .trim()
  .min(4)
  .max(500)
  .refine(isSafeAssetUrl, { message: 'Asset URL must be a safe HTTPS or local upload/image path' });

const optionalSafeAssetUrlSchema = z
  .string()
  .transform((s) => s.trim())
  .pipe(z.string().max(500))
  .refine((s) => s === '' || isSafeAssetUrl(s), {
    message: 'Asset URL must be a safe HTTPS or local upload/image path',
  })
  .optional();

const trimmedOptionalString = (max: number) =>
  z
    .string()
    .transform((s) => s.trim())
    .pipe(z.string().max(max))
    .optional();

export const userRoleEnum = z.enum(['tourist', 'merchant', 'guide', 'admin']);
export const publicRegisterRoleEnum = z.enum(['tourist', 'merchant']);
export const travelerPersonaEnum = z.enum(['halal_tourist', 'christian_pilgrim', 'foreign_tourist']);
export const localeEnum = z.enum(['en', 'ms', 'ar']);
export const currencyEnum = z.enum(['PHP', 'MYR', 'USD']);
export const themePreferenceEnum = z.enum(['light', 'dark', 'system']);

export const poiCategoryEnum = z.enum(['worship', 'church', 'dining', 'market', 'cultural', 'lodging']);
export const halalTierEnum = z.enum(['tier1', 'tier2', 'tier3', 'tier4']);
export const promotionTierEnum = z.enum(['organic', 'featured', 'sponsored']);
export const manualPaymentChannelEnum = z.enum(['gcash', 'maya', 'landbank_soa']);

export const registerSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(8).max(128),
  phone: trimmedOptionalString(40),
  nationality: trimmedOptionalString(100),
  role: publicRegisterRoleEnum.default('tourist'),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(1).max(128),
});

export const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  phone: z.string().trim().max(40).nullable().optional(),
  nationality: z.string().trim().max(100).optional(),
  persona: travelerPersonaEnum.optional(),
  locale: localeEnum.optional(),
  currency: currencyEnum.optional(),
  themePreference: themePreferenceEnum.optional(),
});

export const poiFilterSchema = z.object({
  lat: z.coerce.number().min(-90).max(90).default(6.9147),
  lng: z.coerce.number().min(-180).max(180).default(122.06),
  category: z.string().default('all'),
  tier: z.string().default('all'),
  province: z.string().default('all'),
  region: z.string().default('all'),
  search: z.string().max(120).default(''),
  radius_km: z.coerce.number().positive().max(1000).optional(),
});

export const createPoiSchema = z.object({
  customId: trimmedOptionalString(120),
  name: z.string().trim().min(2).max(200),
  category: poiCategoryEnum,
  tier: halalTierEnum,
  region: z.string().trim().min(2).max(100).default('Region IX'),
  province: z.string().trim().min(2).max(100).default('Zamboanga City'),
  cityMunicipality: z.string().trim().min(2).max(100).default('Zamboanga City'),
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
  address: z.string().trim().min(3).max(500),
  phone: trimmedOptionalString(50),
  cuisine: trimmedOptionalString(255),
  priceRange: z.string().trim().max(20).default('₱₱'),
  operatingHours: trimmedOptionalString(160),
  imageUrl: optionalSafeAssetUrlSchema,
  description: trimmedOptionalString(2500),
  popularItems: z.array(z.string().trim().max(120)).max(20).optional(),
  isMuslimFriendly: z.boolean().default(true),
  hasSeparateCooking: z.boolean().default(false),
  hasPrayerRoom: z.boolean().default(false),
  supplierName: trimmedOptionalString(255),
  supplierLocation: trimmedOptionalString(255),
  accreditationNumber: trimmedOptionalString(100),
  mayorsPermitNumber: trimmedOptionalString(100),
  dtiSecRegistration: trimmedOptionalString(100),
  ownerUserId: z.string().cuid().nullable().optional(),
  isActive: z.boolean().default(true),
});

export const promotePoiSchema = z.object({
  isPromoted: z.boolean(),
  promotionTier: promotionTierEnum.optional(),
  accreditationNumber: z.string().transform((s) => s.trim()).pipe(z.string().max(100)).nullable().optional(),
  mayorsPermitNumber: z.string().transform((s) => s.trim()).pipe(z.string().max(100)).nullable().optional(),
  dtiSecRegistration: z.string().transform((s) => s.trim()).pipe(z.string().max(100)).nullable().optional(),
  promotionExpiresAt: z.string().datetime().nullable().optional(),
  sponsorshipNotes: z.string().transform((s) => s.trim()).pipe(z.string().max(1000)).nullable().optional(),
});

export const createReviewSchema = z.object({
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().min(5).max(1500),
  verifiedWudu: z.boolean().default(true),
  verifiedFemaleArea: z.boolean().default(true),
  dishTags: z.array(z.string().trim().max(60)).max(8).optional(),
});

export const msmeRegisterSchema = z.object({
  businessName: z.string().trim().min(2).max(255),
  ownerName: z.string().trim().min(2).max(255),
  contactPhone: z.string().trim().min(5).max(50),
  email: z.string().trim().toLowerCase().email().max(255).optional().or(z.literal('')),
  region: z.string().trim().max(100).default('Region IX'),
  province: z.string().trim().min(2).max(100),
  cityMunicipality: z.string().trim().min(2).max(100),
  address: z.string().trim().min(4).max(500),
  latitude: z.coerce.number().min(-90).max(90).optional(),
  longitude: z.coerce.number().min(-180).max(180).optional(),
  category: z.enum(['dining', 'market', 'lodging', 'cultural']).default('dining'),
  targetTier: z.enum(['tier2', 'tier3']).default('tier2'),
  cuisineSpecialty: trimmedOptionalString(255),
  meatSupplierName: trimmedOptionalString(255),
  strictlyNoPorkAlcohol: z.boolean(),
  hasPrayerCorner: z.boolean().default(false),
  kitchenPracticesDescription: z.string().trim().min(10).max(2000),
  photoAttachments: z.array(safeAssetUrlSchema).max(6).optional(),
});

export const msmeStatusSchema = z.object({
  status: z.enum(['approved', 'rejected', 'pending']),
  adminNotes: trimmedOptionalString(1000),
});

export const msmeClaimSchema = z.object({
  claimToken: z.string().trim().min(16).max(200),
});

export const touristRosterMemberSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  age: z.coerce.number().int().min(1).max(120).optional(),
  nationality: trimmedOptionalString(80),
  idType: trimmedOptionalString(60),
  idNumber: trimmedOptionalString(60),
  isPwd: z.boolean().default(false),
  dietaryNotes: trimmedOptionalString(200),
  emergencyPhone: trimmedOptionalString(40),
});

/**
 * Strictly strips unknown keys (e.g. client-supplied paymentStatus or basePrice)
 * and rejects v2-only `card` channel in v1.
 */
export const packageInquireSchema = z.object({
  packageCode: z.string().trim().min(1).max(80),
  userName: z.string().trim().min(2).max(200),
  userEmail: z.string().trim().toLowerCase().email().max(255),
  userPhone: z.string().trim().min(5).max(50),
  userNationality: z.string().trim().max(100).default('Philippines / ASEAN'),
  userRole: z.enum(['foreign_tourist', 'halal_tourist', 'local_traveler', 'christian_pilgrim']).default('halal_tourist'),
  paxCount: z.coerce.number().int().min(1).max(50).default(1),
  travelDate: z.string().trim().max(40).optional(),
  currencyPreference: currencyEnum.default('PHP'),
  guideLanguagePreference: z.string().trim().max(100).default('English'),
  specialRequests: trimmedOptionalString(1000),
  touristRoster: z.array(touristRosterMemberSchema).max(50).optional(),
  paymentChannel: manualPaymentChannelEnum.default('gcash'),
  proofOfPaymentUrl: optionalSafeAssetUrlSchema,
  paymentReference: trimmedOptionalString(120),
});

export const bookingProofSchema = z.object({
  paymentChannel: manualPaymentChannelEnum,
  paymentReference: z.string().trim().min(4).max(120),
  proofOfPaymentUrl: safeAssetUrlSchema,
  guestAccessToken: trimmedOptionalString(200),
});

export const bookingRecoverSchema = z.object({
  bookingReference: z.string().trim().min(4).max(60),
  email: z.string().trim().toLowerCase().email().max(255),
});

export const bookingVerifyPaymentSchema = z.object({
  decision: z.enum(['approve', 'reject']),
  assignedGuideId: z.string().cuid().nullable().optional(),
  adminNotes: trimmedOptionalString(500),
});

export const guideCheckInSchema = z
  .object({
    qrPayload: trimmedOptionalString(300),
    bookingReference: trimmedOptionalString(80),
  })
  .refine((d) => Boolean(d.qrPayload || d.bookingReference), {
    message: 'Either qrPayload or bookingReference is required',
  });

export const conciergeRequestSchema = z.object({
  prompt: z.string().trim().min(2).max(600),
  days: z.coerce.number().int().min(1).max(5).default(1),
  vibe: z.enum(['balanced', 'cultural', 'food', 'mosque', 'shrine']).default('balanced'),
  halalStrict: z.boolean().default(false),
  persona: travelerPersonaEnum.default('halal_tourist'),
  mode: z.enum(['auto', 'direct', 'itinerary']).default('auto'),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'model']),
        text: z.string().trim().min(1).max(600),
      })
    )
    .max(8)
    .optional(),
});

export const merchantPoiPatchSchema = z.object({
  isOpen: z.boolean().optional(),
  isJumuahBreak: z.boolean().optional(),
  operatingHours: trimmedOptionalString(160),
  phone: trimmedOptionalString(50),
  cuisine: trimmedOptionalString(255),
  description: trimmedOptionalString(2500),
  hasPrayerRoom: z.boolean().optional(),
  hasSeparateCooking: z.boolean().optional(),
  amenityCodes: z.array(z.string().trim().max(60)).max(20).optional(),
});

export const merchantDishSchema = z.object({
  name: z.string().trim().min(2).max(160),
  pricePhp: z.coerce.number().min(0).max(50000),
  description: trimmedOptionalString(600),
  imageUrl: optionalSafeAssetUrlSchema,
  isAvailable: z.boolean().default(true),
  isSpecialty: z.boolean().default(false),
  tags: z.array(z.string().trim().max(40)).max(8).default([]),
});

export const merchantSupplierSchema = z.object({
  supplierName: z.string().trim().min(2).max(180),
  ingredientCategory: z.string().trim().min(2).max(100),
  halalCertNumber: trimmedOptionalString(100),
  location: trimmedOptionalString(200),
});

export const platformSettingsSchema = z.object({
  qrPhImageKey: z.string().trim().max(500).nullable().optional(),
  gcashAccountName: z.string().trim().min(2).max(160).optional(),
  gcashNumber: z.string().trim().min(4).max(40).optional(),
  mayaAccountName: z.string().trim().min(2).max(160).optional(),
  mayaNumber: z.string().trim().min(4).max(40).optional(),
  landbankAccountName: z.string().trim().min(2).max(160).optional(),
  landbankAccountNumber: z.string().trim().min(4).max(80).optional(),
  landbankInstructions: z.string().trim().max(1000).optional(),
  tourismDeskHotline: z.string().trim().min(4).max(60).optional(),
});
