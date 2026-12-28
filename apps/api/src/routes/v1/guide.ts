import type { FastifyInstance } from 'fastify';
import { guideCheckInSchema } from '@vintago/shared';
import { verifyVoucherToken } from '../../lib/voucher.js';

export async function registerGuideRoutes(app: FastifyInstance): Promise<void> {
  app.get(
    '/api/v1/guide/manifest',
    { preHandler: [app.requireRole(['guide', 'admin'])] },
    async (req) => {
      const guideProfile = await app.prisma.tourGuide.findFirst({
        where: { OR: [{ userId: req.user.sub }, { email: req.user.email }] },
      });

      if (req.user.role === 'guide' && !guideProfile) {
        return {
          success: true,
          data: {
            guide: null,
            stats: { totalBookings: 0, totalPax: 0, checkedInPax: 0, checkedInPct: 0 },
            bookings: [],
          },
        };
      }

      const bookings = await app.prisma.packageBooking.findMany({
        where: {
          status: { in: ['confirmed', 'checked_in', 'completed'] },
          ...(req.user.role === 'guide' && guideProfile ? { assignedGuideId: guideProfile.id } : {}),
        },
        include: { package: true, assignedGuide: true },
        orderBy: { travelDate: 'asc' },
      });

      const totalPax = bookings.reduce((s, b) => s + b.paxCount, 0);
      const checkedInPax = bookings.reduce((s, b) => s + (b.checkedInAt ? b.paxCount : 0), 0);

      return {
        success: true,
        data: {
          guide: guideProfile,
          stats: {
            totalBookings: bookings.length,
            totalPax,
            checkedInPax,
            checkedInPct: totalPax > 0 ? Math.round((checkedInPax / totalPax) * 100) : 0,
          },
          bookings: bookings.map(({ lookupTokenHash: _lth, ...rest }) => rest),
        },
      };
    }
  );

  app.post(
    '/api/v1/guide/check-in',
    { preHandler: [app.requireRole(['guide', 'admin'])] },
    async (req, reply) => {
      const parsed = guideCheckInSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Provide a scanned QR payload or booking reference.',
        });
      }

      let bookingRef = parsed.data.bookingReference?.trim().toUpperCase();
      if (parsed.data.qrPayload) {
        const verification = verifyVoucherToken(parsed.data.qrPayload);
        if (!verification.valid) {
          return reply.status(400).send({
            success: false,
            error: 'INVALID_QR_SIGNATURE',
            message: 'QR voucher signature is invalid or tampered. Do not admit without Tourism Desk verification.',
          });
        }
        bookingRef = verification.bookingReference;
      }

      const booking = await app.prisma.packageBooking.findUnique({
        where: { bookingReference: bookingRef! },
        include: { package: true, assignedGuide: true },
      });
      if (!booking) {
        return reply.status(404).send({
          success: false,
          error: 'BOOKING_NOT_FOUND',
          message: 'No matching tour booking found for that voucher.',
        });
      }

      if (booking.paymentStatus !== 'paid') {
        return reply.status(422).send({
          success: false,
          error: 'PAYMENT_UNVERIFIED',
          message: `Cannot check in booking ${booking.bookingReference}: payment status is ${booking.paymentStatus}.`,
        });
      }

      const guideProfile = await app.prisma.tourGuide.findFirst({
        where: { OR: [{ userId: req.user.sub }, { email: req.user.email }] },
      });

      const updated = await app.prisma.$transaction(async (tx) => {
        const res = await tx.packageBooking.update({
          where: { id: booking.id },
          data: {
            status: 'checked_in',
            checkedInAt: booking.checkedInAt ?? new Date(),
            checkedInByGuideId: guideProfile?.id ?? booking.assignedGuideId,
          },
          include: { package: true, assignedGuide: true },
        });

        await tx.auditLog.create({
          data: {
            actorUserId: req.user.sub,
            action: 'GUIDE_CHECK_IN',
            targetType: 'PackageBooking',
            targetId: booking.id,
            metadata: {
              bookingReference: booking.bookingReference,
              method: parsed.data.qrPayload ? 'qr_hmac' : 'manual_reference',
              paxCount: booking.paxCount,
            },
          },
        });
        return res;
      });

      const { lookupTokenHash: _lth, ...safeUpdated } = updated;
      return reply.send({
        success: true,
        message: `Checked in ${updated.userName} (${updated.paxCount} pax) for ${updated.package.title}.`,
        data: safeUpdated,
      });
    }
  );
}
