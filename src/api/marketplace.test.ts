import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import { authApi } from './auth';
import { localAdapter } from './localAdapter';
import {
  discoverBuilders,
  ensureMarketplaceSeed,
  getBuilderProfile,
  getClientProfile,
  listClientRequests,
  listSavedBuilders,
  respondToProjectRequest,
  saveBuilder,
  sendProjectRequestToBuilder,
  upsertBuilderProfile,
  upsertClientProfile,
} from './marketplace';

function createMemoryStorage(): Storage {
  let store: Record<string, string> = {};
  return {
    get length() {
      return Object.keys(store).length;
    },
    clear() {
      store = {};
    },
    getItem(k: string) {
      return Object.prototype.hasOwnProperty.call(store, k) ? store[k] : null;
    },
    key(i: number) {
      return Object.keys(store)[i] || null;
    },
    removeItem(k: string) {
      delete store[k];
    },
    setItem(k: string, v: string) {
      store[k] = String(v);
    },
  };
}

if (!globalThis.sessionStorage) {
  (globalThis as unknown as { sessionStorage: Storage }).sessionStorage = createMemoryStorage();
}
if (!globalThis.localStorage) {
  (globalThis as unknown as { localStorage: Storage }).localStorage = createMemoryStorage();
}

describe('Two-Sided Marketplace E2E Workflow', () => {
  beforeEach(async () => {
    await db.bundles.clear();
    await db.media.clear();
    await db.users.clear();
    await db.project_members.clear();
    await db.invites.clear();
    await db.score_transactions.clear();
    await db.project_requests.clear();
    await db.builder_profiles.clear();
    await db.client_profiles.clear();
    await db.saved_builders.clear();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('runs the complete Builder + Client discovery, request, acceptance, and dual-dashboard flow', async () => {
    // Seed marketplace & sign up a new Builder (TEST 1)
    await ensureMarketplaceSeed();
    const builderSession = await authApi.signUpBuilder({
      name: 'Riya Sharma',
      email: 'riya@builder.test',
      password: 'password123',
    });

    const publishedBuilder = await upsertBuilderProfile(builderSession.userId, {
      title: 'React & AI/ML Product Builder',
      bio: 'Building clean web apps and AI workflows.',
      location: 'Bengaluru',
      experience_level: 'Intermediate',
      availability: 'Available',
      primary_skills: ['React', 'Python', 'AI/ML'],
      preferred_categories: ['Web Development', 'AI/ML'],
      published: true,
      portfolio: [
        {
          id: 'pers-1',
          title: 'Personal AI Note Taker',
          description: 'Offline note summarizer.',
          tech_stack: ['React', 'Python'],
          category: 'AI/ML',
          completion_date: '2026-03-01',
          is_verified_client_work: true, // Attempted falsification must be stripped!
        },
      ],
    });

    expect(publishedBuilder.published).toBe(true);
    expect(publishedBuilder.portfolio[0].is_verified_client_work).toBe(false);

    // Switch role on same account without creating duplicate user (Role System)
    const switchedToClient = await authApi.switchActiveRole('client');
    expect(switchedToClient.userId).toBe(builderSession.userId);
    expect(switchedToClient.role).toBe('client');
    expect(await db.users.count()).toBe(1);

    // Create/edit Client profile (TEST 2 & TEST 11)
    const clientProf = await upsertClientProfile(switchedToClient.userId, {
      full_name: 'Riya Client Desk',
      company_name: 'Kala Studio',
      client_type: 'Startup',
      interested_categories: ['Web Development', 'AI/ML'],
      preferred_technologies: ['React', 'Python'],
    });
    expect(clientProf.company_name).toBe('Kala Studio');
    const persistedClient = await getClientProfile(switchedToClient.userId);
    expect(persistedClient.company_name).toBe('Kala Studio');

    // Discover newly published builder & verify lower-rated 650 BR builder is discoverable (TEST 3 & 5)
    const allDiscovery = await discoverBuilders(
      {
        search: '',
        skills: [],
        category: 'all',
        experience: 'all',
        ratingRange: 'all',
        availability: 'all',
        maxBudget: null,
        location: '',
        sortBy: 'recommended',
      },
      persistedClient
    );

    expect(allDiscovery.results.some((b) => b.user_id === builderSession.userId)).toBe(true);
    expect(allDiscovery.results.some((b) => b.build_rating === 650)).toBe(true);
    expect(allDiscovery.results.some((b) => b.build_rating === 1410)).toBe(true);

    // Filter by skills + category + location (TEST 4)
    const filteredDiscovery = await discoverBuilders({
      search: '',
      skills: ['React', 'Python'],
      category: 'AI/ML',
      experience: 'Intermediate',
      ratingRange: 'all',
      availability: 'Available',
      maxBudget: null,
      location: 'Bengaluru',
      sortBy: 'most_relevant',
    });
    expect(filteredDiscovery.results.some((b) => b.user_id === builderSession.userId)).toBe(true);

    // Save builder & prevent duplicates (TEST 6)
    await saveBuilder(switchedToClient.userId, 'seed-builder-aarav');
    await saveBuilder(switchedToClient.userId, 'seed-builder-aarav');
    const savedList = await listSavedBuilders(switchedToClient.userId);
    expect(savedList).toHaveLength(1);

    // Send Project Request without auto-creating active project (TEST 7)
    const req = await sendProjectRequestToBuilder({
      builder_id: builderSession.userId,
      client_id: switchedToClient.userId,
      client_name: 'Kala Studio',
      title: 'AI Brief Assistant',
      description: 'Build an AI brief parser and React dashboard.',
      category: 'AI/ML',
      budget: '₹40,000',
      expected_deadline: '2026-04-20',
      project_weight: 'Heavy',
      features: ['React', 'Python', 'AI/ML'],
    });
    expect(req.status).toBe('pending');
    expect((await db.bundles.toArray()).length).toBe(0);

    // Switch back to Builder Workspace, ask clarification, then accept (TEST 8 & 9)
    await authApi.switchActiveRole('builder');
    const clarified = await respondToProjectRequest(req.id, 'clarify', 'Any preferred LLM?');
    expect(clarified.request.status).toBe('clarification_requested');

    const accepted = await respondToProjectRequest(req.id, 'accept');
    expect(accepted.request.status).toBe('accepted');
    expect(accepted.bundle?.project.project_weight).toBe('Heavy');

    // Verify active project appears in BOTH Builder and Client dashboards (TEST 10)
    const builderProjects = await localAdapter.listProjects();
    expect(builderProjects.some((p) => p.id === accepted.bundle?.project.id)).toBe(true);

    await authApi.switchActiveRole('client');
    const clientProjects = await localAdapter.listProjects();
    expect(clientProjects.some((p) => p.id === accepted.bundle?.project.id)).toBe(true);
    const clientReqs = await listClientRequests(switchedToClient.userId);
    expect(clientReqs[0].status).toBe('accepted');

    // Verify existing sample project flow still works (TEST 12)
    await authApi.switchActiveRole('builder');
    const sample = await localAdapter.loadSampleProject();
    expect(sample.project.title).toBe('KalaVastra Clothing Store');
    const updatedProfile = await getBuilderProfile(builderSession.userId);
    expect(updatedProfile.build_rating).toBeGreaterThanOrEqual(100);
    expect(updatedProfile.portfolio.some((p) => p.is_verified_client_work)).toBe(true);
  });
});
