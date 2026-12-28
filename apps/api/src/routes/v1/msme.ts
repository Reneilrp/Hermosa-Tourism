import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { msmeClaimSchema, msmeRegisterSchema } from '@vintago/shared';
import { sha256Hex } from '../../lib/password.js';

export async function registerMsmeRoutes(app: FastifyInstance): Promise<void> {
  // Public MSME Halal Self-Declaration Application (Zero Login Required)
  app.post(
    '/api/v1/msme/register',
    { config: { rateLimit: { max: process.env.NODE_ENV === 'test' ? 100 : 10, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = msmeRegisterSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Please complete all required Halal Self-Declaration fields.',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const authUser = await app.optionalAuth(req);
      const d = parsed.data;
      const appNumber = `MSME-2026-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;

      const application = await app.prisma.msmeApplication.create({
        data: {
          applicationNumber: appNumber,
          applicantUserId: authUser?.sub ?? null,
          businessName: d.businessName,
          ownerName: d.ownerName,
          contactPhone: d.contactPhone,
          email: d.email || null,
          region: d.region,
          province: d.province,
          cityMunicipality: d.cityMunicipality,
          address: d.address,
          latitude: d.latitude ?? 6.9214,
          longitude: d.longitude ?? 122.079,
          category: d.category,
          targetTier: d.targetTier,
          cuisineSpecialty: d.cuisineSpecialty || null,
          meatSupplierName: d.meatSupplierName || null,
          strictlyNoPorkAlcohol: d.strictlyNoPorkAlcohol,
          hasPrayerCorner: d.hasPrayerCorner,
          kitchenPracticesDescription: d.kitchenPracticesDescription,
          photoAttachments: d.photoAttachments ?? [],
          status: 'pending',
        },
      });

      return reply.status(201).send({
        success: true,
        message: 'Your Halal Self-Declaration application has been submitted for LGU/NCMF verification.',
        data: application,
      });
    }
  );

  // Authenticated Single-Use MSME POI Claim (links approved guest MSME POI & upgrades tourist -> merchant)
  app.post('/api/v1/msme/claim', { preHandler: [app.authenticate] }, async (req, reply) => {
    const parsed = msmeClaimSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Valid claim token is required.',
      });
    }

    const tokenHash = sha256Hex(parsed.data.claimToken);
    const application = await app.prisma.msmeApplication.findUnique({
      where: { claimTokenHash: tokenHash },
      include: { createdPoi: true },
    });

    if (!application || !application.createdPoiId) {
      return reply.status(404).send({
        success: false,
        error: 'INVALID_CLAIM_TOKEN',
        message: 'Claim token not found.',
      });
    }

    if (application.claimedAt) {
      return reply.status(409).send({
        success: false,
        error: 'ALREADY_CLAIMED',
        message: 'This MSME listing has already been claimed.',
      });
    }

    if (application.claimExpiresAt && application.claimExpiresAt.getTime() < Date.now()) {
      return reply.status(400).send({
        success: false,
        error: 'CLAIM_EXPIRED',
        message: 'This claim link has expired. Contact Zamboanga City Tourism Admin to reissue.',
      });
    }

    const result = await app.prisma.$transaction(async (tx) => {
      const claimGuard = await tx.msmeApplication.updateMany({
        where: { id: application.id, claimedAt: null },
        data: {
          applicantUserId: req.user.sub,
          claimedAt: new Date(),
        },
      });
      if (claimGuard.count !== 1) {
        return null;
      }

      const currentUser = await tx.user.findUniqueOrThrow({ where: { id: req.user.sub } });
      const nextRole = currentUser.role === 'tourist' ? 'merchant' : currentUser.role;

      const updatedUser = await tx.user.update({
        where: { id: req.user.sub },
        data: { role: nextRole },
        select: {
          id: true,
          email: true,
          fullName: true,
          phone: true,
          nationality: true,
          role: true,
          persona: true,
          locale: true,
          currency: true,
          themePreference: true,
        },
      });

      const updatedPoi = await tx.poi.update({
        where: { id: application.createdPoiId! },
        data: { ownerUserId: req.user.sub },
      });

      await tx.auditLog.create({
        data: {
          actorUserId: req.user.sub,
          action: 'MSME_POI_CLAIMED',
          targetType: 'Poi',
          targetId: updatedPoi.id,
          metadata: { applicationNumber: application.applicationNumber },
        },
      });

      return { user: updatedUser, poi: updatedPoi };
    });

    if (!result) {
      return reply.status(409).send({
        success: false,
        error: 'ALREADY_CLAIMED',
        message: 'This MSME listing has already been claimed.',
      });
    }

    const freshToken = app.jwt.sign({
      sub: result.user.id,
      email: result.user.email,
      role: result.user.role,
    });

    return reply.send({
      success: true,
      message: `Ownership of ${result.poi.name} linked to your Merchant Hub!`,
      data: {
        token: freshToken,
        user: result.user,
        poi: result.poi,
      },
    });
  });
}
