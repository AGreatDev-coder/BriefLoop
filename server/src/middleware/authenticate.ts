import type { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from '../config/env.js';
import { prisma } from '../config/database.js';
import { UnauthorizedError } from '../utils/ApiError.js';

export interface AccessTokenPayload {
  sub: string;
  role: UserRole;
  roles: UserRole[];
  sid: string;
  email: string;
  name: string;
}

export interface AuthenticatedUser {
  id: string;
  email: string;
  name: string;
  activeRole: UserRole;
  roles: UserRole[];
  sessionId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
      authViaCookie?: boolean;
    }
  }
}

export function extractAccessToken(req: Request): { token: string | null; viaCookie: boolean } {
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return { token: authHeader.slice(7).trim(), viaCookie: false };
  }
  const cookieToken = req.cookies?.briefloop_access;
  if (typeof cookieToken === 'string' && cookieToken.length > 0) {
    return { token: cookieToken, viaCookie: true };
  }
  // Support SSE EventSource token query param only when explicitly passed on SSE route
  if (typeof req.query.token === 'string' && req.path.includes('/events')) {
    return { token: req.query.token, viaCookie: false };
  }
  return { token: null, viaCookie: false };
}

export async function authenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const { token, viaCookie } = extractAccessToken(req);
    if (!token) {
      throw new UnauthorizedError('Authentication required.');
    }

    let decoded: AccessTokenPayload;
    try {
      decoded = jwt.verify(token, env.JWT_ACCESS_SECRET) as AccessTokenPayload;
    } catch {
      throw new UnauthorizedError('Invalid or expired session token.');
    }

    // Verify user and session are still active (not revoked/suspended)
    const [user, session] = await Promise.all([
      prisma.user.findUnique({
        where: { id: decoded.sub },
        select: { id: true, email: true, name: true, roles: true, accountStatus: true },
      }),
      prisma.refreshSession.findUnique({
        where: { id: decoded.sid },
        select: { id: true, revokedAt: true, expiresAt: true, activeRole: true },
      }),
    ]);

    if (!user || user.accountStatus !== 'ACTIVE') {
      throw new UnauthorizedError('Account is not active.');
    }

    if (!session || session.revokedAt !== null || session.expiresAt <= new Date()) {
      throw new UnauthorizedError('Session has been revoked or expired.');
    }

    req.authViaCookie = viaCookie;
    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      activeRole: session.activeRole,
      roles: user.roles,
      sessionId: session.id,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export async function optionalAuthenticate(
  req: Request,
  _res: Response,
  next: NextFunction
): Promise<void> {
  const { token } = extractAccessToken(req);
  if (!token) {
    next();
    return;
  }
  await authenticate(req, _res, next);
}
