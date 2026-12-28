import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server.js';
import { prisma } from '../lib/prisma.js';
import { signVoucherToken, verifyVoucherToken } from '../lib/voucher.js';
import { sendTransactionalEmail } from '../lib/mailer.js';
import { validateUploadMime } from '../lib/uploads.js';

describe('@vintago/api Core — Health, Vouchers, Mailer & Upload Security', () => {
  let app: FastifyInstance;

  beforeAll(async () => {
    app = await buildServer({ prisma });
    await app.ready();
  });

  afterAll(async () => {
    await app.close();
  });

  it('returns healthy status without decommissioned Maritime branding', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.status).toBe('healthy');
    expect(body.regions).toContain('Region IX (Zamboanga Peninsula)');
    expect(JSON.stringify(body)).not.toContain('Maritime');
  });

  it('signs and verifies HMAC-SHA256 tour vouchers and rejects forged tokens', () => {
    const token = signVoucherToken('PKG-2026-8849');
    expect(token).toMatch(/^VINTAGO:\/\/VOUCHER\/PKG-2026-8849\/[a-f0-9]{24}$/);
    expect(verifyVoucherToken(token)).toEqual({ valid: true, bookingReference: 'PKG-2026-8849' });
    expect(verifyVoucherToken('VINTAGO://VOUCHER/PKG-2026-8849/000000000000000000000000')).toEqual({
      valid: false,
    });
    expect(verifyVoucherToken('FORGED-STRING')).toEqual({ valid: false });
  });

  it('rejects SVG uploads to prevent stored XSS and allows PNG/JPEG/WebP', async () => {
    expect(validateUploadMime('image/svg+xml', 'xss.svg')).toBe(false);
    expect(validateUploadMime('image/png', 'hack.svg')).toBe(false);
    expect(validateUploadMime('image/webp', 'proof.webp')).toBe(true);
    expect(validateUploadMime('image/jpeg', 'photo.jpg')).toBe(true);

    const merchant = await prisma.user.findUniqueOrThrow({ where: { email: 'merchant@vintago.ph' } });
    const merchantJwt = app.jwt.sign({ sub: merchant.id, email: merchant.email, role: 'merchant' });

    const bad = await app.inject({
      method: 'POST',
      url: '/api/v1/uploads/presign',
      headers: { authorization: `Bearer ${merchantJwt}` },
      payload: { folder: 'pois', filename: 'evil.svg', contentType: 'image/svg+xml' },
    });
    expect(bad.statusCode).toBe(400);

    const good = await app.inject({
      method: 'POST',
      url: '/api/v1/uploads/presign',
      headers: { authorization: `Bearer ${merchantJwt}` },
      payload: { folder: 'pois', filename: 'mosque.webp', contentType: 'image/webp' },
    });
    expect(good.statusCode).toBe(200);
    const { uploadUrl, fileUrl, uploadToken } = good.json().data;
    expect(uploadUrl).toContain('/api/v1/uploads/local/pois/');

    const putRes = await app.inject({
      method: 'PUT',
      url: new URL(uploadUrl).pathname + new URL(uploadUrl).search,
      headers: { 'content-type': 'image/webp', 'x-upload-token': uploadToken },
      payload: Buffer.from('RIFF....WEBP'),
    });
    expect(putRes.statusCode).toBe(200);

    const getRes = await app.inject({ method: 'GET', url: new URL(fileUrl).pathname });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.headers['x-content-type-options']).toBe('nosniff');
  });

  it('sends transactional emails cleanly via dev-log fallback when RESEND_API_KEY is unset', async () => {
    const result = await sendTransactionalEmail({
      to: 'traveler@example.com',
      subject: 'VintaGo Booking Confirmation',
      text: 'Your reference is PKG-2026-TEST',
    });
    expect(result.delivered).toBe(true);
    expect(result.mode).toBe('dev-log');
  });
});
