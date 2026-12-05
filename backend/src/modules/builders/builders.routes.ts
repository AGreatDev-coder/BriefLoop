import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireBuilder } from '../../middleware/authorize.js';
import { validate } from '../../middleware/validate.js';
import { UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import {
  addPortfolioItem,
  addServiceItem,
  deletePortfolioItem,
  deleteServiceItem,
  getOrCreateBuilderProfile,
  getPublicBuilderProfile,
  setBuilderAvailability,
  setBuilderPublishStatus,
  updatePortfolioItem,
  updateServiceItem,
  upsertMyBuilderProfile,
} from './builders.service.js';

export const buildersRouter = Router();

const PortfolioItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().max(2000).optional().default(''),
  cover_image: z.string().max(1000).nullable().optional(),
  tech_stack: z.array(z.string().trim().max(60)).optional().default([]),
  category: z.string().trim().min(1).max(80),
  live_url: z.string().max(500).nullable().optional(),
  github_url: z.string().max(500).nullable().optional(),
  completion_date: z.string().max(30).optional(),
  screenshots: z.array(z.string().max(1000)).optional().default([]),
  is_verified_client_work: z.boolean().optional(),
  verified_project_id: z.string().optional(),
});

const ServiceItemSchema = z.object({
  id: z.string().optional(),
  title: z.string().trim().min(1).max(160),
  description: z.string().max(2000).optional().default(''),
  category: z.string().trim().min(1).max(80),
  price_min: z.number().int().min(0).nullable().optional(),
  price_max: z.number().int().min(0).nullable().optional(),
  price_label: z.string().max(100).nullable().optional(),
  delivery_days: z.number().int().min(1).max(365).optional().default(14),
  technologies: z.array(z.string().trim().max(60)).optional().default([]),
});

const UpsertBuilderSchema = z.object({
  full_name: z.string().trim().min(1).max(120).optional(),
  avatar_url: z.string().max(1000).nullable().optional(),
  title: z.string().max(160).optional(),
  bio: z.string().max(3000).optional(),
  location: z.string().max(160).nullable().optional(),
  experience_level: z.enum(['Beginner', 'Intermediate', 'Advanced', 'Expert']).optional(),
  availability: z
    .enum(['Available', 'Limited Availability', 'Limited_Availability', 'Unavailable'])
    .optional(),
  published: z.boolean().optional(),
  primary_skills: z.array(z.string().trim().max(60)).optional(),
  secondary_skills: z.array(z.string().trim().max(60)).optional(),
  languages: z.array(z.string().trim().max(60)).optional(),
  frameworks: z.array(z.string().trim().max(60)).optional(),
  tools: z.array(z.string().trim().max(60)).optional(),
  specializations: z.array(z.string().trim().max(80)).optional(),
  preferred_categories: z.array(z.string().trim().max(80)).optional(),
  preferred_workload: z.string().max(60).nullable().optional(),
  portfolio: z.array(PortfolioItemSchema).optional(),
  services: z.array(ServiceItemSchema).optional(),
});

const AvailabilitySchema = z.object({
  availability: z.enum(['Available', 'Limited Availability', 'Limited_Availability', 'Unavailable']),
});

buildersRouter.get(
  '/me',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await getOrCreateBuilderProfile(req.user.id);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.put(
  '/me',
  authenticate,
  requireBuilder,
  validate({ body: UpsertBuilderSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await upsertMyBuilderProfile(req.user.id, req.body);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.post(
  '/me/publish',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await setBuilderPublishStatus(req.user.id, true);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.post(
  '/me/unpublish',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await setBuilderPublishStatus(req.user.id, false);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.post(
  '/me/availability',
  authenticate,
  requireBuilder,
  validate({ body: AvailabilitySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const profile = await setBuilderAvailability(req.user.id, req.body.availability);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.post(
  '/me/portfolio',
  authenticate,
  requireBuilder,
  validate({ body: PortfolioItemSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const item = await addPortfolioItem(req.user.id, req.body);
      sendSuccess(res, item, 201);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.put(
  '/me/portfolio/:portfolioId',
  authenticate,
  requireBuilder,
  validate({ body: PortfolioItemSchema.partial() }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const item = await updatePortfolioItem(req.user.id, String(req.params.portfolioId), req.body);
      sendSuccess(res, item);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.delete(
  '/me/portfolio/:portfolioId',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      await deletePortfolioItem(req.user.id, String(req.params.portfolioId));
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.post(
  '/me/services',
  authenticate,
  requireBuilder,
  validate({ body: ServiceItemSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const srv = await addServiceItem(req.user.id, req.body);
      sendSuccess(res, srv, 201);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.put(
  '/me/services/:serviceId',
  authenticate,
  requireBuilder,
  validate({ body: ServiceItemSchema.partial() }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const srv = await updateServiceItem(req.user.id, String(req.params.serviceId), req.body);
      sendSuccess(res, srv);
    } catch (err) {
      next(err);
    }
  }
);

buildersRouter.delete(
  '/me/services/:serviceId',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      await deleteServiceItem(req.user.id, String(req.params.serviceId));
      sendSuccess(res, { deleted: true });
    } catch (err) {
      next(err);
    }
  }
);

// Public builder profile (must come AFTER /me routes!)
buildersRouter.get(
  '/:builderId',
  optionalAuthenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const profile = await getPublicBuilderProfile(String(req.params.builderId), req.user?.id);
      sendSuccess(res, profile);
    } catch (err) {
      next(err);
    }
  }
);
