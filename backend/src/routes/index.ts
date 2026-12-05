import { Router } from 'express';
import swaggerUi from 'swagger-ui-express';
import { prisma } from '../config/database.js';
import { sendSuccess } from '../utils/response.js';
import { openApiSpec } from '../docs/openapi.js';
import { authRouter } from '../modules/auth/auth.routes.js';
import { usersRouter } from '../modules/users/users.routes.js';
import { buildersRouter } from '../modules/builders/builders.routes.js';
import { clientsRouter } from '../modules/clients/clients.routes.js';
import { discoveryRouter } from '../modules/discovery/discovery.routes.js';
import { requestsRouter } from '../modules/requests/requests.routes.js';
import { projectsRouter } from '../modules/projects/projects.routes.js';
import {
  projectInvitationsRouter,
  publicInvitationsRouter,
} from '../modules/invitations/invitations.routes.js';
import {
  getPublicBuilderRatingsHandler,
  publicBuilderRatingsMiddleware,
  ratingsRouter,
} from '../modules/ratings/ratings.routes.js';
import { notificationsRouter } from '../modules/notifications/notifications.routes.js';
import { mediaRouter } from '../modules/media/media.routes.js';
import { dashboardRouter } from '../modules/dashboard/dashboard.routes.js';
import { migrationRouter } from '../modules/migration/migration.routes.js';

export const v1Router = Router();

v1Router.get('/health', async (_req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;
    sendSuccess(res, {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString(),
    });
  } catch {
    res.status(503).json({
      success: false,
      error: { code: 'DB_UNAVAILABLE', message: 'Database connection check failed' },
    });
  }
});

v1Router.use('/docs', swaggerUi.serve, swaggerUi.setup(openApiSpec));
v1Router.get('/docs.json', (_req, res) => {
  res.json(openApiSpec);
});

v1Router.use('/auth', authRouter);
v1Router.use('/users', usersRouter);
v1Router.get('/builders/:builderId/ratings', publicBuilderRatingsMiddleware, getPublicBuilderRatingsHandler);
v1Router.use('/builders', buildersRouter);
v1Router.use('/clients', clientsRouter);
v1Router.use('/discovery', discoveryRouter);
v1Router.use('/project-requests', requestsRouter);
v1Router.use('/projects/:projectId/invitations', projectInvitationsRouter);
v1Router.use('/projects', projectsRouter);
v1Router.use('/invitations', publicInvitationsRouter);
v1Router.use('/ratings', ratingsRouter);
v1Router.use('/notifications', notificationsRouter);
v1Router.use('/media', mediaRouter);
v1Router.use('/migration', migrationRouter);
v1Router.use('/', dashboardRouter);
