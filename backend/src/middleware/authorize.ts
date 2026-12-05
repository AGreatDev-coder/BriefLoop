import type { NextFunction, Request, Response } from 'express';
import { UserRole } from '@prisma/client';
import { ForbiddenError, UnauthorizedError } from '../utils/ApiError.js';

export function requireRole(...allowedRoles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction): void => {
    if (!req.user) {
      next(new UnauthorizedError('Authentication required.'));
      return;
    }

    const hasActive = allowedRoles.includes(req.user.activeRole);
    const hasAccountRole = req.user.roles.some((r) => allowedRoles.includes(r));

    if (!hasActive || !hasAccountRole) {
      next(
        new ForbiddenError(
          `This action requires role: ${allowedRoles.join(' or ')}. Active role is ${req.user.activeRole}.`
        )
      );
      return;
    }
    next();
  };
}

export function requireBuilder(req: Request, res: Response, next: NextFunction): void {
  requireRole('BUILDER')(req, res, next);
}

export function requireClient(req: Request, res: Response, next: NextFunction): void {
  requireRole('CLIENT')(req, res, next);
}
