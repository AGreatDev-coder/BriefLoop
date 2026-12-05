import { subDays } from 'date-fns';
import { db } from './db';
import { authApi } from './auth';
import { httpAdapter } from './httpAdapter';
import { localAdapter } from './localAdapter';
import { buildScoreSummaryForUser } from './buildScore';

const isHttpMode =
  ((import.meta as unknown as { env?: Record<string, string> }).env?.VITE_API_MODE || 'local') ===
  'http';
import type {
  BuilderDiscoveryFilters,
  BuilderProfileRecord,
  ClientProfileRecord,
  PortfolioProjectRecord,
  ProjectBundle,
  ProjectRequestRecord,
  ProjectWeight,
  SavedBuilderRecord,
} from './types';

function uuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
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

export const STANDARD_CATEGORIES = [
  'Web Development',
  'Mobile App Development',
  'UI/UX Design',
  'Backend Development',
  'Frontend Development',
  'AI/ML',
  'Database Development',
  'E-Commerce',
  'Other',
];

function createDefaultBuilderProfile(userId: string, fullName: string): BuilderProfileRecord {
  const now = new Date().toISOString();
  return {
    user_id: userId,
    full_name: fullName,
    title: 'Independent Builder',
    bio: '',
    location: '',
    experience_level: 'Intermediate',
    availability: 'Available',
    member_since: now.slice(0, 10),
    published: false,
    primary_skills: [],
    secondary_skills: [],
    languages: [],
    frameworks: [],
    tools: [],
    specializations: [],
    preferred_categories: [],
    preferred_workload: 'Medium',
    portfolio: [],
    services: [],
    build_rating: 1000,
    completed_projects: 0,
    on_time_rate: 100,
    update_consistency: 100,
    weight_experience: { Light: 0, Medium: 0, Heavy: 0, Critical: 0 },
    last_active_at: now,
    updated_at: now,
  };
}

function createDefaultClientProfile(userId: string, fullName: string): ClientProfileRecord {
  return {
    user_id: userId,
    full_name: fullName,
    company_name: '',
    client_type: 'Individual',
    bio: '',
    location: '',
    website_url: '',
    published: true,
    show_history_publicly: true,
    interested_categories: ['Web Development'],
    preferred_technologies: ['React', 'Node.js'],
    budget_range: '₹15,000 – ₹50,000',
    preferred_duration: '2–4 weeks',
    preferred_experience: 'Any',
    updated_at: new Date().toISOString(),
  };
}

/**
 * Seeds 6 diverse published builders spanning 650 BR to 1410 BR so fair discovery,
 * emerging builders, and multi-filter search work immediately.
 */
