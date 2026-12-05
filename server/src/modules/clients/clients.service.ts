import { ClientType, Prisma } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { BadRequestError, NotFoundError } from '../../utils/ApiError.js';
import {
  getAuthoritativeBuilderStats,
  serializeBuilderProfile,
} from '../builders/builders.service.js';

export function serializeClientProfile(
  profile: Prisma.ClientProfileGetPayload<object>,
  historyStats?: {
    totalRequests: number;
    activeProjects: number;
    completedProjects: number;
  }
) {
  return {
    id: profile.id,
    user_id: profile.userId,
    full_name: profile.fullName,
    avatar_url: profile.avatarUrl || undefined,
    company_name: profile.companyName || undefined,
    client_type: profile.clientType,
    bio: profile.bio,
    location: profile.location || undefined,
    website_url: profile.websiteUrl || undefined,
    published: profile.published,
    show_history_publicly: profile.showHistoryPublicly,
    interested_categories: profile.interestedCategories,
    preferred_technologies: profile.preferredTechnologies,
    budget_range: profile.budgetRange,
    preferred_duration: profile.preferredDuration,
    preferred_experience: profile.preferredExperience,
    ...(historyStats ? { history_stats: historyStats } : {}),
    created_at: profile.createdAt.toISOString(),
    updated_at: profile.updatedAt.toISOString(),
  };
}

export async function getOrCreateClientProfile(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError('Client not found.');

  let profile = await prisma.clientProfile.findUnique({ where: { userId } });
  if (!profile) {
    profile = await prisma.clientProfile.create({
      data: {
        userId,
        fullName: user.name,
        published: true,
      },
    });
  }

  return serializeClientProfile(profile);
}

export async function getPublicClientProfile(clientId: string, viewerUserId?: string) {
  const profile = await prisma.clientProfile.findUnique({ where: { userId: clientId } });
  if (!profile) throw new NotFoundError('Client profile not found.');

  const isOwn = viewerUserId === clientId;
  if (!profile.published && !isOwn) {
    throw new NotFoundError('Client profile is private.');
  }

  let historyStats:
    | { totalRequests: number; activeProjects: number; completedProjects: number }
    | undefined;

  if (profile.showHistoryPublicly || isOwn) {
    const [totalRequests, memberProjects] = await Promise.all([
      prisma.projectRequest.count({ where: { clientId } }),
      prisma.projectMember.findMany({
        where: { userId: clientId, role: 'CLIENT', status: 'JOINED' },
        include: { project: { select: { status: true } } },
      }),
    ]);

    historyStats = {
      totalRequests,
      activeProjects: memberProjects.filter((m) => m.project.status !== 'closed').length,
      completedProjects: memberProjects.filter((m) => m.project.status === 'closed').length,
    };
  }

  return serializeClientProfile(profile, historyStats);
}

export async function upsertMyClientProfile(
  userId: string,
  input: {
    full_name?: string;
    avatar_url?: string | null;
    company_name?: string | null;
    client_type?: ClientType;
    bio?: string;
    location?: string | null;
    website_url?: string | null;
    published?: boolean;
    show_history_publicly?: boolean;
    interested_categories?: string[];
    preferred_technologies?: string[];
    budget_range?: string;
    preferred_duration?: string;
    preferred_experience?: string;
  }
) {
  await getOrCreateClientProfile(userId);

  if (input.full_name !== undefined && !input.full_name.trim()) {
    throw new BadRequestError('Full name is required.');
  }

  const updated = await prisma.clientProfile.update({
    where: { userId },
    data: {
      ...(input.full_name !== undefined ? { fullName: input.full_name.trim() } : {}),
      ...(input.avatar_url !== undefined ? { avatarUrl: input.avatar_url || null } : {}),
      ...(input.company_name !== undefined ? { companyName: input.company_name || null } : {}),
      ...(input.client_type !== undefined ? { clientType: input.client_type } : {}),
      ...(input.bio !== undefined ? { bio: input.bio } : {}),
      ...(input.location !== undefined ? { location: input.location || null } : {}),
      ...(input.website_url !== undefined ? { websiteUrl: input.website_url || null } : {}),
      ...(input.published !== undefined ? { published: input.published } : {}),
      ...(input.show_history_publicly !== undefined
        ? { showHistoryPublicly: input.show_history_publicly }
        : {}),
      ...(input.interested_categories !== undefined
        ? { interestedCategories: input.interested_categories }
        : {}),
      ...(input.preferred_technologies !== undefined
        ? { preferredTechnologies: input.preferred_technologies }
        : {}),
      ...(input.budget_range !== undefined ? { budgetRange: input.budget_range } : {}),
      ...(input.preferred_duration !== undefined
        ? { preferredDuration: input.preferred_duration }
        : {}),
      ...(input.preferred_experience !== undefined
        ? { preferredExperience: input.preferred_experience }
        : {}),
    },
  });

  return serializeClientProfile(updated);
}

