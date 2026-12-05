import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { env } from '../config/env.js';
import { ForbiddenError } from '../utils/ApiError.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const CSRF_EXEMPT_PATHS = new Set([
  '/api/v1/auth/login',
  '/api/v1/auth/register',
  '/api/v1/auth/refresh',
  '/api/v1/auth/logout',
  '/api/v1/auth/demo-login',
  '/api/v1/auth/forgot-password',
]);

export function csrfProtection(req: Request, _res: Response, next: NextFunction): void {
  if (SAFE_METHODS.has(req.method)) {
    next();
    return;
  }

  // Bearer token requests are not vulnerable to ambient cookie CSRF
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith('Bearer ')) {
    next();
    return;
  }

  if (CSRF_EXEMPT_PATHS.has(req.path) || /^\/api\/v1\/invitations\/[^/]+\/accept$/.test(req.path)) {
    next();
    return;
  }

  // Only enforce CSRF if request relies on auth cookies
  const hasAuthCookie = Boolean(req.cookies?.briefloop_access || req.cookies?.briefloop_refresh);
  if (!hasAuthCookie) {
    next();
    return;
  }

  const cookieToken = req.cookies?.[env.CSRF_COOKIE_NAME];
  const headerToken = req.headers['x-csrf-token'];

  if (
    typeof cookieToken !== 'string' ||
    typeof headerToken !== 'string' ||
    !cookieToken ||
    cookieToken.length !== headerToken.length
  ) {
    next(new ForbiddenError('Invalid or missing CSRF token.'));
    return;
  }

  const a = Buffer.from(cookieToken);
  const b = Buffer.from(headerToken);
  if (!crypto.timingSafeEqual(a, b)) {
    next(new ForbiddenError('Invalid CSRF token.'));
    return;
  }

  next();
}
