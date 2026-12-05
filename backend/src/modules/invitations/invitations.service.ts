import crypto from 'node:crypto';
import { addDays, addMinutes } from 'date-fns';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
import { env } from '../../config/env.js';
import { prisma } from '../../config/database.js';
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from '../../utils/ApiError.js';
import {
  generateOpaqueToken,
  hashPassword,
  hashTokenSha256,
  verifyPassword,
} from '../../utils/crypto.js';
import { AuthTokensResult, toFrontendRole } from '../auth/auth.service.js';
import { getAuthorizedProject } from '../../services/projectService.js';
import { realtimeHub } from '../../services/realtimeHub.js';

export async function createProjectInvite(params: {
  projectId: string;
  builderId: string;
  clientName: string;
  clientEmail: string;
}) {
  await getAuthorizedProject(params.projectId, params.builderId, { requireBuilder: true });

  const cleanEmail = params.clientEmail.trim().toLowerCase();
  const cleanName = params.clientName.trim();

  const token = generateOpaqueToken('inv', 18);
  const tokenHash = hashTokenSha256(token);
  const expiresAt = addDays(new Date(), 14);

  const invite = await prisma.$transaction(async (tx) => {
    await tx.projectInvitation.updateMany({
      where: { projectId: params.projectId, email: cleanEmail, status: 'PENDING' },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });

    return tx.projectInvitation.create({
      data: {
        projectId: params.projectId,
        email: cleanEmail,
        name: cleanName,
        tokenHash,
        status: 'PENDING',
        expiresAt,
        createdBy: params.builderId,
      },
    });
  });

  return {
    invite: {
      id: invite.id,
      project_id: invite.projectId,
      email: invite.email,
      name: invite.name,
      token_hash: invite.tokenHash,
      status: invite.status.toLowerCase() as 'pending' | 'used' | 'expired' | 'removed',
      expires_at: invite.expiresAt.toISOString(),
      created_by: invite.createdBy,
      created_at: invite.createdAt.toISOString(),
    },
    token,
  };
}

export async function getInviteDetailsByToken(token: string) {
  const tokenHash = hashTokenSha256(token.trim());
  const inv = await prisma.projectInvitation.findUnique({
    where: { tokenHash },
    include: {
      project: { select: { title: true } },
      creator: { select: { name: true } },
    },
  });

  if (!inv) return null;

  let currentStatus = inv.status;
  if (currentStatus === 'PENDING' && inv.expiresAt <= new Date()) {
    await prisma.projectInvitation.update({
      where: { id: inv.id },
      data: { status: 'EXPIRED' },
    });
    currentStatus = 'EXPIRED';
  }

  const existingUser = await prisma.user.findUnique({
    where: { email: inv.email },
    select: { id: true },
  });

  return {
    invite: {
      id: inv.id,
      project_id: inv.projectId,
      email: inv.email,
      name: inv.name,
      token_hash: inv.tokenHash,
      status:
        currentStatus === 'REVOKED'
          ? ('removed' as const)
          : (currentStatus.toLowerCase() as 'pending' | 'used' | 'expired'),
      expires_at: inv.expiresAt.toISOString(),
      created_by: inv.createdBy,
      created_at: inv.createdAt.toISOString(),
    },
    projectTitle: inv.project.title,
    builderName: inv.creator.name,
    hasExistingAccount: Boolean(existingUser),
  };
}

