import type { NextFunction, Request, Response } from 'express';
import { env } from '../../config/env.js';
import { prisma } from '../../config/database.js';
import { UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import {
  AuthTokensResult,
  loginDemoUser,
  loginUser,
  registerUser,
  revokeAllUserSessions,
  revokeSessionById,
  revokeSessionByRefreshToken,
  rotateRefreshSession,
  switchUserActiveRole,
  toFrontendRole,
} from './auth.service.js';

function setAuthCookies(res: Response, result: AuthTokensResult): void {
  const maxAgeRefresh = (result.keepLoggedIn ? env.JWT_REFRESH_TTL_DAYS : 7) * 24 * 60 * 60 * 1000;
  const maxAgeAccess = env.JWT_ACCESS_TTL_MINUTES * 60 * 1000;

  const baseCookieOpts = {
    httpOnly: true,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  } as const;

  res.cookie('briefloop_access', result.accessToken, {
    ...baseCookieOpts,
    maxAge: maxAgeAccess,
    path: '/',
  });

  res.cookie('briefloop_refresh', result.refreshToken, {
    ...baseCookieOpts,
    maxAge: maxAgeRefresh,
    path: '/api/v1/auth',
  });

  // Readable CSRF cookie (double-submit pattern)
  res.cookie(env.CSRF_COOKIE_NAME, result.csrfToken, {
    httpOnly: false,
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
    maxAge: maxAgeRefresh,
    path: '/',
  });
}

export function clearAuthCookies(res: Response): void {
  const baseCookieOpts = {
    secure: env.COOKIE_SECURE,
    sameSite: env.COOKIE_SAME_SITE,
    ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
  } as const;

  res.clearCookie('briefloop_access', { ...baseCookieOpts, httpOnly: true, path: '/' });
  res.clearCookie('briefloop_refresh', {
    ...baseCookieOpts,
    httpOnly: true,
    path: '/api/v1/auth',
  });
  res.clearCookie(env.CSRF_COOKIE_NAME, { ...baseCookieOpts, httpOnly: false, path: '/' });
}

export async function registerController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await registerUser({
      ...req.body,
      deviceInformation: req.headers['user-agent'],
    });
    setAuthCookies(res, result);
    sendSuccess(
      res,
      {
        session: result.session,
        accessToken: result.accessToken,
        csrfToken: result.csrfToken,
      },
      201
    );
  } catch (err) {
    next(err);
  }
}

export async function loginController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await loginUser({
      ...req.body,
      deviceInformation: req.headers['user-agent'],
    });
    setAuthCookies(res, result);
    sendSuccess(res, {
      session: result.session,
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function refreshController(req: Request, res: Response, next: NextFunction) {
  try {
    const rawRefresh =
      (req.cookies?.briefloop_refresh as string | undefined) ||
      (req.body?.refreshToken as string | undefined) ||
      '';
    const result = await rotateRefreshSession(rawRefresh, req.headers['user-agent']);
    setAuthCookies(res, result);
    sendSuccess(res, {
      session: result.session,
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
    });
  } catch (err) {
    clearAuthCookies(res);
    next(err);
  }
}

export async function logoutController(req: Request, res: Response, next: NextFunction) {
  try {
    const rawRefresh = req.cookies?.briefloop_refresh as string | undefined;
    if (rawRefresh) {
      await revokeSessionByRefreshToken(rawRefresh);
    } else if (req.user?.sessionId) {
      await revokeSessionById(req.user.sessionId);
    }
    clearAuthCookies(res);
    sendSuccess(res, { loggedOut: true });
  } catch (err) {
    next(err);
  }
}

export async function logoutAllController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new UnauthorizedError();
    await revokeAllUserSessions(req.user.id);
    clearAuthCookies(res);
    sendSuccess(res, { loggedOutAll: true });
  } catch (err) {
    next(err);
  }
}

export async function meController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new UnauthorizedError();
    const sessionRow = await prisma.refreshSession.findUnique({
      where: { id: req.user.sessionId },
      select: { expiresAt: true },
    });
    sendSuccess(res, {
      session: {
        userId: req.user.id,
        role: toFrontendRole(req.user.activeRole),
        roles: req.user.roles.map(toFrontendRole),
        name: req.user.name,
        email: req.user.email,
        expiresAt: (sessionRow?.expiresAt || new Date(Date.now() + 3600_000)).toISOString(),
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function switchRoleController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new UnauthorizedError();
    const result = await switchUserActiveRole({
      userId: req.user.id,
      sessionId: req.user.sessionId,
      targetRole: req.body.role,
    });
    setAuthCookies(res, result);
    sendSuccess(res, {
      session: result.session,
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
    });
  } catch (err) {
    next(err);
  }
}

export async function listSessionsController(req: Request, res: Response, next: NextFunction) {
  try {
    if (!req.user) throw new UnauthorizedError();
    const sessions = await prisma.refreshSession.findMany({
      where: { userId: req.user.id, revokedAt: null, expiresAt: { gt: new Date() } },
      select: {
        id: true,
        activeRole: true,
        deviceInformation: true,
        createdAt: true,
        expiresAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });
    sendSuccess(res, { sessions });
  } catch (err) {
    next(err);
  }
}

export async function demoLoginController(req: Request, res: Response, next: NextFunction) {
  try {
    const result = await loginDemoUser({
      ...req.body,
      deviceInformation: req.headers['user-agent'],
    });
    setAuthCookies(res, result);
    sendSuccess(res, {
      session: result.session,
      accessToken: result.accessToken,
      csrfToken: result.csrfToken,
    });
  } catch (err) {
    next(err);
  }
}
