import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { addDays, addMinutes } from 'date-fns';
import { UserRole } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../config/database.js';
import {
  ConflictError,
  ForbiddenError,
  RateLimitError,
  UnauthorizedError,
} from '../../utils/ApiError.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashTokenSha256,
  verifyPassword,
} from '../../utils/crypto.js';

export type FrontendRole = 'builder' | 'client';

export function toDbRole(role: FrontendRole): UserRole {
  return role === 'client' ? 'CLIENT' : 'BUILDER';
}

export function toFrontendRole(role: UserRole): FrontendRole {
  return role === 'CLIENT' ? 'client' : 'builder';
}

export interface AuthSessionDto {
  userId: string;
  role: FrontendRole;
  roles: FrontendRole[];
  name: string;
  email: string;
  expiresAt: string;
}

export interface AuthTokensResult {
  session: AuthSessionDto;
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  keepLoggedIn: boolean;
}

function signAccessToken(payload: {
  userId: string;
  activeRole: UserRole;
  roles: UserRole[];
  sessionId: string;
  email: string;
  name: string;
}): { accessToken: string; expiresAt: Date } {
  const expiresAt = addMinutes(new Date(), env.JWT_ACCESS_TTL_MINUTES);
  const accessToken = jwt.sign(
    {
      sub: payload.userId,
      role: payload.activeRole,
      roles: payload.roles,
      sid: payload.sessionId,
      email: payload.email,
      name: payload.name,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: `${env.JWT_ACCESS_TTL_MINUTES}m` }
  );
  return { accessToken, expiresAt };
}

async function createRefreshSessionAndTokens(params: {
  userId: string;
  email: string;
  name: string;
  activeRole: UserRole;
  roles: UserRole[];
  keepLoggedIn: boolean;
  deviceInformation?: string;
  familyId?: string;
}): Promise<AuthTokensResult> {
  const refreshToken = generateOpaqueToken('rt', 32);
  const tokenHash = hashTokenSha256(refreshToken);
  const familyId = params.familyId || crypto.randomUUID();
  const refreshExpiresAt = addDays(new Date(), params.keepLoggedIn ? env.JWT_REFRESH_TTL_DAYS : 7);

  const session = await prisma.refreshSession.create({
    data: {
      userId: params.userId,
      tokenHash,
      familyId,
      activeRole: params.activeRole,
      expiresAt: refreshExpiresAt,
      deviceInformation: params.deviceInformation?.slice(0, 255),
    },
  });

  const { accessToken, expiresAt } = signAccessToken({
    userId: params.userId,
    activeRole: params.activeRole,
    roles: params.roles,
    sessionId: session.id,
    email: params.email,
    name: params.name,
  });

  const csrfToken = generateOpaqueToken('csrf', 16);

  return {
    session: {
      userId: params.userId,
      role: toFrontendRole(params.activeRole),
      roles: params.roles.map(toFrontendRole),
      name: params.name,
      email: params.email,
      expiresAt: expiresAt.toISOString(),
    },
    accessToken,
    refreshToken,
    csrfToken,
    keepLoggedIn: params.keepLoggedIn,
  };
}

async function checkEmailRateLimit(email: string): Promise<void> {
  const attempt = await prisma.loginAttempt.findUnique({ where: { email } });
  if (!attempt?.blockedUntil) return;
  const remMs = attempt.blockedUntil.getTime() - Date.now();
  if (remMs <= 0) {
    await prisma.loginAttempt.delete({ where: { email } }).catch(() => undefined);
    return;
  }
  throw new RateLimitError(Math.ceil(remMs / 1000));
}

async function recordFailedLogin(email: string): Promise<void> {
  const now = new Date();
  const windowCutoff = new Date(now.getTime() - 10 * 60 * 1000);
  const existing = await prisma.loginAttempt.findUnique({ where: { email } });

  if (!existing || existing.windowStart < windowCutoff) {
    await prisma.loginAttempt.upsert({
      where: { email },
      create: { email, failCount: 1, windowStart: now, blockedUntil: null },
      update: { failCount: 1, windowStart: now, blockedUntil: null },
    });
    return;
  }

  const nextCount = existing.failCount + 1;
  if (nextCount >= 5) {
    const blockedUntil = new Date(now.getTime() + 30 * 1000);
    await prisma.loginAttempt.update({
      where: { email },
      data: { failCount: 0, blockedUntil },
    });
    throw new RateLimitError(30);
  }

  await prisma.loginAttempt.update({
    where: { email },
    data: { failCount: nextCount },
  });
}

