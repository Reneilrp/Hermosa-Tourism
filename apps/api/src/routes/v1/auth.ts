import crypto from 'node:crypto';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { loginSchema, profileUpdateSchema, registerSchema } from '@vintago/shared';
import { hashPassword, sha256Hex, timingSafeEqualHex, verifyPassword } from '../../lib/password.js';
import { sendTransactionalEmail } from '../../lib/mailer.js';
import {
  buildGoogleAuthorizeUrl,
  buildGoogleStateCookie,
  clearGoogleStateCookie,
  createPkcePair,
  exchangeGoogleCodeForProfile,
  getGoogleOAuthCredentials,
  GOOGLE_STATE_COOKIE_NAME,
  isGoogleAuthEnabled,
  parseCookieHeader,
  resolveGoogleCallbackUri,
  resolveWebPublicOrigin,
  sanitizeRedirectPath,
  type GoogleOAuthExchangeFn,
} from '../../lib/googleOAuth.js';

interface PendingOAuthState {
  codeVerifier: string;
  redirectPath: string;
  role: 'tourist' | 'merchant';
  expiresAt: number;
}

interface PendingOAuthTicket {
  userId: string;
  expiresAt: number;
}

const USER_PUBLIC_SELECT = {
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
  isActive: true,
  createdAt: true,
} as const;

