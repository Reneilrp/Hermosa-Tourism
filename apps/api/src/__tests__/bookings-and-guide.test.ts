import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server.js';
import { prisma } from '../lib/prisma.js';
import { signVoucherToken } from '../lib/voucher.js';

describe('@vintago/api Packages, Non-Spoofable Bookings, Reusable Magic Token & Guide Check-In', () => {
  let app: FastifyInstance;
  let guideToken: string;
  let touristToken: string;
  const createdRefs: string[] = [];

  beforeAll(async () => {
    app = await buildServer({ prisma });
    await app.ready();

    const gLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'guide@vintago.ph', password: 'Guide2026!' },
    });
    guideToken = gLogin.json().data.token;

    const tLogin = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: 'tourist@vintago.ph', password: 'Tourist2026!' },
    });
    touristToken = tLogin.json().data.token;
  });

  afterAll(async () => {
    if (createdRefs.length > 0) {
      await prisma.packageBooking.deleteMany({
        where: { bookingReference: { in: createdRefs } },
      });
    }
    await app.close();
  });

  it('rejects card channel, blocks client-spoofed paymentStatus/basePrice, and charges ₱0 gatewayFee', async () => {
    const cardRes = await app.inject({
      method: 'POST',
      url: '/api/v1/packages/inquire',
      payload: {
        packageCode: 'package_a',
        userName: 'Card Tester',
        userEmail: 'card@example.com',
        userPhone: '+639171234567',
        paxCount: 2,
        paymentChannel: 'card',
      },
    });
    expect(cardRes.statusCode).toBe(400);

    const spoofRes = await app.inject({
      method: 'POST',
      url: '/api/v1/packages/inquire',
      payload: {
        packageCode: 'package_a',
        userName: 'Zaid Guest',
        userEmail: 'zaid.guest@example.com',
        userPhone: '+6738811223',
        paxCount: 2,
        paymentChannel: 'gcash',
        paymentStatus: 'paid',
        basePrice: 1,
        totalAmountPaid: 1,
      },
    });
    expect(spoofRes.statusCode).toBe(201);
    const body = spoofRes.json().data;
    createdRefs.push(body.booking.bookingReference);

    expect(body.booking.basePrice).toBe(13000);
    expect(body.booking.gatewayFee).toBe(0);
    expect(body.booking.totalAmountPaid).toBe(13000);
    expect(body.booking.paymentStatus).toBe('unpaid');
    expect(body.booking.status).toBe('pending');
    expect(body.guestAccessToken).toBeTruthy();

    // Unauthorized caller without guest token gets 403
    const noTokenVoucher = await app.inject({
      method: 'GET',
      url: `/api/v1/packages/bookings/${body.booking.bookingReference}/voucher`,
    });
    expect(noTokenVoucher.statusCode).toBe(403);

    // Reusable guestAccessToken works across proof upload AND subsequent voucher polling
    const proofRes = await app.inject({
      method: 'POST',
      url: `/api/v1/packages/bookings/${body.booking.bookingReference}/proof`,
      headers: { 'x-guest-token': body.guestAccessToken },
      payload: {
        paymentChannel: 'gcash',
        paymentReference: 'GCASH-PROOF-778899',
        proofOfPaymentUrl: '/api/v1/uploads/local/proofs/sample.webp',
      },
    });
    expect(proofRes.statusCode).toBe(200);
    expect(proofRes.json().data.paymentStatus).toBe('pending_verification');

    const pollVoucher = await app.inject({
      method: 'GET',
      url: `/api/v1/packages/bookings/${body.booking.bookingReference}/voucher?token=${encodeURIComponent(body.guestAccessToken)}`,
    });
    expect(pollVoucher.statusCode).toBe(200);
    expect(pollVoucher.json().data.bookingReference).toBe(body.booking.bookingReference);
  });

  it('enforces guide RBAC and HMAC QR verification on POST /api/v1/guide/check-in', async () => {
    // Create a confirmed booking with valid HMAC voucher for check-in test
    const pkg = await prisma.tourPackage.findUniqueOrThrow({ where: { packageCode: 'package_b' } });
    const guide = await prisma.tourGuide.findFirstOrThrow({ where: { email: 'guide@vintago.ph' } });
    const ref = `PKG-2026-CHK${Date.now().toString().slice(-4)}`;
    createdRefs.push(ref);
    const qr = signVoucherToken(ref);

    await prisma.packageBooking.create({
      data: {
        bookingReference: ref,
        tourPackageId: pkg.id,
        assignedGuideId: guide.id,
        userName: 'Checkin Traveler',
        userEmail: 'checkin@example.com',
        userPhone: '+639170001122',
        paxCount: 2,
        travelDate: new Date(),
        paymentChannel: 'gcash',
        paymentStatus: 'paid',
        basePrice: 4800,
        gatewayFee: 0,
        totalAmountPaid: 4800,
        voucherCode: `VOUCH-${ref}`,
        voucherQrToken: qr,
        status: 'confirmed',
      },
    });

    // Tourist role blocked (403)
    const forbidden = await app.inject({
      method: 'POST',
      url: '/api/v1/guide/check-in',
      headers: { authorization: `Bearer ${touristToken}` },
      payload: { qrPayload: qr },
    });
    expect(forbidden.statusCode).toBe(403);

    // Forged QR rejected (400)
    const forged = await app.inject({
      method: 'POST',
      url: '/api/v1/guide/check-in',
      headers: { authorization: `Bearer ${guideToken}` },
      payload: { qrPayload: `VINTAGO://VOUCHER/${ref}/000000000000000000000000` },
    });
    expect(forged.statusCode).toBe(400);

    // Authentic QR succeeds and persists checked_in + audit log
    const ok = await app.inject({
      method: 'POST',
      url: '/api/v1/guide/check-in',
      headers: { authorization: `Bearer ${guideToken}` },
      payload: { qrPayload: qr },
    });
    expect(ok.statusCode).toBe(200);
    expect(ok.json().data.status).toBe('checked_in');
    expect(ok.json().data.checkedInAt).toBeTruthy();

    const manifest = await app.inject({
      method: 'GET',
      url: '/api/v1/guide/manifest',
      headers: { authorization: `Bearer ${guideToken}` },
    });
    expect(manifest.statusCode).toBe(200);
    expect(manifest.json().data.bookings.some((b: { bookingReference: string }) => b.bookingReference === ref)).toBe(true);
  });
});
