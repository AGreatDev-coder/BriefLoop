import { AvailabilityStatus, ExperienceLevel, Prisma, ProjectWeight } from '@prisma/client';
import { prisma } from '../../config/database.js';
import { BadRequestError, ForbiddenError, NotFoundError } from '../../utils/ApiError.js';
import {
  BUILD_RATING_CONFIG,
  computeDeadlinePerformance,
  computeUpdateConsistency,
  EvaluableProjectInput,
  resolveProjectWeight,
} from '../../services/ratingEngine.js';

export type FrontendAvailability = 'Available' | 'Limited Availability' | 'Unavailable';

export function mapAvailabilityToFrontend(val: AvailabilityStatus): FrontendAvailability {
  if (val === 'Limited_Availability') return 'Limited Availability';
  return val;
}

export function mapAvailabilityToDb(val: string): AvailabilityStatus {
  if (val === 'Limited Availability' || val === 'Limited_Availability') {
    return 'Limited_Availability';
  }
  if (val === 'Unavailable') return 'Unavailable';
  return 'Available';
}

export function serializeBuilderProfile(
  profile: Prisma.BuilderProfileGetPayload<{
    include: { services: true; portfolio: true };
  }>,
  verifiedProjects: Array<{
    id: string;
    title: string;
    rawMessage: string;
    projectType: string;
    previewUrl: string | null;
    completedAt: Date | null;
    updatedAt: Date;
  }> = [],
  computedStats?: {
    buildRating: number;
    completedProjects: number;
    onTimeRate: number;
    updateConsistency: number;
    weightExperience: Record<ProjectWeight, number>;
  }
) {
  const personalPortfolio = profile.portfolio
    .filter((p) => !p.isVerifiedClientWork)
    .map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      cover_image: p.coverImage || undefined,
      tech_stack: p.techStack,
      category: p.category,
      live_url: p.liveUrl || undefined,
      github_url: p.githubUrl || undefined,
      completion_date: p.completionDate,
      screenshots: p.screenshots,
      is_verified_client_work: false,
      verified_project_id: undefined,
    }));

  const verifiedPortfolio = verifiedProjects.map((b) => ({
    id: `verified-${b.id}`,
    title: b.title,
    description: b.rawMessage.slice(0, 180),
    tech_stack: [b.projectType],
    category: b.projectType === 'ecommerce' ? 'E-Commerce' : 'Web Development',
    live_url: b.previewUrl || undefined,
    completion_date: (b.completedAt || b.updatedAt).toISOString().slice(0, 10),
    is_verified_client_work: true,
    verified_project_id: b.id,
  }));

  const storedVerifiedPortfolio = profile.portfolio
    .filter((p) => p.isVerifiedClientWork && !verifiedProjects.some((vp) => vp.id === p.verifiedProjectId))
    .map((p) => ({
      id: p.id,
      title: p.title,
      description: p.description,
      cover_image: p.coverImage || undefined,
      tech_stack: p.techStack,
      category: p.category,
      live_url: p.liveUrl || undefined,
      github_url: p.githubUrl || undefined,
      completion_date: p.completionDate,
      screenshots: p.screenshots,
      is_verified_client_work: true,
      verified_project_id: p.verifiedProjectId || undefined,
    }));

  const weightExperience =
    computedStats?.weightExperience ??
    (profile.weightExperience as Record<ProjectWeight, number>) ?? {
      Light: 0,
      Medium: 0,
      Heavy: 0,
      Critical: 0,
    };

  return {
    id: profile.id,
    user_id: profile.userId,
    full_name: profile.fullName,
    avatar_url: profile.avatarUrl || undefined,
    title: profile.professionalTitle,
    bio: profile.bio,
    location: profile.location || undefined,
    experience_level: profile.experienceLevel,
    availability: mapAvailabilityToFrontend(profile.availability),
    member_since: profile.memberSince,
    published: profile.published,
    primary_skills: profile.primarySkills,
    secondary_skills: profile.secondarySkills,
    languages: profile.languages,
    frameworks: profile.frameworks,
    tools: profile.tools,
    specializations: profile.specializations,
    preferred_categories: profile.preferredCategories,
    preferred_workload: profile.preferredWorkload || undefined,
    portfolio: [...verifiedPortfolio, ...storedVerifiedPortfolio, ...personalPortfolio],
    services: profile.services.map((s) => ({
      id: s.id,
      title: s.title,
      description: s.description,
      category: s.category,
      price_min: s.priceMin ?? undefined,
      price_max: s.priceMax ?? undefined,
      price_label: s.priceLabel || undefined,
      delivery_days: s.deliveryDays,
      technologies: s.technologies,
    })),
    build_rating: computedStats?.buildRating ?? profile.buildRating,
    completed_projects: computedStats?.completedProjects ?? profile.completedProjects,
    on_time_rate: computedStats?.onTimeRate ?? profile.onTimeRate,
    update_consistency: computedStats?.updateConsistency ?? profile.updateConsistency,
    weight_experience: weightExperience,
    last_active_at: profile.lastActiveAt.toISOString(),
    updated_at: profile.updatedAt.toISOString(),
  };
}

