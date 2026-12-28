import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server.js';
import { prisma } from '../lib/prisma.js';
import { hashPassword } from '../lib/password.js';
import { validateProductionEnv } from '../lib/env.js';
import { escapeCsvCell } from '../routes/v1/admin.js';
import { hasValidImageMagicBytes } from '../lib/uploads.js';

describe('Final Review Regression Suite (Security, RBAC, Atomicity, Env)', () => {
  let app: FastifyInstance;
  let adminToken = '';
  let touristToken = '';
  let otherTouristToken = '';
  let unlinkedGuideToken = '';
  let merchantToken = '';

  const testEmails = [
    'review-other-tourist@vintago.test',
    'review-unlinked-guide@vintago.test',
    'review-disabled-user@vintago.test',
    'review-claimer-a@vintago.test',
    'review-claimer-b@vintago.test',
  ];

  beforeAll(async () => {
    app = await buildServer({ prisma });
    await app.ready();

    const admin = await app.prisma.user.findUniqueOrThrow({ where: { email: 'admin@vintago.ph' } });
    adminToken = app.jwt.sign({ sub: admin.id, email: admin.email, role: 'admin' });

    const tourist = await app.prisma.user.findUniqueOrThrow({ where: { email: 'tourist@vintago.ph' } });
    touristToken = app.jwt.sign({ sub: tourist.id, email: tourist.email, role: 'tourist' });

    const merchant = await app.prisma.user.findUniqueOrThrow({ where: { email: 'merchant@vintago.ph' } });
    merchantToken = app.jwt.sign({ sub: merchant.id, email: merchant.email, role: 'merchant' });

    await app.prisma.user.deleteMany({ where: { email: { in: testEmails } } });

    const pw = await hashPassword('ReviewPass2026!');
    const other = await app.prisma.user.create({
      data: { email: 'review-other-tourist@vintago.test', fullName: 'Other Tourist', passwordHash: pw, role: 'tourist' },
    });
    otherTouristToken = app.jwt.sign({ sub: other.id, email: other.email, role: 'tourist' });

    const unlinkedGuide = await app.prisma.user.create({
      data: { email: 'review-unlinked-guide@vintago.test', fullName: 'Unlinked Guide', passwordHash: pw, role: 'guide' },
    });
    unlinkedGuideToken = app.jwt.sign({ sub: unlinkedGuide.id, email: unlinkedGuide.email, role: 'guide' });
  });

  afterAll(async () => {
    await app.prisma.msmeApplication.deleteMany({ where: { businessName: 'Concurrent Race Satti' } });
    await app.prisma.poi.deleteMany({ where: { name: { in: ['Concurrent Race Satti', 'Review Permit Test POI', 'Review Zero Reviews POI'] } } });
    await app.prisma.user.deleteMany({ where: { email: { in: testEmails } } });
    await app.close();
  });

  it('validates all required production env vars including UPLOAD_SIGNING_SECRET and VOUCHER_SIGNING_SECRET', () => {
    const missing = validateProductionEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://x',
      JWT_SECRET: 'secret',
    });
    expect(missing).toContain('VOUCHER_SIGNING_SECRET');
    expect(missing).toContain('UPLOAD_SIGNING_SECRET');
    expect(missing).toContain('CORS_ORIGIN');

    const ok = validateProductionEnv({
      NODE_ENV: 'production',
      DATABASE_URL: 'postgresql://x',
      JWT_SECRET: 'secret',
      VOUCHER_SIGNING_SECRET: 'secret',
      UPLOAD_SIGNING_SECRET: 'secret',
      CORS_ORIGIN: 'https://vintago.ph',
    });
    expect(ok).toEqual([]);
  });

  it('enforces magic-byte validation, presign RBAC, and private proof ownership checks', async () => {
    // Fake SVG disguised as PNG must fail magic byte validation
    expect(hasValidImageMagicBytes(Buffer.from('<svg onload=alert(1)>'), 'image/png')).toBe(false);
    // Valid PNG signature passes
    expect(hasValidImageMagicBytes(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), 'image/png')).toBe(true);

    // Unauthenticated presign to admin-only `settings` or merchant `pois` must be rejected
    const unauthSettings = await app.inject({
      method: 'POST',
      url: '/api/v1/uploads/presign',
      payload: { folder: 'settings', filename: 'qr.png', contentType: 'image/png' },
    });
    expect(unauthSettings.statusCode).toBe(401);

    const touristPoiPresign = await app.inject({
      method: 'POST',
      url: '/api/v1/uploads/presign',
      headers: { authorization: `Bearer ${touristToken}` },
      payload: { folder: 'pois', filename: 'photo.png', contentType: 'image/png' },
    });
    expect(touristPoiPresign.statusCode).toBe(403);

    // Upload a valid PNG into `proofs`, attach to a booking owned by tourist, verify otherTourist gets 403
    const presign = await app.inject({
      method: 'POST',
      url: '/api/v1/uploads/presign',
      headers: { authorization: `Bearer ${touristToken}` },
      payload: { folder: 'proofs', filename: 'receipt.png', contentType: 'image/png' },
    });
    expect(presign.statusCode).toBe(200);
    const { uploadUrl, uploadToken, fileUrl } = presign.json().data;
    const putPath = new URL(uploadUrl).pathname + new URL(uploadUrl).search;

    const fakePut = await app.inject({
      method: 'PUT',
      url: putPath,
      headers: { 'content-type': 'image/png', 'x-upload-token': uploadToken },
      payload: Buffer.from('<svg>not-a-png</svg>'),
    });
    expect(fakePut.statusCode).toBe(400);

    const pngBuf = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
    const realPut = await app.inject({
      method: 'PUT',
      url: putPath,
      headers: { 'content-type': 'image/png', 'x-upload-token': uploadToken },
      payload: pngBuf,
    });
    expect(realPut.statusCode).toBe(200);

    // Create a booking owned by tourist@vintago.ph with this proof
    const inquire = await app.inject({
      method: 'POST',
      url: '/api/v1/packages/inquire',
      headers: { authorization: `Bearer ${touristToken}` },
      payload: {
        packageCode: 'package_b',
        userName: 'Tourist Proof Owner',
        userEmail: 'tourist@vintago.ph',
        userPhone: '+63 917 000 1111',
        paxCount: 1,
        paymentChannel: 'gcash',
        paymentReference: 'GCASH-PRIV-001',
        proofOfPaymentUrl: fileUrl,
      },
    });
    expect(inquire.statusCode).toBe(201);
    const createdBookingId = inquire.json().data.booking.id;

    const getPath = new URL(fileUrl).pathname;
    const otherRes = await app.inject({
      method: 'GET',
      url: getPath,
      headers: { authorization: `Bearer ${otherTouristToken}` },
    });
    expect(otherRes.statusCode).toBe(403);

    const ownerRes = await app.inject({
      method: 'GET',
      url: getPath,
      headers: { authorization: `Bearer ${touristToken}` },
    });
    expect(ownerRes.statusCode).toBe(200);

    const adminRes = await app.inject({
      method: 'GET',
      url: getPath,
      headers: { authorization: `Bearer ${adminToken}` },
    });
    expect(adminRes.statusCode).toBe(200);

    await app.prisma.packageBooking.delete({ where: { id: createdBookingId } });
  });

  it('prevents unlinked guide accounts from dumping all bookings or reading unassigned vouchers', async () => {
    const manifest = await app.inject({
      method: 'GET',
      url: '/api/v1/guide/manifest',
      headers: { authorization: `Bearer ${unlinkedGuideToken}` },
    });
    expect(manifest.statusCode).toBe(200);
    expect(manifest.json().data.bookings).toEqual([]);
    expect(manifest.json().data.stats.totalBookings).toBe(0);

    const voucherRes = await app.inject({
      method: 'GET',
      url: '/api/v1/packages/bookings/PKG-2026-8849/voucher',
      headers: { authorization: `Bearer ${unlinkedGuideToken}` },
    });
    expect(voucherRes.statusCode).toBe(403);
  });

  it('blocks clearing RA 9593 permits on a promoted POI via PATCH /api/v1/admin/pois/:id', async () => {
    const created = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/pois',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        name: 'Review Permit Test POI',
        category: 'dining',
        tier: 'tier1',
        latitude: 6.91,
        longitude: 122.06,
        address: 'Zamboanga City',
        accreditationNumber: 'DOT-IX-999',
      },
    });
    expect(created.statusCode).toBe(201);
    const poiId = created.json().data.id;

    const promo = await app.inject({
      method: 'PUT',
      url: `/api/v1/admin/pois/${poiId}/promotion`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { isPromoted: true, promotionTier: 'featured', accreditationNumber: 'DOT-IX-999' },
    });
    expect(promo.statusCode).toBe(200);

    const stripPermit = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/pois/${poiId}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { accreditationNumber: '', mayorsPermitNumber: '' },
    });
    expect(stripPermit.statusCode).toBe(422);
    expect(stripPermit.json().error).toBe('RA_9593_COMPLIANCE_ERROR');
  });

  it('prevents concurrent MSME claimToken race so only one claimant wins', async () => {
    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/msme/register',
      payload: {
        businessName: 'Concurrent Race Satti',
        ownerName: 'Owner Race',
        contactPhone: '+63 917 888 9999',
        province: 'Zamboanga City',
        cityMunicipality: 'Zamboanga City',
        address: 'Sta. Maria',
        strictlyNoPorkAlcohol: true,
        kitchenPracticesDescription: 'Strictly halal beef satti grilled over charcoal.',
      },
    });
    expect(reg.statusCode).toBe(201);
    const appId = reg.json().data.id;

    const approve = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/msme/applications/${appId}/status`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { status: 'approved' },
    });
    expect(approve.statusCode).toBe(200);
    const claimToken = approve.json().data.claimToken;

    const pw = await hashPassword('ClaimPass2026!');
    const [uA, uB] = await Promise.all([
      app.prisma.user.create({ data: { email: 'review-claimer-a@vintago.test', fullName: 'Claimer A', passwordHash: pw, role: 'tourist' } }),
      app.prisma.user.create({ data: { email: 'review-claimer-b@vintago.test', fullName: 'Claimer B', passwordHash: pw, role: 'tourist' } }),
    ]);
    const tA = app.jwt.sign({ sub: uA.id, email: uA.email, role: 'tourist' });
    const tB = app.jwt.sign({ sub: uB.id, email: uB.email, role: 'tourist' });

    const [rA, rB] = await Promise.all([
      app.inject({ method: 'POST', url: '/api/v1/msme/claim', headers: { authorization: `Bearer ${tA}` }, payload: { claimToken } }),
      app.inject({ method: 'POST', url: '/api/v1/msme/claim', headers: { authorization: `Bearer ${tB}` }, payload: { claimToken } }),
    ]);
    const statuses = [rA.statusCode, rB.statusCode].sort();
    expect(statuses).toEqual([200, 409]);
  });

  it('revokes access immediately when a user is deactivated in DB and resets reviewCount to 0 when all reviews are hidden', async () => {
    const pw = await hashPassword('DisabledPass2026!');
    const disabled = await app.prisma.user.create({
      data: { email: 'review-disabled-user@vintago.test', fullName: 'Disabled User', passwordHash: pw, role: 'tourist', isActive: false },
    });
    const disabledToken = app.jwt.sign({ sub: disabled.id, email: disabled.email, role: 'tourist' });

    const meRes = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/me',
      headers: { authorization: `Bearer ${disabledToken}` },
    });
    expect(meRes.statusCode).toBe(401);

    // Create a fresh POI, add 1 review, then hide it -> reviewCount must drop to 0
    const createdPoi = await app.inject({
      method: 'POST',
      url: '/api/v1/admin/pois',
      headers: { authorization: `Bearer ${adminToken}` },
      payload: {
        name: 'Review Zero Reviews POI',
        category: 'dining',
        tier: 'tier2',
        latitude: 6.91,
        longitude: 122.06,
        address: 'Zamboanga City',
      },
    });
    const poiId = createdPoi.json().data.id;
    const rev = await app.inject({
      method: 'POST',
      url: `/api/v1/pois/${poiId}/reviews`,
      headers: { authorization: `Bearer ${merchantToken}` },
      payload: { rating: 4, comment: 'Great authentic beef satti!' },
    });
    expect(rev.statusCode).toBe(201);
    const revId = rev.json().data.id;

    const hide = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/reviews/${revId}`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { moderationStatus: 'hidden' },
    });
    expect(hide.statusCode).toBe(200);

    const poiAfter = await app.prisma.poi.findUniqueOrThrow({ where: { id: poiId } });
    expect(poiAfter.reviewCount).toBe(0);
  });

  it('neutralizes CSV formula injection in admin registry export and blocks rejecting an already-paid booking', async () => {
    expect(escapeCsvCell('=CMD()')).toBe("'=CMD()");
    expect(escapeCsvCell('+1234')).toBe("'+1234");
    expect(escapeCsvCell('-SUM(A1)')).toBe("'-SUM(A1)");
    expect(escapeCsvCell('@evil')).toBe("'@evil");

    const paidBooking = await app.prisma.packageBooking.findUniqueOrThrow({ where: { bookingReference: 'PKG-2026-8849' } });
    const rejectPaid = await app.inject({
      method: 'PATCH',
      url: `/api/v1/admin/bookings/${paidBooking.id}/verify-payment`,
      headers: { authorization: `Bearer ${adminToken}` },
      payload: { decision: 'reject' },
    });
    expect(rejectPaid.statusCode).toBe(409);
  });
});
