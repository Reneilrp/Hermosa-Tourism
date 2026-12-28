import 'dotenv/config';
import { Redis } from 'ioredis';
import { buildServer } from './server.js';
import { prisma } from './lib/prisma.js';

const isProd = process.env.NODE_ENV === 'production';

if (isProd) {
  const required = ['DATABASE_URL', 'JWT_SECRET', 'VOUCHER_SIGNING_SECRET', 'CORS_ORIGIN'];
  const missing = required.filter((k) => !process.env[k]?.trim());
  if (missing.length > 0) {
    throw new Error(`Missing required production env vars: ${missing.join(', ')}`);
  }
}

const port = Number(process.env.API_PORT ?? 4000);
const host = process.env.API_HOST ?? '0.0.0.0';
const redisUrl = process.env.REDIS_URL?.trim();
const redis = redisUrl ? new Redis(redisUrl, { maxRetriesPerRequest: 2 }) : null;

const app = await buildServer({ prisma, redis });
await app.listen({ port, host });
console.log(`VintaGo API listening on http://${host}:${port}`);

let shuttingDown = false;
async function shutdown(signal: string) {
  if (shuttingDown) return;
  shuttingDown = true;
  console.log(`Received ${signal}, shutting down VintaGo API...`);
  try {
    await app.close();
    if (redis) await redis.quit().catch(() => {});
    await prisma.$disconnect();
  } finally {
    process.exit(0);
  }
}

process.on('SIGTERM', () => void shutdown('SIGTERM'));
process.on('SIGINT', () => void shutdown('SIGINT'));
