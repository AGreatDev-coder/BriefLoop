import { Router, type NextFunction, type Request, type Response } from 'express';
import { optionalAuthenticate } from '../../middleware/authenticate.js';
import { sendSuccess } from '../../utils/response.js';
import {
  BuilderSortOption,
  discoverBuildersService,
  RatingFilterRange,
} from '../../services/discoveryService.js';

export const discoveryRouter = Router();

function parseSkillsQuery(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return raw.flatMap((item) => String(item).split(',')).map((s) => s.trim()).filter(Boolean);
  }
  return String(raw)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

discoveryRouter.get(
  '/builders',
  optionalAuthenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const maxBudgetRaw = req.query.maxBudget ? Number(req.query.maxBudget) : null;
      const rotationSeedRaw = req.query.rotationSeed ? Number(req.query.rotationSeed) : undefined;

      const data = await discoverBuildersService(
        {
          search: typeof req.query.search === 'string' ? req.query.search : '',
          skills: parseSkillsQuery(req.query.skills),
          category: typeof req.query.category === 'string' ? req.query.category : 'all',
          experience: typeof req.query.experience === 'string' ? req.query.experience : 'all',
          ratingRange: (typeof req.query.ratingRange === 'string'
            ? req.query.ratingRange
            : 'all') as RatingFilterRange,
          availability:
            typeof req.query.availability === 'string' ? req.query.availability : 'all',
          maxBudget: maxBudgetRaw && Number.isFinite(maxBudgetRaw) ? maxBudgetRaw : null,
          location: typeof req.query.location === 'string' ? req.query.location : '',
          technology: typeof req.query.technology === 'string' ? req.query.technology : '',
          serviceCategory:
            typeof req.query.serviceCategory === 'string' ? req.query.serviceCategory : 'all',
          sortBy: (typeof req.query.sortBy === 'string'
            ? req.query.sortBy
            : 'recommended') as BuilderSortOption,
          page: req.query.page ? Number(req.query.page) : 1,
          limit: req.query.limit ? Number(req.query.limit) : 24,
          cursor: typeof req.query.cursor === 'string' ? req.query.cursor : undefined,
          rotationSeed:
            rotationSeedRaw !== undefined && Number.isFinite(rotationSeedRaw)
              ? rotationSeedRaw
              : undefined,
        },
        req.user?.id
      );

      sendSuccess(res, data, 200, {
        total: data.allMatchingCount,
        pagination: data.pagination,
      });
    } catch (err) {
      next(err);
    }
  }
);
