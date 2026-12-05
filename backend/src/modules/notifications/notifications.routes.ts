import crypto from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import { prisma } from '../../config/database.js';
import { authenticate } from '../../middleware/authenticate.js';
import { NotFoundError, UnauthorizedError } from '../../utils/ApiError.js';
import { buildPaginationMeta, parsePagination } from '../../utils/pagination.js';
import { sendSuccess } from '../../utils/response.js';
import { realtimeHub } from '../../services/realtimeHub.js';

export const notificationsRouter = Router();

notificationsRouter.get('/', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const { page, limit, skip } = parsePagination(req.query.page, req.query.limit, 25, 100);
    const [total, unreadCount, items] = await Promise.all([
      prisma.notification.count({ where: { recipientId: req.user.id } }),
      prisma.notification.count({ where: { recipientId: req.user.id, isRead: false } }),
      prisma.notification.findMany({
        where: { recipientId: req.user.id },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
    ]);

    sendSuccess(
      res,
      {
        notifications: items.map((n) => ({
          id: n.id,
          recipient_id: n.recipientId,
          type: n.type,
          title: n.title,
          message: n.message,
          related_entity_type: n.relatedEntityType || undefined,
          related_entity_id: n.relatedEntityId || undefined,
          is_read: n.isRead,
          read_at: n.readAt?.toISOString() || null,
          created_at: n.createdAt.toISOString(),
        })),
        unreadCount,
      },
      200,
      { pagination: buildPaginationMeta(total, page, limit) }
    );
  } catch (err) {
    next(err);
  }
});

notificationsRouter.patch(
  '/:id/read',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const existing = await prisma.notification.findUnique({ where: { id: String(req.params.id) } });
      if (!existing || existing.recipientId !== req.user.id) {
        throw new NotFoundError('Notification not found.');
      }
      const updated = await prisma.notification.update({
        where: { id: existing.id },
        data: { isRead: true, readAt: new Date() },
      });
      sendSuccess(res, {
        id: updated.id,
        is_read: updated.isRead,
        read_at: updated.readAt?.toISOString(),
      });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.post(
  '/read-all',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await prisma.notification.updateMany({
        where: { recipientId: req.user.id, isRead: false },
        data: { isRead: true, readAt: new Date() },
      });
      sendSuccess(res, { markedRead: result.count });
    } catch (err) {
      next(err);
    }
  }
);

notificationsRouter.get(
  '/events',
  authenticate,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const userId = req.user.id;

      const [owned, memberships] = await Promise.all([
        prisma.project.findMany({ where: { builderId: userId }, select: { id: true } }),
        prisma.projectMember.findMany({
          where: { userId, status: 'JOINED' },
          select: { projectId: true },
        }),
      ]);

      const projectIds = new Set<string>([
        ...owned.map((p) => p.id),
        ...memberships.map((m) => m.projectId),
      ]);

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const clientId = crypto.randomUUID();
      realtimeHub.addClient({
        id: clientId,
        userId,
        activeRole: req.user.activeRole,
        projectIds,
        res,
      });

      res.write(`event: connected\ndata: ${JSON.stringify({ userId, projectCount: projectIds.size })}\n\n`);

      const keepAlive = setInterval(() => {
        try {
          res.write(`: heartbeat\n\n`);
        } catch {
          clearInterval(keepAlive);
          realtimeHub.removeClient(clientId);
        }
      }, 25000);

      req.on('close', () => {
        clearInterval(keepAlive);
        realtimeHub.removeClient(clientId);
      });
    } catch (err) {
      next(err);
    }
  }
);
