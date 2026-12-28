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

  app.decorate('authenticate', async (req: FastifyRequest, reply: FastifyReply) => {
    try {
      await req.jwtVerify();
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
      await req.jwtVerify();
      return req.user;
    } catch {
      return null;
    }
  });

  app.decorate('requireRole', (roles: UserRole[]) => {
    return async (req: FastifyRequest, reply: FastifyReply) => {
      try {
        await req.jwtVerify();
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