export async function getAuthoritativeBuilderStats(userId: string) {
  const [projects, latestTx] = await Promise.all([
    prisma.project.findMany({
      where: { builderId: userId },
      include: {
        requirements: { select: { id: true } },
        milestones: { select: { status: true } },
        dailyUpdates: { select: { date: true, createdAt: true } },
      },
    }),
    prisma.buildRatingTransaction.findFirst({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { currentRating: true },
    }),
  ]);

  const buildRating = latestTx ? latestTx.currentRating : BUILD_RATING_CONFIG.initialRating;
  const closedProjects = projects.filter((p) => p.status === 'closed');

  const weightExperience: Record<ProjectWeight, number> = {
    Light: 0,
    Medium: 0,
    Heavy: 0,
    Critical: 0,
  };

  let deadlineSum = 0;
  let updateSum = 0;
  for (const p of projects) {
    const evalInput: EvaluableProjectInput = {
      id: p.id,
      title: p.title,
      builderId: p.builderId,
      projectType: p.projectType,
      status: p.status,
      rawMessage: p.rawMessage,
      deadlineIso: p.deadlineIso,
      approvedExtensionDays: p.approvedExtensionDays,
      projectWeight: p.projectWeight,
      workingDays: p.workingDays,
      offDays: p.offDays,
      updateDeadlineHour: p.updateDeadlineHour,
      paused: p.paused,
      cancelled: p.cancelled,
      createdAt: p.createdAt,
      completedAt: p.completedAt,
      requirementsCount: p.requirements.length,
      milestones: p.milestones,
      dailyUpdates: p.dailyUpdates,
    };
    const w = resolveProjectWeight(evalInput);
    weightExperience[w] += 1;
    deadlineSum += computeDeadlinePerformance(evalInput).deadlineScore * 100;
    updateSum += computeUpdateConsistency(evalInput).updateScore * 100;
  }

  const count = projects.length;
  return {
    closedProjects,
    stats: {
      buildRating,
      completedProjects: closedProjects.length,
      onTimeRate: count ? Math.round(deadlineSum / count) : 100,
      updateConsistency: count ? Math.round(updateSum / count) : 100,
      weightExperience,
    },
  };
}

