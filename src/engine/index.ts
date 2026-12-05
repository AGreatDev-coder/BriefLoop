import { CHECKLISTS, PROJECT_TYPE_LABELS } from './checklists';
import {
  detectRedFlags,
  detectProjectType,
  extractQuoteSpan,
  isVagueOnlyForChecklistKey,
  priorityWeight,
  rankByPriority,
} from './extractors';
import { detectLanguageMix, validateEvidenceQuote } from './normalizer';
import {
  ExtractedRequirement,
  ExtractionResult,
  OpenItem,
  ProjectType,
  ScoreBreakdown,
} from './types';

export * from './types';
export * from './checklists';
export * from './normalizer';
export * from './extractors';
export * from './classifier';

export function computeClarityScore(requirements: ExtractedRequirement[]): {
  clarityScore: number;
  scoreBreakdown: ScoreBreakdown;
} {
  let criticalTotal = 0;
  let criticalCovered = 0;
  let importantTotal = 0;
  let importantCovered = 0;
  let niceTotal = 0;
  let niceCovered = 0;

  let totalWeight = 0;
  let earnedWeight = 0;

  for (const r of requirements) {
    const w = priorityWeight(r.priority);
    totalWeight += w;

    if (r.priority === 'critical') criticalTotal += 1;
    else if (r.priority === 'important') importantTotal += 1;
    else niceTotal += 1;

    if (r.tag === 'confirmed') {
      earnedWeight += w;
      if (r.priority === 'critical') criticalCovered += 1;
      else if (r.priority === 'important') importantCovered += 1;
      else niceCovered += 1;
    } else if (r.tag === 'assumed') {
      earnedWeight += w * 0.5;
      if (r.priority === 'critical') criticalCovered += 0.5;
      else if (r.priority === 'important') importantCovered += 0.5;
      else niceCovered += 0.5;
    }
  }

  const clarityScore = totalWeight > 0 ? Math.round((100 * earnedWeight) / totalWeight) : 0;

  return {
    clarityScore,
    scoreBreakdown: {
      criticalTotal,
      criticalCovered,
      importantTotal,
      importantCovered,
      niceTotal,
      niceCovered,
      totalWeight,
      earnedWeight,
    },
  };
}

export function buildDefinitionOfDone(requirements: ExtractedRequirement[]): string[] {
  const confirmed = requirements.filter((r) => r.tag === 'confirmed');
  const dod = confirmed.map((r) => `Verified "${r.title}" against client quote.`);
  dod.push('Mobile & desktop viewport check passed with zero layout breaks.');
  dod.push('All critical milestones approved by client via shareable link.');
  return dod;
}

export function analyzeBrief(
  rawText: string,
  overrideType?: ProjectType
): ExtractionResult {
  const original = (rawText || '').trim();
  const languageMix = detectLanguageMix(original);
  const detected = detectProjectType(original);
  const projectType = overrideType || detected.type;
  const checklist = CHECKLISTS[projectType] || CHECKLISTS.custom;

  const requirements: ExtractedRequirement[] = [];
  const openItems: OpenItem[] = [];

  for (const item of checklist) {
    const spanHit = extractQuoteSpan(original, item.patterns);
    const question = item.questions[languageMix] || item.questions.en;

    if (spanHit && validateEvidenceQuote(original, spanHit.quote)) {
      const vague = isVagueOnlyForChecklistKey(item.key, spanHit.quote);
      const tag = vague ? 'assumed' : 'confirmed';

      requirements.push({
        id: `req-${item.key}`,
        checklist_key: item.key,
        category: item.category,
        title: item.label,
        text: vague ? `${item.label} (needs precision)` : item.label,
        tag,
        priority: item.priority,
        evidence_quote: tag === 'confirmed' ? spanHit.quote : spanHit.quote,
        quote_span: spanHit.span,
        source: 'engine',
      });

      if (tag === 'assumed') {
        openItems.push({
          id: `oi-${item.key}`,
          checklist_key: item.key,
          title: item.label,
          priority: item.priority,
          question,
          resolved: false,
        });
      }
    } else {
      requirements.push({
        id: `req-${item.key}`,
        checklist_key: item.key,
        category: item.category,
        title: item.label,
        text: `${item.label} not specified in client message.`,
        tag: 'missing',
        priority: item.priority,
        evidence_quote: null,
        quote_span: null,
        source: 'engine',
      });

      openItems.push({
        id: `oi-${item.key}`,
        checklist_key: item.key,
        title: item.label,
        priority: item.priority,
        question,
        resolved: false,
      });
    }
  }

  const rankedReqs = rankByPriority(requirements);
  const rankedOpen = rankByPriority(openItems);
  const { clarityScore, scoreBreakdown } = computeClarityScore(rankedReqs);
  const redFlags = detectRedFlags(original);
  const definitionOfDone = buildDefinitionOfDone(rankedReqs);

  return {
    projectType,
    typeLabel: PROJECT_TYPE_LABELS[projectType],
    typeConfidence: overrideType ? 1 : detected.confidence,
    needsTypeConfirmation: overrideType ? false : detected.needsConfirmation,
    languageMix,
    clarityScore,
    scoreBreakdown,
    redFlags,
    requirements: rankedReqs,
    openItems: rankedOpen,
    definitionOfDone,
  };
}
