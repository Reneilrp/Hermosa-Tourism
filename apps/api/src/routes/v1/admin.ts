import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  bookingVerifyPaymentSchema,
  createPoiSchema,
  msmeStatusSchema,
  platformSettingsSchema,
  promotePoiSchema,
} from '@vintago/shared';
import { hashPassword, sha256Hex } from '../../lib/password.js';
import { signVoucherToken } from '../../lib/voucher.js';
import { sendTransactionalEmail } from '../../lib/mailer.js';
import { resolveWebPublicOrigin } from '../../lib/googleOAuth.js';
import { recalculatePoiRating } from './pois.js';

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);
}

export function escapeCsvCell(val: unknown): string {
  let s = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (/[,"\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export async function registerAdminRoutes(app: FastifyInstance): Promise<void> {
  const adminOnly = [app.requireRole(['admin'])];

  // Overview KPIs
  app.get('/api/v1/admin/overview', { preHandler: adminOnly }, async () => {
    const [
      totalPois,
      ra9593CompliantPois,
      promotedPois,
      pendingMsmeApps,
      pendingPaymentProofs,
      totalBookings,
      revenueAgg,
      activeGuides,
      pendingCerts,
    ] = await Promise.all([
      app.prisma.poi.count({ where: { isActive: true } }),
      app.prisma.poi.count({ where: { isActive: true, ra9593Compliant: true } }),
      app.prisma.poi.count({ where: { isActive: true, isPromoted: true } }),
      app.prisma.msmeApplication.count({ where: { status: 'pending' } }),
      app.prisma.packageBooking.count({ where: { paymentStatus: 'pending_verification' } }),
      app.prisma.packageBooking.count(),
      app.prisma.packageBooking.aggregate({
        where: { paymentStatus: 'paid' },
        _sum: { totalAmountPaid: true },
      }),
      app.prisma.tourGuide.count({ where: { status: { not: 'inactive' } } }),
      app.prisma.halalCertificate.count({ where: { status: 'under_review' } }),
    ]);

    return {
      success: true,
      data: {
        totalPois,
        ra9593CompliantPois,
        promotedPois,
        pendingMsmeApps,
        pendingPaymentProofs,
        totalBookings,
        verifiedRevenuePhp: revenueAgg._sum.totalAmountPaid ?? 0,
        activeGuides,
        pendingCerts,
      },
    };
  });

  // Admin POI List (includes active & inactive POIs) + CRUD & RA 9593 Promotion Gate
  app.get('/api/v1/admin/pois', { preHandler: adminOnly }, async () => {
    const pois = await app.prisma.poi.findMany({
      include: { certificates: { where: { status: 'approved' }, take: 1 } },
      orderBy: [{ isActive: 'desc' }, { isPromoted: 'desc' }, { name: 'asc' }],
    });
    return { success: true, count: pois.length, data: pois };
  });

  app.post('/api/v1/admin/pois', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = createPoiSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors });
    }
    const d = parsed.data;
    const suffix = crypto.randomBytes(2).toString('hex');
    const customId = d.customId || `poi-${slugify(d.name)}-${suffix}`;
    const slug = `${slugify(d.name)}-${suffix}`;
    const ra9593Compliant = Boolean(d.accreditationNumber?.trim() || d.mayorsPermitNumber?.trim());

    const poi = await app.prisma.poi.create({
      data: {
        ...d,
        customId,
        slug,
        popularItems: d.popularItems ?? [],
        ra9593Compliant,
      },
    });

    await app.prisma.auditLog.create({
      data: { actorUserId: req.user.sub, action: 'POI_CREATED', targetType: 'Poi', targetId: poi.id, metadata: { name: poi.name } },
    });

    return reply.status(201).send({ success: true, data: poi });
  });

  app.patch<{ Params: { id: string } }>('/api/v1/admin/pois/:id', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = createPoiSchema.partial().safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const poi = await app.prisma.poi.findFirst({ where: { OR: [{ id: req.params.id }, { customId: req.params.id }] } });
    if (!poi) return reply.status(404).send({ success: false, error: 'NOT_FOUND' });

    const nextAcc = (parsed.data.accreditationNumber !== undefined ? parsed.data.accreditationNumber : poi.accreditationNumber)?.trim() || '';
    const nextMay = (parsed.data.mayorsPermitNumber !== undefined ? parsed.data.mayorsPermitNumber : poi.mayorsPermitNumber)?.trim() || '';

    if ((poi.isPromoted || poi.promotionTier !== 'organic') && !nextAcc && !nextMay) {
      return reply.status(422).send({
        success: false,
        error: 'RA_9593_COMPLIANCE_ERROR',
        message:
          'Cannot clear DOT Accreditation and Mayor\'s Business Permit while this establishment is actively promoted. Demote to organic first.',
      });
    }

    const updated = await app.prisma.poi.update({
      where: { id: poi.id },
      data: {
        ...parsed.data,
        ...(parsed.data.accreditationNumber !== undefined ? { accreditationNumber: nextAcc || null } : {}),
        ...(parsed.data.mayorsPermitNumber !== undefined ? { mayorsPermitNumber: nextMay || null } : {}),
        ra9593Compliant: Boolean(nextAcc || nextMay),
      },
    });
    return reply.send({ success: true, data: updated });
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/pois/:id', { preHandler: adminOnly }, async (req, reply) => {
    const poi = await app.prisma.poi.findFirst({ where: { OR: [{ id: req.params.id }, { customId: req.params.id }] } });
    if (!poi) return reply.status(404).send({ success: false, error: 'NOT_FOUND' });

    await app.prisma.poi.delete({ where: { id: poi.id } });
    await app.prisma.auditLog.create({
      data: { actorUserId: req.user.sub, action: 'POI_DELETED', targetType: 'Poi', targetId: poi.id, metadata: { name: poi.name } },
    });
    return reply.send({ success: true, data: { deleted: true } });
  });

  // Statutory RA 9593 Promotion Enforcement Gate
  app.put<{ Params: { id: string } }>('/api/v1/admin/pois/:id/promotion', { preHandler: adminOnly }, async (req, reply) => {
    const poi = await app.prisma.poi.findFirst({
      where: { OR: [{ id: req.params.id }, { customId: req.params.id }] },
    });
    if (!poi) return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'Place not found.' });

    const parsed = promotePoiSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors });
    }

    const d = parsed.data;
    const requestedTier = d.promotionTier ?? (d.isPromoted ? 'featured' : 'organic');
    const wantsPromotion = d.isPromoted || requestedTier !== 'organic';

    const effectiveAcc = (d.accreditationNumber !== undefined ? d.accreditationNumber : poi.accreditationNumber)?.trim() || '';
    const effectiveMayor = (d.mayorsPermitNumber !== undefined ? d.mayorsPermitNumber : poi.mayorsPermitNumber)?.trim() || '';

    if (wantsPromotion && !effectiveAcc && !effectiveMayor) {
      return reply.status(422).send({
        success: false,
        error: 'RA_9593_COMPLIANCE_ERROR',
        message:
          "Statutory Compliance Violation (RA 9593): Under Republic Act No. 9593 (The Tourism Act of 2009), tourism establishments cannot receive official marketing promotion or featured placement without a valid DOT Accreditation or LGU Mayor's Business Permit.",
        requirements: {
          dotAccreditationRequired: true,
          mayorsPermitRequired: true,
          legalBasis: 'Republic Act No. 9593 Section 39 & DOT Memorandum Circular No. 2020-002',
        },
      });
    }

    const updated = await app.prisma.$transaction(async (tx) => {
      const res = await tx.poi.update({
        where: { id: poi.id },
        data: {
          accreditationNumber: effectiveAcc || null,
          mayorsPermitNumber: effectiveMayor || null,
          ...(d.dtiSecRegistration !== undefined ? { dtiSecRegistration: d.dtiSecRegistration || null } : {}),
          ...(d.promotionExpiresAt !== undefined
            ? { promotionExpiresAt: d.promotionExpiresAt ? new Date(d.promotionExpiresAt) : null }
            : {}),
          ...(d.sponsorshipNotes !== undefined ? { sponsorshipNotes: d.sponsorshipNotes || null } : {}),
          isPromoted: wantsPromotion,
          promotionTier: wantsPromotion ? (requestedTier === 'organic' ? 'featured' : requestedTier) : 'organic',
          ra9593Compliant: Boolean(effectiveAcc || effectiveMayor),
        },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: req.user.sub,
          action: 'RA9593_PROMOTION_UPDATED',
          targetType: 'Poi',
          targetId: poi.id,
          metadata: { isPromoted: res.isPromoted, promotionTier: res.promotionTier, accreditationNumber: res.accreditationNumber },
        },
      });
      return res;
    });

    return reply.send({ success: true, data: updated });
  });

  // MSME Applications Queue & Transactional Approval (Auto-POI + Halal Cert + Claim Token)
  app.get<{ Querystring: { status?: string } }>('/api/v1/admin/msme/applications', { preHandler: adminOnly }, async (req) => {
    const status = req.query.status;
    const apps = await app.prisma.msmeApplication.findMany({
      where: status && status !== 'all' && ['pending', 'approved', 'rejected'].includes(status)
        ? { status: status as 'pending' | 'approved' | 'rejected' }
        : undefined,
      include: { createdPoi: true },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: apps };
  });

  app.patch<{ Params: { id: string } }>('/api/v1/admin/msme/applications/:id/status', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = msmeStatusSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const application = await app.prisma.msmeApplication.findUnique({ where: { id: req.params.id } });
    if (!application) return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'Application not found.' });

    let issuedClaimToken: string | null = null;

    const updated = await app.prisma.$transaction(async (tx) => {
      let createdPoiId = application.createdPoiId;
      let claimTokenHash = application.claimTokenHash;
      let claimExpiresAt = application.claimExpiresAt;

      if (parsed.data.status === 'approved' && !createdPoiId) {
        const suffix = crypto.randomBytes(2).toString('hex');
        const poi = await tx.poi.create({
          data: {
            customId: `poi-msme-${slugify(application.businessName)}-${suffix}`,
            slug: `${slugify(application.businessName)}-${suffix}`,
            name: application.businessName,
            category: application.category,
            tier: application.targetTier,
            region: application.region,
            province: application.province,
            cityMunicipality: application.cityMunicipality,
            latitude: application.latitude ?? 6.9214,
            longitude: application.longitude ?? 122.079,
            address: application.address,
            phone: application.contactPhone,
            cuisine: application.cuisineSpecialty || 'Authentic Muslim-Friendly Dining',
            priceRange: '₱',
            operatingHours: '08:00 AM - 08:00 PM Daily',
            imageUrl: application.photoAttachments?.[0] || '/images/dish-satti.jpg',
            description: application.kitchenPracticesDescription,
            hasPrayerRoom: application.hasPrayerCorner,
            supplierName: application.meatSupplierName,
            ownerUserId: application.applicantUserId,
            isVerified: true,
            isActive: true,
          },
        });
        createdPoiId = poi.id;

        await tx.halalCertificate.create({
          data: {
            poiId: poi.id,
            certBody: 'Community Halal Self-Declaration (Verified by LGU/NCMF Admin)',
            certNumber: application.applicationNumber,
            status: 'approved',
            validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
            reviewedByUserId: req.user.sub,
          },
        });

        if (application.applicantUserId) {
          const applicant = await tx.user.findUnique({ where: { id: application.applicantUserId } });
          if (applicant && applicant.role === 'tourist') {
            await tx.user.update({ where: { id: applicant.id }, data: { role: 'merchant' } });
          }
        } else {
          issuedClaimToken = crypto.randomBytes(24).toString('base64url');
          claimTokenHash = sha256Hex(issuedClaimToken);
          claimExpiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
        }
      } else if (parsed.data.status === 'rejected' && createdPoiId) {
        await tx.poi.update({
          where: { id: createdPoiId },
          data: { isActive: false, isPromoted: false, promotionTier: 'organic' },
        });
        await tx.halalCertificate.updateMany({
          where: { poiId: createdPoiId, certNumber: application.applicationNumber },
          data: { status: 'rejected', reviewedByUserId: req.user.sub },
        });
        claimTokenHash = null;
        claimExpiresAt = null;
      }

      const appRes = await tx.msmeApplication.update({
        where: { id: application.id },
        data: {
          status: parsed.data.status,
          adminNotes: parsed.data.adminNotes ?? application.adminNotes,
          createdPoiId,
          claimTokenHash,
          claimExpiresAt,
        },
        include: { createdPoi: true },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: req.user.sub,
          action: `MSME_APPLICATION_${parsed.data.status.toUpperCase()}`,
          targetType: 'MsmeApplication',
          targetId: application.id,
          metadata: { businessName: application.businessName, createdPoiId },
        },
      });

      return appRes;
    });

    if (issuedClaimToken && application.email) {
      const webOrigin = resolveWebPublicOrigin();
      await sendTransactionalEmail({
        to: application.email,
        subject: `VintaGo MSME Approved — Claim ${application.businessName}`,
        text: `Congratulations! ${application.businessName} is now live on VintaGo. Claim your Merchant Hub at: ${webOrigin}/msme/claim?token=${encodeURIComponent(issuedClaimToken)}`,
      });
    }

    return reply.send({
      success: true,
      data: { application: updated, claimToken: issuedClaimToken },
    });
  });

  // Halal Certificates Audit Queue
  app.get('/api/v1/admin/certificates', { preHandler: adminOnly }, async () => {
    const certs = await app.prisma.halalCertificate.findMany({
      include: { poi: { select: { id: true, customId: true, name: true, tier: true, province: true } } },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: certs };
  });

  app.patch<{ Params: { id: string } }>('/api/v1/admin/certificates/:id', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = z.object({ status: z.enum(['approved', 'under_review', 'expired', 'rejected']) }).safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const cert = await app.prisma.halalCertificate.update({
      where: { id: req.params.id },
      data: { status: parsed.data.status, reviewedByUserId: req.user.sub },
    });
    await app.prisma.auditLog.create({
      data: { actorUserId: req.user.sub, action: 'CERTIFICATE_AUDITED', targetType: 'HalalCertificate', targetId: cert.id, metadata: { status: cert.status } },
    });
    return reply.send({ success: true, data: cert });
  });

  // Admin Tour Packages Update
  app.put<{ Params: { id: string } }>('/api/v1/admin/packages/:id', { preHandler: adminOnly }, async (req, reply) => {
    const pkg = await app.prisma.tourPackage.findFirst({ where: { OR: [{ id: req.params.id }, { packageCode: req.params.id }] } });
    if (!pkg) return reply.status(404).send({ success: false, error: 'NOT_FOUND' });

    const parsed = z
      .object({
        title: z.string().trim().min(2).max(200).optional(),
        tagline: z.string().trim().max(400).optional(),
        badge: z.string().trim().max(100).optional(),
        pricePhp: z.coerce.number().min(0).optional(),
        duration: z.string().trim().max(100).optional(),
        isActive: z.boolean().optional(),
        isPrayerAligned: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const updated = await app.prisma.tourPackage.update({ where: { id: pkg.id }, data: parsed.data });
    return reply.send({ success: true, data: updated });
  });

  // Admin Bookings & Payment Proof Verification
  app.get<{ Querystring: { status?: string; search?: string } }>('/api/v1/admin/bookings', { preHandler: adminOnly }, async (req) => {
    const { status, search } = req.query;
    const bookings = await app.prisma.packageBooking.findMany({
      where: {
        ...(status && status !== 'all' ? { status: status as 'pending' | 'confirmed' | 'checked_in' | 'completed' | 'cancelled' } : {}),
        ...(search?.trim()
          ? {
              OR: [
                { bookingReference: { contains: search.trim(), mode: 'insensitive' } },
                { userName: { contains: search.trim(), mode: 'insensitive' } },
                { userEmail: { contains: search.trim(), mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      include: { package: true, assignedGuide: true },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: bookings.map(({ lookupTokenHash: _lth, ...rest }) => rest) };
  });

  app.patch<{ Params: { id: string } }>('/api/v1/admin/bookings/:id/verify-payment', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = bookingVerifyPaymentSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const booking = await app.prisma.packageBooking.findUnique({ where: { id: req.params.id }, include: { package: true } });
    if (!booking) return reply.status(404).send({ success: false, error: 'NOT_FOUND' });

    if (parsed.data.decision === 'reject' && booking.paymentStatus === 'paid') {
      return reply.status(409).send({
        success: false,
        error: 'ALREADY_PAID',
        message: 'Cannot reject a booking whose payment has already been verified and issued a voucher.',
      });
    }

    const updated = await app.prisma.$transaction(async (tx) => {
      if (parsed.data.decision === 'approve') {
        let guideId = parsed.data.assignedGuideId ?? booking.assignedGuideId;
        if (!guideId) {
          const avail = await tx.tourGuide.findFirst({ where: { status: 'available' }, orderBy: { rating: 'desc' } });
          guideId = avail?.id ?? null;
        }
        const voucherCode = booking.voucherCode ?? `VOUCH-${booking.bookingReference}`;
        const voucherQrToken = booking.voucherQrToken ?? signVoucherToken(booking.bookingReference);

        const res = await tx.packageBooking.update({
          where: { id: booking.id },
          data: {
            paymentStatus: 'paid',
            status: 'confirmed',
            voucherCode,
            voucherQrToken,
            assignedGuideId: guideId,
            paidAt: booking.paidAt ?? new Date(),
            verifiedByUserId: req.user.sub,
            adminNotes: parsed.data.adminNotes ?? 'Payment verified by Tourism Treasury. Digital QR voucher issued.',
          },
          include: { package: true, assignedGuide: true },
        });
        await tx.auditLog.create({
          data: { actorUserId: req.user.sub, action: 'PAYMENT_VERIFIED', targetType: 'PackageBooking', targetId: booking.id, metadata: { ref: booking.bookingReference, voucherCode } },
        });
        return res;
      } else {
        const res = await tx.packageBooking.update({
          where: { id: booking.id },
          data: {
            paymentStatus: 'rejected',
            verifiedByUserId: req.user.sub,
            adminNotes: parsed.data.adminNotes ?? 'Payment proof could not be verified. Please re-upload a clear receipt.',
          },
          include: { package: true, assignedGuide: true },
        });
        await tx.auditLog.create({
          data: { actorUserId: req.user.sub, action: 'PAYMENT_REJECTED', targetType: 'PackageBooking', targetId: booking.id, metadata: { ref: booking.bookingReference } },
        });
        return res;
      }
    });

    const webOrigin = resolveWebPublicOrigin();
    await sendTransactionalEmail({
      to: updated.userEmail,
      subject:
        parsed.data.decision === 'approve'
          ? `VintaGo Voucher Ready — ${updated.bookingReference}`
          : `VintaGo Payment Proof Needs Attention — ${updated.bookingReference}`,
      text:
        parsed.data.decision === 'approve'
          ? `Your payment for ${updated.package.title} (${updated.bookingReference}) is verified! Voucher Code: ${updated.voucherCode}. Open your digital QR voucher at: ${webOrigin}/passes/${updated.bookingReference}`
          : `Your payment proof for ${updated.bookingReference} was returned: ${updated.adminNotes}. Use your booking access link to re-upload.`,
    });

    const { lookupTokenHash: _lth, ...safe } = updated;
    return reply.send({ success: true, data: safe });
  });

  app.patch<{ Params: { id: string } }>('/api/v1/admin/bookings/:id/status', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = z
      .object({
        status: z.enum(['pending', 'confirmed', 'checked_in', 'completed', 'cancelled']).optional(),
        assignedGuideId: z.string().cuid().nullable().optional(),
        adminNotes: z.string().max(500).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const updated = await app.prisma.packageBooking.update({
      where: { id: req.params.id },
      data: parsed.data,
      include: { package: true, assignedGuide: true },
    });
    const { lookupTokenHash: _lth, ...safe } = updated;
    return reply.send({ success: true, data: safe });
  });

  // Admin Review Moderation
  app.get('/api/v1/admin/reviews', { preHandler: adminOnly }, async () => {
    const reviews = await app.prisma.review.findMany({
      include: { poi: { select: { id: true, customId: true, name: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { success: true, data: reviews };
  });

  app.patch<{ Params: { id: string } }>('/api/v1/admin/reviews/:id', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = z.object({ moderationStatus: z.enum(['published', 'pending', 'hidden']) }).safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const review = await app.prisma.$transaction(async (tx) => {
      const updated = await tx.review.update({
        where: { id: req.params.id },
        data: { moderationStatus: parsed.data.moderationStatus },
      });
      await recalculatePoiRating(tx, updated.poiId);
      return updated;
    });
    return reply.send({ success: true, data: review });
  });

  // Admin Users & Tour Guides Provisioning CRUD
  app.get('/api/v1/admin/users', { preHandler: adminOnly }, async () => {
    const users = await app.prisma.user.findMany({
      select: { id: true, email: true, fullName: true, phone: true, role: true, isActive: true, createdAt: true },
      orderBy: { createdAt: 'desc' },
    });
    return { success: true, data: users };
  });

  app.post('/api/v1/admin/users', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = z
      .object({
        fullName: z.string().trim().min(2).max(120),
        email: z.string().trim().toLowerCase().email(),
        password: z.string().min(8).max(128),
        role: z.enum(['tourist', 'merchant', 'guide', 'admin']),
        phone: z.string().trim().max(40).optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const exists = await app.prisma.user.findUnique({ where: { email: parsed.data.email } });
    if (exists) return reply.status(409).send({ success: false, error: 'EMAIL_EXISTS' });

    const user = await app.prisma.user.create({
      data: {
        fullName: parsed.data.fullName,
        email: parsed.data.email,
        passwordHash: await hashPassword(parsed.data.password),
        role: parsed.data.role,
        phone: parsed.data.phone ?? null,
      },
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });
    return reply.status(201).send({ success: true, data: user });
  });

  app.patch<{ Params: { id: string } }>('/api/v1/admin/users/:id', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = z
      .object({
        role: z.enum(['tourist', 'merchant', 'guide', 'admin']).optional(),
        isActive: z.boolean().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    if (req.params.id === req.user.sub && (parsed.data.isActive === false || (parsed.data.role && parsed.data.role !== 'admin'))) {
      return reply.status(400).send({
        success: false,
        error: 'SELF_MODIFICATION_BLOCKED',
        message: 'Administrators cannot disable or demote their own account.',
      });
    }

    const user = await app.prisma.user.update({
      where: { id: req.params.id },
      data: parsed.data,
      select: { id: true, email: true, fullName: true, role: true, isActive: true },
    });
    return reply.send({ success: true, data: user });
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/users/:id', { preHandler: adminOnly }, async (req, reply) => {
    if (req.params.id === req.user.sub) {
      return reply.status(400).send({ success: false, error: 'SELF_DELETE_BLOCKED', message: 'Cannot delete your own admin account.' });
    }
    await app.prisma.user.delete({ where: { id: req.params.id } });
    return reply.send({ success: true, data: { deleted: true } });
  });

  app.get('/api/v1/admin/guides', { preHandler: adminOnly }, async () => {
    const guides = await app.prisma.tourGuide.findMany({ orderBy: { createdAt: 'desc' } });
    return { success: true, data: guides };
  });

  app.post('/api/v1/admin/guides', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = z
      .object({
        name: z.string().trim().min(2).max(140),
        accreditationNumber: z.string().trim().min(3).max(80),
        languages: z.array(z.string().trim()).default(['English']),
        contactPhone: z.string().trim().max(40).optional(),
        email: z.string().trim().email().optional(),
        specialties: z.string().trim().max(300).optional(),
        userId: z.string().cuid().nullable().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const guide = await app.prisma.tourGuide.create({ data: parsed.data });
    return reply.status(201).send({ success: true, data: guide });
  });

  app.patch<{ Params: { id: string } }>('/api/v1/admin/guides/:id', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = z
      .object({
        status: z.enum(['available', 'on_tour', 'inactive']).optional(),
        contactPhone: z.string().trim().max(40).optional(),
        specialties: z.string().trim().max(300).optional(),
        userId: z.string().cuid().nullable().optional(),
      })
      .safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const guide = await app.prisma.tourGuide.update({ where: { id: req.params.id }, data: parsed.data });
    return reply.send({ success: true, data: guide });
  });

  app.delete<{ Params: { id: string } }>('/api/v1/admin/guides/:id', { preHandler: adminOnly }, async (req, reply) => {
    await app.prisma.tourGuide.delete({ where: { id: req.params.id } });
    return reply.send({ success: true, data: { deleted: true } });
  });

  // Admin Platform Settings (Treasury QR Ph & Payment Channels)
  app.get('/api/v1/admin/settings', { preHandler: adminOnly }, async () => {
    const settings = await app.prisma.platformSetting.upsert({
      where: { id: 'default' },
      update: {},
      create: { id: 'default' },
    });
    return { success: true, data: settings };
  });

  app.patch('/api/v1/admin/settings', { preHandler: adminOnly }, async (req, reply) => {
    const parsed = platformSettingsSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const settings = await app.prisma.platformSetting.upsert({
      where: { id: 'default' },
      update: { ...parsed.data, updatedByUserId: req.user.sub },
      create: { id: 'default', ...parsed.data, updatedByUserId: req.user.sub },
    });
    return reply.send({ success: true, data: settings });
  });

  // DOT / NCMF Registry Export (CSV or JSON)
  app.get<{ Querystring: { format?: string } }>('/api/v1/admin/export/registry', { preHandler: adminOnly }, async (req, reply) => {
    const pois = await app.prisma.poi.findMany({
      include: { certificates: { where: { status: 'approved' }, take: 1 } },
      orderBy: [{ region: 'asc' }, { province: 'asc' }, { name: 'asc' }],
    });

    if (req.query.format === 'csv') {
      const headers = [
        'customId',
        'name',
        'category',
        'tier',
        'region',
        'province',
        'address',
        'ra9593Compliant',
        'accreditationNumber',
        'mayorsPermitNumber',
        'promotionTier',
        'halalCertNumber',
      ];
      const rows = pois.map((p) =>
        [
          p.customId,
          p.name,
          p.category,
          p.tier,
          p.region,
          p.province,
          p.address,
          p.ra9593Compliant,
          p.accreditationNumber ?? '',
          p.mayorsPermitNumber ?? '',
          p.promotionTier,
          p.certificates[0]?.certNumber ?? '',
        ]
          .map(escapeCsvCell)
          .join(',')
      );
      reply.header('Content-Type', 'text/csv; charset=utf-8');
      reply.header('Content-Disposition', 'attachment; filename="vintago-regional-registry.csv"');
      return reply.send([headers.join(','), ...rows].join('\n'));
    }

    return reply.send({ success: true, exportedAt: new Date().toISOString(), count: pois.length, data: pois });
  });

  // Admin Governance Audit Log
  app.get('/api/v1/admin/audit-logs', { preHandler: adminOnly }, async () => {
    const logs = await app.prisma.auditLog.findMany({
      include: { actor: { select: { id: true, email: true, fullName: true, role: true } } },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    return { success: true, data: logs };
  });
}