async function clearFailedLogins(email: string): Promise<void> {
  await prisma.loginAttempt.deleteMany({ where: { email } });
}

export async function registerUser(input: {
  name: string;
  email: string;
  password: string;
  role: FrontendRole;
  roles?: FrontendRole[];
  keepLoggedIn: boolean;
  deviceInformation?: string;
}): Promise<AuthTokensResult> {
  const cleanEmail = input.email.trim().toLowerCase();
  const cleanName = input.name.trim();

  const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
  if (existing) {
    throw new ConflictError('An account with this email already exists.');
  }

  const dbRole = toDbRole(input.role);
  const requestedRoles = input.roles?.length ? input.roles.map(toDbRole) : [dbRole];
  const uniqueRoles = Array.from(new Set<UserRole>([dbRole, ...requestedRoles]));

  const passwordHash = await hashPassword(input.password);
  const memberSince = new Date().toISOString().slice(0, 10);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: cleanName,
        email: cleanEmail,
        passwordHash,
        roles: uniqueRoles,
        accountStatus: 'ACTIVE',
      },
    });

    if (uniqueRoles.includes('BUILDER')) {
      await tx.builderProfile.create({
        data: {
          userId: created.id,
          fullName: cleanName,
          memberSince,
          published: false,
        },
      });
    }

    if (uniqueRoles.includes('CLIENT')) {
      await tx.clientProfile.create({
        data: {
          userId: created.id,
          fullName: cleanName,
          published: true,
        },
      });
    }

    return created;
  });

  return createRefreshSessionAndTokens({
    userId: user.id,
    email: user.email,
    name: user.name,
    activeRole: dbRole,
    roles: user.roles,
    keepLoggedIn: input.keepLoggedIn,
    deviceInformation: input.deviceInformation,
  });
}

export async function loginUser(input: {
  email: string;
  password: string;
  role: FrontendRole;
  keepLoggedIn: boolean;
  deviceInformation?: string;
}): Promise<AuthTokensResult> {
  const cleanEmail = input.email.trim().toLowerCase();
  await checkEmailRateLimit(cleanEmail);

  const dbRole = toDbRole(input.role);
  const user = await prisma.user.findUnique({ where: { email: cleanEmail } });

  if (!user || user.accountStatus !== 'ACTIVE' || !user.roles.includes(dbRole)) {
    await recordFailedLogin(cleanEmail);
    throw new UnauthorizedError('Wrong email or password.');
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    await recordFailedLogin(cleanEmail);
    throw new UnauthorizedError('Wrong email or password.');
  }

  await clearFailedLogins(cleanEmail);
  await prisma.user.update({
    where: { id: user.id },
    data: { lastActiveAt: new Date() },
  });

  return createRefreshSessionAndTokens({
    userId: user.id,
    email: user.email,
    name: user.name,
    activeRole: dbRole,
    roles: user.roles,
    keepLoggedIn: input.keepLoggedIn,
    deviceInformation: input.deviceInformation,
  });
}

export async function rotateRefreshSession(
  rawRefreshToken: string,
  deviceInformation?: string
): Promise<AuthTokensResult> {
  if (!rawRefreshToken) {
    throw new UnauthorizedError('Refresh token missing.');
  }
  const tokenHash = hashTokenSha256(rawRefreshToken);

  const existing = await prisma.refreshSession.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!existing) {
    throw new UnauthorizedError('Invalid refresh session.');
  }

  // Reuse detection: if an already-revoked token is replayed, revoke the entire token family!
  if (existing.revokedAt !== null) {
    await prisma.refreshSession.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    throw new UnauthorizedError('Refresh token reuse detected. Please log in again.');
  }

  if (existing.expiresAt <= new Date()) {
    throw new UnauthorizedError('Refresh session expired. Please log in again.');
  }

  if (existing.user.accountStatus !== 'ACTIVE') {
    throw new UnauthorizedError('Account is not active.');
  }

  await prisma.refreshSession.update({
    where: { id: existing.id },
    data: { revokedAt: new Date() },
  });

  const keepLoggedIn =
    existing.expiresAt.getTime() - existing.createdAt.getTime() > 8 * 24 * 60 * 60 * 1000;

  return createRefreshSessionAndTokens({
    userId: existing.user.id,
    email: existing.user.email,
    name: existing.user.name,
    activeRole: existing.activeRole,
    roles: existing.user.roles,
    keepLoggedIn,
    deviceInformation,
    familyId: existing.familyId,
  });
}

