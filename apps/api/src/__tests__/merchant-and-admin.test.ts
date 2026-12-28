import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server.js';
import { prisma } from '../lib/prisma.js';
import { verifyVoucherToken } from '../lib/voucher.js';

describe('@vintago/api MSME Claim, 1:Many Merchant Hub IDOR & LGU/NCMF Admin RA 9593 Governance', () => {
  let app: FastifyInstance;
  let adminToken: string;
  let merchantAToken: string;
  let merchantBToken: string;
  const merchantBEmail = `tdd-merchant-b-${Date.now()}@vintago.test`;
  const createdPoiIds: string[] = [];
  const createdAppIds: string[] = [];
  const createdBookingRefs: string[] = [];

  beforeAll(async () => {
    app = await buildServer({ prisma });
    await app.ready();

    const adminLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'admin@vintago.ph', password: 'VintaGo2026!' },
    });
    adminToken = adminLogin.json().data.token;

    const mALogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'merchant@vintago.ph', password: 'Merchant2026!' },
    });
    merchantAToken = mALogin.json().data.token;

    const mBReg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        fullName: 'Merchant B Claimant',
        email: merchantBEmail,
        password: 'Password#2026',
        role: 'tourist',
      },
    });
    merchantBToken = mBReg.json().data.token;
  });

  afterAll(async () => {
    if (createdBookingRefs.length > 0) {
      await prisma.packageBooking.deleteMany({ where: { bookingReference: { in: createdBookingRefs } } });
    }
    if (createdAppIds.length > 0) {
      await prisma.msmeApplication.deleteMany({ where: { id: { in: createdAppIds } } });
    }
    if (createdPoiIds.length > 0) {
      await prisma.poi.deleteMany({ where: { id: { in: createdPoiIds } } });
    }
    await prisma.user.deleteMany({ where: { email: merchantBEmail } });
    await app.close();
  });

  it('enforces RA 9593 statutory gate against blank/whitespace permits and featured-tier bypasses', async () => {
    // Create unaccredited test POI
    const poi = await prisma.poi.create({
      data: {
        customId: `poi-ra9593-test-${Date.now()}`,
        slug: `poi-ra9593-test-${Date.now()}`,
        name: 'Unaccredited Test Bistro',
        category: 'dining',
        tier: 'tier2',
        latitude: 6.915,
        longitude: 122.07,
        address: 'Downtown Zamboanga',
      },
    });
    createdPoiIds.push(poi.id);

    // Non-admin blocked
    const nonAdmin = await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/pois/${poi.id}/promotion`,
      headers: { authorization: `Bearer ${merchantAToken}` },
      payload: { isPromoted: true, promotionTier: 'featured', accreditationNumber: 'DOT-123' },
    });
    expect(nonAdmin.statusCode).toBe(403);

    // Whitespace-only permits blocked with 422
    const blankPermits = await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/pois/${poi.id}/promotion`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        isPromoted: true,
        promotionTier: 'featured',
        accreditationNumber: '   ',
        mayorsPermitNumber: '\t ',
      },
    });
    expect(blankPermits.statusCode).toBe(422);
    expect(blankPermits.json().error).toBe('RA_9593_COMPLIANCE_ERROR');

    // Sneaky isPromoted=false + promotionTier=featured without permits blocked with 422
    const sneakyTier = await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/pois/${poi.id}/promotion`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { isPromoted: false, promotionTier: 'featured' },
    });
    expect(sneakyTier.statusCode).toBe(422);
    expect(sneakyTier.json().error).toBe('RA_9593_COMPLIANCE_ERROR');

    // Valid DOT accreditation succeeds
    const valid = await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/pois/${poi.id}/promotion`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        isPromoted: true,
        promotionTier: 'sponsored',
        accreditationNumber: 'DOT-RO9-ACC-2026-999',
      },
    });
    expect(valid.statusCode).toBe(200);
    expect(valid.json().data.ra9593Compliant).toBe(true);
    expect(valid.json().data.promotionTier).toBe('sponsored');
  });

  it('runs guest MSME registration -> Admin approval -> single-use claim -> Merchant CRUD and blocks cross-merchant IDOR', async () => {
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/msme/register',
      payload: {
        businessName: `Tausug Heritage Grill ${Date.now()}`,
        ownerName: 'Hadji Usman',
        contactPhone: '+639175551234',
        email: merchantBEmail,
        province: 'Zamboanga City',
        cityMunicipality: 'Zamboanga City',
        address: 'Tetuan Highway, Zamboanga City',
        category: 'dining',
        targetTier: 'tier2',
        strictlyNoPorkAlcohol: true,
        hasPrayerCorner: true,
        kitchenPracticesDescription: '100% Muslim-owned kitchen using certified Halal beef and poultry suppliers.',
      },
    });
    expect(reg.statusCode).toBe(201);
    const appId = reg.json().data.id;
    createdAppIds.push(appId);

    const approve = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/msme/applications/${appId}/status`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { status: 'approved', adminNotes: 'Verified onsite.' },
    });
    expect(approve.statusCode).toBe(200);
    const { application, claimToken } = approve.json().data;
    expect(application.createdPoiId).toBeTruthy();
    expect(claimToken).toBeTruthy();
    createdPoiIds.push(application.createdPoiId);

    // Signed-in tourist claims POI -> promoted to merchant + fresh JWT returned
    const claim = await app.inject({
      method: 'POST',
      url: '/api/v1/msme/claim',
      headers: { authorization: `Bearer ${merchantBToken}` },
      payload: { claimToken },
    });
    expect(claim.statusCode).toBe(200);
    expect(claim.json().data.user.role).toBe('merchant');
    merchantBToken = claim.json().data.token;

    // Replaying claimToken fails (409)
    const replay = await app.inject({
      method: 'POST',
      url: '/api/v1/msme/claim',
      headers: { authorization: `Bearer ${merchantBToken}` },
      payload: { claimToken },
    });
    expect(replay.statusCode).toBe(409);

    // Merchant B adds a dish to their own claimed POI
    const addDish = await app.inject({
      method: 'POST',
      url: `/api/v1/merchant/pois/${application.createdPoiId}/dishes`,
      headers: { authorization: `Bearer ${merchantBToken}` },
      payload: { name: 'Beef Kulma Special', pricePhp: 210, isAvailable: true, isSpecialty: true, tags: ['Halal'] },
    });
    expect(addDish.statusCode).toBe(201);

    // Cross-merchant IDOR: Merchant A cannot mutate Merchant B's POI or dishes (403)
    const idorPatch = await app.inject({
      method: 'PATCH',
      url: `/api/v1/merchant/pois/${application.createdPoiId}`,
      headers: { authorization: `Bearer ${merchantAToken}` },
      payload: { isOpen: false },
    });
    expect(idorPatch.statusCode).toBe(403);

    const idorDish = await app.inject({
      method: 'POST',
      url: `/api/v1/merchant/pois/${application.createdPoiId}/dishes`,
      headers: { authorization: `Bearer ${merchantAToken}` },
      payload: { name: 'Injected Dish', pricePhp: 99 },
    });
    expect(idorDish.statusCode).toBe(403);
  });

  it('verifies manual payment proof to mint HMAC voucher, updates PlatformSetting, and exports registry CSV', async () => {
    const inquiry = await app.inject({
      method: 'POST',
      url: '/api/v1/packages/inquire',
      payload: {
        packageCode: 'package_b',
        userName: 'Verify Flow Guest',
        userEmail: 'verify.flow@example.com',
        userPhone: '+639171112233',
        paxCount: 1,
        paymentChannel: 'maya',
        paymentReference: 'MAYA-112233',
        proofOfPaymentUrl: '/api/v1/uploads/local/proofs/maya.webp',
      },
    });
    const bookingId = inquiry.json().data.booking.id;
    const bookingRef = inquiry.json().data.booking.bookingReference;
    createdBookingRefs.push(bookingRef);

    const verifyRes = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/bookings/${bookingId}/verify-payment`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { decision: 'approve', adminNotes: 'Cleared in Maya Treasury ledger.' },
    });
    expect(verifyRes.statusCode).toBe(200);
    const verified = verifyRes.json().data;
    expect(verified.paymentStatus).toBe('paid');
    expect(verified.status).toBe('confirmed');
    expect(verified.voucherCode).toBe(`VOUCH-${bookingRef}`);
    expect(verifyVoucherToken(verified.voucherQrToken).valid).toBe(true);

    const csv = await app.inject({
      method: 'GET',
      url: '/api/v1/admin/export/registry?format=csv',
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(csv.statusCode).toBe(200);
    expect(csv.body).toContain('customId,name,category,tier');

    const settingsPatch = await app.inject({
      method: 'PATCH',
      url: '/api/v1/admin/settings',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { tourismDeskHotline: '+63 62 991 2656' },
    });
    expect(settingsPatch.statusCode).toBe(200);
  });
});
