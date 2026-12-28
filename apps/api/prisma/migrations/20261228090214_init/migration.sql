-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('tourist', 'merchant', 'guide', 'admin');

-- CreateEnum
CREATE TYPE "TravelerPersona" AS ENUM ('halal_tourist', 'christian_pilgrim', 'foreign_tourist');

-- CreateEnum
CREATE TYPE "LocaleCode" AS ENUM ('en', 'ms', 'ar');

-- CreateEnum
CREATE TYPE "CurrencyCode" AS ENUM ('PHP', 'MYR', 'USD');

-- CreateEnum
CREATE TYPE "ThemePreference" AS ENUM ('light', 'dark', 'system');

-- CreateEnum
CREATE TYPE "PoiCategory" AS ENUM ('worship', 'church', 'dining', 'market', 'cultural', 'lodging');

-- CreateEnum
CREATE TYPE "HalalTier" AS ENUM ('tier1', 'tier2', 'tier3', 'tier4');

-- CreateEnum
CREATE TYPE "PromotionTier" AS ENUM ('organic', 'featured', 'sponsored');

-- CreateEnum
CREATE TYPE "CertificateStatus" AS ENUM ('approved', 'under_review', 'expired', 'rejected');

-- CreateEnum
CREATE TYPE "ApplicationStatus" AS ENUM ('pending', 'approved', 'rejected');

-- CreateEnum
CREATE TYPE "GuideStatus" AS ENUM ('available', 'on_tour', 'inactive');

-- CreateEnum
CREATE TYPE "BookingStatus" AS ENUM ('pending', 'confirmed', 'checked_in', 'completed', 'cancelled');

-- CreateEnum
CREATE TYPE "PaymentChannel" AS ENUM ('gcash', 'maya', 'landbank_soa', 'card');

-- CreateEnum
CREATE TYPE "PaymentStatus" AS ENUM ('unpaid', 'pending_verification', 'paid', 'rejected', 'refunded');

