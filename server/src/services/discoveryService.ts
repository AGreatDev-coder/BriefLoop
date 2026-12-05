import { Prisma } from '@prisma/client';
import { prisma } from '../config/database.js';
import {
  getAuthoritativeBuilderStats,
  serializeBuilderProfile,
} from '../modules/builders/builders.service.js';
import { buildPaginationMeta, parsePagination } from '../utils/pagination.js';

export type RatingFilterRange =
  | 'all'
  | 'below_700'
  | '700_899'
  | '900_1099'
  | '1100_1299'
  | '1300_plus';

export type BuilderSortOption =
  | 'recommended'
  | 'recently_joined'
  | 'most_relevant'
  | 'highest_rating'
  | 'lowest_rating'
  | 'most_experienced'
  | 'recently_active'
  | 'price_low_high'
  | 'price_high_low';

export interface DiscoveryQueryParams {
  search?: string;
  skills?: string[];
  category?: string;
  experience?: string;
  ratingRange?: RatingFilterRange;
  availability?: string;
  maxBudget?: number | null;
  location?: string;
  technology?: string;
  serviceCategory?: string;
  sortBy?: BuilderSortOption;
  page?: number;
  limit?: number;
  cursor?: string;
  rotationSeed?: number;
}

export const STANDARD_SKILLS = [
  'React',
  'Node.js',
  'MongoDB',
  'Python',
  'Java',
  'Flutter',
  'UI/UX',
  'Figma',
  'AI/ML',
  'TypeScript',
  'Next.js',
  'PostgreSQL',
];

type SerializedBuilder = ReturnType<typeof serializeBuilderProfile>;

function getAllBuilderSkills(b: SerializedBuilder): string[] {
  return Array.from(
    new Set([
      ...b.primary_skills,
      ...b.secondary_skills,
      ...b.languages,
      ...b.frameworks,
      ...b.tools,
      ...b.specializations,
      ...b.services.flatMap((s) => s.technologies),
    ])
  );
}

function getMinServicePrice(b: SerializedBuilder): number | null {
  const prices = b.services
    .map((s) => s.price_min ?? s.price_max ?? null)
    .filter((n): n is number => n !== null);
  return prices.length ? Math.min(...prices) : null;
}

function experienceRank(exp: string): number {
  switch (exp) {
    case 'Expert':
      return 4;
    case 'Advanced':
      return 3;
    case 'Intermediate':
      return 2;
    default:
      return 1;
  }
}

function matchesRatingRange(rating: number, range?: RatingFilterRange): boolean {
  switch (range) {
    case 'below_700':
      return rating < 700;
    case '700_899':
      return rating >= 700 && rating <= 899;
    case '900_1099':
      return rating >= 900 && rating <= 1099;
    case '1100_1299':
      return rating >= 1100 && rating <= 1299;
    case '1300_plus':
      return rating >= 1300;
    default:
      return true;
  }
}

function deterministicHash(str: string, seed: number): number {
  let h = seed;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 1000003;
  }
  return h / 1000003;
}