export async function getOrCreateBuilderProfile(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) throw new NotFoundError('Builder not found.');

  let profile = await prisma.builderProfile.findUnique({
    where: { userId },
    include: {
      services: { orderBy: { createdAt: 'asc' } },
      portfolio: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!profile) {
    profile = await prisma.builderProfile.create({
      data: {
        userId,
        fullName: user.name,
        memberSince: user.createdAt.toISOString().slice(0, 10),
        published: false,
      },
      include: {
        services: { orderBy: { createdAt: 'asc' } },
        portfolio: { orderBy: { createdAt: 'desc' } },
      },
    });
  }

  const { closedProjects, stats } = await getAuthoritativeBuilderStats(userId);
  return serializeBuilderProfile(profile, closedProjects, stats);
}

export async function getPublicBuilderProfile(builderId: string, viewerUserId?: string) {
  const profile = await prisma.builderProfile.findUnique({
    where: { userId: builderId },
    include: {
      services: { orderBy: { createdAt: 'asc' } },
      portfolio: { orderBy: { createdAt: 'desc' } },
    },
  });

  if (!profile) {
    throw new NotFoundError('Builder profile not found.');
  }

  if (!profile.published && viewerUserId !== builderId) {
    throw new NotFoundError('Builder profile is not published.');
  }

  const { closedProjects, stats } = await getAuthoritativeBuilderStats(builderId);
  return serializeBuilderProfile(profile, closedProjects, stats);
}

export interface UpsertBuilderInput {
  full_name?: string;
  avatar_url?: string | null;
  title?: string;
  bio?: string;
  location?: string | null;
  experience_level?: ExperienceLevel;
  availability?: string;
  published?: boolean;
  primary_skills?: string[];
  secondary_skills?: string[];
  languages?: string[];
  frameworks?: string[];
  tools?: string[];
  specializations?: string[];
  preferred_categories?: string[];
  preferred_workload?: string | null;
  portfolio?: Array<{
    id?: string;
    title: string;
    description?: string;
    cover_image?: string | null;
    tech_stack?: string[];
    category: string;
    live_url?: string | null;
    github_url?: string | null;
    completion_date?: string;
    screenshots?: string[];
    is_verified_client_work?: boolean;
    verified_project_id?: string;
  }>;
  services?: Array<{
    id?: string;
    title: string;
    description?: string;
    category: string;
    price_min?: number | null;
    price_max?: number | null;
    price_label?: string | null;
    delivery_days?: number;
    technologies?: string[];
  }>;
}

export async function upsertMyBuilderProfile(userId: string, input: UpsertBuilderInput) {
  const current = await getOrCreateBuilderProfile(userId);

  if (input.full_name !== undefined && !input.full_name.trim()) {
    throw new BadRequestError('Full name is required.');
  }
  const nextTitle = input.title !== undefined ? input.title.trim() : current.title;
  if (input.published && !nextTitle) {
    throw new BadRequestError('Add a professional title before publishing your profile.');
  }

  const { closedProjects, stats } = await getAuthoritativeBuilderStats(userId);

  const updated = await prisma.$transaction(async (tx) => {
    const profile = await tx.builderProfile.update({
      where: { userId },
      data: {
        ...(input.full_name !== undefined ? { fullName: input.full_name.trim() } : {}),
        ...(input.avatar_url !== undefined ? { avatarUrl: input.avatar_url || null } : {}),
        ...(input.title !== undefined ? { professionalTitle: nextTitle } : {}),
        ...(input.bio !== undefined ? { bio: input.bio } : {}),
        ...(input.location !== undefined ? { location: input.location || null } : {}),
        ...(input.experience_level !== undefined ? { experienceLevel: input.experience_level } : {}),
        ...(input.availability !== undefined
          ? { availability: mapAvailabilityToDb(input.availability) }
          : {}),
        ...(input.published !== undefined ? { published: input.published } : {}),
        ...(input.primary_skills !== undefined ? { primarySkills: input.primary_skills } : {}),
        ...(input.secondary_skills !== undefined ? { secondarySkills: input.secondary_skills } : {}),
        ...(input.languages !== undefined ? { languages: input.languages } : {}),
        ...(input.frameworks !== undefined ? { frameworks: input.frameworks } : {}),
        ...(input.tools !== undefined ? { tools: input.tools } : {}),
        ...(input.specializations !== undefined ? { specializations: input.specializations } : {}),
        ...(input.preferred_categories !== undefined
          ? { preferredCategories: input.preferred_categories }
          : {}),
        ...(input.preferred_workload !== undefined
          ? { preferredWorkload: input.preferred_workload || null }
          : {}),
        // Metrics always derived from authoritative DB records
        buildRating: stats.buildRating,
        completedProjects: stats.completedProjects,
        onTimeRate: stats.onTimeRate,
        updateConsistency: stats.updateConsistency,
        weightExperience: stats.weightExperience,
        lastActiveAt: new Date(),
      },
    });

    if (input.portfolio !== undefined) {
      // Only replace personal portfolio items; NEVER allow falsifying verified client work
      await tx.portfolioProject.deleteMany({
        where: { builderId: profile.id, isVerifiedClientWork: false },
      });

      const personalItems = input.portfolio.filter((item) => !item.verified_project_id);
      if (personalItems.length > 0) {
        await tx.portfolioProject.createMany({
          data: personalItems.map((item) => ({
            builderId: profile.id,
            title: item.title.trim(),
            description: (item.description || '').trim(),
            coverImage: item.cover_image || null,
            techStack: item.tech_stack || [],
            category: item.category,
            liveUrl: item.live_url || null,
            githubUrl: item.github_url || null,
            completionDate: item.completion_date || new Date().toISOString().slice(0, 10),
            screenshots: item.screenshots || [],
            isVerifiedClientWork: false,
            verifiedProjectId: null,
          })),
        });
      }
    }

    if (input.services !== undefined) {
      await tx.builderService.deleteMany({ where: { builderId: profile.id } });
      if (input.services.length > 0) {
        await tx.builderService.createMany({
          data: input.services.map((srv) => ({
            builderId: profile.id,
            title: srv.title.trim(),
            description: (srv.description || '').trim(),
            category: srv.category,
            priceMin: srv.price_min ?? null,
            priceMax: srv.price_max ?? null,
            priceLabel: srv.price_label || null,
            deliveryDays: srv.delivery_days ?? 14,
            technologies: srv.technologies || [],
          })),
        });
      }
    }

    return tx.builderProfile.findUniqueOrThrow({
      where: { id: profile.id },
      include: {
        services: { orderBy: { createdAt: 'asc' } },
        portfolio: { orderBy: { createdAt: 'desc' } },
      },
    });
  });

  return serializeBuilderProfile(updated, closedProjects, stats);
}

export async function setBuilderPublishStatus(userId: string, published: boolean) {
  const current = await getOrCreateBuilderProfile(userId);
  if (published && !current.title.trim()) {
    throw new BadRequestError('Add a professional title before publishing your profile.');
  }
  await prisma.builderProfile.update({
    where: { userId },
    data: { published, lastActiveAt: new Date() },
  });
  return getOrCreateBuilderProfile(userId);
}

export async function setBuilderAvailability(userId: string, availability: string) {
  await getOrCreateBuilderProfile(userId);
  await prisma.builderProfile.update({
    where: { userId },
    data: { availability: mapAvailabilityToDb(availability), lastActiveAt: new Date() },
  });
  return getOrCreateBuilderProfile(userId);
}

export async function addPortfolioItem(
  userId: string,
  input: {
    title: string;
    description?: string;
    cover_image?: string | null;
    tech_stack?: string[];
    category: string;
    live_url?: string | null;
    github_url?: string | null;
    completion_date?: string;
    screenshots?: string[];
  }
) {
  const profile = await prisma.builderProfile.findUnique({ where: { userId } });
  if (!profile) throw new NotFoundError('Builder profile not found.');

  const created = await prisma.portfolioProject.create({
    data: {
      builderId: profile.id,
      title: input.title.trim(),
      description: (input.description || '').trim(),
      coverImage: input.cover_image || null,
      techStack: input.tech_stack || [],
      category: input.category,
      liveUrl: input.live_url || null,
      githubUrl: input.github_url || null,
      completionDate: input.completion_date || new Date().toISOString().slice(0, 10),
      screenshots: input.screenshots || [],
      isVerifiedClientWork: false,
      verifiedProjectId: null,
    },
  });

  return {
    id: created.id,
    title: created.title,
    description: created.description,
    cover_image: created.coverImage || undefined,
    tech_stack: created.techStack,
    category: created.category,
    live_url: created.liveUrl || undefined,
    github_url: created.githubUrl || undefined,
    completion_date: created.completionDate,
    screenshots: created.screenshots,
    is_verified_client_work: false,
  };
}

export async function updatePortfolioItem(
  userId: string,
  portfolioId: string,
  input: Partial<{
    title: string;
    description: string;
    cover_image: string | null;
    tech_stack: string[];
    category: string;
    live_url: string | null;
    github_url: string | null;
    completion_date: string;
    screenshots: string[];
  }>
) {
  const profile = await prisma.builderProfile.findUnique({ where: { userId } });
  if (!profile) throw new NotFoundError('Builder profile not found.');

  const item = await prisma.portfolioProject.findUnique({ where: { id: portfolioId } });
  if (!item || item.builderId !== profile.id) {
    throw new NotFoundError('Portfolio project not found.');
  }
  if (item.isVerifiedClientWork) {
    throw new ForbiddenError('Verified BriefLoop client projects cannot be manually modified.');
  }

  const updated = await prisma.portfolioProject.update({
    where: { id: portfolioId },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.cover_image !== undefined ? { coverImage: input.cover_image } : {}),
      ...(input.tech_stack !== undefined ? { techStack: input.tech_stack } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.live_url !== undefined ? { liveUrl: input.live_url } : {}),
      ...(input.github_url !== undefined ? { githubUrl: input.github_url } : {}),
      ...(input.completion_date !== undefined ? { completionDate: input.completion_date } : {}),
      ...(input.screenshots !== undefined ? { screenshots: input.screenshots } : {}),
    },
  });

  return {
    id: updated.id,
    title: updated.title,
    description: updated.description,
    cover_image: updated.coverImage || undefined,
    tech_stack: updated.techStack,
    category: updated.category,
    live_url: updated.liveUrl || undefined,
    github_url: updated.githubUrl || undefined,
    completion_date: updated.completionDate,
    screenshots: updated.screenshots,
    is_verified_client_work: updated.isVerifiedClientWork,
  };
}