export async function acceptProjectInvite(input: {
  token: string;
  name?: string;
  password: string;
  keepLoggedIn?: boolean;
  deviceInformation?: string;
}): Promise<{ auth: AuthTokensResult; projectId: string }> {
  const details = await getInviteDetailsByToken(input.token);
  if (!details || details.invite.status !== 'pending') {
    throw new BadRequestError('This invite is no longer valid. Ask your builder for a new one.');
  }

  const inv = details.invite;

  const { user, projectId } = await prisma.$transaction(async (tx) => {
    let existingUser = await tx.user.findUnique({ where: { email: inv.email } });

    if (!existingUser) {
      const passwordHash = await hashPassword(input.password);
      existingUser = await tx.user.create({
        data: {
          name: (input.name || inv.name).trim(),
          email: inv.email,
          passwordHash,
          roles: ['CLIENT'],
          accountStatus: 'ACTIVE',
        },
      });
      await tx.clientProfile.create({
        data: {
          userId: existingUser.id,
          fullName: existingUser.name,
          published: true,
        },
      });
    } else {
      const valid = await verifyPassword(input.password, existingUser.passwordHash);
      if (!valid) {
        throw new UnauthorizedError('Wrong password for existing account.');
      }
      if (!existingUser.roles.includes('CLIENT')) {
        existingUser = await tx.user.update({
          where: { id: existingUser.id },
          data: { roles: [...existingUser.roles, 'CLIENT'] },
        });
      }
      await tx.clientProfile.upsert({
        where: { userId: existingUser.id },
        create: { userId: existingUser.id, fullName: existingUser.name, published: true },
        update: {},
      });
    }

    await tx.projectMember.upsert({
      where: { projectId_userId: { projectId: inv.project_id, userId: existingUser.id } },
      create: {
        projectId: inv.project_id,
        userId: existingUser.id,
        role: 'CLIENT',
        status: 'JOINED',
      },
      update: { status: 'JOINED' },
    });

    const project = await tx.project.findUnique({ where: { id: inv.project_id } });
    if (project && !project.clientId) {
      await tx.project.update({
        where: { id: project.id },
        data: { clientId: existingUser.id },
      });
    }

    await tx.projectInvitation.update({
      where: { id: inv.id },
      data: { status: 'USED' },
    });

    return { user: existingUser, projectId: inv.project_id };
  });

  const keepLoggedIn = Boolean(input.keepLoggedIn);
  const refreshToken = generateOpaqueToken('rt', 32);
  const tokenHash = hashTokenSha256(refreshToken);
  const refreshExpiresAt = addDays(new Date(), keepLoggedIn ? env.JWT_REFRESH_TTL_DAYS : 7);

  const session = await prisma.refreshSession.create({
    data: {
      userId: user.id,
      tokenHash,
      familyId: crypto.randomUUID(),
      activeRole: 'CLIENT',
      expiresAt: refreshExpiresAt,
      deviceInformation: input.deviceInformation?.slice(0, 255),
    },
  });

  const accessExpiresAt = addMinutes(new Date(), env.JWT_ACCESS_TTL_MINUTES);
  const accessToken = jwt.sign(
    {
      sub: user.id,
      role: 'CLIENT' as UserRole,
      roles: user.roles,
      sid: session.id,
      email: user.email,
      name: user.name,
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: `${env.JWT_ACCESS_TTL_MINUTES}m` }
  );

  const csrfToken = generateOpaqueToken('csrf', 16);
  realtimeHub.updateClientProjects(user.id, projectId);

  return {
    projectId,
    auth: {
      session: {
        userId: user.id,
        role: 'client',
        roles: user.roles.map(toFrontendRole),
        name: user.name,
        email: user.email,
        expiresAt: accessExpiresAt.toISOString(),
      },
      accessToken,
      refreshToken,
      csrfToken,
      keepLoggedIn,
    },
  };
}

export async function listProjectInvites(projectId: string, builderId: string) {
  await getAuthorizedProject(projectId, builderId, { requireBuilder: true });

  const [invites, members] = await Promise.all([
    prisma.projectInvitation.findMany({
      where: { projectId },
      orderBy: { createdAt: 'desc' },
    }),
    prisma.projectMember.findMany({
      where: { projectId, role: 'CLIENT' },
      include: { user: { select: { id: true, name: true, email: true } } },
    }),
  ]);

  const byEmail = new Map<
    string,
    {
      id: string;
      name: string;
      email: string;
      status: 'invited' | 'joined' | 'expired' | 'removed';
      userId?: string;
    }
  >();

  for (const m of members) {
    byEmail.set(m.user.email, {
      id: m.user.id,
      name: m.user.name,
      email: m.user.email,
      status: 'joined',
      userId: m.user.id,
    });
  }

  for (const inv of invites) {
    if (inv.status === 'REVOKED') continue;
    if (!byEmail.has(inv.email)) {
      const effectiveStatus =
        inv.status === 'PENDING' && inv.expiresAt <= new Date() ? 'EXPIRED' : inv.status;
      byEmail.set(inv.email, {
        id: inv.id,
        name: inv.name,
        email: inv.email,
        status:
          effectiveStatus === 'USED'
            ? 'joined'
            : effectiveStatus === 'EXPIRED'
              ? 'expired'
              : 'invited',
      });
    }
  }

  return Array.from(byEmail.values());
}

export async function revokeInviteOrClientAccess(
  projectId: string,
  builderId: string,
  inviteOrUserOrEmail: string
) {
  await getAuthorizedProject(projectId, builderId, { requireBuilder: true });
  const clean = inviteOrUserOrEmail.trim().toLowerCase();

  await prisma.$transaction(async (tx) => {
    const members = await tx.projectMember.findMany({
      where: { projectId, role: 'CLIENT' },
      include: { user: { select: { id: true, email: true } } },
    });

    for (const m of members) {
      if (m.userId === inviteOrUserOrEmail || m.user.email === clean) {
        await tx.projectMember.delete({ where: { id: m.id } });
        await tx.project.updateMany({
          where: { id: projectId, clientId: m.userId },
          data: { clientId: null },
        });
      }
    }

    await tx.projectInvitation.updateMany({
      where: {
        projectId,
        OR: [{ id: inviteOrUserOrEmail }, { email: clean }],
        status: { not: 'REVOKED' },
      },
      data: { status: 'REVOKED', revokedAt: new Date() },
    });
  });
}
