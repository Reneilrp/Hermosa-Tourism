import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildServer } from '../server.js';
import { prisma } from '../lib/prisma.js';
import { sanitizeRedirectPath } from '../lib/googleOAuth.js';

describe('@vintago/api Auth, RBAC Profile & Google OAuth 2.0 + PKCE', () => {
  let app: FastifyInstance;
  const testEmail = `tdd-tourist-${Date.now()}@vintago.test`;
  const googleEmail = `tdd-google-${Date.now()}@vintago.test`;

  beforeAll(async () => {
    process.env.GOOGLE_CLIENT_ID = process.env.GOOGLE_CLIENT_ID || 'test-client-id';
    process.env.GOOGLE_CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || 'test-client-secret';

    app = await buildServer({
      prisma,
      googleExchange: async ({ code }) => ({
        googleId: `gsub-${code}`,
        email: googleEmail,
        name: 'Aisha Google Traveler',
        emailVerified: true,
      }),
    });
    await app.ready();
  });

  afterAll(async () => {
    await prisma.user.deleteMany({
      where: { email: { in: [testEmail, googleEmail] } },
    });
    await app.close();
  });

  it('registers tourist/merchant accounts, blocks admin role escalation, and rejects duplicates', async () => {
    const escalation = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        fullName: 'Sneaky Admin',
        email: `bad-${Date.now()}@vintago.test`,
        password: 'Password#2026',
        role: 'admin',
      },
    });
    expect(escalation.statusCode).toBe(400);

    const reg = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        fullName: 'Farah Traveler',
        email: testEmail,
        password: 'Password#2026',
        role: 'tourist',
      },
    });
    expect(reg.statusCode).toBe(201);
    const body = reg.json();
    expect(body.success).toBe(true);
    expect(body.data.token).toBeTruthy();
    expect(body.data.user.email).toBe(testEmail);
    expect('passwordHash' in body.data.user).toBe(false);

    const dup = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/register',
      payload: {
        fullName: 'Farah Duplicate',
        email: testEmail,
        password: 'Password#2026',
      },
    });
    expect(dup.statusCode).toBe(409);
  });

  it('authenticates valid logins, rejects bad passwords, and updates profile settings', async () => {
    const bad = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: testEmail, password: 'WrongPassword!' },
    });
    expect(bad.statusCode).toBe(401);

    const ok = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/login',
      payload: { email: testEmail, password: 'Password#2026' },
    });
    expect(ok.statusCode).toBe(200);
    const token = ok.json().data.token;

    const unauth = await app.inject({ method: 'GET', url: '/api/v1/auth/me' });
    expect(unauth.statusCode).toBe(401);

    const patch = await app.inject({
      method: 'PATCH',
      url: '/api/v1/auth/profile',
      headers: { authorization: `Bearer ${token}` },
      payload: { persona: 'christian_pilgrim', locale: 'ms', currency: 'MYR', themePreference: 'dark' },
    });
    expect(patch.statusCode).toBe(200);
    expect(patch.json().data.persona).toBe('christian_pilgrim');
    expect(patch.json().data.currency).toBe('MYR');
  });

  it('sanitizes open redirects, rejects tampered Google OAuth state cookie, and completes single-use PKCE ticket exchange', async () => {
    expect(sanitizeRedirectPath('//evil.com')).toBeNull();
    expect(sanitizeRedirectPath('https://evil.com/phish')).toBeNull();
    expect(sanitizeRedirectPath('/explore?tab=halal')).toBe('/explore?tab=halal');

    const start = await app.inject({
      method: 'GET',
      url: '/api/v1/auth/google?redirect=//evil.com',
    });
    expect(start.statusCode).toBe(302);
    const authLocation = String(start.headers.location);
    expect(authLocation).toContain('accounts.google.com');
    const authUrl = new URL(authLocation);
    const state = authUrl.searchParams.get('state');
    expect(state).toBeTruthy();

    const setCookieHeader = Array.isArray(start.headers['set-cookie'])
      ? start.headers['set-cookie'][0]
      : String(start.headers['set-cookie'] ?? '');
    expect(setCookieHeader).toContain('vg_google_state=');

    // Mismatched cookie state must fail cleanly without issuing ticket
    const tampered = await app.inject({
      method: 'GET',
      url: `/api/auth/google/callback?code=ok123&state=${encodeURIComponent(state!)}`,
      headers: { cookie: 'vg_google_state=wrong-state-value' },
    });
    expect(tampered.statusCode).toBe(302);
    expect(String(tampered.headers.location)).toContain('oauth_error=invalid_state');
    expect(String(tampered.headers.location)).not.toContain('oauth_ticket=');

    // Valid callback via /api/auth/google/callback alias produces single-use ticket and sanitized redirect
    const cb = await app.inject({
      method: 'GET',
      url: `/api/auth/google/callback?code=ok123&state=${encodeURIComponent(state!)}`,
      headers: { cookie: setCookieHeader.split(';')[0] },
    });
    expect(cb.statusCode).toBe(302);
    const cbUrl = new URL(String(cb.headers.location));
    const ticket = cbUrl.searchParams.get('oauth_ticket');
    expect(ticket).toBeTruthy();
    expect(cbUrl.searchParams.get('next')).toBe('/explore');

    // Exchange single-use ticket for JWT
    const ex = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/google/exchange',
      payload: { ticket },
    });
    expect(ex.statusCode).toBe(200);
    expect(ex.json().data.token).toBeTruthy();
    expect(ex.json().data.user.email).toBe(googleEmail);

    // Replaying single-use ticket must fail
    const replay = await app.inject({
      method: 'POST',
      url: '/api/v1/auth/google/exchange',
      payload: { ticket },
    });
    expect(replay.statusCode).toBe(401);
  });
});