export async function deletePortfolioItem(userId: string, portfolioId: string): Promise<void> {
  const profile = await prisma.builderProfile.findUnique({ where: { userId } });
  if (!profile) throw new NotFoundError('Builder profile not found.');

  const item = await prisma.portfolioProject.findUnique({ where: { id: portfolioId } });
  if (!item || item.builderId !== profile.id) {
    throw new NotFoundError('Portfolio project not found.');
  }
  if (item.isVerifiedClientWork) {
    throw new ForbiddenError('Verified BriefLoop client projects cannot be removed.');
  }

  await prisma.portfolioProject.delete({ where: { id: portfolioId } });
}

export async function addServiceItem(
  userId: string,
  input: {
    title: string;
    description?: string;
    category: string;
    price_min?: number | null;
    price_max?: number | null;
    price_label?: string | null;
    delivery_days?: number;
    technologies?: string[];
  }
) {
  const profile = await prisma.builderProfile.findUnique({ where: { userId } });
  if (!profile) throw new NotFoundError('Builder profile not found.');

  const s = await prisma.builderService.create({
    data: {
      builderId: profile.id,
      title: input.title.trim(),
      description: (input.description || '').trim(),
      category: input.category,
      priceMin: input.price_min ?? null,
      priceMax: input.price_max ?? null,
      priceLabel: input.price_label || null,
      deliveryDays: input.delivery_days ?? 14,
      technologies: input.technologies || [],
    },
  });

  return {
    id: s.id,
    title: s.title,
    description: s.description,
    category: s.category,
    price_min: s.priceMin ?? undefined,
    price_max: s.priceMax ?? undefined,
    price_label: s.priceLabel || undefined,
    delivery_days: s.deliveryDays,
    technologies: s.technologies,
  };
}

