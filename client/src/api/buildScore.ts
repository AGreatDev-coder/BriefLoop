import { addDays, differenceInCalendarDays, eachDayOfInterval, format, getDay, parseISO } from 'date-fns';
import { db } from './db';
import {
  BuildScoreLevel,
  BuildScoreSummary,
  ProjectBundle,
  ProjectWeight,
  RatingCalculationBreakdown,
  ScoreTransactionRecord,
} from './types';

export interface BuildRatingConfig {
  initialRating: number;
  minRating: number;
  K: number;
  eloScale: number;
  deadlineWeight: number;
  updatesWeight: number;
  impactCalibrationWeight: number;
  weightMultipliers: Record<ProjectWeight, number>;
}

export const BUILD_RATING_CONFIG: BuildRatingConfig = {
  initialRating: 1000,
  minRating: 100,
  K: 36,
  eloScale: 400,
  deadlineWeight: 0.5,
  updatesWeight: 0.3,
  impactCalibrationWeight: 0.2,
  weightMultipliers: {
    Light: 0.75,
    Medium: 1.0,
    Heavy: 1.35,
    Critical: 1.75,
  },
};

function uuid(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

export function getBuildScoreLevel(rating: number): BuildScoreLevel {
  if (rating >= 1350) return 'Grandmaster';
  if (rating >= 1200) return 'Master';
  if (rating >= 1050) return 'Proven';
  if (rating >= 900) return 'Rising';
  return 'Needs Recovery';
}

export function clampRating(val: number, config: BuildRatingConfig = BUILD_RATING_CONFIG): number {
  return Math.max(config.minRating, Math.round(val));
}

/**
 * Classifies project weight (Light | Medium | Heavy | Critical) from scope,
 * features/requirements, milestones, and expected duration.
 */
export function classifyProjectWeight(input: {
  projectType?: string;
  featureCount?: number;
  milestoneCount?: number;
  durationDays?: number;
  description?: string;
}): ProjectWeight {
  let points = 0;

  const features = input.featureCount ?? 0;
  if (features >= 8) points += 3;
  else if (features >= 5) points += 2;
  else if (features >= 3) points += 1;

  const milestones = input.milestoneCount ?? 0;
  if (milestones >= 6) points += 3;
  else if (milestones >= 4) points += 2;
  else if (milestones >= 2) points += 1;

  const days = input.durationDays ?? 7;
  if (days >= 28) points += 3;
  else if (days >= 14) points += 2;
  else if (days >= 7) points += 1;

  if (input.projectType === 'ecommerce' || input.projectType === 'app') {
    points += 2;
  } else if (input.projectType === 'website') {
    points += 1;
  }

  const descLen = input.description?.length ?? 0;
  if (descLen >= 300) points += 1;

  if (points >= 9) return 'Critical';
  if (points >= 6) return 'Heavy';
  if (points >= 3) return 'Medium';
  return 'Light';
}

export function resolveProjectWeight(bundle: ProjectBundle): ProjectWeight {
  if (bundle.project.project_weight) return bundle.project.project_weight;
  const start = parseISO(bundle.project.created_at.slice(0, 10));
  const end = parseISO(bundle.project.deadline_iso.slice(0, 10));
  const durationDays = Math.max(1, differenceInCalendarDays(end, start));
  return classifyProjectWeight({
    projectType: bundle.project.project_type,
    featureCount: bundle.requirements.length,
    milestoneCount: bundle.milestones.length,
    durationDays,
    description: bundle.project.raw_message,
  });
}

/**
 * Factor 1 — Deadline Performance (50% weight in execution score).
 * Rewards early delivery only when required milestones are completed;
 * penalizes late delivery or incomplete projects past their deadline.
 */
export function computeDeadlinePerformance(
  bundle: ProjectBundle,
  referenceDate = new Date()
): {
  deadlineScore: number;
  daysDelta: number;
  approvedExtensionDays: number;
  deliverablesCompletedRatio: number;
} {
  const p = bundle.project;
  const approvedExtensionDays = p.approved_extension_days ?? 0;
  const baseDeadline = parseISO(p.deadline_iso.slice(0, 10));
  const effectiveDeadline = addDays(baseDeadline, approvedExtensionDays);

  const totalMilestones = bundle.milestones.length;
  const completedMilestones = bundle.milestones.filter(
    (m) => m.status === 'done' || m.status === 'approved'
  ).length;
  const deliverablesCompletedRatio =
    totalMilestones > 0 ? completedMilestones / totalMilestones : p.status === 'closed' ? 1 : 0;

  const isCompleted = p.status === 'closed' || Boolean(p.completed_at);
  const actualDate = p.completed_at
    ? parseISO(p.completed_at.slice(0, 10))
    : parseISO(format(referenceDate, 'yyyy-MM-dd'));

  // Positive = early, 0 = on deadline, Negative = late
  const daysDelta = differenceInCalendarDays(effectiveDeadline, actualDate);

  let rawScore: number;
  if (!isCompleted) {
    // Incomplete past deadline -> negative performance
    const daysOverdue = Math.max(0, -daysDelta);
    rawScore = daysOverdue === 0 ? 0.55 : Math.max(0, 0.3 - daysOverdue * 0.08);
  } else if (daysDelta >= 3) {
    // Completed significantly before deadline
    rawScore = Math.min(1.0, 0.88 + Math.min(daysDelta - 3, 6) * 0.02);
  } else if (daysDelta > 0) {
    // Completed moderately before deadline (1-2 days)
    rawScore = 0.76 + (daysDelta - 1) * 0.06;
  } else if (daysDelta === 0) {
    // Completed on deadline
    rawScore = 0.65;
  } else {
    // Completed after deadline
    const daysLate = Math.abs(daysDelta);
    rawScore = Math.max(0, 0.45 - daysLate * 0.08);
  }

  // Prevent rewarding rushed/incomplete deliverables
  const gatedScore =
    isCompleted && deliverablesCompletedRatio < 1
      ? rawScore * (0.4 + 0.6 * deliverablesCompletedRatio)
      : rawScore;

  return {
    deadlineScore: Number(Math.max(0, Math.min(1, gatedScore)).toFixed(3)),
    daysDelta,
    approvedExtensionDays,
    deliverablesCompletedRatio: Number(deliverablesCompletedRatio.toFixed(2)),
  };
}

/**
 * Factor 3 — Daily Client Updates (30% weight in execution score).
 * Evaluates each required working day at most once (no double credit for multiple updates same day).
 */
export function computeUpdateConsistency(
  bundle: ProjectBundle,
  referenceDate = new Date()
): {
  updateScore: number;
  requiredUpdateDays: number;
  timelyUpdates: number;
  lateUpdates: number;
  missedUpdates: number;
} {
  const p = bundle.project;
  const workingDays = new Set(p.working_days || [1, 2, 3, 4, 5]);
  const offDays = new Set(p.off_days || []);
  const cutoffHour = p.update_deadline_hour ?? 20;

  const startDate = parseISO(p.created_at.slice(0, 10));
  const endDateRaw = p.completed_at
    ? parseISO(p.completed_at.slice(0, 10))
    : parseISO(format(referenceDate, 'yyyy-MM-dd'));

  // Do not evaluate future dates before start
  if (endDateRaw < startDate) {
    return {
      updateScore: 0.7,
      requiredUpdateDays: 0,
      timelyUpdates: 0,
      lateUpdates: 0,
      missedUpdates: 0,
    };
  }

  // Map each date to earliest update on that date (evaluates each period once)
  const earliestUpdateByDate = new Map<string, string>();
  for (const u of bundle.daily_updates) {
    const existing = earliestUpdateByDate.get(u.date);
    if (!existing || u.created_at.localeCompare(existing) < 0) {
      earliestUpdateByDate.set(u.date, u.created_at);
    }
  }

  const todayStr = format(referenceDate, 'yyyy-MM-dd');
  const days = eachDayOfInterval({ start: startDate, end: endDateRaw });

  let requiredUpdateDays = 0;
  let timelyUpdates = 0;
  let lateUpdates = 0;
  let missedUpdates = 0;
  let totalPoints = 0;

  for (const day of days) {
    const dayStr = format(day, 'yyyy-MM-dd');
    if (!workingDays.has(getDay(day)) || offDays.has(dayStr)) continue;

    // If evaluating today before cutoff and no update yet, don't penalize today prematurely
    const updateCreatedAt = earliestUpdateByDate.get(dayStr);
    if (!updateCreatedAt && dayStr === todayStr && referenceDate.getHours() < cutoffHour && p.status !== 'closed') {
      continue;
    }

    requiredUpdateDays += 1;
    if (!updateCreatedAt) {
      missedUpdates += 1;
      continue;
    }

    const submittedHour = parseISO(updateCreatedAt).getHours();
    if (Number.isNaN(submittedHour) || submittedHour <= cutoffHour) {
      timelyUpdates += 1;
      totalPoints += 1.0;
    } else {
      lateUpdates += 1;
      totalPoints += 0.65;
    }
  }

  if (requiredUpdateDays === 0) {
    return {
      updateScore: 0.7,
      requiredUpdateDays: 0,
      timelyUpdates: 0,
      lateUpdates: 0,
      missedUpdates: 0,
    };
  }

  return {
    updateScore: Number((totalPoints / requiredUpdateDays).toFixed(3)),
    requiredUpdateDays,
    timelyUpdates,
    lateUpdates,
    missedUpdates,
  };
}

/**
 * Core Elo-Inspired Rating Calculation:
 * New Rating = Old Rating + K * W * (P - E)
 */
export function evaluateProjectRating(params: {
  oldRating: number;
  bundle: ProjectBundle;
  referenceDate?: Date;
  config?: BuildRatingConfig;
}): {
  weight: ProjectWeight;
  breakdown: RatingCalculationBreakdown;
} {
  const config = params.config ?? BUILD_RATING_CONFIG;
  const refDate = params.referenceDate ?? new Date();
  const weight = resolveProjectWeight(params.bundle);
  const W = config.weightMultipliers[weight];

  const deadlineStats = computeDeadlinePerformance(params.bundle, refDate);
  const updateStats = computeUpdateConsistency(params.bundle, refDate);

  // Normalized execution performance P in [0, 1] from Deadline (50%) & Updates (30%)
  // Complexity (W) is applied via the multiplier to avoid double-counting.
  const execWeightSum = config.deadlineWeight + config.updatesWeight;
  const P = Number(
    (
      (config.deadlineWeight * deadlineStats.deadlineScore +
        config.updatesWeight * updateStats.updateScore) /
      execWeightSum
    ).toFixed(3)
  );

  // Expected performance baseline E scales with current rating
  const E = Number(
    (1 / (1 + Math.pow(10, (config.initialRating - params.oldRating) / config.eloScale))).toFixed(3)
  );

  const rawDelta = config.K * W * (P - E);
  const delta = Math.round(rawDelta);
  const newRating = clampRating(params.oldRating + delta, config);
  const actualDelta = newRating - params.oldRating;

  const breakdown: RatingCalculationBreakdown = {
    oldRating: params.oldRating,
    newRating,
    delta: actualDelta,
    K: config.K,
    W,
    P,
    E,
    deadlineScore: deadlineStats.deadlineScore,
    updateScore: updateStats.updateScore,
    daysDelta: deadlineStats.daysDelta,
    approvedExtensionDays: deadlineStats.approvedExtensionDays,
    requiredUpdateDays: updateStats.requiredUpdateDays,
    timelyUpdates: updateStats.timelyUpdates,
    lateUpdates: updateStats.lateUpdates,
    missedUpdates: updateStats.missedUpdates,
    deliverablesCompletedRatio: deadlineStats.deliverablesCompletedRatio,
    formula: `${params.oldRating} + ${config.K} × ${W} × (${P} - ${E}) = ${newRating} BR`,
  };

  return { weight, breakdown };
}

export async function getCurrentScore(userId: string): Promise<number> {
  const txs = await db.score_transactions.where('user_id').equals(userId).toArray();
  if (!txs.length) return BUILD_RATING_CONFIG.initialRating;
  txs.sort((a, b) => a.created_at.localeCompare(b.created_at));
  return txs[txs.length - 1].current_score;
}

/**
 * Records a Build Rating transaction idempotently by `event_key`.
 * Prevents duplicate transactions for the same project event.
 */
export async function recordScoreTransaction(params: {
  userId: string;
  projectId: string;
  projectTitle: string;
  eventKey: string;
  delta: number;
  reason: string;
  projectWeight?: ProjectWeight;
  deadlinePerformance?: number;
  updateConsistency?: number;
  calculationBreakdown?: RatingCalculationBreakdown;
  createdAt?: string;
}): Promise<ScoreTransactionRecord | null> {
  const existing = await db.score_transactions
    .where('event_key')
    .equals(params.eventKey)
    .first();
  if (existing) return null;

  const previous_score = await getCurrentScore(params.userId);
  const current_score = clampRating(previous_score + params.delta);

  const tx: ScoreTransactionRecord = {
    id: uuid(),
    user_id: params.userId,
    project_id: params.projectId,
    project_title: params.projectTitle,
    event_key: params.eventKey,
    delta: current_score - previous_score,
    previous_score,
    current_score,
    project_weight: params.projectWeight,
    deadline_performance: params.deadlinePerformance,
    update_consistency: params.updateConsistency,
    calculation_breakdown: params.calculationBreakdown,
    reason: params.reason,
    created_at: params.createdAt || new Date().toISOString(),
  };

  await db.score_transactions.put(tx);
  return tx;
}

/**
 * Applies the Elo-inspired Build Rating transaction when a project is completed.
 * Guaranteed idempotent via `project_rating:${projectId}`.
 */
export async function applyProjectCompletionRating(
  userId: string,
  bundle: ProjectBundle,
  referenceDate = new Date()
): Promise<ScoreTransactionRecord | null> {
  const eventKey = `project_rating:${bundle.project.id}`;
  const existing = await db.score_transactions.where('event_key').equals(eventKey).first();
  if (existing) return null;

  const oldRating = await getCurrentScore(userId);
  const { weight, breakdown } = evaluateProjectRating({
    oldRating,
    bundle,
    referenceDate,
  });

  const timingLabel =
    breakdown.daysDelta > 0
      ? `Delivered ${breakdown.daysDelta}d early`
      : breakdown.daysDelta === 0
        ? 'Delivered on deadline'
        : `Delivered ${Math.abs(breakdown.daysDelta)}d late`;

  return recordScoreTransaction({
    userId,
    projectId: bundle.project.id,
    projectTitle: bundle.project.title,
    eventKey,
    delta: breakdown.delta,
    projectWeight: weight,
    deadlinePerformance: Math.round(breakdown.deadlineScore * 100),
    updateConsistency: Math.round(breakdown.updateScore * 100),
    calculationBreakdown: breakdown,
    reason: `${weight} project completed · ${timingLabel} · ${Math.round(breakdown.updateScore * 100)}% update consistency`,
    createdAt: bundle.project.completed_at || referenceDate.toISOString(),
  });
}

/**
 * Reconciles incomplete projects that have passed their effective deadline
 * (never penalizes paused, cancelled, or closed projects).
 */
export async function reconcileBuildScore(
  userId: string,
  now = new Date()
): Promise<void> {
  const allBundles = await db.bundles.toArray();
  const userBundles = allBundles.filter(
    (b) => !b.project.builder_id || b.project.builder_id === userId
  );

  for (const b of userBundles) {
    const p = b.project;
    if (p.status === 'closed' || p.paused || p.cancelled) continue;

    const baseDeadline = parseISO(p.deadline_iso.slice(0, 10));
    const effectiveDeadline = addDays(baseDeadline, p.approved_extension_days ?? 0);
    const today = parseISO(format(now, 'yyyy-MM-dd'));

    if (today > effectiveDeadline) {
      const eventKey = `project_overdue:${p.id}`;
      const existing = await db.score_transactions.where('event_key').equals(eventKey).first();
      if (existing) continue;

      const oldRating = await getCurrentScore(userId);
      const { weight, breakdown } = evaluateProjectRating({
        oldRating,
        bundle: b,
        referenceDate: now,
      });

      if (breakdown.delta < 0) {
        await recordScoreTransaction({
          userId,
          projectId: p.id,
          projectTitle: p.title,
          eventKey,
          delta: breakdown.delta,
          projectWeight: weight,
          deadlinePerformance: Math.round(breakdown.deadlineScore * 100),
          updateConsistency: Math.round(breakdown.updateScore * 100),
          calculationBreakdown: breakdown,
          reason: `Overdue project (${Math.abs(breakdown.daysDelta)}d past deadline)`,
          createdAt: now.toISOString(),
        });
      }
    }
  }
}

export async function buildScoreSummaryForUser(userId: string): Promise<BuildScoreSummary> {
  await reconcileBuildScore(userId);
  const txs = await db.score_transactions.where('user_id').equals(userId).toArray();
  txs.sort((a, b) => a.created_at.localeCompare(b.created_at));

  const currentRating = txs.length ? txs[txs.length - 1].current_score : BUILD_RATING_CONFIG.initialRating;
  const trend = [
    { label: 'Start', score: BUILD_RATING_CONFIG.initialRating },
    ...txs.slice(-12).map((t) => ({
      label: format(parseISO(t.created_at), 'MMM d'),
      score: t.current_score,
    })),
  ];

  const allBundles = await db.bundles.toArray();
  const userBundles = allBundles.filter(
    (b) => !b.project.builder_id || b.project.builder_id === userId
  );

  const weightDistribution: Record<ProjectWeight, number> = {
    Light: 0,
    Medium: 0,
    Heavy: 0,
    Critical: 0,
  };

  let deadlineSum = 0;
  let updateSum = 0;
  for (const b of userBundles) {
    const w = resolveProjectWeight(b);
    weightDistribution[w] += 1;
    deadlineSum += computeDeadlinePerformance(b).deadlineScore * 100;
    updateSum += computeUpdateConsistency(b).updateScore * 100;
  }

  const count = userBundles.length;

  return {
    score: currentRating,
    level: getBuildScoreLevel(currentRating),
    transactions: [...txs].reverse(),
    trend,
    averageDeadlinePerformance: count ? Math.round(deadlineSum / count) : 100,
    averageUpdateConsistency: count ? Math.round(updateSum / count) : 100,
    weightDistribution,
  };
}

/**
 * Helper to compute milestone-based completion percentage (0-100) for a project bundle.
 */
export function computeBundleProgressPercent(bundle: ProjectBundle): number {
  if (bundle.project.status === 'closed') return 100;
  if (!bundle.milestones.length) return 0;
  const doneCount = bundle.milestones.filter(
    (m) => m.status === 'done' || m.status === 'approved'
  ).length;
  return Math.round((doneCount / bundle.milestones.length) * 100);
}
