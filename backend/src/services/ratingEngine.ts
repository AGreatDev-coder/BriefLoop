import { addDays, differenceInCalendarDays, eachDayOfInterval, format, getDay, parseISO } from 'date-fns';
import { NotificationType, Prisma, ProjectWeight } from '@prisma/client';
import { prisma } from '../config/database.js';
import { logger } from '../config/logger.js';
import { createNotification } from './notificationService.js';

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

/**
 * Exact Build Rating Configuration preserved from client/src/api/buildScore.ts.
 * Formula: New Rating = Old Rating + K * W * (P - E)
 * Where:
 *   - P = (deadlineWeight * deadlineScore + updatesWeight * updateScore) / (deadlineWeight + updatesWeight)
 *     (normalized execution performance in [0, 1]; complexity is NOT double-counted inside P)
 *   - E = 1 / (1 + 10 ^ ((initialRating - oldRating) / eloScale))
 *   - W = weightMultipliers[weight] (Light: 0.75, Medium: 1.0, Heavy: 1.35, Critical: 1.75)
 */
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

export type BuildScoreLevel =
  | 'Grandmaster'
  | 'Master'
  | 'Proven'
  | 'Rising'
  | 'Needs Recovery';

export interface RatingCalculationBreakdown {
  oldRating: number;
  newRating: number;
  delta: number;
  K: number;
  W: number;
  P: number;
  E: number;
  deadlineScore: number;
  updateScore: number;
  daysDelta: number;
  approvedExtensionDays: number;
  requiredUpdateDays: number;
  timelyUpdates: number;
  lateUpdates: number;
  missedUpdates: number;
  deliverablesCompletedRatio: number;
  formula: string;
}

