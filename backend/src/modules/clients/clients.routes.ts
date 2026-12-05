import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireClient } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import {
  compareBuilders,
  getOrCreateClientProfile,
  getPublicClientProfile,
  listSavedBuildersForClient,
  removeSavedBuilderForClient,
  saveBuilderForClient,
  setClientPublishStatus,
  updateSavedBuilderForClient,
  upsertMyClientProfile,
} from './clients.service.js';

export const clientsRouter = Router();

const UpsertClientSchema = z.object({
  full_name: z.string().trim().min(1).max(120).optional(),
  avatar_url: z.string().max(1000).nullable().optional(),
  company_name: z.string().max(160).nullable().optional(),
  client_type: z.enum(['Individual', 'Startup', 'Agency', 'Enterprise']).optional(),
  bio: z.string().max(3000).optional(),
  location: z.string().max(160).nullable().optional(),
  website_url: z.string().max(500).nullable().optional(),
  published: z.boolean().optional(),
  show_history_publicly: z.boolean().optional(),
  interested_categories: z.array(z.string().trim().max(80)).optional(),
  preferred_technologies: z.array(z.string().trim().max(60)).optional(),
  budget_range: z.string().max(120).optional(),
  preferred_duration: z.string().max(120).optional(),
  preferred_experience: z.enum(['Any', 'Beginner', 'Intermediate', 'Advanced', 'Expert']).optional(),
});

const SaveBuilderBodySchema = z.object({
  folder: z.string().trim().min(1).max(60).optional().default('Shortlist'),
  note: z.string().max(1000).optional(),
});

const UpdateSavedMetaSchema = z.object({
  folder: z.string().trim().min(1).max(60).optional(),
  note: z.string().max(1000).nullable().optional(),
});

const CompareBuildersSchema = z.object({
  builderIds: z.array(z.string().min(1)).min(2).max(5),
});

clientsRouter.get(
  '/me',
  authenticate,
  requireClient,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await getOrCreateClientProfile(req.user.id);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.put(
  '/me',
  authenticate,
  requireClient,
  validate({ body: UpsertClientSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await upsertMyClientProfile(req.user.id, req.body);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.post(
  '/me/publish',
  authenticate,
  requireClient,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await setClientPublishStatus(req.user.id, true);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.post(
  '/me/unpublish',
  authenticate,
  requireClient,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await setClientPublishStatus(req.user.id, false);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.get(
  '/me/saved-builders',
  authenticate,
  requireClient,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const items = await listSavedBuildersForClient(req.user.id);
      sendSuccess(res, items);
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.post(
  '/me/saved-builders/:builderId',
  authenticate,
  requireClient,
  validate({ body: SaveBuilderBodySchema.optional().default({ folder: 'Shortlist' }) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const saved = await saveBuilderForClient(
        req.user.id,
        String(req.params.builderId),
        req.body?.folder,
        req.body?.note
      );
      sendSuccess(res, saved, 201);
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.patch(
  '/me/saved-builders/:builderId',
  authenticate,
  requireClient,
  validate({ body: UpdateSavedMetaSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updated = await updateSavedBuilderForClient(req.user.id, String(req.params.builderId), req.body);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.delete(
  '/me/saved-builders/:builderId',
  authenticate,
  requireClient,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      await removeSavedBuilderForClient(req.user.id, String(req.params.builderId));
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.post(
  '/me/compare-builders',
  authenticate,
  requireClient,
  validate({ body: CompareBuildersSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const comparison = await compareBuilders(req.body.builderIds);
      sendSuccess(res, { builders: comparison });
    } catch (err) {
      next(err);
    }
  }
);

clientsRouter.get(
  '/:clientId',
  optionalAuthenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await getPublicClientProfile(String(req.params.clientId), req.user?.id);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);