-- CreateEnum
CREATE TYPE "ReviewModerationStatus" AS ENUM ('published', 'pending', 'hidden');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT,
    "googleSub" TEXT,
    "fullName" TEXT NOT NULL,
    "phone" TEXT,
    "nationality" TEXT NOT NULL DEFAULT 'Philippines / ASEAN',
    "role" "UserRole" NOT NULL DEFAULT 'tourist',
    "persona" "TravelerPersona" NOT NULL DEFAULT 'halal_tourist',
    "locale" "LocaleCode" NOT NULL DEFAULT 'en',
    "currency" "CurrencyCode" NOT NULL DEFAULT 'PHP',
    "themePreference" "ThemePreference" NOT NULL DEFAULT 'light',
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "resetTokenHash" TEXT,
    "resetTokenExpiresAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Poi" (
    "id" TEXT NOT NULL,
    "customId" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "category" "PoiCategory" NOT NULL,
    "tier" "HalalTier" NOT NULL,
    "region" TEXT NOT NULL DEFAULT 'Region IX',
    "province" TEXT NOT NULL DEFAULT 'Zamboanga City',
    "cityMunicipality" TEXT NOT NULL DEFAULT 'Zamboanga City',
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "address" TEXT NOT NULL,
    "phone" TEXT,
    "cuisine" TEXT,
    "priceRange" TEXT NOT NULL DEFAULT '₱₱',
    "operatingHours" TEXT,
    "imageUrl" TEXT,
    "description" TEXT,
    "popularItems" JSONB NOT NULL DEFAULT '[]',
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "reviewCount" INTEGER NOT NULL DEFAULT 0,
    "isMuslimFriendly" BOOLEAN NOT NULL DEFAULT true,
    "hasSeparateCooking" BOOLEAN NOT NULL DEFAULT false,
    "hasPrayerRoom" BOOLEAN NOT NULL DEFAULT false,
    "supplierName" TEXT,
    "supplierLocation" TEXT,
    "isOpen" BOOLEAN NOT NULL DEFAULT true,
    "isJumuahBreak" BOOLEAN NOT NULL DEFAULT false,
    "accreditationNumber" TEXT,
    "mayorsPermitNumber" TEXT,
    "dtiSecRegistration" TEXT,
    "ra9593Compliant" BOOLEAN NOT NULL DEFAULT false,
    "isPromoted" BOOLEAN NOT NULL DEFAULT false,
    "promotionTier" "PromotionTier" NOT NULL DEFAULT 'organic',
    "promotionExpiresAt" TIMESTAMP(3),
    "sponsorshipNotes" TEXT,
    "ownerUserId" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Poi_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Amenity" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'checkmark-circle',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Amenity_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PoiAmenity" (
    "poiId" TEXT NOT NULL,
    "amenityId" TEXT NOT NULL,

    CONSTRAINT "PoiAmenity_pkey" PRIMARY KEY ("poiId","amenityId")
);

-- CreateTable
CREATE TABLE "HalalCertificate" (
    "id" TEXT NOT NULL,
    "poiId" TEXT NOT NULL,
    "certBody" TEXT NOT NULL,
    "certNumber" TEXT NOT NULL,
    "status" "CertificateStatus" NOT NULL DEFAULT 'approved',
    "validUntil" TIMESTAMP(3),
    "documentUrl" TEXT,
    "reviewedByUserId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "HalalCertificate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantDish" (
    "id" TEXT NOT NULL,
    "poiId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "pricePhp" DOUBLE PRECISION NOT NULL,
    "description" TEXT,
    "imageUrl" TEXT,
    "isAvailable" BOOLEAN NOT NULL DEFAULT true,
    "isSpecialty" BOOLEAN NOT NULL DEFAULT false,
    "tags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MerchantDish_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantSupplier" (
    "id" TEXT NOT NULL,
    "poiId" TEXT NOT NULL,
    "supplierName" TEXT NOT NULL,
    "ingredientCategory" TEXT NOT NULL,
    "halalCertNumber" TEXT,
    "location" TEXT,
    "isVerified" BOOLEAN NOT NULL DEFAULT true,
    "verifiedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MerchantSupplier_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MerchantPhoto" (
    "id" TEXT NOT NULL,
    "poiId" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'dining',
    "title" TEXT NOT NULL,
    "url" TEXT NOT NULL,
    "isCover" BOOLEAN NOT NULL DEFAULT false,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "MerchantPhoto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Review" (
    "id" TEXT NOT NULL,
    "poiId" TEXT NOT NULL,
    "userId" TEXT,
    "authorName" TEXT NOT NULL,
    "rating" INTEGER NOT NULL DEFAULT 5,
    "comment" TEXT NOT NULL,
    "verifiedVisit" BOOLEAN NOT NULL DEFAULT true,
    "verifiedWudu" BOOLEAN NOT NULL DEFAULT true,
    "verifiedFemaleArea" BOOLEAN NOT NULL DEFAULT true,
    "dishTags" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "moderationStatus" "ReviewModerationStatus" NOT NULL DEFAULT 'published',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Review_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Favorite" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "poiId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Favorite_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MsmeApplication" (
    "id" TEXT NOT NULL,
    "applicationNumber" TEXT NOT NULL,
    "applicantUserId" TEXT,
    "businessName" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "contactPhone" TEXT NOT NULL,
    "email" TEXT,
    "region" TEXT NOT NULL DEFAULT 'Region IX',
    "province" TEXT NOT NULL,
    "cityMunicipality" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "category" "PoiCategory" NOT NULL DEFAULT 'dining',
    "targetTier" "HalalTier" NOT NULL DEFAULT 'tier2',
    "cuisineSpecialty" TEXT,
    "meatSupplierName" TEXT,
    "strictlyNoPorkAlcohol" BOOLEAN NOT NULL DEFAULT true,
    "hasPrayerCorner" BOOLEAN NOT NULL DEFAULT false,
    "kitchenPracticesDescription" TEXT NOT NULL,
    "photoAttachments" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "status" "ApplicationStatus" NOT NULL DEFAULT 'pending',
    "adminNotes" TEXT,
    "claimTokenHash" TEXT,
    "claimExpiresAt" TIMESTAMP(3),
    "claimedAt" TIMESTAMP(3),
    "createdPoiId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MsmeApplication_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TourPackage" (
    "id" TEXT NOT NULL,
    "packageCode" TEXT NOT NULL,
    "codeLabel" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "tagline" TEXT,
    "badge" TEXT,
    "badgeColor" TEXT NOT NULL DEFAULT '#0B875B',
    "badgeBg" TEXT NOT NULL DEFAULT '#E3FCEF',
    "pricePhp" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "priceUnit" TEXT NOT NULL DEFAULT '/ person',
    "duration" TEXT NOT NULL DEFAULT '3 Days / 2 Nights',
    "isPrayerAligned" BOOLEAN NOT NULL DEFAULT true,
    "inclusions" JSONB NOT NULL DEFAULT '[]',
    "inclusionsMatrix" JSONB,
    "prayerItinerary" JSONB NOT NULL DEFAULT '[]',
    "idealFor" TEXT,
    "comparisonGuide" TEXT,
    "comparisonTickets" TEXT,
    "comparisonMeals" TEXT,
    "comparisonOffline" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 1,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TourPackage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TourGuide" (
    "id" TEXT NOT NULL,
    "userId" TEXT,
    "name" TEXT NOT NULL,
    "accreditationNumber" TEXT NOT NULL,
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "contactPhone" TEXT,
    "email" TEXT,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 4.9,
    "tripsCompleted" INTEGER NOT NULL DEFAULT 0,
    "specialties" TEXT,
    "status" "GuideStatus" NOT NULL DEFAULT 'available',
    "avatarUrl" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TourGuide_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PackageBooking" (
    "id" TEXT NOT NULL,
    "bookingReference" TEXT NOT NULL,
    "lookupTokenHash" TEXT,
    "tourPackageId" TEXT NOT NULL,
    "userId" TEXT,
    "assignedGuideId" TEXT,
    "userName" TEXT NOT NULL,
    "userEmail" TEXT NOT NULL,
    "userPhone" TEXT NOT NULL,
    "userNationality" TEXT NOT NULL DEFAULT 'Philippines / ASEAN',
    "userRole" TEXT NOT NULL DEFAULT 'halal_tourist',
    "paxCount" INTEGER NOT NULL DEFAULT 1,
    "touristRoster" JSONB NOT NULL DEFAULT '[]',
    "travelDate" TIMESTAMP(3) NOT NULL,
    "currencyPreference" "CurrencyCode" NOT NULL DEFAULT 'PHP',
    "paymentChannel" "PaymentChannel" NOT NULL DEFAULT 'gcash',
    "paymentStatus" "PaymentStatus" NOT NULL DEFAULT 'unpaid',
    "paymentReference" TEXT,
    "proofOfPaymentUrl" TEXT,
    "basePrice" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "gatewayFee" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "totalAmountPaid" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "voucherCode" TEXT,
    "voucherQrToken" TEXT,
    "paidAt" TIMESTAMP(3),
    "verifiedByUserId" TEXT,
    "checkedInAt" TIMESTAMP(3),
    "checkedInByGuideId" TEXT,
    "guideLanguagePreference" TEXT NOT NULL DEFAULT 'English',
    "specialRequests" TEXT,
    "status" "BookingStatus" NOT NULL DEFAULT 'pending',
    "adminNotes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PackageBooking_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AuditLog" (
    "id" TEXT NOT NULL,
    "actorUserId" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "targetType" TEXT NOT NULL,
    "targetId" TEXT NOT NULL,
    "metadata" JSONB NOT NULL DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AuditLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PlatformSetting" (
    "id" TEXT NOT NULL DEFAULT 'default',
    "qrPhImageKey" TEXT,
    "gcashAccountName" TEXT NOT NULL DEFAULT 'Zamboanga City Tourism & Heritage Treasury',
    "gcashNumber" TEXT NOT NULL DEFAULT '0917 882 2656',
    "mayaAccountName" TEXT NOT NULL DEFAULT 'Zamboanga City Tourism & Heritage Treasury',
    "mayaNumber" TEXT NOT NULL DEFAULT '0918 882 2656',
    "landbankAccountName" TEXT NOT NULL DEFAULT 'City Government of Zamboanga — Tourism Trust Fund',
    "landbankAccountNumber" TEXT NOT NULL DEFAULT '0192-1044-88',
    "landbankInstructions" TEXT NOT NULL DEFAULT 'Deposit exact tour total at any LandBank branch or via Link.BizPortal and upload your validated deposit slip / Statement of Account (SOA) for Treasury clearance.',
    "tourismDeskHotline" TEXT NOT NULL DEFAULT '+63 62 991 2656',
    "updatedByUserId" TEXT,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PlatformSetting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE UNIQUE INDEX "User_googleSub_key" ON "User"("googleSub");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE UNIQUE INDEX "Poi_customId_key" ON "Poi"("customId");

-- CreateIndex
CREATE UNIQUE INDEX "Poi_slug_key" ON "Poi"("slug");

-- CreateIndex
CREATE INDEX "Poi_category_tier_idx" ON "Poi"("category", "tier");

-- CreateIndex
CREATE INDEX "Poi_region_province_idx" ON "Poi"("region", "province");

-- CreateIndex
CREATE INDEX "Poi_latitude_longitude_idx" ON "Poi"("latitude", "longitude");

-- CreateIndex
CREATE INDEX "Poi_ra9593Compliant_promotionTier_idx" ON "Poi"("ra9593Compliant", "promotionTier");

-- CreateIndex
CREATE INDEX "Poi_ownerUserId_idx" ON "Poi"("ownerUserId");

-- CreateIndex
CREATE UNIQUE INDEX "Amenity_code_key" ON "Amenity"("code");

-- CreateIndex
CREATE INDEX "HalalCertificate_poiId_status_idx" ON "HalalCertificate"("poiId", "status");

-- CreateIndex
CREATE INDEX "MerchantDish_poiId_idx" ON "MerchantDish"("poiId");

-- CreateIndex
CREATE INDEX "MerchantSupplier_poiId_idx" ON "MerchantSupplier"("poiId");

-- CreateIndex
CREATE INDEX "MerchantPhoto_poiId_idx" ON "MerchantPhoto"("poiId");

-- CreateIndex
CREATE INDEX "Review_poiId_moderationStatus_idx" ON "Review"("poiId", "moderationStatus");

-- CreateIndex
CREATE UNIQUE INDEX "Favorite_userId_poiId_key" ON "Favorite"("userId", "poiId");

-- CreateIndex
CREATE UNIQUE INDEX "MsmeApplication_applicationNumber_key" ON "MsmeApplication"("applicationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "MsmeApplication_claimTokenHash_key" ON "MsmeApplication"("claimTokenHash");

-- CreateIndex
CREATE UNIQUE INDEX "MsmeApplication_createdPoiId_key" ON "MsmeApplication"("createdPoiId");

-- CreateIndex
CREATE INDEX "MsmeApplication_status_idx" ON "MsmeApplication"("status");

-- CreateIndex
CREATE UNIQUE INDEX "TourPackage_packageCode_key" ON "TourPackage"("packageCode");

-- CreateIndex
CREATE UNIQUE INDEX "TourGuide_userId_key" ON "TourGuide"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "TourGuide_accreditationNumber_key" ON "TourGuide"("accreditationNumber");

-- CreateIndex
CREATE UNIQUE INDEX "PackageBooking_bookingReference_key" ON "PackageBooking"("bookingReference");

-- CreateIndex
CREATE UNIQUE INDEX "PackageBooking_voucherCode_key" ON "PackageBooking"("voucherCode");

-- CreateIndex
CREATE INDEX "PackageBooking_status_paymentStatus_idx" ON "PackageBooking"("status", "paymentStatus");

-- CreateIndex
CREATE INDEX "PackageBooking_userId_idx" ON "PackageBooking"("userId");

-- CreateIndex
CREATE INDEX "PackageBooking_assignedGuideId_idx" ON "PackageBooking"("assignedGuideId");

-- CreateIndex
CREATE INDEX "AuditLog_targetType_targetId_idx" ON "AuditLog"("targetType", "targetId");

-- CreateIndex
CREATE INDEX "AuditLog_createdAt_idx" ON "AuditLog"("createdAt");

-- AddForeignKey
ALTER TABLE "Poi" ADD CONSTRAINT "Poi_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PoiAmenity" ADD CONSTRAINT "PoiAmenity_poiId_fkey" FOREIGN KEY ("poiId") REFERENCES "Poi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PoiAmenity" ADD CONSTRAINT "PoiAmenity_amenityId_fkey" FOREIGN KEY ("amenityId") REFERENCES "Amenity"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HalalCertificate" ADD CONSTRAINT "HalalCertificate_poiId_fkey" FOREIGN KEY ("poiId") REFERENCES "Poi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "HalalCertificate" ADD CONSTRAINT "HalalCertificate_reviewedByUserId_fkey" FOREIGN KEY ("reviewedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantDish" ADD CONSTRAINT "MerchantDish_poiId_fkey" FOREIGN KEY ("poiId") REFERENCES "Poi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantSupplier" ADD CONSTRAINT "MerchantSupplier_poiId_fkey" FOREIGN KEY ("poiId") REFERENCES "Poi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MerchantPhoto" ADD CONSTRAINT "MerchantPhoto_poiId_fkey" FOREIGN KEY ("poiId") REFERENCES "Poi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_poiId_fkey" FOREIGN KEY ("poiId") REFERENCES "Poi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Review" ADD CONSTRAINT "Review_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Favorite" ADD CONSTRAINT "Favorite_poiId_fkey" FOREIGN KEY ("poiId") REFERENCES "Poi"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MsmeApplication" ADD CONSTRAINT "MsmeApplication_applicantUserId_fkey" FOREIGN KEY ("applicantUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MsmeApplication" ADD CONSTRAINT "MsmeApplication_createdPoiId_fkey" FOREIGN KEY ("createdPoiId") REFERENCES "Poi"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TourGuide" ADD CONSTRAINT "TourGuide_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageBooking" ADD CONSTRAINT "PackageBooking_tourPackageId_fkey" FOREIGN KEY ("tourPackageId") REFERENCES "TourPackage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageBooking" ADD CONSTRAINT "PackageBooking_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageBooking" ADD CONSTRAINT "PackageBooking_assignedGuideId_fkey" FOREIGN KEY ("assignedGuideId") REFERENCES "TourGuide"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageBooking" ADD CONSTRAINT "PackageBooking_verifiedByUserId_fkey" FOREIGN KEY ("verifiedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PackageBooking" ADD CONSTRAINT "PackageBooking_checkedInByGuideId_fkey" FOREIGN KEY ("checkedInByGuideId") REFERENCES "TourGuide"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AuditLog" ADD CONSTRAINT "AuditLog_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PlatformSetting" ADD CONSTRAINT "PlatformSetting_updatedByUserId_fkey" FOREIGN KEY ("updatedByUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