export async function switchUserActiveRole(params: {
  userId: string;
  sessionId: string;
  targetRole: FrontendRole;
}): Promise<AuthTokensResult> {
  const dbRole = toDbRole(params.targetRole);

  const result = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: params.userId } });
    if (!user || user.accountStatus !== 'ACTIVE') {
      throw new UnauthorizedError('User not found.');
    }

    const updatedRoles = user.roles.includes(dbRole) ? user.roles : [...user.roles, dbRole];
    const updatedUser = await tx.user.update({
      where: { id: user.id },
      data: { roles: updatedRoles, lastActiveAt: new Date() },
    });

    if (dbRole === 'BUILDER') {
      await tx.builderProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          fullName: user.name,
          memberSince: new Date().toISOString().slice(0, 10),
          published: false,
        },
        update: {},
      });
    } else {
      await tx.clientProfile.upsert({
        where: { userId: user.id },
        create: {
          userId: user.id,
          fullName: user.name,
          published: true,
        },
        update: {},
      });
    }

    const existingSession = await tx.refreshSession.findUnique({
      where: { id: params.sessionId },
    });
    if (!existingSession || existingSession.revokedAt !== null) {
      throw new UnauthorizedError('Session is no longer active.');
    }

    await tx.refreshSession.update({
      where: { id: existingSession.id },
      data: { revokedAt: new Date() },
    });

    return { user: updatedUser, existingSession };
  });

  return createRefreshSessionAndTokens({
    userId: result.user.id,
    email: result.user.email,
    name: result.user.name,
    activeRole: dbRole,
    roles: result.user.roles,
    keepLoggedIn: true,
    deviceInformation: result.existingSession.deviceInformation ?? undefined,
    familyId: result.existingSession.familyId,
  });
}

export async function revokeSessionById(sessionId: string): Promise<void> {
  await prisma.refreshSession.updateMany({
    where: { id: sessionId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeSessionByRefreshToken(rawRefreshToken: string): Promise<void> {
  const tokenHash = hashTokenSha256(rawRefreshToken);
  await prisma.refreshSession.updateMany({
    where: { tokenHash, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await prisma.refreshSession.updateMany({
    where: { userId, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}

export async function loginDemoUser(input: {
  role: FrontendRole;
  projectId?: string;
  deviceInformation?: string;
}): Promise<AuthTokensResult> {
  if (!env.ENABLE_DEV_DEMO_LOGIN || env.NODE_ENV === 'production') {
    throw new ForbiddenError('Demo login is disabled in this environment.');
  }

  const email =
    input.role === 'builder' ? 'builder@demo.briefloop' : 'client@demo.briefloop';
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    throw new ForbiddenError('Demo accounts are not seeded. Run npm run prisma:seed in development.');
  }

  const dbRole = toDbRole(input.role);
  if (input.role === 'client' && input.projectId) {
    const project = await prisma.project.findUnique({ where: { id: input.projectId } });
    if (project) {
      await prisma.projectMember.upsert({
        where: { projectId_userId: { projectId: project.id, userId: user.id } },
        create: { projectId: project.id, userId: user.id, role: 'CLIENT', status: 'JOINED' },
        update: { status: 'JOINED' },
      });
    }
  }

  return createRefreshSessionAndTokens({
    userId: user.id,
    email: user.email,
    name: user.name,
    activeRole: dbRole,
    roles: user.roles,
    keepLoggedIn: false,
    deviceInformation: input.deviceInformation,
  });
}