export async function discoverBuildersService(
  params: DiscoveryQueryParams,
  viewerUserId?: string
) {
  const rotationSeed = params.rotationSeed ?? new Date().getUTCDate();

  const [publishedRows, clientProfile] = await Promise.all([
    prisma.builderProfile.findMany({
      where: { published: true },
      include: {
        services: { orderBy: { createdAt: 'asc' } },
        portfolio: { orderBy: { createdAt: 'desc' } },
      },
      orderBy: { userId: 'asc' },
    }),
    viewerUserId
      ? prisma.clientProfile.findUnique({ where: { userId: viewerUserId } })
      : Promise.resolve(null),
  ]);

  const allPublished: SerializedBuilder[] = [];
  for (const row of publishedRows) {
    // Use stored authoritative metrics on published rows (kept synced by rating engine),
    // or refresh if user owns projects
    const { closedProjects, stats } = await getAuthoritativeBuilderStats(row.userId);
    const hasProjects = closedProjects.length > 0 || row.completedProjects === 0;
    allPublished.push(
      serializeBuilderProfile(
        row,
        closedProjects,
        hasProjects && stats.buildRating !== 1000 ? stats : undefined
      )
    );
  }

  const skillSet = new Set<string>(STANDARD_SKILLS);
  for (const b of allPublished) {
    for (const s of getAllBuilderSkills(b)) skillSet.add(s);
  }
  const availableSkills = Array.from(skillSet).sort((a, b) => a.localeCompare(b));

  const searchQ = (params.search || '').trim().toLowerCase();
  const wantedSkills = (params.skills || []).map((s) => s.trim()).filter(Boolean);

  const relevanceScore = (b: SerializedBuilder): number => {
    let score = 0;
    const allSkillsLower = getAllBuilderSkills(b).map((s) => s.toLowerCase());

    if (searchQ) {
      if (b.full_name.toLowerCase().includes(searchQ)) score += 4;
      if (b.title.toLowerCase().includes(searchQ)) score += 4;
      if (b.bio.toLowerCase().includes(searchQ)) score += 2;
      if (allSkillsLower.some((s) => s.includes(searchQ))) score += 5;
      if (b.services.some((s) => `${s.title} ${s.category}`.toLowerCase().includes(searchQ))) {
        score += 3;
      }
    }

    for (const wanted of wantedSkills) {
      if (allSkillsLower.includes(wanted.toLowerCase())) score += 4;
    }

    if (params.technology) {
      if (allSkillsLower.includes(params.technology.toLowerCase())) score += 4;
    }

    if (params.serviceCategory && params.serviceCategory !== 'all') {
      if (b.services.some((s) => s.category === params.serviceCategory)) score += 3;
    }

    if (clientProfile) {
      for (const tech of clientProfile.preferredTechnologies) {
        if (allSkillsLower.includes(tech.toLowerCase())) score += 2;
      }
      for (const cat of clientProfile.interestedCategories) {
        if (b.preferred_categories.includes(cat) || b.services.some((s) => s.category === cat)) {
          score += 2;
        }
      }
    }

    if (b.availability === 'Available') score += 2;
    else if (b.availability === 'Limited Availability') score += 1;

    return score;
  };

  // Fair filtering: NEVER filter out builders by Build Rating unless the client explicitly chooses a ratingRange
  const filtered = allPublished.filter((b) => {
    if (searchQ) {
      const skills = getAllBuilderSkills(b).join(' ').toLowerCase();
      const services = b.services
        .map((s) => `${s.title} ${s.category} ${s.description}`)
        .join(' ')
        .toLowerCase();
      const haystack = `${b.full_name} ${b.title} ${b.bio} ${b.location || ''} ${skills} ${services}`.toLowerCase();
      if (!haystack.includes(searchQ)) return false;
    }

    if (wantedSkills.length > 0) {
      const builderSkills = new Set(getAllBuilderSkills(b).map((s) => s.toLowerCase()));
      const hasAll = wantedSkills.every((s) => builderSkills.has(s.toLowerCase()));
      if (!hasAll) return false;
    }

    if (params.technology && params.technology.trim()) {
      const techLower = params.technology.trim().toLowerCase();
      const builderSkills = new Set(getAllBuilderSkills(b).map((s) => s.toLowerCase()));
      if (!builderSkills.has(techLower)) return false;
    }

    if (params.category && params.category !== 'all') {
      const matchesCat =
        b.preferred_categories.includes(params.category) ||
        b.services.some((s) => s.category === params.category) ||
        b.specializations.includes(params.category);
      if (!matchesCat) return false;
    }

    if (params.serviceCategory && params.serviceCategory !== 'all') {
      if (!b.services.some((s) => s.category === params.serviceCategory)) return false;
    }

    if (params.experience && params.experience !== 'all') {
      if (b.experience_level !== params.experience) return false;
    }

    if (params.ratingRange && params.ratingRange !== 'all') {
      if (!matchesRatingRange(b.build_rating, params.ratingRange)) return false;
    }

    if (params.availability && params.availability !== 'all') {
      if (b.availability !== params.availability) return false;
    }

    if (params.maxBudget !== undefined && params.maxBudget !== null && params.maxBudget > 0) {
      const minPrice = getMinServicePrice(b);
      if (minPrice !== null && minPrice > params.maxBudget) return false;
    }

    if (params.location && params.location.trim()) {
      const loc = (b.location || '').toLowerCase();
      if (!loc.includes(params.location.trim().toLowerCase())) return false;
    }

    return true;
  });

  // Fair balanced recommendation score:
  // Combines skill/category relevance + availability + recent activity + emerging-builder exposure + daily fair rotation.
  // Build Rating contributes at most a gentle +/- 0.5 tie-breaker, never hiding lower-rated or new builders.
  const nowMs = Date.now();
  const fairScore = (b: SerializedBuilder): number => {
    const rel = relevanceScore(b);
    const emergingBoost = b.completed_projects <= 3 || b.build_rating < 1050 ? 2.5 : 0;
    const rotationBoost = deterministicHash(b.user_id, rotationSeed) * 3.0;
    const activeBoost = b.availability === 'Available' ? 1.5 : 0;
    const daysSinceActive = Math.max(
      0,
      (nowMs - new Date(b.last_active_at).getTime()) / (1000 * 60 * 60 * 24)
    );
    const recencyBoost = daysSinceActive <= 3 ? 1.0 : daysSinceActive <= 14 ? 0.4 : 0;
    const optionalRatingSignal = Math.min(0.5, Math.max(-0.2, (b.build_rating - 1000) / 1000));
    return rel + emergingBoost + rotationBoost + activeBoost + recencyBoost + optionalRatingSignal;
  };

  const sortBy: BuilderSortOption = params.sortBy || 'recommended';
  const sorted = [...filtered].sort((a, b) => {
    let cmp = 0;
    switch (sortBy) {
      case 'recently_joined':
        cmp = b.member_since.localeCompare(a.member_since);
        break;
      case 'most_relevant':
        cmp = relevanceScore(b) - relevanceScore(a);
        break;
      case 'highest_rating':
        cmp = b.build_rating - a.build_rating;
        break;
      case 'lowest_rating':
        cmp = a.build_rating - b.build_rating;
        break;
      case 'most_experienced':
        cmp = experienceRank(b.experience_level) - experienceRank(a.experience_level);
        break;
      case 'recently_active':
        cmp = b.last_active_at.localeCompare(a.last_active_at);
        break;
      case 'price_low_high':
        cmp = (getMinServicePrice(a) ?? 9999999) - (getMinServicePrice(b) ?? 9999999);
        break;
      case 'price_high_low':
        cmp = (getMinServicePrice(b) ?? 0) - (getMinServicePrice(a) ?? 0);
        break;
      case 'recommended':
      default:
        cmp = fairScore(b) - fairScore(a);
        break;
    }
    // Deterministic tie-breaker so pagination never duplicates or skips items
    if (cmp !== 0) return cmp;
    return a.user_id.localeCompare(b.user_id);
  });

  // Deterministic pagination (offset or cursor)
  const { page, limit, skip } = parsePagination(params.page, params.limit, 24, 100);
  let pagedResults: SerializedBuilder[];
  if (params.cursor) {
    const idx = sorted.findIndex((b) => b.user_id === params.cursor);
    const startIdx = idx >= 0 ? idx + 1 : 0;
    pagedResults = sorted.slice(startIdx, startIdx + limit);
  } else {
    pagedResults = sorted.slice(skip, skip + limit);
  }

  const nextCursor =
    pagedResults.length === limit && pagedResults[pagedResults.length - 1]
      ? pagedResults[pagedResults.length - 1].user_id
      : null;

  const recommended = [...allPublished]
    .sort((a, b) => fairScore(b) - fairScore(a) || a.user_id.localeCompare(b.user_id))
    .slice(0, 4);

  const recentlyJoined = [...allPublished]
    .sort((a, b) => b.member_since.localeCompare(a.member_since) || a.user_id.localeCompare(b.user_id))
    .slice(0, 4);

  const emergingBuilders = allPublished
    .filter(
      (b) =>
        b.completed_projects <= 3 || b.experience_level === 'Beginner' || b.build_rating < 1050
    )
    .sort(
      (a, b) =>
        deterministicHash(b.user_id, rotationSeed) - deterministicHash(a.user_id, rotationSeed) ||
        a.user_id.localeCompare(b.user_id)
    )
    .slice(0, 4);

  const exploreAll = [...allPublished].sort(
    (a, b) =>
      deterministicHash(a.user_id, rotationSeed + 7) -
        deterministicHash(b.user_id, rotationSeed + 7) || a.user_id.localeCompare(b.user_id)
  );

  return {
    results: pagedResults,
    allMatchingCount: sorted.length,
    recommended,
    recentlyJoined,
    emergingBuilders,
    exploreAll,
    availableSkills,
    appliedFilters: {
      search: params.search || '',
      skills: wantedSkills,
      category: params.category || 'all',
      experience: params.experience || 'all',
      ratingRange: params.ratingRange || 'all',
      availability: params.availability || 'all',
      maxBudget: params.maxBudget ?? null,
      location: params.location || '',
      technology: params.technology || '',
      serviceCategory: params.serviceCategory || 'all',
      sortBy,
    },
    rankingPolicy: {
      fairDiscoveryEnabled: true,
      ratingGated: false,
      signals: [
        'skill_match',
        'category_match',
        'availability',
        'service_compatibility',
        'recent_activity',
        'emerging_builder_exposure',
        'daily_rotation',
      ],
    },
    pagination: {
      ...buildPaginationMeta(sorted.length, page, limit),
      nextCursor,
    },
  };
}
