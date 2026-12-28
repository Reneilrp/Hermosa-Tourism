import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import type { UserRole } from '@prisma/client';

export interface AuthJwtPayload {
  sub: string;
  email: string;
  role: UserRole;
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: AuthJwtPayload;
    user: AuthJwtPayload;
  }
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticate: (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
    optionalAuth: (req: FastifyRequest) => Promise<AuthJwtPayload | null>;
    requireRole: (roles: UserRole[]) => (req: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

export const authPlugin = fp(async (app: FastifyInstance) => {
  const secret = process.env.JWT_SECRET?.trim() || 'dev-vintago-jwt-secret-change-in-production';

  await app.register(fastifyJwt, {
    secret,
    sign: { expiresIn: '7d' },
  });

  async function resolveLiveUser(req: FastifyRequest): Promise<AuthJwtPayload | null> {
    await req.jwtVerify();
    const dbUser = await app.prisma.user.findUnique({
      where: { id: req.user.sub },
      select: { id: true, email: true, role: true, isActive: true },
    });
    if (!dbUser || !dbUser.isActive) return null;
    req.user = { sub: dbUser.id, email: dbUser.email, role: dbUser.role };
    return req.user;
  }

  app.decorate('authenticate', async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      const live = await resolveLiveUser(req);
      if (!live) {
        return reply.status(401).send({
          success: false,
          error: 'ACCOUNT_DISABLED',
          message: 'Account is disabled or no longer active.',
        });
      }
    } catch {
      return reply.status(401).send({
        success: false,
        error: 'UNAUTHORIZED',
        message: 'Valid authentication token is required.',
      });
    }
  });

  app.decorate('optionalAuth', async (req: FastifyRequest): Promise<AuthJwtPayload | null> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
      return await resolveLiveUser(req);
    } catch {
      return null;
    }
  });

  app.decorate('requireRole', (roles: UserRole[]) => {
    return async (req: FastifyRequest, reply: FastifyReply) => {
      try {
        const live = await resolveLiveUser(req);
        if (!live) {
          return reply.status(401).send({
            success: false,
            error: 'ACCOUNT_DISABLED',
            message: 'Account is disabled or no longer active.',
          });
        }
      } catch {
        return reply.status(401).send({
          success: false,
          error: 'UNAUTHORIZED',
          message: 'Valid authentication token is required.',
        });
      }

      if (!roles.includes(req.user.role)) {
        return reply.status(403).send({
          success: false,
          error: 'FORBIDDEN',
          message: 'You do not have permission to access this resource.',
        });
      }
    };
  });
});