export interface EvaluableProjectInput {
  id: string;
  title: string;
  builderId: string;
  projectType: string;
  status: 'draft' | 'active' | 'closed';
  rawMessage: string;
  deadlineIso: string;
  approvedExtensionDays: number;
  projectWeight: ProjectWeight | null;
  workingDays: number[];
  offDays: string[];
  updateDeadlineHour: number;
  paused: boolean;
  cancelled: boolean;
  createdAt: Date | string;
  completedAt: Date | string | null;
  requirementsCount: number;
  milestones: Array<{ status: string }>;
  dailyUpdates: Array<{ date: string; createdAt: Date | string }>;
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

function toIsoString(val: Date | string): string {
  return val instanceof Date ? val.toISOString() : val;
}

export function resolveProjectWeight(project: EvaluableProjectInput): ProjectWeight {
  if (project.projectWeight) return project.projectWeight;
  const start = parseISO(toIsoString(project.createdAt).slice(0, 10));
  const end = parseISO(project.deadlineIso.slice(0, 10));
  const durationDays = Math.max(1, differenceInCalendarDays(end, start));
  return classifyProjectWeight({
    projectType: project.projectType,
    featureCount: project.requirementsCount,
    milestoneCount: project.milestones.length,
    durationDays,
    description: project.rawMessage,
  });
}

export function computeDeadlinePerformance(
  project: EvaluableProjectInput,
  referenceDate = new Date()
): {
  deadlineScore: number;
  daysDelta: number;
  approvedExtensionDays: number;
  deliverablesCompletedRatio: number;
} {
  const approvedExtensionDays = project.approvedExtensionDays ?? 0;
  const baseDeadline = parseISO(project.deadlineIso.slice(0, 10));
  const effectiveDeadline = addDays(baseDeadline, approvedExtensionDays);

  const totalMilestones = project.milestones.length;
  const completedMilestones = project.milestones.filter(
    (m) => m.status === 'DONE' || m.status === 'APPROVED' || m.status === 'done' || m.status === 'approved'
  ).length;
  const deliverablesCompletedRatio =
    totalMilestones > 0 ? completedMilestones / totalMilestones : project.status === 'closed' ? 1 : 0;

  const isCompleted = project.status === 'closed' || Boolean(project.completedAt);
  const actualDate = project.completedAt
    ? parseISO(toIsoString(project.completedAt).slice(0, 10))
    : parseISO(format(referenceDate, 'yyyy-MM-dd'));

  const daysDelta = differenceInCalendarDays(effectiveDeadline, actualDate);

  let rawScore: number;
  if (!isCompleted) {
    const daysOverdue = Math.max(0, -daysDelta);
    rawScore = daysOverdue === 0 ? 0.55 : Math.max(0, 0.3 - daysOverdue * 0.08);
  } else if (daysDelta >= 3) {
    rawScore = Math.min(1.0, 0.88 + Math.min(daysDelta - 3, 6) * 0.02);
  } else if (daysDelta > 0) {
    rawScore = 0.76 + (daysDelta - 1) * 0.06;
  } else if (daysDelta === 0) {
    rawScore = 0.65;
  } else {
    const daysLate = Math.abs(daysDelta);
    rawScore = Math.max(0, 0.45 - daysLate * 0.08);
  }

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

export function computeUpdateConsistency(
  project: EvaluableProjectInput,
  referenceDate = new Date()
): {
  updateScore: number;
  requiredUpdateDays: number;
  timelyUpdates: number;
  lateUpdates: number;
  missedUpdates: number;
} {
  const workingDays = new Set(project.workingDays?.length ? project.workingDays : [1, 2, 3, 4, 5]);
  const offDays = new Set(project.offDays || []);
  const cutoffHour = project.updateDeadlineHour ?? 20;

  const startDate = parseISO(toIsoString(project.createdAt).slice(0, 10));
  const endDateRaw = project.completedAt
    ? parseISO(toIsoString(project.completedAt).slice(0, 10))
    : parseISO(format(referenceDate, 'yyyy-MM-dd'));

  if (endDateRaw < startDate) {
    return {
      updateScore: 0.7,
      requiredUpdateDays: 0,
      timelyUpdates: 0,
      lateUpdates: 0,
      missedUpdates: 0,
    };
  }

  const earliestUpdateByDate = new Map<string, string>();
  for (const u of project.dailyUpdates) {
    const cIso = toIsoString(u.createdAt);
    const existing = earliestUpdateByDate.get(u.date);
    if (!existing || cIso.localeCompare(existing) < 0) {
      earliestUpdateByDate.set(u.date, cIso);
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

    const updateCreatedAt = earliestUpdateByDate.get(dayStr);
    if (
      !updateCreatedAt &&
      dayStr === todayStr &&
      referenceDate.getHours() < cutoffHour &&
      project.status !== 'closed'
    ) {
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

export function evaluateProjectRating(params: {
  oldRating: number;
  project: EvaluableProjectInput;
  referenceDate?: Date;
  config?: BuildRatingConfig;
}): {
  weight: ProjectWeight;
  breakdown: RatingCalculationBreakdown;
} {
  const config = params.config ?? BUILD_RATING_CONFIG;
  const refDate = params.referenceDate ?? new Date();
  const weight = resolveProjectWeight(params.project);
  const W = config.weightMultipliers[weight];

  const deadlineStats = computeDeadlinePerformance(params.project, refDate);
  const updateStats = computeUpdateConsistency(params.project, refDate);

  const execWeightSum = config.deadlineWeight + config.updatesWeight;
  const P = Number(
    (
      (config.deadlineWeight * deadlineStats.deadlineScore +
        config.updatesWeight * updateStats.updateScore) /
      execWeightSum
    ).toFixed(3)
  );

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

async function lockUserAndGetLatestRating(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<number> {
  // Serialize concurrent rating updates for this builder using PostgreSQL row lock on users
  await tx.$queryRaw`SELECT id FROM users WHERE id = ${userId} FOR UPDATE`;

  const latest = await tx.buildRatingTransaction.findFirst({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
    select: { currentRating: true },
  });

  return latest ? latest.currentRating : BUILD_RATING_CONFIG.initialRating;
}

export async function syncBuilderProfileMetricsTx(
  tx: Prisma.TransactionClient,
  userId: string
): Promise<void> {
  const [projects, latestTx] = await Promise.all([
    tx.project.findMany({
      where: { builderId: userId },
      include: {
        requirements: { select: { id: true } },
        milestones: { select: { status: true } },
        dailyUpdates: { select: { date: true, createdAt: true } },
      },
    }),
    tx.buildRatingTransaction.findFirst({
      where: { userId },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      select: { currentRating: true },
    }),
  ]);

  const currentRating = latestTx ? latestTx.currentRating : BUILD_RATING_CONFIG.initialRating;
  const closedCount = projects.filter((p) => p.status === 'closed').length;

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
  const onTimeRate = count ? Math.round(deadlineSum / count) : 100;
  const updateConsistency = count ? Math.round(updateSum / count) : 100;

  await tx.builderProfile.updateMany({
    where: { userId },
    data: {
      buildRating: currentRating,
      completedProjects: closedCount,
      onTimeRate,
      updateConsistency,
      weightExperience,
    },
  });
}

export async function applyProjectCompletionRatingTx(
  tx: Prisma.TransactionClient,
  projectId: string,
  referenceDate = new Date()
) {
  const project = await tx.project.findUnique({
    where: { id: projectId },
    include: {
      requirements: { select: { id: true } },
      milestones: { select: { status: true } },
      dailyUpdates: { select: { date: true, createdAt: true } },
    },
  });
  if (!project) return null;

  const eventKey = `project_rating:${project.id}`;
  const existing = await tx.buildRatingTransaction.findUnique({
    where: { eventKey },
  });
  if (existing) return null;

  const oldRating = await lockUserAndGetLatestRating(tx, project.builderId);

  const evalInput: EvaluableProjectInput = {
    id: project.id,
    title: project.title,
    builderId: project.builderId,
    projectType: project.projectType,
    status: project.status,
    rawMessage: project.rawMessage,
    deadlineIso: project.deadlineIso,
    approvedExtensionDays: project.approvedExtensionDays,
    projectWeight: project.projectWeight,
    workingDays: project.workingDays,
    offDays: project.offDays,
    updateDeadlineHour: project.updateDeadlineHour,
    paused: project.paused,
    cancelled: project.cancelled,
    createdAt: project.createdAt,
    completedAt: project.completedAt,
    requirementsCount: project.requirements.length,
    milestones: project.milestones,
    dailyUpdates: project.dailyUpdates,
  };

  const { weight, breakdown } = evaluateProjectRating({
    oldRating,
    project: evalInput,
    referenceDate,
  });

  const timingLabel =
    breakdown.daysDelta > 0
      ? `Delivered ${breakdown.daysDelta}d early`
      : breakdown.daysDelta === 0
        ? 'Delivered on deadline'
        : `Delivered ${Math.abs(breakdown.daysDelta)}d late`;

  const created = await tx.buildRatingTransaction.create({
    data: {
      userId: project.builderId,
      projectId: project.id,
      projectTitle: project.title,
      eventKey,
      previousRating: oldRating,
      currentRating: breakdown.newRating,
      ratingDelta: breakdown.delta,
      projectWeight: weight,
      deadlinePerformance: Math.round(breakdown.deadlineScore * 100),
      updateConsistency: Math.round(breakdown.updateScore * 100),
      calculationBreakdown: breakdown as unknown as Prisma.InputJsonValue,
      reason: `${weight} project completed · ${timingLabel} · ${Math.round(breakdown.updateScore * 100)}% update consistency`,
      createdAt: project.completedAt || referenceDate,
    },
  });

  await syncBuilderProfileMetricsTx(tx, project.builderId);

  await createNotification(
    {
      recipientId: project.builderId,
      type: NotificationType.RATING_CHANGED,
      title: `Build Rating updated (${breakdown.delta >= 0 ? '+' : ''}${breakdown.delta} BR)`,
      message: `${project.title}: ${oldRating} → ${breakdown.newRating} BR.`,
      relatedEntityType: 'project',
      relatedEntityId: project.id,
    },
    tx
  );

  return created;
}

export async function reconcileOverdueProjectsForBuilder(
  builderId: string,
  now = new Date()
): Promise<number> {
  const projects = await prisma.project.findMany({
    where: {
      builderId,
      status: { not: 'closed' },
      paused: false,
      cancelled: false,
    },
    include: {
      requirements: { select: { id: true } },
      milestones: { select: { status: true } },
      dailyUpdates: { select: { date: true, createdAt: true } },
    },
  });

  let applied = 0;
  const today = parseISO(format(now, 'yyyy-MM-dd'));

  for (const p of projects) {
    const baseDeadline = parseISO(p.deadlineIso.slice(0, 10));
    const effectiveDeadline = addDays(baseDeadline, p.approvedExtensionDays ?? 0);

    if (today > effectiveDeadline) {
      const eventKey = `project_overdue:${p.id}`;
      const result = await prisma.$transaction(async (tx) => {
        const existing = await tx.buildRatingTransaction.findUnique({ where: { eventKey } });
        if (existing) return null;

        const oldRating = await lockUserAndGetLatestRating(tx, builderId);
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

        const { weight, breakdown } = evaluateProjectRating({
          oldRating,
          project: evalInput,
          referenceDate: now,
        });

        if (breakdown.delta >= 0) return null;

        const created = await tx.buildRatingTransaction.create({
          data: {
            userId: builderId,
            projectId: p.id,
            projectTitle: p.title,
            eventKey,
            previousRating: oldRating,
            currentRating: breakdown.newRating,
            ratingDelta: breakdown.delta,
            projectWeight: weight,
            deadlinePerformance: Math.round(breakdown.deadlineScore * 100),
            updateConsistency: Math.round(breakdown.updateScore * 100),
            calculationBreakdown: breakdown as unknown as Prisma.InputJsonValue,
            reason: `Overdue project (${Math.abs(breakdown.daysDelta)}d past deadline)`,
            createdAt: now,
          },
        });

        await syncBuilderProfileMetricsTx(tx, builderId);
        await createNotification(
          {
            recipientId: builderId,
            type: NotificationType.RATING_CHANGED,
            title: `Overdue penalty (${breakdown.delta} BR)`,
            message: `${p.title} is ${Math.abs(breakdown.daysDelta)}d past effective deadline.`,
            relatedEntityType: 'project',
            relatedEntityId: p.id,
          },
          tx
        );

        return created;
      });

      if (result) applied += 1;
    }
  }

  return applied;
}

export async function reconcileAllOverdueProjects(now = new Date()): Promise<number> {
  const activeOverdueCandidates = await prisma.project.findMany({
    where: {
      status: { not: 'closed' },
      paused: false,
      cancelled: false,
      deadline: { lt: now },
    },
    select: { builderId: true },
    distinct: ['builderId'],
  });

  let total = 0;
  for (const row of activeOverdueCandidates) {
    try {
      total += await reconcileOverdueProjectsForBuilder(row.builderId, now);
    } catch (err) {
      logger.error({ err, builderId: row.builderId }, 'Failed to reconcile overdue project ratings');
    }
  }
  return total;
}

export function mapTransactionRecord(t: {
  id: string;
  userId: string;
  projectId: string;
  projectTitle: string;
  eventKey: string;
  ratingDelta: number;
  previousRating: number;
  currentRating: number;
  projectWeight: ProjectWeight;
  deadlinePerformance: number;
  updateConsistency: number;
  calculationBreakdown: unknown;
  reason: string;
  createdAt: Date;
}) {
  return {
    id: t.id,
    user_id: t.userId,
    project_id: t.projectId,
    project_title: t.projectTitle,
    event_key: t.eventKey,
    delta: t.ratingDelta,
    previous_score: t.previousRating,
    current_score: t.currentRating,
    project_weight: t.projectWeight,
    deadline_performance: t.deadlinePerformance,
    update_consistency: t.updateConsistency,
    calculation_breakdown: t.calculationBreakdown as RatingCalculationBreakdown,
    reason: t.reason,
    created_at: t.createdAt.toISOString(),
  };
}

export async function getBuildScoreSummaryForBuilder(userId: string) {
  await reconcileOverdueProjectsForBuilder(userId);

  const [txs, projects] = await Promise.all([
    prisma.buildRatingTransaction.findMany({
      where: { userId },
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    }),
    prisma.project.findMany({
      where: { builderId: userId },
      include: {
        requirements: { select: { id: true } },
        milestones: { select: { status: true } },
        dailyUpdates: { select: { date: true, createdAt: true } },
      },
    }),
  ]);

  const currentRating = txs.length
    ? txs[txs.length - 1].currentRating
    : BUILD_RATING_CONFIG.initialRating;

  const trend = [
    { label: 'Start', score: BUILD_RATING_CONFIG.initialRating },
    ...txs.slice(-12).map((t) => ({
      label: format(t.createdAt, 'MMM d'),
      score: t.currentRating,
    })),
  ];

  const weightDistribution: Record<ProjectWeight, number> = {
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
    weightDistribution[w] += 1;
    deadlineSum += computeDeadlinePerformance(evalInput).deadlineScore * 100;
    updateSum += computeUpdateConsistency(evalInput).updateScore * 100;
  }

  const count = projects.length;

  return {
    score: currentRating,
    level: getBuildScoreLevel(currentRating),
    transactions: [...txs].reverse().map(mapTransactionRecord),
    trend,
    averageDeadlinePerformance: count ? Math.round(deadlineSum / count) : 100,
    averageUpdateConsistency: count ? Math.round(updateSum / count) : 100,
    weightDistribution,
  };
}
