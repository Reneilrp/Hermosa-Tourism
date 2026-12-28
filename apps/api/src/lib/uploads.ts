import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';

export type UploadFolder = 'pois' | 'dishes' | 'proofs' | 'certificates' | 'msme' | 'settings';

const ALLOWED_FOLDERS = new Set<UploadFolder>([
  'pois',
  'dishes',
  'proofs',
  'certificates',
  'msme',
  'settings',
]);

const PRIVATE_FOLDERS = new Set<UploadFolder>(['proofs', 'certificates']);

const ALLOWED_MIMES: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
};

const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // 10 MB

function getUploadRoot(): string {
  const configured = process.env.LOCAL_UPLOAD_DIR?.trim() || './uploads';
  return path.resolve(configured);
}

function getUploadSecret(): string {
  return process.env.UPLOAD_SIGNING_SECRET?.trim() || 'dev-vintago-upload-secret-change-in-production';
}

export function validateUploadMime(contentType: string, filename: string): boolean {
  const normalizedType = contentType.split(';')[0].trim().toLowerCase();
  if (!(normalizedType in ALLOWED_MIMES)) return false;
  const ext = path.extname(filename).toLowerCase();
  if (ext === '.svg' || ext === '.html' || ext === '.htm' || ext === '.js') return false;
  return true;
}

function signUploadToken(folder: string, filename: string, contentType: string, expiresAt: number): string {
  return crypto
    .createHmac('sha256', getUploadSecret())
    .update(`${folder}:${filename}:${contentType}:${expiresAt}`)
    .digest('hex');
}

function verifyUploadToken(
  token: string,
  folder: string,
  filename: string,
  contentType: string,
  expiresAt: number
): boolean {
  if (Date.now() > expiresAt) return false;
  const expected = signUploadToken(folder, filename, contentType, expiresAt);
  const a = Buffer.from(token, 'utf8');
  const b = Buffer.from(expected, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const presignSchema = z.object({
  folder: z.enum(['pois', 'dishes', 'proofs', 'certificates', 'msme', 'settings']),
  filename: z.string().trim().min(1).max(200),
  contentType: z.string().trim().min(3).max(80),
});

export async function registerUploadRoutes(app: FastifyInstance): Promise<void> {
  app.addContentTypeParser(
    ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'application/octet-stream'],
    { parseAs: 'buffer', bodyLimit: MAX_UPLOAD_BYTES },
    (_req, body, done) => {
      done(null, body);
    }
  );

  app.post('/api/v1/uploads/presign', async (req, reply) => {
    const parsed = presignSchema.safeParse(req.body);
    if (!parsed.success) {
      return reply.status(400).send({
        success: false,
        error: 'INVALID_UPLOAD_REQUEST',
        message: 'Invalid upload metadata',
      });
    }

    const { folder, filename, contentType } = parsed.data;
    if (!validateUploadMime(contentType, filename)) {
      return reply.status(400).send({
        success: false,
        error: 'UNSUPPORTED_MEDIA_TYPE',
        message: 'Only raster images (JPEG, PNG, WebP, GIF) are permitted. SVG uploads are blocked.',
      });
    }

    const normalizedType = contentType.split(';')[0].trim().toLowerCase();
    const ext = ALLOWED_MIMES[normalizedType];
    const safeName = `${Date.now()}-${crypto.randomBytes(8).toString('hex')}${ext}`;
    const expiresAt = Date.now() + 10 * 60 * 1000;
    const uploadToken = signUploadToken(folder, safeName, normalizedType, expiresAt);

    const apiPublic =
      process.env.API_PUBLIC_URL?.trim().replace(/\/+$/, '') ||
      `${req.protocol}://${req.hostname}`;

    const uploadUrl = `${apiPublic}/api/v1/uploads/local/${folder}/${safeName}?exp=${expiresAt}`;
    const fileUrl = `${apiPublic}/api/v1/uploads/local/${folder}/${safeName}`;

    return reply.send({
      success: true,
      data: {
        key: `${folder}/${safeName}`,
        uploadUrl,
        fileUrl,
        uploadToken,
        contentType: normalizedType,
        expiresAt,
      },
    });
  });

  app.put<{
    Params: { folder: string; filename: string };
    Querystring: { exp?: string };
  }>('/api/v1/uploads/local/:folder/:filename', async (req, reply) => {
    const folder = req.params.folder as UploadFolder;
    const filename = path.basename(req.params.filename);
    if (!ALLOWED_FOLDERS.has(folder) || filename !== req.params.filename) {
      return reply.status(400).send({ success: false, error: 'INVALID_PATH', message: 'Invalid upload path' });
    }

    const contentType = String(req.headers['content-type'] ?? '').split(';')[0].trim().toLowerCase();
    const token = String(req.headers['x-upload-token'] ?? '');
    const exp = Number(req.query.exp ?? 0);

    if (!validateUploadMime(contentType, filename) || !verifyUploadToken(token, folder, filename, contentType, exp)) {
      return reply.status(403).send({ success: false, error: 'INVALID_UPLOAD_TOKEN', message: 'Upload signature invalid or expired' });
    }

    const buf = req.body as Buffer;
    if (!Buffer.isBuffer(buf) || buf.length === 0 || buf.length > MAX_UPLOAD_BYTES) {
      return reply.status(400).send({ success: false, error: 'EMPTY_OR_OVERSIZED', message: 'File is empty or exceeds 10MB limit' });
    }

    const targetDir = path.join(getUploadRoot(), folder);
    await fs.mkdir(targetDir, { recursive: true });
    await fs.writeFile(path.join(targetDir, filename), buf);

    return reply.send({ success: true, data: { key: `${folder}/${filename}`, bytes: buf.length } });
  });

  app.get<{
    Params: { folder: string; filename: string };
  }>('/api/v1/uploads/local/:folder/:filename', async (req, reply) => {
    const folder = req.params.folder as UploadFolder;
    const filename = path.basename(req.params.filename);
    if (!ALLOWED_FOLDERS.has(folder) || filename !== req.params.filename) {
      return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'File not found' });
    }

    // Protect private payment proofs & certificates behind JWT auth
    if (PRIVATE_FOLDERS.has(folder)) {
      try {
        await req.jwtVerify();
      } catch {
        return reply.status(401).send({ success: false, error: 'UNAUTHORIZED', message: 'Authentication required for private documents' });
      }
      reply.header('Cache-Control', 'private, max-age=300');
    } else {
      reply.header('Cache-Control', 'public, max-age=31536000, immutable');
    }

    const fullPath = path.join(getUploadRoot(), folder, filename);
    try {
      const data = await fs.readFile(fullPath);
      const ext = path.extname(filename).toLowerCase();
      const mime =
        ext === '.png'
          ? 'image/png'
          : ext === '.webp'
            ? 'image/webp'
            : ext === '.gif'
              ? 'image/gif'
              : 'image/jpeg';
      reply.header('X-Content-Type-Options', 'nosniff');
      reply.type(mime);
      return reply.send(data);
    } catch {
      return reply.status(404).send({ success: false, error: 'NOT_FOUND', message: 'File not found' });
    }
  });
}
