import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { env } from '../../config/env.js';
import { authenticate } from '../../middleware/authenticate.js';
import { requireBuilder } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { NotFoundError, UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import {
  acceptProjectInvite,
  createProjectInvite,
  getInviteDetailsByToken,
  listProjectInvites,
  revokeInviteOrClientAccess,
} from './invitations.service.js';

export const projectInvitationsRouter = Router({ mergeParams: true });
export const publicInvitationsRouter = Router();

const CreateInviteSchema = z.object({
  clientName: z.string().trim().min(2, 'Enter client name.').max(120),
  clientEmail: z.string().trim().email('Enter a valid email.').transform((e) => e.toLowerCase()),
});

const AcceptInviteSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
  keepLoggedIn: z.boolean().optional().default(true),
});

projectInvitationsRouter.post(
  '/',
  authenticate,
  requireBuilder,
  validate({ body: CreateInviteSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await createProjectInvite({
        projectId: String(req.params.projectId),
        builderId: req.user.id,
        clientName: req.body.clientName,
        clientEmail: req.body.clientEmail,
      });
      sendSuccess(res, result, 201);
    } catch (err) {
      next(err);
    }
  }
);

projectInvitationsRouter.get(
  '/',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const list = await listProjectInvites(String(req.params.projectId), req.user.id);
      sendSuccess(res, list);
    } catch (err) {
      next(err);
    }
  }
);

projectInvitationsRouter.post(
  '/:inviteId/revoke',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      await revokeInviteOrClientAccess(
        String(req.params.projectId),
        req.user.id,
        decodeURIComponent(String(req.params.inviteId))
      );
      sendSuccess(res, { revoked: true });
    } catch (err) {
      next(err);
    }
  }
);

publicInvitationsRouter.get(
  '/:token',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const details = await getInviteDetailsByToken(String(req.params.token));
      if (!details) throw new NotFoundError('Invite not found.');
      sendSuccess(res, details);
    } catch (err) {
      next(err);
    }
  }
);

publicInvitationsRouter.post(
  '/:token/accept',
  validate({ body: AcceptInviteSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { auth, projectId } = await acceptProjectInvite({
        token: String(req.params.token),
        name: req.body.name,
        password: req.body.password,
        keepLoggedIn: req.body.keepLoggedIn,
        deviceInformation: req.headers['user-agent'],
      });

      const maxAgeRefresh = (auth.keepLoggedIn ? env.JWT_REFRESH_TTL_DAYS : 7) * 24 * 60 * 60 * 1000;
      const maxAgeAccess = env.JWT_ACCESS_TTL_MINUTES * 60 * 1000;
      const baseCookieOpts = {
        httpOnly: true,
        secure: env.COOKIE_SECURE,
        sameSite: env.COOKIE_SAME_SITE,
        ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
      } as const;

      res.cookie('briefloop_access', auth.accessToken, {
        ...baseCookieOpts,
        maxAge: maxAgeAccess,
        path: '/',
      });
      res.cookie('briefloop_refresh', auth.refreshToken, {
        ...baseCookieOpts,
        maxAge: maxAgeRefresh,
        path: '/api/v1/auth',
      });
      res.cookie(env.CSRF_COOKIE_NAME, auth.csrfToken, {
        httpOnly: false,
        secure: env.COOKIE_SECURE,
        sameSite: env.COOKIE_SAME_SITE,
        ...(env.COOKIE_DOMAIN ? { domain: env.COOKIE_DOMAIN } : {}),
        maxAge: maxAgeRefresh,
        path: '/',
      });

      sendSuccess(res, {
        session: auth.session,
        accessToken: auth.accessToken,
        csrfToken: auth.csrfToken,
        projectId,
      });
    } catch (err) {
      next(err);
    }
  }
);