export async function ensureMarketplaceSeed(): Promise<void> {
  const existing = await db.builder_profiles.count();
  if (existing >= 4) return;

  const now = new Date();
  const seeded: BuilderProfileRecord[] = [
    {
      user_id: 'seed-builder-aarav',
      full_name: 'Aarav Kulkarni',
      title: 'Full-Stack React & Node.js Engineer',
      bio: 'Building fast D2C storefronts, SaaS dashboards, and reliable APIs for early-stage startups.',
      location: 'Bengaluru, India',
      experience_level: 'Expert',
      availability: 'Available',
      member_since: '2024-06-15',
      published: true,
      primary_skills: ['React', 'Node.js', 'MongoDB', 'TypeScript'],
      secondary_skills: ['PostgreSQL', 'Tailwind CSS'],
      languages: ['TypeScript', 'JavaScript'],
      frameworks: ['React', 'Express', 'Next.js'],
      tools: ['Docker', 'Vite', 'Git'],
      specializations: ['E-Commerce', 'SaaS Dashboards'],
      preferred_categories: ['Web Development', 'E-Commerce', 'Backend Development'],
      preferred_workload: 'Heavy',
      portfolio: [
        {
          id: 'port-aarav-1',
          title: 'KalaVastra D2C Storefront',
          description: 'Custom storefront with WhatsApp ordering and UPI checkout.',
          tech_stack: ['React', 'Node.js', 'MongoDB'],
          category: 'E-Commerce',
          live_url: 'https://example.com/kalavastra',
          completion_date: '2026-02-18',
          is_verified_client_work: true,
        },
      ],
      services: [
        {
          id: 'srv-aarav-1',
          title: 'Full-Stack Web App MVP',
          description: 'End-to-end React + Node.js web application with auth and database.',
          category: 'Web Development',
          price_min: 25000,
          price_max: 60000,
          price_label: '₹25,000 – ₹60,000',
          delivery_days: 21,
          technologies: ['React', 'Node.js', 'MongoDB'],
        },
      ],
      build_rating: 1410,
      completed_projects: 14,
      on_time_rate: 96,
      update_consistency: 94,
      weight_experience: { Light: 2, Medium: 5, Heavy: 5, Critical: 2 },
      last_active_at: subDays(now, 1).toISOString(),
      updated_at: now.toISOString(),
    },
    {
      user_id: 'seed-builder-zoya',
      full_name: 'Zoya Merchant',
      title: 'Product Designer & Figma Systems Lead',
      bio: 'Crafting editorial web experiences, design systems, and high-converting mobile flows.',
      location: 'Mumbai, India',
      experience_level: 'Advanced',
      availability: 'Limited Availability',
      member_since: '2025-01-10',
      published: true,
      primary_skills: ['UI/UX', 'Figma', 'React'],
      secondary_skills: ['Prototyping', 'Design Systems'],
      languages: ['HTML', 'CSS'],
      frameworks: ['Tailwind CSS'],
      tools: ['Figma', 'Framer'],
      specializations: ['UI/UX Design', 'Design Systems'],
      preferred_categories: ['UI/UX Design', 'Frontend Development'],
      preferred_workload: 'Medium',
      portfolio: [
        {
          id: 'port-zoya-1',
          title: 'Noor Wellness Mobile UI',
          description: 'Complete iOS & Android Figma kit with 40+ screens.',
          tech_stack: ['Figma', 'UI/UX'],
          category: 'UI/UX Design',
          completion_date: '2026-01-22',
          is_verified_client_work: false,
        },
      ],
      services: [
        {
          id: 'srv-zoya-1',
          title: 'Product UI/UX & Interactive Prototype',
          description: 'Wireframes, visual design system, and clickable Figma prototype.',
          category: 'UI/UX Design',
          price_min: 15000,
          price_max: 35000,
          price_label: '₹15,000 – ₹35,000',
          delivery_days: 12,
          technologies: ['Figma', 'UI/UX'],
        },
      ],
      build_rating: 1240,
      completed_projects: 8,
      on_time_rate: 92,
      update_consistency: 90,
      weight_experience: { Light: 3, Medium: 4, Heavy: 1, Critical: 0 },
      last_active_at: subDays(now, 2).toISOString(),
      updated_at: now.toISOString(),
    },
    {
      user_id: 'seed-builder-kabir',
      full_name: 'Kabir Sen',
      title: 'Flutter & Mobile App Developer',
      bio: 'Cross-platform Flutter apps with offline-first sync and clean animations.',
      location: 'Pune, India',
      experience_level: 'Intermediate',
      availability: 'Available',
      member_since: subDays(now, 9).toISOString().slice(0, 10),
      published: true,
      primary_skills: ['Flutter', 'Node.js', 'MongoDB'],
      secondary_skills: ['Firebase', 'UI/UX'],
      languages: ['Dart', 'JavaScript'],
      frameworks: ['Flutter'],
      tools: ['Android Studio', 'Git'],
      specializations: ['Mobile App Development'],
      preferred_categories: ['Mobile App Development'],
      preferred_workload: 'Medium',
      portfolio: [
        {
          id: 'port-kabir-1',
          title: 'TrackFit Habit Companion',
          description: 'Personal offline-first Flutter habit tracker.',
          tech_stack: ['Flutter', 'Dart'],
          category: 'Mobile App Development',
          completion_date: '2026-03-01',
          is_verified_client_work: false,
        },
      ],
      services: [
        {
          id: 'srv-kabir-1',
          title: 'Cross-Platform Flutter App',
          description: 'iOS + Android Flutter build with REST API integration.',
          category: 'Mobile App Development',
          price_min: 18000,
          price_max: 42000,
          price_label: '₹18,000 – ₹42,000',
          delivery_days: 18,
          technologies: ['Flutter', 'Node.js'],
        },
      ],
      build_rating: 1080,
      completed_projects: 3,
      on_time_rate: 100,
      update_consistency: 88,
      weight_experience: { Light: 1, Medium: 2, Heavy: 0, Critical: 0 },
      last_active_at: now.toISOString(),
      updated_at: now.toISOString(),
    },
    {
      user_id: 'seed-builder-isha',
      full_name: 'Isha Deshmukh',
      title: 'Python & AI/ML Automation Builder',
      bio: 'Building practical LLM workflows, FastAPI backends, and data pipelines.',
      location: 'Hyderabad, India',
      experience_level: 'Intermediate',
      availability: 'Available',
      member_since: subDays(now, 4).toISOString().slice(0, 10),
      published: true,
      primary_skills: ['Python', 'AI/ML', 'React'],
      secondary_skills: ['PostgreSQL', 'Docker'],
      languages: ['Python', 'TypeScript'],
      frameworks: ['FastAPI', 'React'],
      tools: ['PyTorch', 'LangChain'],
      specializations: ['AI/ML', 'Backend Development'],
      preferred_categories: ['AI/ML', 'Backend Development'],
      preferred_workload: 'Medium',
      portfolio: [
        {
          id: 'port-isha-1',
          title: 'DocuParse Invoice Extractor',
          description: 'Personal AI document parsing pipeline using Python.',
          tech_stack: ['Python', 'AI/ML'],
          category: 'AI/ML',
          completion_date: '2026-03-10',
          is_verified_client_work: false,
        },
      ],
      services: [
        {
          id: 'srv-isha-1',
          title: 'AI Workflow & Python Backend',
          description: 'Custom document/chat AI endpoint with clean React UI.',
          category: 'AI/ML',
          price_min: 14000,
          price_max: 38000,
          price_label: '₹14,000 – ₹38,000',
          delivery_days: 14,
          technologies: ['Python', 'AI/ML', 'React'],
        },
      ],
      build_rating: 980,
      completed_projects: 2,
      on_time_rate: 85,
      update_consistency: 82,
      weight_experience: { Light: 1, Medium: 1, Heavy: 0, Critical: 0 },
      last_active_at: subDays(now, 1).toISOString(),
      updated_at: now.toISOString(),
    },
    {
      user_id: 'seed-builder-dev',
      full_name: 'Devansh Joshi',
      title: 'Java & Database Backend Developer',
      bio: 'Focused on Spring Boot APIs, relational database tuning, and clean microservices.',
      location: 'Remote',
      experience_level: 'Beginner',
      availability: 'Available',
      member_since: subDays(now, 2).toISOString().slice(0, 10),
      published: true,
      primary_skills: ['Java', 'MongoDB', 'Node.js'],
      secondary_skills: ['SQL', 'REST APIs'],
      languages: ['Java', 'JavaScript'],
      frameworks: ['Spring Boot'],
      tools: ['Postman', 'Git'],
      specializations: ['Database Development', 'Backend Development'],
      preferred_categories: ['Backend Development', 'Database Development'],
      preferred_workload: 'Light',
      portfolio: [
        {
          id: 'port-dev-1',
          title: 'Inventory Ledger API',
          description: 'Personal Java + MongoDB REST API with role-based auth.',
          tech_stack: ['Java', 'MongoDB'],
          category: 'Backend Development',
          completion_date: '2026-02-28',
          is_verified_client_work: false,
        },
      ],
      services: [
        {
          id: 'srv-dev-1',
          title: 'REST API & Database Schema Setup',
          description: 'Clean backend service with schema design and docs.',
          category: 'Backend Development',
          price_min: 8000,
          price_max: 20000,
          price_label: '₹8,000 – ₹20,000',
          delivery_days: 10,
          technologies: ['Java', 'MongoDB'],
        },
      ],
      build_rating: 650,
      completed_projects: 1,
      on_time_rate: 70,
      update_consistency: 75,
      weight_experience: { Light: 1, Medium: 0, Heavy: 0, Critical: 0 },
      last_active_at: subDays(now, 3).toISOString(),
      updated_at: now.toISOString(),
    },
    {
      user_id: 'seed-builder-tara',
      full_name: 'Tara Nair',
      title: 'Frontend & Interactive Web Specialist',
      bio: 'Accessible React interfaces, landing pages, and smooth micro-interactions.',
      location: 'Kochi, India',
      experience_level: 'Beginner',
      availability: 'Available',
      member_since: subDays(now, 6).toISOString().slice(0, 10),
      published: true,
      primary_skills: ['React', 'UI/UX', 'Figma'],
      secondary_skills: ['HTML', 'CSS'],
      languages: ['JavaScript', 'TypeScript'],
      frameworks: ['React', 'Vite'],
      tools: ['Figma'],
      specializations: ['Frontend Development', 'Web Development'],
      preferred_categories: ['Frontend Development', 'Web Development'],
      preferred_workload: 'Light',
      portfolio: [
        {
          id: 'port-tara-1',
          title: 'Botanica Studio Landing Page',
          description: 'Editorial landing page built with React and Figma.',
          tech_stack: ['React', 'Figma'],
          category: 'Frontend Development',
          completion_date: '2026-03-04',
          is_verified_client_work: false,
        },
      ],
      services: [
        {
          id: 'srv-tara-1',
          title: 'Custom Landing Page Build',
          description: 'Responsive React landing page from Figma or brief.',
          category: 'Frontend Development',
          price_min: 7500,
          price_max: 18000,
          price_label: '₹7,500 – ₹18,000',
          delivery_days: 7,
          technologies: ['React', 'Figma'],
        },
      ],
      build_rating: 840,
      completed_projects: 2,
      on_time_rate: 88,
      update_consistency: 80,
      weight_experience: { Light: 2, Medium: 0, Heavy: 0, Critical: 0 },
      last_active_at: subDays(now, 1).toISOString(),
      updated_at: now.toISOString(),
    },
  ];

  for (const profile of seeded) {
    const existingRow = await db.builder_profiles.get(profile.user_id);
    if (!existingRow) {
      await db.builder_profiles.put(profile);
    }
  }
}