export async function registerAuthRoutes(
  app: FastifyInstance,
  opts?: { googleExchange?: GoogleOAuthExchangeFn }
): Promise<void> {
  const pendingStates = new Map<string, PendingOAuthState>();
  const pendingTickets = new Map<string, PendingOAuthTicket>();
  const googleExchange = opts?.googleExchange ?? exchangeGoogleCodeForProfile;
  const isProd = process.env.NODE_ENV === 'production';

  const sweepExpired = () => {
    const now = Date.now();
    for (const [k, v] of pendingStates) if (v.expiresAt < now) pendingStates.delete(k);
    for (const [k, v] of pendingTickets) if (v.expiresAt < now) pendingTickets.delete(k);
  };

  app.get('/api/v1/auth/providers', async () => {
    return {
      success: true,
      data: {
        emailPassword: true,
        googleEnabled: isGoogleAuthEnabled(),
      },
    };
  });

  app.post(
    '/api/v1/auth/register',
    { config: { rateLimit: { max: process.env.NODE_ENV === 'test' ? 100 : 12, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = registerSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Invalid registration details',
          details: parsed.error.flatten().fieldErrors,
        });
      }

      const { fullName, email, password, phone, nationality, role } = parsed.data;
      const existing = await app.prisma.user.findUnique({ where: { email } });
      if (existing) {
        return reply.status(409).send({
          success: false,
          error: 'EMAIL_EXISTS',
          message: 'An account with this email already exists.',
        });
      }

      const passwordHash = await hashPassword(password);
      const user = await app.prisma.user.create({
        data: {
          email,
          fullName,
          passwordHash,
          phone: phone || null,
          nationality: nationality || 'Philippines / ASEAN',
          role,
        },
        select: USER_PUBLIC_SELECT,
      });

      const token = app.jwt.sign({ sub: user.id, email: user.email, role: user.role });
      return reply.status(201).send({
        success: true,
        data: { token, user },
      });
    }
  );

  app.post(
    '/api/v1/auth/login',
    { config: { rateLimit: { max: process.env.NODE_ENV === 'test' ? 100 : 15, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = loginSchema.safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({
          success: false,
          error: 'VALIDATION_ERROR',
          message: 'Email and password are required.',
        });
      }

      const { email, password } = parsed.data;
      const user = await app.prisma.user.findUnique({ where: { email } });
      if (!user || !user.isActive || !(await verifyPassword(password, user.passwordHash))) {
        return reply.status(401).send({
          success: false,
          error: 'INVALID_CREDENTIALS',
          message: 'Invalid email or password.',
        });
      }

      const token = app.jwt.sign({ sub: user.id, email: user.email, role: user.role });
      const { passwordHash: _ph, resetTokenHash: _rt, resetTokenExpiresAt: _re, googleSub: _gs, ...safeUser } = user;
      return reply.send({
        success: true,
        data: { token, user: safeUser },
      });
    }
  );

  app.get('/api/v1/auth/me', { preHandler: [app.authenticate] }, async (req, reply) => {
    const user = await app.prisma.user.findUnique({
      where: { id: req.user.sub },
      select: {
        ...USER_PUBLIC_SELECT,
        ownedPois: { select: { id: true, customId: true, name: true, tier: true } },
        tourGuideProfile: { select: { id: true, accreditationNumber: true, status: true } },
      },
    });
    if (!user || !user.isActive) {
      return reply.status(401).send({ success: false, error: 'UNAUTHORIZED', message: 'Account unavailable.' });
    }
    return reply.send({ success: true, data: user });
  });

  app.patch('/api/v1/auth/profile', { preHandler: [app.authenticate] }, async (req, reply) => {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: 'VALIDATION_ERROR',
        message: 'Invalid profile update payload',
        details: parsed.error.flatten().fieldErrors,
      });
    }

    const updated = await app.prisma.user.update({
      where: { id: req.user.sub },
      data: parsed.data,
      select: USER_PUBLIC_SELECT,
    });
    return reply.send({ success: true, data: updated });
  });

  // Google OAuth 2.0 + PKCE Start
  app.get<{ Querystring: { redirect?: string; role?: string } }>('/api/v1/auth/google', async (req, reply) => {
    sweepExpired();
    const creds = getGoogleOAuthCredentials();
    if (!creds) {
      return reply.status(503).send({
        success: false,
        error: 'GOOGLE_OAUTH_DISABLED',
        message: 'Google sign-in is not configured on this server.',
      });
    }

    const state = crypto.randomBytes(24).toString('base64url');
    const { codeVerifier, codeChallenge } = createPkcePair();
    const redirectPath = sanitizeRedirectPath(req.query.redirect) ?? '/explore';
    const role: 'tourist' | 'merchant' = req.query.role === 'merchant' ? 'merchant' : 'tourist';

    pendingStates.set(state, {
      codeVerifier,
      redirectPath,
      role,
      expiresAt: Date.now() + 10 * 60 * 1000,
    });

    const redirectUri = resolveGoogleCallbackUri(`${req.protocol}://${req.hostname}`);
    const authorizeUrl = buildGoogleAuthorizeUrl({
      clientId: creds.clientId,
      redirectUri,
      state,
      codeChallenge,
    });

    reply.header('Set-Cookie', buildGoogleStateCookie(state, isProd));
    return reply.redirect(authorizeUrl);
  });

  // Google OAuth Callback (registered on both /api/v1/auth/google/callback and /api/auth/google/callback)
  const googleCallbackHandler = async (
    req: {
      query: { code?: string; state?: string; error?: string };
      headers: { cookie?: string };
      protocol: string;
      hostname: string;
    },
    reply: {
      header: (k: string, v: string) => unknown;
      redirect: (url: string) => unknown;
    }
  ) => {
    sweepExpired();
    const webOrigin = resolveWebPublicOrigin();
    reply.header('Set-Cookie', clearGoogleStateCookie(isProd));

    if (req.query.error || !req.query.code || !req.query.state) {
      return reply.redirect(`${webOrigin}/login?oauth_error=access_denied`);
    }

    const cookies = parseCookieHeader(req.headers.cookie);
    const cookieState = cookies[GOOGLE_STATE_COOKIE_NAME];
    const queryState = req.query.state;

    if (!cookieState || !timingSafeEqualHex(cookieState, queryState)) {
      return reply.redirect(`${webOrigin}/login?oauth_error=invalid_state`);
    }

    const pending = pendingStates.get(queryState);
    pendingStates.delete(queryState);
    if (!pending || pending.expiresAt < Date.now()) {
      return reply.redirect(`${webOrigin}/login?oauth_error=state_expired`);
    }

    try {
      const redirectUri = resolveGoogleCallbackUri(`${req.protocol}://${req.hostname}`);
      const profile = await googleExchange({
        code: req.query.code,
        codeVerifier: pending.codeVerifier,
        redirectUri,
      });

      let user = await app.prisma.user.findUnique({ where: { googleSub: profile.googleId } });

      if (!user) {
        const byEmail = await app.prisma.user.findUnique({ where: { email: profile.email } });
        if (byEmail) {
          if (!profile.emailVerified) {
            return reply.redirect(`${webOrigin}/login?oauth_error=email_unverified`);
          }
          user = await app.prisma.user.update({
            where: { id: byEmail.id },
            data: { googleSub: profile.googleId },
          });
        } else {
          user = await app.prisma.user.create({
            data: {
              email: profile.email,
              fullName: profile.name,
              googleSub: profile.googleId,
              passwordHash: `google:${crypto.randomBytes(24).toString('hex')}`,
              role: pending.role,
            },
          });
        }
      }

      if (!user.isActive) {
        return reply.redirect(`${webOrigin}/login?oauth_error=account_disabled`);
      }

      const ticket = crypto.randomBytes(24).toString('base64url');
      pendingTickets.set(ticket, { userId: user.id, expiresAt: Date.now() + 60 * 1000 });

      const dest = new URL(`${webOrigin}/login`);
      dest.searchParams.set('oauth_ticket', ticket);
      dest.searchParams.set('next', pending.redirectPath);
      return reply.redirect(dest.toString());
    } catch {
      return reply.redirect(`${webOrigin}/login?oauth_error=exchange_failed`);
    }
  };

  app.get('/api/v1/auth/google/callback', googleCallbackHandler as never);
  app.get('/api/auth/google/callback', googleCallbackHandler as never);

  app.post('/api/v1/auth/google/exchange', async (req, reply) => {
    sweepExpired();
    const parsed = z.object({ ticket: z.string().min(16).max(200) }).safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: 'INVALID_TICKET', message: 'Missing OAuth ticket.' });
    }

    const record = pendingTickets.get(parsed.data.ticket);
    pendingTickets.delete(parsed.data.ticket); // Single-use strictly enforced
    if (!record || record.expiresAt < Date.now()) {
      return reply.status(401).send({ success: false, error: 'EXPIRED_TICKET', message: 'OAuth ticket is invalid or expired.' });
    }

    const user = await app.prisma.user.findUnique({
      where: { id: record.userId },
      select: USER_PUBLIC_SELECT,
    });
    if (!user || !user.isActive) {
      return reply.status(401).send({ success: false, error: 'UNAUTHORIZED', message: 'Account unavailable.' });
    }

    const token = app.jwt.sign({ sub: user.id, email: user.email, role: user.role });
    return reply.send({ success: true, data: { token, user } });
  });

  // Password Reset Request & Confirm
  app.post(
    '/api/v1/auth/forgot-password',
    { config: { rateLimit: { max: process.env.NODE_ENV === 'test' ? 100 : 5, timeWindow: '1 minute' } } },
    async (req, reply) => {
      const parsed = z.object({ email: z.string().trim().toLowerCase().email() }).safeParse(req.body);
      if (!parsed.success) {
        return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR', message: 'Valid email required.' });
      }

      const user = await app.prisma.user.findUnique({ where: { email: parsed.data.email } });
      if (user && user.isActive) {
        const rawToken = crypto.randomBytes(24).toString('base64url');
        await app.prisma.user.update({
          where: { id: user.id },
          data: {
            resetTokenHash: sha256Hex(rawToken),
            resetTokenExpiresAt: new Date(Date.now() + 30 * 60 * 1000),
          },
        });
        const webOrigin = resolveWebPublicOrigin();
        await sendTransactionalEmail({
          to: user.email,
          subject: 'VintaGo Password Reset',
          text: `Reset your VintaGo password using this link (valid 30 minutes): ${webOrigin}/login?reset_token=${rawToken}`,
        });
      }

      return reply.send({
        success: true,
        message: 'If an account matches that email, password reset instructions have been sent.',
      });
    }
  );

  app.post('/api/v1/auth/reset-password', async (req, reply) => {
    const parsed = z
      .object({ token: z.string().min(16), password: z.string().min(8).max(128) })
      .safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({ success: false, error: 'VALIDATION_ERROR', message: 'Valid token and password (8+ chars) required.' });
    }

    const hash = sha256Hex(parsed.data.token);
    const user = await app.prisma.user.findFirst({
      where: { resetTokenHash: hash, resetTokenExpiresAt: { gt: new Date() } },
    });
    if (!user) {
      return reply.status(400).send({ success: false, error: 'INVALID_RESET_TOKEN', message: 'Reset token is invalid or expired.' });
    }

    await app.prisma.user.update({
      where: { id: user.id },
      data: {
        passwordHash: await hashPassword(parsed.data.password),
        resetTokenHash: null,
        resetTokenExpiresAt: null,
      },
    });

    return reply.send({ success: true, message: 'Password updated successfully.' });
  });
}
