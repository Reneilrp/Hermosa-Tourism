import Fastify, { type FastifyInstance } from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import rateLimit from '@fastify/rate-limit';
import type { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { authPlugin } from './plugins/auth.js';
import { registerUploadRoutes } from './lib/uploads.js';
import { registerAuthRoutes } from './routes/v1/auth.js';
import { registerPoiRoutes } from './routes/v1/pois.js';
import { registerPrayerRoutes } from './routes/v1/prayers.js';
import { registerSyncRoutes } from './routes/v1/sync.js';
import { registerConciergeRoutes } from './routes/v1/concierge.js';
import { registerPackageRoutes } from './routes/v1/packages.js';
import { registerGuideRoutes } from './routes/v1/guide.js';
import { registerMsmeRoutes } from './routes/v1/msme.js';
import { registerMerchantRoutes } from './routes/v1/merchant.js';
import { registerAdminRoutes } from './routes/v1/admin.js';

export interface BuildServerOptions {
  prisma: PrismaClient;
  redis?: Redis | null;
  geminiFetcher?: typeof fetch;
  googleExchange?: (params: {
    code: string;
    codeVerifier: string;
    redirectUri: string;
  }) => Promise<{
    googleId: string;
    email: string;
    name: string;
    emailVerified: boolean;
    picture?: string | null;
  }>;
}

declare module 'fastify' {
  interface FastifyInstance {
    prisma: PrismaClient;
    redis: Redis | null;
  }
}

export async function buildServer(opts: BuildServerOptions): Promise<FastifyInstance> {
  const app = Fastify({
    logger: process.env.NODE_ENV === 'test' ? false : { level: 'info' },
    trustProxy: true,
    bodyLimit: 12 * 1024 * 1024,
  });

  app.decorate('prisma', opts.prisma);
  app.decorate('redis', opts.redis ?? null);

  const corsOrigins = (process.env.CORS_ORIGIN || 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  await app.register(cors, {
    origin: corsOrigins.length === 1 && corsOrigins[0] === '*' ? true : corsOrigins,
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  });

  await app.register(helmet, {
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    contentSecurityPolicy: false,
  });

  const rateLimitMax = Number(
    process.env.RATE_LIMIT_MAX || (process.env.NODE_ENV === 'production' ? 300 : 1200)
  );
  await app.register(rateLimit, {
    global: true,
    max: Number.isFinite(rateLimitMax) && rateLimitMax > 0 ? rateLimitMax : 300,
    timeWindow: '1 minute',
    ...(opts.redis ? { redis: opts.redis } : {}),
  });

  await app.register(authPlugin);
  await registerUploadRoutes(app);
  await registerAuthRoutes(app, { googleExchange: opts.googleExchange });
  await registerPoiRoutes(app);
  await registerPrayerRoutes(app);
  await registerSyncRoutes(app);
  await registerConciergeRoutes(app, { geminiFetcher: opts.geminiFetcher });
  await registerPackageRoutes(app);
  await registerGuideRoutes(app);
  await registerMsmeRoutes(app);
  await registerMerchantRoutes(app);
  await registerAdminRoutes(app);

  // Health Check (both /health and /api/v1/health)
  const healthHandler = async () => {
    await opts.prisma.$queryRaw`SELECT 1`;
    return {
      status: 'healthy',
      app: 'VintaGo — Hermosa Regional Tourism API',
      city: 'Zamboanga City, Philippines',
      version: '2.0.0',
      regions: ['Region IX (Zamboanga Peninsula)', 'BARMM (ZAMBASULTA)'],
      timestamp: new Date().toISOString(),
    };
  };

  app.get('/health', healthHandler);
  app.get('/api/v1/health', healthHandler);

  return app;
}