export async function getBuilderProfile(userId: string): Promise<BuilderProfileRecord> {
  if (isHttpMode) {
    const session = authApi.getSession();
    if (session?.userId === userId && session.role === 'builder') {
      return httpAdapter.getMyBuilderProfile();
    }
    return httpAdapter.getBuilderProfile(userId);
  }
  await ensureMarketplaceSeed();
  const existing = await db.builder_profiles.get(userId);
  const user = await db.users.get(userId);

  // Sync live rating & verified closed BriefLoop projects when viewing a user's profile
  let rating = existing?.build_rating ?? 1000;
  let onTimeRate = existing?.on_time_rate ?? 100;
  let updateConsistency = existing?.update_consistency ?? 100;
  let weightExperience = existing?.weight_experience ?? {
    Light: 0,
    Medium: 0,
    Heavy: 0,
    Critical: 0,
  };
  let completedProjects = existing?.completed_projects ?? 0;

  if (user) {
    const summary = await buildScoreSummaryForUser(userId);
    rating = summary.score;
    onTimeRate = summary.averageDeadlinePerformance;
    updateConsistency = summary.averageUpdateConsistency;
    weightExperience = summary.weightDistribution;

    const allBundles = await db.bundles.toArray();
    const closedBundles = allBundles.filter(
      (b) => b.project.builder_id === userId && b.project.status === 'closed'
    );
    if (closedBundles.length > 0) {
      completedProjects = closedBundles.length;
    }

    // Attach verified BriefLoop client projects without overwriting personal projects
    const personalPortfolio = (existing?.portfolio ?? []).filter((p) => !p.is_verified_client_work);
    const verifiedPortfolio: PortfolioProjectRecord[] = closedBundles.map((b) => ({
      id: `verified-${b.project.id}`,
      title: b.project.title,
      description: b.project.raw_message.slice(0, 180),
      tech_stack: [b.project.project_type],
      category: b.project.project_type === 'ecommerce' ? 'E-Commerce' : 'Web Development',
      live_url: b.project.preview_url || undefined,
      completion_date: (b.project.completed_at || b.project.updated_at).slice(0, 10),
      is_verified_client_work: true,
      verified_project_id: b.project.id,
    }));

    const base = existing ?? createDefaultBuilderProfile(userId, user.name);
    return {
      ...base,
      portfolio: [...verifiedPortfolio, ...personalPortfolio],
      build_rating: rating,
      completed_projects: completedProjects,
      on_time_rate: onTimeRate,
      update_consistency: updateConsistency,
      weight_experience: weightExperience,
    };
  }

  return existing ?? createDefaultBuilderProfile(userId, 'Builder');
}