export async function updateServiceItem(
  userId: string,
  serviceId: string,
  input: Partial<{
    title: string;
    description: string;
    category: string;
    price_min: number | null;
    price_max: number | null;
    price_label: string | null;
    delivery_days: number;
    technologies: string[];
  }>
) {
  const profile = await prisma.builderProfile.findUnique({ where: { userId } });
  if (!profile) throw new NotFoundError('Builder profile not found.');

  const srv = await prisma.builderService.findUnique({ where: { id: serviceId } });
  if (!srv || srv.builderId !== profile.id) {
    throw new NotFoundError('Service not found.');
  }

  const s = await prisma.builderService.update({
    where: { id: serviceId },
    data: {
      ...(input.title !== undefined ? { title: input.title.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description.trim() } : {}),
      ...(input.category !== undefined ? { category: input.category } : {}),
      ...(input.price_min !== undefined ? { priceMin: input.price_min } : {}),
      ...(input.price_max !== undefined ? { priceMax: input.price_max } : {}),
      ...(input.price_label !== undefined ? { priceLabel: input.price_label } : {}),
      ...(input.delivery_days !== undefined ? { deliveryDays: input.delivery_days } : {}),
      ...(input.technologies !== undefined ? { technologies: input.technologies } : {}),
    },
  });

  return {
    id: s.id,
    title: s.title,
    description: s.description,
    category: s.category,
    price_min: s.priceMin ?? undefined,
    price_max: s.priceMax ?? undefined,
    price_label: s.priceLabel || undefined,
    delivery_days: s.deliveryDays,
    technologies: s.technologies,
  };
}

export async function deleteServiceItem(userId: string, serviceId: string): Promise<void> {
  const profile = await prisma.builderProfile.findUnique({ where: { userId } });
  if (!profile) throw new NotFoundError('Builder profile not found.');

  const srv = await prisma.builderService.findUnique({ where: { id: serviceId } });
  if (!srv || srv.builderId !== profile.id) {
    throw new NotFoundError('Service not found.');
  }

  await prisma.builderService.delete({ where: { id: serviceId } });
}
