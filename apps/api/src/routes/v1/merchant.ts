import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import {
  isSafeAssetUrl,
  merchantDishSchema,
  merchantPoiPatchSchema,
  merchantSupplierSchema,
} from '@vintago/shared';

const safeUrl = z.string().trim().min(4).max(500).refine(isSafeAssetUrl, {
  message: 'URL must be a safe HTTPS or local upload/image path',
});

const merchantPhotoSchema = z.object({
  category: z.enum(['facade', 'dining', 'musalla', 'kitchen', 'other']).default('dining'),
  title: z.string().trim().min(2).max(160),
  url: safeUrl,
  isCover: z.boolean().default(false),
});

const merchantCertSchema = z.object({
  certBody: z.string().trim().min(2).max(160),
  certNumber: z.string().trim().min(2).max(120),
  validUntil: z.string().optional(),
  documentUrl: safeUrl.optional(),
});

export async function registerMerchantRoutes(app: FastifyInstance): Promise<void> {
  const guard = [app.requireRole(['merchant'])];

  async function requireOwnedPoi(userId: string, poiId: string) {
    const poi = await app.prisma.poi.findFirst({
      where: { OR: [{ id: poiId }, { customId: poiId }] },
    });
    if (!poi) return { status: 404 as const, poi: null };
    if (poi.ownerUserId !== userId) return { status: 403 as const, poi: null };
    return { status: 200 as const, poi };
  }

  // List all POIs owned by the signed-in merchant (1:many support)
  app.get('/api/v1/merchant/pois', { preHandler: guard }, async (req) => {
    const pois = await app.prisma.poi.findMany({
      where: { ownerUserId: req.user.sub },
      include: {
        amenities: { include: { amenity: true } },
        certificates: { orderBy: { createdAt: 'desc' } },
        dishes: { orderBy: [{ isSpecialty: 'desc' }, { sortOrder: 'asc' }] },
        suppliers: { orderBy: { createdAt: 'desc' } },
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
      },
      orderBy: { createdAt: 'asc' },
    });

    return {
      success: true,
      data: pois.map((p) => ({
        ...p,
        amenities: p.amenities.map((pa) => pa.amenity),
      })),
    };
  });

  app.get<{ Params: { poiId: string } }>('/api/v1/merchant/pois/:poiId', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) {
      return reply.status(check.status).send({
        success: false,
        error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND',
        message: check.status === 403 ? 'You do not own this establishment.' : 'Establishment not found.',
      });
    }

    const full = await app.prisma.poi.findUniqueOrThrow({
      where: { id: check.poi.id },
      include: {
        amenities: { include: { amenity: true } },
        certificates: { orderBy: { createdAt: 'desc' } },
        dishes: { orderBy: [{ isSpecialty: 'desc' }, { sortOrder: 'asc' }] },
        suppliers: { orderBy: { createdAt: 'desc' } },
        photos: { orderBy: [{ isCover: 'desc' }, { sortOrder: 'asc' }] },
      },
    });
    return reply.send({ success: true, data: { ...full, amenities: full.amenities.map((a) => a.amenity) } });
  });

  // Update Live Open/Jumu'ah Status, Profile & Amenities
  app.patch<{ Params: { poiId: string } }>('/api/v1/merchant/pois/:poiId', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) {
      return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied or POI not found.' });
    }

    const parsed = merchantPoiPatchSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR', message: 'Invalid update data.' });
    }

    const { amenityCodes, ...poiFields } = parsed.data;
    const updated = await app.prisma.$transaction(async (tx) => {
      if (amenityCodes) {
        const matched = await tx.amenity.findMany({ where: { code: { in: amenityCodes } } });
        await tx.poiAmenity.deleteMany({ where: { poiId: check.poi!.id } });
        if (matched.length > 0) {
          await tx.poiAmenity.createMany({
            data: matched.map((a) => ({ poiId: check.poi!.id, amenityId: a.id })),
          });
        }
      }
      return tx.poi.update({
        where: { id: check.poi!.id },
        data: poiFields,
        include: { amenities: { include: { amenity: true } } },
      });
    });

    return reply.send({
      success: true,
      data: { ...updated, amenities: updated.amenities.map((a) => a.amenity) },
    });
  });

  // Dishes CRUD
  app.post<{ Params: { poiId: string } }>('/api/v1/merchant/pois/:poiId/dishes', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    const parsed = merchantDishSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR', details: parsed.error.flatten().fieldErrors });

    const dish = await app.prisma.merchantDish.create({
      data: { ...parsed.data, poiId: check.poi.id },
    });
    return reply.status(201).send({ success: true, data: dish });
  });

  app.patch<{ Params: { poiId: string; id: string } }>('/api/v1/merchant/pois/:poiId/dishes/:id', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    const parsed = merchantDishSchema.partial().safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const existing = await app.prisma.merchantDish.findFirst({ where: { id: req.params.id, poiId: check.poi.id } });
    if (!existing) return reply.status(404).send({ success: false, error: 'NOT_FOUND' });

    const dish = await app.prisma.merchantDish.update({ where: { id: existing.id }, data: parsed.data });
    return reply.send({ success: true, data: dish });
  });

  app.delete<{ Params: { poiId: string; id: string } }>('/api/v1/merchant/pois/:poiId/dishes/:id', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    await app.prisma.merchantDish.deleteMany({ where: { id: req.params.id, poiId: check.poi.id } });
    return reply.send({ success: true, data: { deleted: true } });
  });

  // Suppliers Traceability CRUD
  app.post<{ Params: { poiId: string } }>('/api/v1/merchant/pois/:poiId/suppliers', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    const parsed = merchantSupplierSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const supplier = await app.prisma.merchantSupplier.create({
      data: { ...parsed.data, poiId: check.poi.id, isVerified: false },
    });
    return reply.status(201).send({ success: true, data: supplier });
  });

  app.delete<{ Params: { poiId: string; id: string } }>('/api/v1/merchant/pois/:poiId/suppliers/:id', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    await app.prisma.merchantSupplier.deleteMany({ where: { id: req.params.id, poiId: check.poi.id } });
    return reply.send({ success: true, data: { deleted: true } });
  });

  // Photos CRUD & Cover Toggle
  app.post<{ Params: { poiId: string } }>('/api/v1/merchant/pois/:poiId/photos', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    const parsed = merchantPhotoSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const photo = await app.prisma.merchantPhoto.create({
      data: { ...parsed.data, poiId: check.poi.id },
    });
    if (parsed.data.isCover) {
      await app.prisma.poi.update({ where: { id: check.poi.id }, data: { imageUrl: photo.url } });
    }
    return reply.status(201).send({ success: true, data: photo });
  });

  app.patch<{ Params: { poiId: string; id: string } }>('/api/v1/merchant/pois/:poiId/photos/:id/cover', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    const photo = await app.prisma.merchantPhoto.findFirst({ where: { id: req.params.id, poiId: check.poi.id } });
    if (!photo) return reply.status(404).send({ success: false, error: 'NOT_FOUND' });

    await app.prisma.$transaction([
      app.prisma.merchantPhoto.updateMany({ where: { poiId: check.poi.id }, data: { isCover: false } }),
      app.prisma.merchantPhoto.update({ where: { id: photo.id }, data: { isCover: true } }),
      app.prisma.poi.update({ where: { id: check.poi.id }, data: { imageUrl: photo.url } }),
    ]);

    return reply.send({ success: true, data: { ...photo, isCover: true } });
  });

  app.delete<{ Params: { poiId: string; id: string } }>('/api/v1/merchant/pois/:poiId/photos/:id', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    await app.prisma.merchantPhoto.deleteMany({ where: { id: req.params.id, poiId: check.poi.id } });
    return reply.send({ success: true, data: { deleted: true } });
  });

  // Submit Halal Certificate for NCMF / Admin Review
  app.post<{ Params: { poiId: string } }>('/api/v1/merchant/pois/:poiId/certificates', { preHandler: guard }, async (req, reply) => {
    const check = await requireOwnedPoi(req.user.sub, req.params.poiId);
    if (!check.poi) return reply.status(check.status).send({ success: false, error: check.status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: 'Access denied.' });

    const parsed = merchantCertSchema.safeParse(req.body);
    if (!parsed.success) return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR' });

    const cert = await app.prisma.halalCertificate.create({
      data: {
        poiId: check.poi.id,
        certBody: parsed.data.certBody,
        certNumber: parsed.data.certNumber,
        validUntil: parsed.data.validUntil ? new Date(parsed.data.validUntil) : null,
        documentUrl: parsed.data.documentUrl ?? null,
        status: 'under_review',
      },
    });
    return reply.status(201).send({ success: true, data: cert });
  });
}
