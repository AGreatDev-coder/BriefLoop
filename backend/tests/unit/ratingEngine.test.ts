import { describe, expect, it } from 'vitest';
import {
  BUILD_RATING_CONFIG,
  classifyProjectWeight,
  computeDeadlinePerformance,
  computeUpdateConsistency,
  EvaluableProjectInput,
  evaluateProjectRating,
  getBuildScoreLevel,
} from '../../src/services/ratingEngine.js';

function makeProjectInput(overrides: Partial<EvaluableProjectInput> = {}): EvaluableProjectInput {
  return {
    id: 'p1',
    title: 'Test Project',
    builderId: 'b1',
    projectType: 'website',
    status: 'active',
    rawMessage: 'Build site',
    deadlineIso: '2026-01-12',
    approvedExtensionDays: 0,
    projectWeight: 'Medium',
    workingDays: [1, 2, 3, 4, 5],
    offDays: [],
    updateDeadlineHour: 20,
    paused: false,
    cancelled: false,
    createdAt: '2026-01-05T09:00:00Z',
    completedAt: null,
    requirementsCount: 4,
    milestones: [{ status: 'DONE' }],
    dailyUpdates: [],
    ...overrides,
  };
}

describe('Build Rating Engine Unit Regression Tests', () => {
  it('starts at 1000 BR with 100 floor, K=36, and maps levels accurately', () => {
    expect(BUILD_RATING_CONFIG.initialRating).toBe(1000);
    expect(BUILD_RATING_CONFIG.minRating).toBe(100);
    expect(BUILD_RATING_CONFIG.K).toBe(36);
    expect(BUILD_RATING_CONFIG.eloScale).toBe(400);
    expect(getBuildScoreLevel(1400)).toBe('Grandmaster');
    expect(getBuildScoreLevel(1220)).toBe('Master');
    expect(getBuildScoreLevel(1080)).toBe('Proven');
    expect(getBuildScoreLevel(950)).toBe('Rising');
    expect(getBuildScoreLevel(850)).toBe('Needs Recovery');
  });

  it('rewards early completion with completed deliverables and penalizes late completion', () => {
    const early = makeProjectInput({
      status: 'closed',
      completedAt: '2026-01-08T15:00:00Z', // 4 days early
      dailyUpdates: [
        { date: '2026-01-05', createdAt: '2026-01-05T14:00:00Z' },
        { date: '2026-01-06', createdAt: '2026-01-06T14:00:00Z' },
        { date: '2026-01-07', createdAt: '2026-01-07T14:00:00Z' },
        { date: '2026-01-08', createdAt: '2026-01-08T14:00:00Z' },
      ],
    });
    const onTime = makeProjectInput({
      status: 'closed',
      completedAt: '2026-01-12T15:00:00Z',
    });
    const late = makeProjectInput({
      status: 'closed',
      completedAt: '2026-01-16T15:00:00Z', // 4 days late
    });

    const earlyEval = evaluateProjectRating({ oldRating: 1000, project: early });
    const onTimeEval = evaluateProjectRating({ oldRating: 1000, project: onTime });
    const lateEval = evaluateProjectRating({ oldRating: 1000, project: late });

    expect(earlyEval.breakdown.newRating).toBeGreaterThan(1000);
    expect(earlyEval.breakdown.delta).toBeGreaterThan(onTimeEval.breakdown.delta);
    expect(lateEval.breakdown.newRating).toBeLessThan(1000);
    expect(lateEval.breakdown.daysDelta).toBe(-4);
  });

  it('does not reward rushed delivery when deliverables are incomplete', () => {
    const rushed = makeProjectInput({
      status: 'closed',
      completedAt: '2026-01-07T12:00:00Z',
      milestones: [{ status: 'TODO' }, { status: 'TODO' }],
    });
    const complete = makeProjectInput({
      status: 'closed',
      completedAt: '2026-01-07T12:00:00Z',
      milestones: [{ status: 'APPROVED' }, { status: 'APPROVED' }],
    });

    const rushedPerf = computeDeadlinePerformance(rushed);
    const completePerf = computeDeadlinePerformance(complete);

    expect(rushedPerf.deliverablesCompletedRatio).toBe(0);
    expect(rushedPerf.deadlineScore).toBeLessThan(completePerf.deadlineScore);
  });

  it('respects approved deadline extensions, off-days, and single-credit per day updates', () => {
    const p = makeProjectInput({
      status: 'closed',
      deadlineIso: '2026-01-12',
      approvedExtensionDays: 3, // effective deadline 2026-01-15
      completedAt: '2026-01-14T15:00:00Z', // 1 day early!
      offDays: ['2026-01-06'],
      dailyUpdates: [
        { date: '2026-01-05', createdAt: '2026-01-05T11:00:00Z' },
        { date: '2026-01-05', createdAt: '2026-01-05T22:00:00Z' }, // duplicate same day ignored
      ],
    });

    const deadline = computeDeadlinePerformance(p);
    expect(deadline.daysDelta).toBe(1);
    expect(deadline.approvedExtensionDays).toBe(3);

    const updates = computeUpdateConsistency(p, new Date('2026-01-14T15:00:00Z'));
    expect(updates.timelyUpdates).toBe(1);
    expect(updates.missedUpdates).toBeGreaterThan(0);
  });

  it('applies weight multiplier W without double-counting inside P', () => {
    expect(
      classifyProjectWeight({ projectType: 'ecommerce', featureCount: 8, milestoneCount: 6, durationDays: 30 })
    ).toBe('Critical');
    expect(
      classifyProjectWeight({ projectType: 'logo', featureCount: 1, milestoneCount: 1, durationDays: 3 })
    ).toBe('Light');

    const light = makeProjectInput({
      projectWeight: 'Light',
      status: 'closed',
      completedAt: '2026-01-08T12:00:00Z',
    });
    const critical = makeProjectInput({
      projectWeight: 'Critical',
      status: 'closed',
      completedAt: '2026-01-08T12:00:00Z',
    });

    const lightEval = evaluateProjectRating({ oldRating: 1000, project: light });
    const criticalEval = evaluateProjectRating({ oldRating: 1000, project: critical });

    expect(lightEval.breakdown.P).toBe(criticalEval.breakdown.P);
    expect(lightEval.breakdown.W).toBe(0.75);
    expect(criticalEval.breakdown.W).toBe(1.75);
    expect(criticalEval.breakdown.delta).toBeGreaterThan(lightEval.breakdown.delta);
  });
});
