import { FeedbackClassification, HealthReport } from './types';
import { normalizeForMatch } from './normalizer';

const CHANGE_ACTION_WORDS = [
  'add',
  'also',
  'new page',
  'new feature',
  'ek aur',
  'bhi chahiye',
  'extra',
  'coupon',
  'payment gateway',
  'razorpay',
  'dark mode',
  'blog',
  'animation',
  'और जोड़',
  'नया पेज',
];

const STOP_WORDS = new Set([
  'the',
  'and',
  'for',
  'with',
  'that',
  'this',
  'can',
  'you',
  'please',
  'make',
  'hai',
  'kar',
  'ke',
  'ko',
  'mein',
  'ka',
  'ki',
  'se',
  'ek',
]);

function extractKeywords(text: string): string[] {
  return normalizeForMatch(text)
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
}

/**
 * Classifies client feedback against frozen requirements and milestones.
 */
export function classifyFeedback(
  feedbackText: string,
  frozenRequirements: Array<{ title: string; text: string }>,
  milestones: Array<{ id: string; title: string }>
): FeedbackClassification {
  const norm = normalizeForMatch(feedbackText);
  const feedbackWords = new Set(extractKeywords(feedbackText));

  let bestOverlap = 0;
  let matchedMilestoneId: string | undefined;

  for (const m of milestones) {
    const mWords = extractKeywords(m.title);
    const hits = mWords.filter((w) => feedbackWords.has(w)).length;
    const ratio = mWords.length > 0 ? hits / mWords.length : 0;
    if (ratio > bestOverlap) {
      bestOverlap = ratio;
      matchedMilestoneId = m.id;
    }
  }

  for (const req of frozenRequirements) {
    const rWords = extractKeywords(`${req.title} ${req.text}`);
    const hits = rWords.filter((w) => feedbackWords.has(w)).length;
    const ratio = rWords.length > 0 ? hits / Math.max(2, Math.min(rWords.length, 5)) : 0;
    if (ratio > bestOverlap) {
      bestOverlap = ratio;
    }
  }

  const hasChangeAction = CHANGE_ACTION_WORDS.some((w) => norm.includes(w));

  if (bestOverlap >= 0.35 && !hasChangeAction) {
    return {
      kind: 'tweak',
      confidence: Number(Math.min(0.95, 0.6 + bestOverlap * 0.35).toFixed(2)),
      reason: 'High keyword overlap with existing frozen scope; no new feature request detected.',
      matchedMilestoneId,
    };
  }

  if (bestOverlap < 0.25 && hasChangeAction) {
    return {
      kind: 'change_request',
      confidence: 0.86,
      reason: 'Low overlap with frozen brief plus additive action words ("add", "also", "ek aur", etc.).',
    };
  }

  return {
    kind: 'needs_decision',
    confidence: 0.52,
    reason: hasChangeAction
      ? 'Mentions an existing area but asks for an addition — builder should confirm if in-scope.'
      : 'Ambiguous overlap with frozen brief — needs builder decision.',
    matchedMilestoneId,
  };
}

/**
 * On-track / At-risk rule:
 * At-risk if remaining_work / days_left > 1.3 * average completed-per-day rate, or missed_updates >= 2.
 */
export function computeProjectHealth(params: {
  milestones: Array<{ status: string }>;
  startDateIso: string;
  deadlineIso: string;
  missedUpdates: number;
  nowIso?: string;
}): HealthReport {
  const { milestones, startDateIso, deadlineIso, missedUpdates, nowIso } = params;
  const total = milestones.length || 1;
  const completed = milestones.filter((m) => m.status === 'done' || m.status === 'approved').length;
  const remainingWork = Math.max(0, total - completed);

  const now = nowIso ? new Date(nowIso).getTime() : Date.now();
  const start = new Date(startDateIso).getTime();
  const deadline = new Date(deadlineIso).getTime();

  const msPerDay = 1000 * 60 * 60 * 24;
  const daysElapsed = Math.max(1, Math.ceil((now - start) / msPerDay));
  const daysLeft = Math.max(1, Math.ceil((deadline - now) / msPerDay));

  if (missedUpdates >= 2) {
    return {
      status: 'at_risk',
      reason: `${missedUpdates} missed daily updates logged — cadence is slipping.`,
      remainingWork,
      daysLeft,
      missedUpdates,
    };
  }

  if (remainingWork === 0) {
    return {
      status: 'on_track',
      reason: 'All milestones completed or approved.',
      remainingWork: 0,
      daysLeft,
      missedUpdates,
    };
  }

  const avgRate = completed > 0 ? completed / daysElapsed : 0.25;
  const requiredRate = remainingWork / daysLeft;

  if (requiredRate > avgRate * 1.3) {
    return {
      status: 'at_risk',
      reason: `Remaining pace (${requiredRate.toFixed(2)}/day) exceeds 1.3× current pace (${avgRate.toFixed(2)}/day).`,
      remainingWork,
      daysLeft,
      missedUpdates,
    };
  }

  return {
    status: 'on_track',
    reason: `Pace is healthy: ${remainingWork} milestone(s) left across ${daysLeft} day(s).`,
    remainingWork,
    daysLeft,
    missedUpdates,
  };
}
