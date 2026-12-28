import type { FastifyInstance } from 'fastify';
import type { HalalTier, PoiCategory, Prisma } from '@prisma/client';
import { createReviewSchema, haversineDistanceKm, poiFilterSchema } from '@vintago/shared';

const VALID_CATEGORIES = new Set<string>(['worship', 'church', 'dining', 'market', 'cultural', 'lodging']);
const VALID_TIERS = new Set<string>(['tier1', 'tier2', 'tier3', 'tier4']);

export async function recalculatePoiRating(
  prisma: Pick<FastifyInstance['prisma'], 'review' | 'poi'>,
  poiId: string
): Promise<void> {
  const agg = await prisma.review.aggregate({
    where: { poiId, moderationStatus: 'published' },
    _avg: { rating: true },
    _count: { id: true },
  });
  await prisma.poi.update({
    where: { id: poiId },
    data: {
      rating: agg._count.id > 0 && agg._avg.rating !== null ? Math.round(agg._avg.rating * 100) / 100 : 5.0,
      reviewCount: agg._count.id,
    },
  });
}

export async function registerPoiRoutes(app: FastifyInstance): Promise<void> {
  // Public POI Directory with Haversine distance & filtering
  app.get('/api/v1/pois', async (req, reply) => {
    const parsed = poiFilterSchema.safeParse(req.query);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Invalid query parameters',
      });
    }

    const { lat, lng, category, tier, province, region, search, radius_km } = parsed.data;
    const where: Prisma.PoiWhereInput = { isActive: true };

    if (region && region !== 'all') where.region = region;
    if (province && province !== 'all') where.province = province;
    if (category && category !== 'all' && VALID_CATEGORIES.has(category)) {
      where.category = category as PoiCategory;
    }
    if (tier && tier !== 'all' && VALID_TIERS.has(tier)) {
      where.tier = tier as HalalTier;
    }
    if (search.trim()) {
      const q = search.trim();
      where.OR = [
        { name: { contains: q, mode: 'insensitive' } },
        { cuisine: { contains: q, mode: 'insensitive' } },
        { address: { contains: q, mode: 'insensitive' } },
        { description: { contains: q, mode: 'insensitive' } },
        { province: { contains: q, mode: 'insensitive' } },
      ];
    }

    const pois = await app.prisma.poi.findMany({
      where,
      include: {
        amenities: { include: { amenity: true } },
        certificates: {
          where: { status: 'approved' },
          orderBy: { validUntil: 'desc' },
          take: 1,
        },
      },
    });

    let enriched = pois.map((p) => ({
      ...p,
      amenities: p.amenities.map((pa) => pa.amenity),
      activeCertificate: p.certificates[0] ?? null,
      distanceKm: haversineDistanceKm(lat, lng, p.latitude, p.longitude),
    }));

    if (radius_km) {
      enriched = enriched.filter((p) => p.distanceKm <= radius_km);
    }

    const promotedFirst = (req.query as Record<string, unknown>)?.promotedFirst === 'true';
    const promoWeight: Record<string, number> = { sponsored: 0, featured: 1, organic: 2 };
    enriched.sort((a, b) => {
      if (promotedFirst) {
        const wa = a.isPromoted && a.ra9593Compliant ? (promoWeight[a.promotionTier] ?? 2) : 2;
        const wb = b.isPromoted && b.ra9593Compliant ? (promoWeight[b.promotionTier] ?? 2) : 2;
        if (wa !== wb) return wa - wb;
      }
      return a.distanceKm - b.distanceKm;
    });

    reply.header('Cache-Control', 'public, max-age=30, stale-while-revalidate=60');
    return reply.send({
      success: true,
      count: enriched.length,
      data: enriched,
    });
  });

  // Public Single POI Detail (by customId, slug, or cuid id)
  app.get<{ Params: { id: string } }>('/api/v1/pois/:id', async (req, reply) => {
    const key = req.params.id;
    const poi = await app.prisma.poi.findFirst({
      where: {
        OR: [{ customId: key }, { slug: key }, { id: key }],
      },
      include: {
        amenities: { include: { amenity: true } },
        certificates: { orderBy: { createdAt: 'desc' } },
        dishes: { orderBy: [{ isSpecialty: 'desc' }, { sortOrder: 'asc' }] },
        suppliers: { orderBy: { createdAt: 'desc' } },
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
        reviews: {
          where: { moderationStatus: 'published' },
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
      },
    });

    if (!poi) {
      return reply.status(404).send({
        success: false,
        error: 'NOT_FOUND',
        message: 'Place not found in VintaGo Zamboanga registry.',
      });
    }

    return reply.send({
      success: true,
      data: {
        ...poi,
        amenities: poi.amenities.map((pa) => pa.amenity),
        activeCertificate: poi.certificates.find((c) => c.status === 'approved') ?? null,
      },
    });
  });

  // Authenticated Review Submission (immediately published per user decision)
  app.post<{ Params: { id: string } }>(
    '/api/v1/pois/:id/reviews',
    { preHandler: [app.authenticate] },
    async (req, reply) => {
      const parsed = createReviewSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Please provide a rating (1-5) and a review of at least 5 characters.',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const key = req.params.id;
      const poi = await app.prisma.poi.findFirst({
        where: { OR: [{ customId: key }, { slug: key }, { id: key }] },
      });
      if (!poi) {
        return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'Place not found.' });
      }

      const user = await app.prisma.user.findUnique({ where: { id: req.user.sub } });
      if (!user) {
        return reply.status(401).send({ success: false, error: 'UNAUTHORIZED', message: 'Account not found.' });
      }

      const review = await app.prisma.review.create({
        data: {
          poiId: poi.id,
          userId: user.id,
          authorName: user.fullName,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
          verifiedVisit: true,
          verifiedWudu: parsed.data.verifiedWudu,
          verifiedFemaleArea: parsed.data.verifiedFemaleArea,
          dishTags: parsed.data.dishTags ?? [],
          moderationStatus: 'published',
        },
      });

      await recalculatePoiRating(app.prisma, poi.id);

      return reply.status(201).send({
        success: true,
        message: 'Verified review published.',
        data: review,
      });
    }
  );

  // Authenticated Favorites
  app.get('/api/v1/my/favorites', { preHandler: [app.authenticate] }, async (req) => {
    const favorites = await app.prisma.favorite.findMany({
      where: { userId: req.user.sub },
      include: {
        poi: {
          include: {
            amenities: { include: { amenity: true } },
            certificates: { where: { status: 'approved' }, take: 1 },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    return {
      success: true,
      data: favorites.map((f) => ({
        id: f.id,
        poiId: f.poiId,
        createdAt: f.createdAt,
        poi: {
          ...f.poi,
          amenities: f.poi.amenities.map((pa) => pa.amenity),
          activeCertificate: f.poi.certificates[0] ?? null,
        },
      })),
    };
  });

  app.put<{ Params: { poiId: string } }>(
    '/api/v1/my/favorites/:poiId',
    { preHandler: [app.authenticate] },
    async (req, reply) => {
      const poi = await app.prisma.poi.findFirst({
        where: { OR: [{ id: req.params.poiId }, { customId: req.params.poiId }] },
      });
      if (!poi) {
        return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'Place not found.' });
      }

      const fav = await app.prisma.favorite.upsert({
        where: { userId_poiId: { userId: req.user.sub, poiId: poi.id } },
        update: {},
        create: { userId: req.user.sub, poiId: poi.id },
      });
      return reply.send({ success: true, data: fav });
    }
  );

  app.delete<{ Params: { poiId: string } }>(
    '/api/v1/my/favorites/:poiId',
    { preHandler: [app.authenticate] },
    async (req, reply) => {
      const poi = await app.prisma.poi.findFirst({
        where: { OR: [{ id: req.params.poiId }, { customId: req.params.poiId }] },
      });
      if (poi) {
        await app.prisma.favorite.deleteMany({
          where: { userId: req.user.sub, poiId: poi.id },
        });
      }
      return reply.send({ success: true, data: { removed: true } });
    }
  );
}