export async function setClientPublishStatus(userId: string, published: boolean) {
  await getOrCreateClientProfile(userId);
  const updated = await prisma.clientProfile.update({
    where: { userId },
    data: { published },
  });
  return serializeClientProfile(updated);
}

export async function listSavedBuildersForClient(clientId: string) {
  const rows = await prisma.savedBuilder.findMany({
    where: { clientId },
    orderBy: { savedAt: 'desc' },
    include: {
      builder: {
        include: {
          services: { orderBy: { createdAt: 'asc' } },
          portfolio: { orderBy: { createdAt: 'desc' } },
        },
      },
    },
  });

  const result = [];
  for (const row of rows) {
    const { closedProjects, stats } = await getAuthoritativeBuilderStats(row.builderId);
    result.push({
      saved: {
        id: row.id,
        client_id: row.clientId,
        builder_id: row.builderId,
        folder: row.folder,
        note: row.note || undefined,
        saved_at: row.savedAt.toISOString(),
      },
      builder: serializeBuilderProfile(row.builder, closedProjects, stats),
    });
  }
  return result;
}

export async function saveBuilderForClient(
  clientId: string,
  builderId: string,
  folder = 'Shortlist',
  note?: string
) {
  const builderProfile = await prisma.builderProfile.findUnique({
    where: { userId: builderId },
  });
  if (!builderProfile) {
    throw new NotFoundError('Builder not found.');
  }

  const row = await prisma.savedBuilder.upsert({
    where: { clientId_builderId: { clientId, builderId } },
    create: {
      clientId,
      builderId,
      folder: folder || 'Shortlist',
      note: note?.trim() || null,
    },
    update: {},
  });

  return {
    id: row.id,
    client_id: row.clientId,
    builder_id: row.builderId,
    folder: row.folder,
    note: row.note || undefined,
    saved_at: row.savedAt.toISOString(),
  };
}

export async function removeSavedBuilderForClient(clientId: string, builderId: string) {
  await prisma.savedBuilder.deleteMany({
    where: { clientId, builderId },
  });
}

export async function updateSavedBuilderForClient(
  clientId: string,
  builderIdOrRecordId: string,
  patch: { folder?: string; note?: string | null }
) {
  const existing = await prisma.savedBuilder.findFirst({
    where: {
      clientId,
      OR: [{ builderId: builderIdOrRecordId }, { id: builderIdOrRecordId }],
    },
  });
  if (!existing) {
    throw new NotFoundError('Saved builder entry not found.');
  }

  const updated = await prisma.savedBuilder.update({
    where: { id: existing.id },
    data: {
      ...(patch.folder !== undefined ? { folder: patch.folder.trim() || 'Shortlist' } : {}),
      ...(patch.note !== undefined ? { note: patch.note } : {}),
    },
  });

  return {
    id: updated.id,
    client_id: updated.clientId,
    builder_id: updated.builderId,
    folder: updated.folder,
    note: updated.note || undefined,
    saved_at: updated.savedAt.toISOString(),
  };
}

export async function compareBuilders(builderIds: string[]) {
  const uniqueIds = Array.from(new Set(builderIds)).slice(0, 5);
  const profiles = await prisma.builderProfile.findMany({
    where: { userId: { in: uniqueIds }, published: true },
    include: {
      services: { orderBy: { createdAt: 'asc' } },
      portfolio: { orderBy: { createdAt: 'desc' } },
    },
  });

  const comparison = [];
  for (const p of profiles) {
    const { closedProjects, stats } = await getAuthoritativeBuilderStats(p.userId);
    const serialized = serializeBuilderProfile(p, closedProjects, stats);
    const minPrice = serialized.services
      .map((s) => s.price_min ?? s.price_max ?? null)
      .filter((n): n is number => n !== null);
    comparison.push({
      ...serialized,
      starting_price: minPrice.length ? Math.min(...minPrice) : null,
      portfolio_count: serialized.portfolio.length,
      verified_portfolio_count: serialized.portfolio.filter((item) => item.is_verified_client_work).length,
      service_count: serialized.services.length,
    });
  }

  return comparison;
}
