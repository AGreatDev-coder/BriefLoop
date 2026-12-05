import 'fake-indexeddb/auto';
import { beforeEach, describe, expect, it } from 'vitest';
import { db } from './db';
import {
  applyProjectCompletionRating,
  BUILD_RATING_CONFIG,
  buildScoreSummaryForUser,
  classifyProjectWeight,
  computeDeadlinePerformance,
  computeUpdateConsistency,
  evaluateProjectRating,
  getBuildScoreLevel,
  reconcileBuildScore,
} from './buildScore';
import { ProjectBundle } from './types';

function makeBundle(overrides: Partial<ProjectBundle['project']> = {}): ProjectBundle {
  return {
    project: {
      id: 'p1',
      title: 'Test Project',
      client_name: 'Client',
      project_type: 'website',
      status: 'active',
      raw_message: 'Build site',
      clarity_score: 80,
      red_flags: [],
      definition_of_done: [],
      frozen_version: 1,
      client_token_hash: 'h',
      client_token_plain: 't',
      off_days: [],
      deadline_iso: '2026-01-12',
      reminder_time: '19:00',
      preview_url: null,
      builder_id: 'u1',
      working_days: [1, 2, 3, 4, 5],
      update_deadline_hour: 20,
      project_weight: 'Medium',
      created_at: '2026-01-05T09:00:00Z',
      updated_at: '2026-01-05T09:00:00Z',
      ...overrides,
    },
    requirements: [],
    open_items: [],
    messages: [],
    brief_updates_proposed: [],
    brief_versions: [],
    milestones: [
      {
        id: 'm1',
        project_id: 'p1',
        title: 'Core build',
        category: 'build',
        status: 'done',
        order: 0,
        notes: [],
      },
    ],
    daily_updates: [],
    preview_versions: [],
    feedback: [],
    activity_log: [],
  };
}

describe('Build Rating Engine (Elo-Inspired)', () => {
  beforeEach(async () => {
    await db.bundles.clear();
    await db.score_transactions.clear();
    await db.project_requests.clear();
  });

  it('starts at 1000 BR with no 100-point cap and maps rating tiers accurately', async () => {
    const summary = await buildScoreSummaryForUser('u1');
    expect(summary.score).toBe(BUILD_RATING_CONFIG.initialRating);
    expect(summary.score).toBe(1000);
    expect(getBuildScoreLevel(1400)).toBe('Grandmaster');
    expect(getBuildScoreLevel(1220)).toBe('Master');
    expect(getBuildScoreLevel(1080)).toBe('Proven');
    expect(getBuildScoreLevel(950)).toBe('Rising');
    expect(getBuildScoreLevel(850)).toBe('Needs Recovery');
  });

  it('scales rating movement by Project Weight without double-counting complexity', () => {
    expect(
      classifyProjectWeight({ projectType: 'ecommerce', featureCount: 8, milestoneCount: 6, durationDays: 30 })
    ).toBe('Critical');
    expect(
      classifyProjectWeight({ projectType: 'logo', featureCount: 1, milestoneCount: 1, durationDays: 3 })
    ).toBe('Light');

    const lightBundle = makeBundle({
      project_weight: 'Light',
      status: 'closed',
      completed_at: '2026-01-08T15:00:00Z',
    });
    const heavyBundle = makeBundle({
      project_weight: 'Heavy',
      status: 'closed',
      completed_at: '2026-01-08T15:00:00Z',
    });

    const lightEval = evaluateProjectRating({ oldRating: 1000, bundle: lightBundle });
    const heavyEval = evaluateProjectRating({ oldRating: 1000, bundle: heavyBundle });

    expect(lightEval.breakdown.P).toBe(heavyEval.breakdown.P);
    expect(heavyEval.breakdown.W).toBeGreaterThan(lightEval.breakdown.W);
    expect(heavyEval.breakdown.delta).toBeGreaterThan(lightEval.breakdown.delta);
    expect(heavyEval.breakdown.newRating).toBeGreaterThan(1000);
  });

  it('evaluates each daily update period at most once and rewards approved extensions', () => {
    const bundle = makeBundle({
      status: 'closed',
      completed_at: '2026-01-13T15:00:00Z',
      deadline_iso: '2026-01-12',
      approved_extension_days: 2, // effective deadline becomes 2026-01-14 -> 1 day early!
    });

    // Multiple updates on 2026-01-05 should count only once
    bundle.daily_updates = [
      {
        id: 'u1',
        project_id: 'p1',
        date: '2026-01-05',
        note: 'Morning',
        client_summary: 'Morning',
        reactions: [],
        created_at: '2026-01-05T12:00:00Z',
      },
      {
        id: 'u2',
        project_id: 'p1',
        date: '2026-01-05',
        note: 'Evening',
        client_summary: 'Evening',
        reactions: [],
        created_at: '2026-01-05T18:00:00Z',
      },
    ];

    const deadlinePerf = computeDeadlinePerformance(bundle);
    expect(deadlinePerf.daysDelta).toBe(1);
    expect(deadlinePerf.deadlineScore).toBeGreaterThan(0.7);

    const updatePerf = computeUpdateConsistency(bundle, new Date('2026-01-13T15:00:00Z'));
    expect(updatePerf.timelyUpdates).toBe(1);
  });

  it('prevents duplicate completion transactions and never penalizes paused projects', async () => {
    const closedBundle = makeBundle({
      id: 'p-closed',
      status: 'closed',
      completed_at: '2026-01-09T14:00:00Z',
    });

    const first = await applyProjectCompletionRating('u1', closedBundle);
    const second = await applyProjectCompletionRating('u1', closedBundle);
    expect(first).not.toBeNull();
    expect(first?.calculation_breakdown?.formula).toContain('BR');
    expect(second).toBeNull();

    const pausedBundle = makeBundle({
      id: 'p-paused',
      paused: true,
      deadline_iso: '2026-01-06',
    });
    await db.bundles.put({ ...pausedBundle, id: 'p-paused' });

    await reconcileBuildScore('u1', new Date('2026-01-20T21:00:00Z'));
    const summary = await buildScoreSummaryForUser('u1');
    expect(summary.transactions.some((t) => t.project_id === 'p-paused')).toBe(false);
  });
});
