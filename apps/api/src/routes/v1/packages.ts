import crypto from 'node:crypto';
import type { FastifyInstance, FastifyRequest } from 'fastify';
import {
  bookingProofSchema,
  bookingRecoverSchema,
  computePackageBookingTotals,
  packageInquireSchema,
} from '@vintago/shared';
import { sha256Hex, timingSafeEqualHex } from '../../lib/password.js';
import { sendTransactionalEmail } from '../../lib/mailer.js';
import { resolveWebPublicOrigin } from '../../lib/googleOAuth.js';
import { signVoucherToken } from '../../lib/voucher.js';

function extractGuestToken(req: FastifyRequest, bodyToken?: string): string | null {
  const headerToken = req.headers['x-guest-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) return headerToken.trim();
  const q = req.query as Record<string, unknown> | undefined;
  if (typeof q?.token === 'string' && q.token.trim()) return q.token.trim();
  if (bodyToken && bodyToken.trim()) return bodyToken.trim();
  return null;
}

export async function registerPackageRoutes(app: FastifyInstance): Promise<void> {
  // Public Tour Package Catalog
  app.get('/api/v1/packages', async () => {
    const packages = await app.prisma.tourPackage.findMany({
      where: { isActive: true },
      orderBy: { sortOrder: 'asc' },
    });
    return { success: true, count: packages.length, data: packages };
  });

  app.get<{ Params: { id: string } }>('/api/v1/packages/:id', async (req, reply) => {
    const key = req.params.id;
    const pkg = await app.prisma.tourPackage.findFirst({
      where: { OR: [{ packageCode: key }, { id: key }] },
    });
    if (!pkg) {
      return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'Tour package not found.' });
    }
    return reply.send({ success: true, data: pkg });
  });

  // Public Accredited Tour Guides Roster
  app.get('/api/v1/tour-guides', async () => {
    const guides = await app.prisma.tourGuide.findMany({
      orderBy: { rating: 'desc' },
    });
    return { success: true, count: guides.length, data: guides };
  });

  // Public Receiving Payment Channel Details (from PlatformSetting singleton)
  app.get('/api/v1/settings/payment-channels', async () => {
    const settings = await app.prisma.platformSetting.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default' },
    });

    const apiPublic = process.env.API_PUBLIC_URL?.trim().replace(/\/+$/, '') || 'http://localhost:4000';
    const qrPhImageUrl = settings.qrPhImageKey
      ? settings.qrPhImageKey.startsWith('http') || settings.qrPhImageKey.startsWith('/')
        ? settings.qrPhImageKey
        : `${apiPublic}/api/v1/uploads/local/${settings.qrPhImageKey}`
      : null;

    return {
      success: true,
      data: {
        qrPhImageUrl,
        gcash: { accountName: settings.gcashAccountName, number: settings.gcashNumber },
        maya: { accountName: settings.mayaAccountName, number: settings.mayaNumber },
        landbank: {
          accountName: settings.landbankAccountName,
          accountNumber: settings.landbankAccountNumber,
          instructions: settings.landbankInstructions,
        },
        tourismDeskHotline: settings.tourismDeskHotline,
        activeChannels: ['gcash', 'maya', 'landbank_soa'],
        gatewayFeePhp: 0,
      },
    };
  });

  // Public/Guest or Authenticated Tour Package Booking Inquiry (Server-Authoritative Pricing)
  app.post('/api/v1/packages/inquire', async (req, reply) => {
    const parsed = packageInquireSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Invalid booking inquiry payload. Card payments are not active in v1; use GCash, Maya, or LandBank SOA.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const input = parsed.data;
    const pkg = await app.prisma.tourPackage.findFirst({
      where: {
        isActive: true,
        OR: [{ packageCode: input.packageCode }, { id: input.packageCode }],
      },
    });
    if (!pkg) {
      return reply.status(404).send({ success: false, error: 'PACKAGE_NOT_FOUND', message: 'Selected tour package is unavailable.' });
    }

    const authUser = await app.optionalAuth(req);
    const { basePrice, gatewayFee, totalAmountPaid } = computePackageBookingTotals(
      pkg.pricePhp,
      input.paxCount,
      input.paymentChannel
    );

    const ref = `PKG-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    const guestAccessToken = crypto.randomBytes(24).toString('base64url');
    const lookupTokenHash = sha256Hex(guestAccessToken);

    const isFreeDiy = basePrice === 0;
    const hasInitialProof = Boolean(input.proofOfPaymentUrl && input.paymentReference);
    const paymentStatus = isFreeDiy
      ? 'paid'
      : hasInitialProof
        ? 'pending_verification'
        : 'unpaid';
    const status = isFreeDiy ? 'confirmed' : 'pending';
    const voucherCode = isFreeDiy ? `VOUCH-${ref}` : null;
    const voucherQrToken = isFreeDiy ? signVoucherToken(ref) : null;

    const travelDate = input.travelDate && !Number.isNaN(Date.parse(input.travelDate))
      ? new Date(input.travelDate)
      : new Date(Date.now() + 3 * 24 * 60 * 60 * 1000);

    const roster =
      input.touristRoster && input.touristRoster.length > 0
        ? input.touristRoster
        : [{ fullName: input.userName, nationality: input.userNationality, isPwd: false }];

    const booking = await app.prisma.packageBooking.create({
      data: {
        bookingReference: ref,
        lookupTokenHash,
        tourPackageId: pkg.id,
        userId: authUser?.sub ?? null,
        userName: input.userName,
        userEmail: input.userEmail,
        userPhone: input.userPhone,
        userNationality: input.userNationality,
        userRole: input.userRole,
        paxCount: input.paxCount,
        touristRoster: roster,
        travelDate,
        currencyPreference: input.currencyPreference,
        paymentChannel: input.paymentChannel,
        paymentStatus,
        paymentReference: hasInitialProof ? input.paymentReference : null,
        proofOfPaymentUrl: hasInitialProof ? input.proofOfPaymentUrl : null,
        basePrice,
        gatewayFee,
        totalAmountPaid,
        voucherCode,
        voucherQrToken,
        paidAt: isFreeDiy ? new Date() : null,
        guideLanguagePreference: input.guideLanguagePreference,
        specialRequests: input.specialRequests || null,
        status,
        adminNotes: isFreeDiy
          ? 'Free DIY community pass issued immediately.'
          : hasInitialProof
            ? 'Payment proof attached at inquiry; awaiting Treasury verification.'
            : 'Booking registered; awaiting manual GCash/Maya/LandBank SOA proof upload.',
      },
      include: { package: true, assignedGuide: true },
    });

    const webOrigin = resolveWebPublicOrigin();
    const magicLink = `${webOrigin}/passes/${ref}?token=${encodeURIComponent(guestAccessToken)}`;
    await sendTransactionalEmail({
      to: booking.userEmail,
      subject: `VintaGo Tour Booking ${ref} — ${pkg.title}`,
      text: `Mabuhay ${booking.userName}! Your booking ${ref} (Total: PHP ${totalAmountPaid.toLocaleString()}) is registered. Upload payment proof or view your digital QR voucher anytime here: ${magicLink}`,
    });

    const { lookupTokenHash: _lth, ...safeBooking } = booking;
    return reply.status(201).send({
      success: true,
      message: isFreeDiy
        ? 'Free DIY tour pass issued!'
        : 'Tour booking inquiry created. Upload your GCash/Maya/LandBank receipt to complete verification.',
      data: {
        booking: safeBooking,
        guestAccessToken,
        magicLink,
      },
    });
  });

  // Guest Booking Magic-Link Recovery (rotates lookupTokenHash & re-emails link; non-enumerating)
  app.post(
    '/api/v1/packages/bookings/recover',
    { config: { rateLimit: { max: process.env.NODE_ENV === 'test' ? 100 : 5, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = bookingRecoverSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR', message: 'Booking reference and email required.' });
      }

      const booking = await app.prisma.packageBooking.findFirst({
        where: {
          bookingReference: parsed.data.bookingReference.toUpperCase(),
          userEmail: parsed.data.email,
        },
        include: { package: true },
      });

      if (booking) {
        const freshToken = crypto.randomBytes(24).toString('base64url');
        await app.prisma.packageBooking.update({
          where: { id: booking.id },
          data: { lookupTokenHash: sha256Hex(freshToken) },
        });
        const webOrigin = resolveWebPublicOrigin();
        await sendTransactionalEmail({
          to: booking.userEmail,
          subject: `VintaGo Access Link for Booking ${booking.bookingReference}`,
          text: `Access your booking status, upload payment proof, or view your QR voucher here: ${webOrigin}/passes/${booking.bookingReference}?token=${encodeURIComponent(freshToken)}`,
        });
      }

      return reply.send({
        success: true,
        message: 'If the booking reference and email match our records, a fresh access link has been sent.',
      });
    }
  );

  // Upload Manual Payment Proof (reusable capability token OR authenticated owner)
  app.post<{ Params: { ref: string } }>('/api/v1/packages/bookings/:ref/proof', async (req, reply) => {
    const parsed = bookingProofSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Payment channel, reference number, and receipt upload URL are required.',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const booking = await app.prisma.packageBooking.findUnique({
      where: { bookingReference: req.params.ref },
    });
    if (!booking) {
      return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'Booking not found.' });
    }

    const authUser = await app.optionalAuth(req);
    const rawGuestToken = extractGuestToken(req, parsed.data.guestAccessToken);
    const isOwner = Boolean(
      authUser &&
        ((booking.userId && authUser.sub === booking.userId) ||
          booking.userEmail.toLowerCase() === authUser.email.toLowerCase())
    );
    const isAdmin = authUser?.role === 'admin';
    const hasValidGuestToken = Boolean(
      rawGuestToken && booking.lookupTokenHash && timingSafeEqualHex(sha256Hex(rawGuestToken), booking.lookupTokenHash)
    );

    if (!isOwner && !isAdmin && !hasValidGuestToken) {
      return reply.status(403).send({
        success: false,
        error: 'FORBIDDEN',
        message: 'Valid booking owner session or guest access token is required.',
      });
    }

    if (booking.paymentStatus === 'paid') {
      return reply.status(409).send({
        success: false,
        error: 'ALREADY_PAID',
        message: 'This booking payment has already been verified.',
      });
    }

    const updated = await app.prisma.packageBooking.update({
      where: { id: booking.id },
      data: {
        paymentChannel: parsed.data.paymentChannel,
        paymentReference: parsed.data.paymentReference,
        proofOfPaymentUrl: parsed.data.proofOfPaymentUrl,
        paymentStatus: 'pending_verification',
        adminNotes: `Manual ${parsed.data.paymentChannel.toUpperCase()} proof submitted (${parsed.data.paymentReference}). Pending Tourism Treasury verification.`,
      },
      include: { package: true, assignedGuide: true },
    });

    const { lookupTokenHash: _lth, ...safeUpdated } = updated;
    return reply.send({
      success: true,
      message: 'Payment proof received! Zamboanga City Tourism Treasury will verify and issue your QR voucher.',
      data: safeUpdated,
    });
  });

  // Retrieve Official Digital Tour Voucher (Owner, Assigned Guide, Admin, or Reusable Guest Token)
  app.get<{ Params: { ref: string } }>('/api/v1/packages/bookings/:ref/voucher', async (req, reply) => {
    const key = req.params.ref;
    const booking = await app.prisma.packageBooking.findFirst({
      where: { OR: [{ bookingReference: key }, { voucherCode: key }] },
      include: { package: true, assignedGuide: true },
    });
    if (!booking) {
      return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'Booking or voucher not found.' });
    }

    const authUser = await app.optionalAuth(req);
    const rawGuestToken = extractGuestToken(req);
    const isOwner = Boolean(
      authUser &&
        ((booking.userId && authUser.sub === booking.userId) ||
          booking.userEmail.toLowerCase() === authUser.email.toLowerCase())
    );
    const isAdmin = authUser?.role === 'admin';
    let isAssignedGuide = false;
    if (authUser?.role === 'guide' && booking.assignedGuideId) {
      const guideProfile = await app.prisma.tourGuide.findFirst({
        where: { OR: [{ userId: authUser.sub }, { email: authUser.email }] },
        select: { id: true },
      });
      isAssignedGuide = Boolean(guideProfile && guideProfile.id === booking.assignedGuideId);
    }
    const hasValidGuestToken = Boolean(
      rawGuestToken && booking.lookupTokenHash && timingSafeEqualHex(sha256Hex(rawGuestToken), booking.lookupTokenHash)
    );

    if (!isOwner && !isAdmin && !isAssignedGuide && !hasValidGuestToken) {
      return reply.status(403).send({
        success: false,
        error: 'FORBIDDEN',
        message: 'Access token or booking owner authentication required.',
      });
    }

    const settings = await app.prisma.platformSetting.findUnique({ where: { id: 'default' } });
    const daysUntil = Math.ceil((booking.travelDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
    const reminderAlert =
      daysUntil <= 2
        ? `Tour departs in ${Math.max(0, daysUntil)} day(s)! Present this QR voucher and government IDs for all ${booking.paxCount} guest(s).`
        : `Tour scheduled in ${daysUntil} days. All verified inclusions are locked.`;

    return reply.send({
      success: true,
      data: {
        bookingReference: booking.bookingReference,
        voucherCode: booking.voucherCode,
        qrCodePayload: booking.voucherQrToken,
        status: booking.status,
        paymentStatus: booking.paymentStatus,
        paymentChannel: booking.paymentChannel,
        paymentReference: booking.paymentReference,
        proofOfPaymentUrl: booking.proofOfPaymentUrl,
        paidAt: booking.paidAt,
        checkedInAt: booking.checkedInAt,
        packageTitle: booking.package.title,
        packageCode: booking.package.codeLabel,
        travelDate: booking.travelDate.toISOString(),
        assemblyTime: booking.package.isPrayerAligned
          ? '04:30 AM (Fajr Assembly / Taluksangay Sunrise)'
          : '07:30 AM (City Tourism Reception)',
        pickupLocation: 'Zamboanga City Hall Tourism Reception Desk / Accredited Hotel Terminal',
        paxCount: booking.paxCount,
        leadTouristName: booking.userName,
        leadPhone: booking.userPhone,
        guestRoster: booking.touristRoster,
        assignedGuide: booking.assignedGuide
          ? {
              name: booking.assignedGuide.name,
              accreditationNumber: booking.assignedGuide.accreditationNumber,
              contactPhone: booking.assignedGuide.contactPhone,
            }
          : {
              name: 'City Tourism Dispatch Desk',
              accreditationNumber: 'DOT-IX-DISPATCH',
              contactPhone: settings?.tourismDeskHotline ?? '+63 62 991 2656',
            },
        financialBreakdown: {
          basePrice: booking.basePrice,
          gatewayFee: booking.gatewayFee,
          totalAmountPaid: booking.totalAmountPaid,
          currency: booking.currencyPreference,
        },
        statutoryInclusions: booking.package.inclusionsMatrix,
        reminderAlert,
        adminNotes: booking.adminNotes,
        securityNotice: 'Strict zero on-site cash policy. Do not pay fees to unauthorized handlers or personal accounts.',
      },
    });
  });

  // Authenticated Traveler's Bookings & Vouchers
  app.get('/api/v1/my/bookings', { preHandler: [app.authenticate] }, async (req) => {
    const bookings = await app.prisma.packageBooking.findMany({
      where: {
        OR: [{ userId: req.user.sub }, { userEmail: req.user.email }],
      },
      include: { package: true, assignedGuide: true },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: bookings.map(({ lookupTokenHash: _lth, ...rest }) => rest),
    };
  });
}
