import { Router, type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import { prisma } from '../../config/database.js';
import { UnauthorizedError } from '../../utils/ApiError.js';
import { sendSuccess } from '../../utils/response.js';
import { toFrontendRole } from '../auth/auth.service.js';

export const usersRouter = Router();

const UpdateUserSchema = z.object({
  name: z.string().trim().min(2).max(120),
});

usersRouter.get('/me', authenticate, async (req: Request, res: Response, next: NextFunction) => {
  try {
    if (!req.user) throw new UnauthorizedError();
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: {
        id: true,
        name: true,
        email: true,
        emailVerified: true,
        roles: true,
        accountStatus: true,
        lastActiveAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
    if (!user) throw new UnauthorizedError();
    sendSuccess(res, {
      ...user,
      roles: user.roles.map(toFrontendRole),
      activeRole: toFrontendRole(req.user.activeRole),
    });
  } catch (err) {
    next(err);
  }
});

usersRouter.patch(
  '/me',
  authenticate,
  validate({ body: UpdateUserSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updated = await prisma.user.update({
        where: { id: req.user.id },
        data: { name: req.body.name },
        select: {
          id: true,
          name: true,
          email: true,
          emailVerified: true,
          roles: true,
          accountStatus: true,
          lastActiveAt: true,
          createdAt: true,
          updatedAt: true,
        },
      });
      sendSuccess(res, {
        ...updated,
        roles: updated.roles.map(toFrontendRole),
        activeRole: toFrontendRole(req.user.activeRole),
      });
    } catch (err) {
      next(err);
    }
  }
);
