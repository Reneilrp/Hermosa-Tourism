import type { FastifyInstance } from 'fastify';
import { computeMultiDayPrayers, EMERGENCY_CONTACTS } from '@vintago/shared';

export async function registerSyncRoutes(app: FastifyInstance): Promise<void> {
  app.get('/api/v1/sync/bundle', async (_req, reply) => {
    const [pois, packages, tourGuides] = await Promise.all([
      app.prisma.poi.findMany({
        where: { isActive: true },
        include: {
          amenities: { include: { amenity: true } },
          certificates: { where: { status: 'approved' }, orderBy: { validUntil: 'desc' }, take: 1 },
        },
        orderBy: [{ isPromoted: 'desc' }, { rating: 'desc' }],
      }),
      app.prisma.tourPackage.findMany({
        where: { isActive: true },
        orderBy: { sortOrder: 'asc' },
      }),
      app.prisma.tourGuide.findMany({
        orderBy: { rating: 'desc' },
      }),
    ]);

    const prayerSchedule = computeMultiDayPrayers(new Date(), 7);

    reply.header('Cache-Control', 'public, max-age=60, stale-while-revalidate=300');
    return reply.send({
      success: true,
      data: {
        version: '2026.2.0',
        syncedAt: new Date().toISOString(),
        regionsCovered: ['Region IX (Zamboanga Peninsula)', 'BARMM (ZAMBASULTA)'],
        pois: pois.map((p) => ({
          ...p,
          amenities: p.amenities.map((pa) => pa.amenity),
          activeCertificate: p.certificates[0] ?? null,
        })),
        packages,
        tourGuides,
        prayerSchedule,
        emergencyContacts: EMERGENCY_CONTACTS,
      },
    });
  });
}
