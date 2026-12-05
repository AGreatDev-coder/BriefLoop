import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma } from '../../config/database.js';
import { authenticate, optionalAuthenticate } from '../../middleware/authenticate.js';
import { requireBuilder } from '../../middleware/authorize.js';
import { NotFoundError, UnauthorizedError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { sendSuccess } from '../../utils/response.js';
import {
  BUILD_RATING_CONFIG,
  getBuildScoreSummaryForBuilder,
  mapTransactionRecord,
} from '../../services/ratingEngine.js';

export const ratingsRouter = Router();

ratingsRouter.get(
  '/me',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const summary = await getBuildScoreSummaryForBuilder(req.user.id);
      sendSuccess(res, summary);
    } catch (err) {
      next(err);
    }
  }
);

ratingsRouter.get(
  '/me/history',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 20, 100);
      const [total, rows] = await Promise.all([
        prisma.buildRatingTransaction.count({ where: { userId: req.user.id } }),
        prisma.buildRatingTransaction.findMany({
          where: { userId: req.user.id },
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          skip,
          take: limit,
        }),
      ]);
      sendSuccess(
        res,
        rows.map(mapTransactionRecord),
        200,
        { pagination: buildPaginationMeta(total, page, limit) }
      );
    } catch (err) {
      next(err);
    }
  }
);

ratingsRouter.get(
  '/me/analytics',
  authenticate,
  requireBuilder,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const summary = await getBuildScoreSummaryForBuilder(req.user.id);
      const positiveTransactions = summary.transactions.filter((t) => t.delta > 0).length;
      const negativeTransactions = summary.transactions.filter((t) => t.delta < 0).length;
      sendSuccess(res, {
        ...summary,
        config: BUILD_RATING_CONFIG,
        formula: 'New Rating = Old Rating + K × W × (P - E)',
        positiveTransactions,
        negativeTransactions,
        totalTransactions: summary.transactions.length,
      });
    } catch (err) {
      next(err);
    }
  }
);

export async function getPublicBuilderRatingsHandler(
  req: Request,
  res: Response,
  next: NextFunction
) {
  try {
    const builderId = String(req.params.builderId);
    const profile = await prisma.builderProfile.findUnique({ where: { userId: builderId } });
    if (!profile || (!profile.published && req.user?.id !== builderId)) {
      throw new NotFoundError('Builder ratings not found.');
    }
    const summary = await getBuildScoreSummaryForBuilder(builderId);
    sendSuccess(res, {
      builderId,
      score: summary.score,
      level: summary.level,
      trend: summary.trend,
      averageDeadlinePerformance: summary.averageDeadlinePerformance,
      averageUpdateConsistency: summary.averageUpdateConsistency,
      weightDistribution: summary.weightDistribution,
      transactions: summary.transactions,
    });
  } catch (err) {
    next(err);
  }
}

export const publicBuilderRatingsMiddleware = optionalAuthenticate;
