import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { requireBuilder, requireClient } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import {
  acceptProjectRequest,
  cancelProjectRequest,
  getProjectRequestById,
  listReceivedRequests,
  listSentRequests,
  rejectProjectRequest,
  requestClarificationOnProjectRequest,
  submitProjectRequest,
  updateClientProjectRequest,
} from './requests.service.js';

export const requestsRouter = Router();

const CreateRequestSchema = z.object({
  builder_id: z.string().min(1),
  client_name: z.string().trim().min(1).max(120).optional(),
  title: z.string().trim().min(2, 'Project title is required.').max(200),
  description: z.string().trim().min(5, 'Project description is required.').max(5000),
  category: z.string().trim().max(80).optional(),
  budget: z.string().trim().min(1, 'Budget is required.').max(120),
  expected_deadline: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD deadline format.'),
  features: z.array(z.string().trim().max(120)).optional().default([]),
  project_weight: z.enum(['Light', 'Medium', 'Heavy', 'Critical']).optional().default('Medium'),
  deliverables: z.array(z.string().trim().max(240)).optional().default([]),
  attachments: z.array(z.string().trim().max(500)).optional().default([]),
  additional_notes: z.string().max(2000).optional(),
});

const ResponseNoteSchema = z.object({
  note: z.string().max(2000).optional(),
});

const PatchRequestSchema = CreateRequestSchema.omit({ builder_id: true, client_name: true, project_weight: true }).partial();

requestsRouter.post(
  '/',
  authenticate,
  requireClient,
  validate({ body: CreateRequestSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const created = await submitProjectRequest(req.user.id, req.user.name, req.body);
      sendSuccess(res, created, 201);
    } catch (err) {
      next(err);
    }
  }
);

requestsRouter.get(
  '/sent',
  authenticate,
  requireClient,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const list = await listSentRequests(req.user.id);
      sendSuccess(res, list);
    } catch (err) {
      next(err);
    }
  }
);

requestsRouter.get(
  '/received',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const status = typeof req.query.status === 'string' ? req.query.status : undefined;
      const list = await listReceivedRequests(req.user.id, status);
      sendSuccess(res, list);
    } catch (err) {
      next(err);
    }
  }
);

requestsRouter.get(
  '/:requestId',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const item = await getProjectRequestById(String(req.params.requestId), req.user.id);
      sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }
);

requestsRouter.patch(
  '/:requestId',
  authenticate,
  requireClient,
  validate({ body: PatchRequestSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const item = await updateClientProjectRequest(String(req.params.requestId), req.user.id, req.body);
      sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }
);

requestsRouter.post(
  '/:requestId/accept',
  authenticate,
  requireBuilder,
  validate({ body: ResponseNoteSchema.optional().default({}) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await acceptProjectRequest(String(req.params.requestId), req.user.id, req.body?.note);
      sendSuccess(res, result);
    } catch (err) {
      next(err);
    }
  }
);

requestsRouter.post(
  '/:requestId/reject',
  authenticate,
  requireBuilder,
  validate({ body: ResponseNoteSchema.optional().default({}) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updated = await rejectProjectRequest(String(req.params.requestId), req.user.id, req.body?.note);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

requestsRouter.post(
  '/:requestId/clarification',
  authenticate,
  requireBuilder,
  validate({ body: ResponseNoteSchema.optional().default({}) }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updated = await requestClarificationOnProjectRequest(
        String(req.params.requestId),
        req.user.id,
        req.body?.note
      );
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);

requestsRouter.post(
  '/:requestId/cancel',
  authenticate,
  requireClient,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updated = await cancelProjectRequest(String(req.params.requestId), req.user.id);
      sendSuccess(res, updated);
    } catch (err) {
      next(err);
    }
  }
);