export async function upsertBuilderProfile(
  userId: string,
  patch: Partial<BuilderProfileRecord>
): Promise<BuilderProfileRecord> {
  if (isHttpMode) return httpAdapter.upsertBuilderProfile(userId, patch);
  const current = await getBuilderProfile(userId);
  if (patch.full_name !== undefined && !patch.full_name.trim()) {
    throw new Error('Full name is required.');
  }
  if (patch.published && !(patch.title ?? current.title).trim()) {
    throw new Error('Add a professional title before publishing your profile.');
  }

  const next: BuilderProfileRecord = {
    ...current,
    ...patch,
    user_id: userId,
    // Never allow client-side patch to falsify verified client work on personal portfolio items
    portfolio: (patch.portfolio ?? current.portfolio).map((item) =>
      item.verified_project_id
        ? item
        : { ...item, is_verified_client_work: false }
    ),
    last_active_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  await db.builder_profiles.put(next);
  return next;
}

export function computeBuilderProfileCompletion(profile: BuilderProfileRecord): {
  percent: number;
  missing: string[];
} {
  const checks: Array<{ ok: boolean; label: string }> = [
    { ok: Boolean(profile.full_name.trim()), label: 'Full name' },
    { ok: Boolean(profile.title.trim()), label: 'Professional title' },
    { ok: Boolean(profile.bio.trim()), label: 'Short introduction' },
    { ok: profile.primary_skills.length > 0, label: 'Primary skills' },
    { ok: profile.portfolio.length > 0, label: 'Portfolio project' },
    { ok: profile.services.length > 0, label: 'Service offering' },
    { ok: profile.published, label: 'Publish profile' },
  ];
  const done = checks.filter((c) => c.ok).length;
  return {
    percent: Math.round((done / checks.length) * 100),
    missing: checks.filter((c) => !c.ok).map((c) => c.label),
  };
}

export async function getClientProfile(userId: string): Promise<ClientProfileRecord> {
  if (isHttpMode) {
    const session = authApi.getSession();
    if (session?.userId === userId && session.role === 'client') {
      return httpAdapter.getMyClientProfile();
    }
    return httpAdapter.getClientProfile(userId);
  }
  const existing = await db.client_profiles.get(userId);
  if (existing) return existing;
  const user = await db.users.get(userId);
  return createDefaultClientProfile(userId, user?.name || 'Client');
}

export async function upsertClientProfile(
  userId: string,
  patch: Partial<ClientProfileRecord>
): Promise<ClientProfileRecord> {
  if (isHttpMode) return httpAdapter.upsertClientProfile(userId, patch);
  const current = await getClientProfile(userId);
  if (patch.full_name !== undefined && !patch.full_name.trim()) {
    throw new Error('Full name is required.');
  }
  const next: ClientProfileRecord = {
    ...current,
    ...patch,
    user_id: userId,
    updated_at: new Date().toISOString(),
  };
  await db.client_profiles.put(next);
  return next;
}

function getAllBuilderSkills(b: BuilderProfileRecord): string[] {
  return Array.from(
    new Set([
      ...b.primary_skills,
      ...b.secondary_skills,
      ...b.languages,
      ...b.frameworks,
      ...b.tools,
      ...b.specializations,
    ])
  );
}

function getMinServicePrice(b: BuilderProfileRecord): number | null {
  const prices = b.services
    .map((s) => s.price_min ?? s.price_max ?? null)
    .filter((n): n is number => n !== null);
  return prices.length ? Math.min(...prices) : null;
}

function experienceRank(exp: BuilderProfileRecord['experience_level']): number {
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

function matchesRatingRange(rating: number, range: BuilderDiscoveryFilters['ratingRange']): boolean {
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

/**
 * Fair Builder Discovery Engine:
 * - Every published builder is discoverable regardless of Build Rating (650 BR appears alongside 1400 BR).
 * - Rating is NEVER an eligibility gate — only an optional filter or explicit sort.
 * - Balanced recommendation uses relevance + availability + recent activity + emerging-builder exposure + fair rotation.
 */
export async function discoverBuilders(
  filters: BuilderDiscoveryFilters,
  clientProfile?: ClientProfileRecord | null,
  rotationSeed = new Date().getDate()
): Promise<{
  results: BuilderProfileRecord[];
  recommended: BuilderProfileRecord[];
  recentlyJoined: BuilderProfileRecord[];
  emergingBuilders: BuilderProfileRecord[];
  exploreAll: BuilderProfileRecord[];
  availableSkills: string[];
}> {
  if (isHttpMode) return httpAdapter.discoverBuilders(filters, clientProfile);
  await ensureMarketplaceSeed();
  const allPublished = (await db.builder_profiles.toArray()).filter((b) => b.published);

  // Extract dynamic skills across all published builders
  const skillSet = new Set<string>(STANDARD_SKILLS);
  for (const b of allPublished) {
    for (const s of getAllBuilderSkills(b)) skillSet.add(s);
  }
  const availableSkills = Array.from(skillSet).sort((a, b) => a.localeCompare(b));

  const relevanceScore = (b: BuilderProfileRecord): number => {
    let score = 0;
    const allSkills = getAllBuilderSkills(b).map((s) => s.toLowerCase());
    const q = filters.search.trim().toLowerCase();
    if (q) {
      if (b.full_name.toLowerCase().includes(q)) score += 4;
      if (b.title.toLowerCase().includes(q)) score += 4;
      if (b.bio.toLowerCase().includes(q)) score += 2;
      if (allSkills.some((s) => s.includes(q))) score += 5;
    }
    for (const wanted of filters.skills) {
      if (allSkills.includes(wanted.toLowerCase())) score += 4;
    }
    if (clientProfile) {
      for (const tech of clientProfile.preferred_technologies) {
        if (allSkills.includes(tech.toLowerCase())) score += 2;
      }
      for (const cat of clientProfile.interested_categories) {
        if (b.preferred_categories.includes(cat)) score += 2;
      }
    }
    if (b.availability === 'Available') score += 2;
    else if (b.availability === 'Limited Availability') score += 1;
    return score;
  };

  // Apply explicit user-selected filters (never hidden by rating unless user opted in)
  const filtered = allPublished.filter((b) => {
    const q = filters.search.trim().toLowerCase();
    if (q) {
      const skills = getAllBuilderSkills(b).join(' ').toLowerCase();
      const services = b.services.map((s) => `${s.title} ${s.category}`).join(' ').toLowerCase();
      const haystack = `${b.full_name} ${b.title} ${b.bio} ${skills} ${services}`.toLowerCase();
      if (!haystack.includes(q)) return false;
    }

    if (filters.skills.length > 0) {
      const builderSkills = new Set(getAllBuilderSkills(b).map((s) => s.toLowerCase()));
      const hasAll = filters.skills.every((s) => builderSkills.has(s.toLowerCase()));
      if (!hasAll) return false;
    }

    if (filters.category && filters.category !== 'all') {
      const matchesCat =
        b.preferred_categories.includes(filters.category) ||
        b.services.some((s) => s.category === filters.category) ||
        b.specializations.includes(filters.category);
      if (!matchesCat) return false;
    }

    if (filters.experience && filters.experience !== 'all') {
      if (b.experience_level !== filters.experience) return false;
    }

    if (filters.ratingRange && filters.ratingRange !== 'all') {
      if (!matchesRatingRange(b.build_rating, filters.ratingRange)) return false;
    }

    if (filters.availability && filters.availability !== 'all') {
      if (b.availability !== filters.availability) return false;
    }

    if (filters.maxBudget !== null && filters.maxBudget > 0) {
      const minPrice = getMinServicePrice(b);
      if (minPrice !== null && minPrice > filters.maxBudget) return false;
    }

    if (filters.location.trim()) {
      const loc = (b.location || '').toLowerCase();
      if (!loc.includes(filters.location.trim().toLowerCase())) return false;
    }

    return true;
  });

  // Fair balanced recommendation score (NOT rating-dominated; rotates & boosts emerging builders)
  const fairScore = (b: BuilderProfileRecord): number => {
    const rel = relevanceScore(b);
    const emergingBoost = b.completed_projects <= 3 || b.build_rating < 1050 ? 2.5 : 0;
    const rotationBoost = deterministicHash(b.user_id, rotationSeed) * 3.0;
    const activeBoost = b.availability === 'Available' ? 1.5 : 0;
    return rel + emergingBoost + rotationBoost + activeBoost;
  };

  const results = [...filtered].sort((a, b) => {
    switch (filters.sortBy) {
      case 'recently_joined':
        return b.member_since.localeCompare(a.member_since);
      case 'most_relevant':
        return relevanceScore(b) - relevanceScore(a);
      case 'highest_rating':
        return b.build_rating - a.build_rating;
      case 'lowest_rating':
        return a.build_rating - b.build_rating;
      case 'most_experienced':
        return experienceRank(b.experience_level) - experienceRank(a.experience_level);
      case 'recently_active':
        return b.last_active_at.localeCompare(a.last_active_at);
      case 'price_low_high':
        return (getMinServicePrice(a) ?? 999999) - (getMinServicePrice(b) ?? 999999);
      case 'price_high_low':
        return (getMinServicePrice(b) ?? 0) - (getMinServicePrice(a) ?? 0);
      case 'recommended':
      default:
        return fairScore(b) - fairScore(a);
    }
  });

  const recommended = [...allPublished]
    .sort((a, b) => fairScore(b) - fairScore(a))
    .slice(0, 4);

  const recentlyJoined = [...allPublished]
    .sort((a, b) => b.member_since.localeCompare(a.member_since))
    .slice(0, 4);

  const emergingBuilders = allPublished
    .filter((b) => b.completed_projects <= 3 || b.experience_level === 'Beginner' || b.build_rating < 1050)
    .sort((a, b) => deterministicHash(b.user_id, rotationSeed) - deterministicHash(a.user_id, rotationSeed))
    .slice(0, 4);

  const exploreAll = [...allPublished].sort(
    (a, b) => deterministicHash(a.user_id, rotationSeed + 7) - deterministicHash(b.user_id, rotationSeed + 7)
  );

  return {
    results,
    recommended,
    recentlyJoined,
    emergingBuilders,
    exploreAll,
    availableSkills,
  };
}

export async function listSavedBuilders(clientId: string): Promise<
  Array<{ saved: SavedBuilderRecord; builder: BuilderProfileRecord }>
> {
  if (isHttpMode) return httpAdapter.listSavedBuilders(clientId);
  await ensureMarketplaceSeed();
  const rows = await db.saved_builders.where('client_id').equals(clientId).toArray();
  const out: Array<{ saved: SavedBuilderRecord; builder: BuilderProfileRecord }> = [];
  for (const saved of rows) {
    const builder = await db.builder_profiles.get(saved.builder_id);
    if (builder) out.push({ saved, builder });
  }
  return out.sort((a, b) => b.saved.saved_at.localeCompare(a.saved.saved_at));
}

export async function saveBuilder(
  clientId: string,
  builderId: string,
  folder = 'Shortlist',
  note = ''
): Promise<SavedBuilderRecord> {
  if (isHttpMode) return httpAdapter.saveBuilder(clientId, builderId, folder, note);
  const existing = await db.saved_builders
    .where('[client_id+builder_id]')
    .equals([clientId, builderId])
    .first();
  if (existing) return existing;

  const rec: SavedBuilderRecord = {
    id: uuid(),
    client_id: clientId,
    builder_id: builderId,
    folder,
    note,
    saved_at: new Date().toISOString(),
  };
  await db.saved_builders.put(rec);
  return rec;
}

export async function removeSavedBuilder(clientId: string, builderId: string): Promise<void> {
  if (isHttpMode) return httpAdapter.removeSavedBuilder(clientId, builderId);
  const existing = await db.saved_builders
    .where('[client_id+builder_id]')
    .equals([clientId, builderId])
    .first();
  if (existing) {
    await db.saved_builders.delete(existing.id);
  }
}

export async function updateSavedBuilderMeta(
  id: string,
  patch: Partial<Pick<SavedBuilderRecord, 'folder' | 'note'>>
): Promise<void> {
  if (isHttpMode) return httpAdapter.updateSavedBuilderMeta(id, patch);
  await db.saved_builders.update(id, patch);
}

/**
 * Client sends a project request to a builder.
 * Does NOT auto-create an active project; prevents duplicate pending requests.
 */
export async function sendProjectRequestToBuilder(input: {
  builder_id: string;
  client_id: string;
  client_name: string;
  title: string;
  description: string;
  category: string;
  budget: string;
  expected_deadline: string;
  project_weight: ProjectWeight;
  features: string[];
  deliverables?: string[];
  attachments?: string[];
  additional_notes?: string;
}): Promise<ProjectRequestRecord> {
  if (isHttpMode) return httpAdapter.sendProjectRequest(input);
  if (!input.title.trim()) throw new Error('Project title is required.');
  if (!input.description.trim()) throw new Error('Project description is required.');
  if (!input.budget.trim()) throw new Error('Budget is required.');
  if (!input.expected_deadline) throw new Error('Expected deadline is required.');

  const existing = await db.project_requests
    .where('builder_id')
    .equals(input.builder_id)
    .toArray();
  const duplicate = existing.find(
    (r) =>
      r.client_id === input.client_id &&
      r.title.trim().toLowerCase() === input.title.trim().toLowerCase() &&
      (r.status === 'pending' || r.status === 'clarification_requested')
  );
  if (duplicate) {
    throw new Error('You already have an open request with this title for this builder.');
  }

  const req: ProjectRequestRecord = {
    id: uuid(),
    builder_id: input.builder_id,
    client_id: input.client_id,
    client_name: input.client_name,
    title: input.title.trim(),
    description: input.description.trim(),
    category: input.category,
    budget: input.budget.trim(),
    expected_deadline: input.expected_deadline,
    features: input.features,
    project_weight: input.project_weight,
    deliverables: input.deliverables ?? [],
    attachments: input.attachments ?? [],
    additional_notes: input.additional_notes?.trim() || undefined,
    received_at: new Date().toISOString(),
    status: 'pending',
  };

  await db.project_requests.put(req);
  return req;
}

export async function listClientRequests(clientId: string): Promise<ProjectRequestRecord[]> {
  if (isHttpMode) return httpAdapter.listClientRequests(clientId);
  const rows = await db.project_requests.where('client_id').equals(clientId).toArray();
  return rows.sort((a, b) => b.received_at.localeCompare(a.received_at));
}

export async function respondToProjectRequest(
  requestId: string,
  action: 'accept' | 'reject' | 'clarify',
  note?: string
): Promise<{ request: ProjectRequestRecord; bundle?: ProjectBundle }> {
  if (isHttpMode) return httpAdapter.respondToProjectRequest(requestId, action, note);
  const req = await db.project_requests.get(requestId);
  if (!req) throw new Error('Project request not found.');

  if (action === 'reject') {
    await db.project_requests.update(requestId, {
      status: 'rejected',
      builder_response_note: note?.trim() || undefined,
    });
    const updated = (await db.project_requests.get(requestId))!;
    return { request: updated };
  }

  if (action === 'clarify') {
    await db.project_requests.update(requestId, {
      status: 'clarification_requested',
      builder_response_note: note?.trim() || 'Could you share a bit more detail on scope and timeline?',
    });
    const updated = (await db.project_requests.get(requestId))!;
    return { request: updated };
  }

  // Accept: convert into an active BriefLoop project visible in BOTH dashboards
  const session = authApi.getSession();
  const rawMsg = [
    req.description,
    req.features.length ? `Required skills: ${req.features.join(', ')}.` : '',
    req.deliverables?.length ? `Deliverables: ${req.deliverables.join(', ')}.` : '',
    `Budget: ${req.budget}. Deadline: ${req.expected_deadline}.`,
    req.additional_notes ? `Notes: ${req.additional_notes}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  const bundle = await localAdapter.createProject({
    title: req.title,
    client_name: req.client_name,
    raw_message: rawMsg,
    deadline_iso: req.expected_deadline,
  });

  // Preserve explicit project weight from request if set
  if (req.project_weight) {
    bundle.project.project_weight = req.project_weight;
    await db.bundles.put({ ...bundle, id: bundle.project.id });
  }

  // Link client_id as joined member so it appears in Client Dashboard immediately
  if (req.client_id) {
    await db.project_members.put({
      id: uuid(),
      project_id: bundle.project.id,
      user_id: req.client_id,
      role: 'client',
      status: 'joined',
    });
  }

  // If accepted on behalf of a specific builder session, ensure builder_id matches
  if (session && session.role === 'builder' && bundle.project.builder_id !== session.userId) {
    bundle.project.builder_id = session.userId;
    await db.bundles.put({ ...bundle, id: bundle.project.id });
  }

  await db.project_requests.update(requestId, {
    status: 'accepted',
    project_id: bundle.project.id,
    builder_response_note: note?.trim() || undefined,
  });

  const updated = (await db.project_requests.get(requestId))!;
  return { request: updated, bundle };
}
