import { ChecklistItemDef, PriorityLevel, ProjectType, RedFlag } from './types';
import { normalizeForMatch } from './normalizer';

interface TypeRule {
  type: ProjectType;
  keywords: Array<{ pattern: RegExp; weight: number }>;
}

const TYPE_RULES: TypeRule[] = [
  {
    type: 'ecommerce',
    keywords: [
      { pattern: /\b(store|shop|ecommerce|e-commerce|catalog|cart|checkout|sku|kurti|kurtis|saree|clothing|kapde|dukaan)\b/i, weight: 3 },
      { pattern: /\b(whatsapp order|product|products|buy|sell|price)\b/i, weight: 2 },
      { pattern: /(दुकान|कपड़े|शॉप|प्रोडक्ट|ऑर्डर)/, weight: 3 },
    ],
  },
  {
    type: 'website',
    keywords: [
      { pattern: /\b(website|site|landing page|landing|portfolio|cafe|restaurant|menu|waitlist|pages?)\b/i, weight: 3 },
      { pattern: /(वेबसाइट|साइट|मेनू|पेज)/, weight: 3 },
    ],
  },
  {
    type: 'app',
    keywords: [
      { pattern: /\b(app|mobile app|ios|android|booking app|saas|dashboard|admin panel|login)\b/i, weight: 3 },
      { pattern: /(ऐप|मोबाइल ऐप|डैशबोर्ड)/, weight: 3 },
    ],
  },
  {
    type: 'logo',
    keywords: [
      { pattern: /\b(logo|brand identity|branding|wordmark|monogram|visiting card|packaging)\b/i, weight: 4 },
      { pattern: /(लोगो|ब्रांडिंग)/, weight: 4 },
    ],
  },
  {
    type: 'video',
    keywords: [
      { pattern: /\b(video|video edit|reel|reels|shorts|youtube|motion|teaser|trailer|footage)\b/i, weight: 4 },
      { pattern: /(वीडियो|रील|एडिट)/, weight: 4 },
    ],
  },
];

export function detectProjectType(rawText: string): {
  type: ProjectType;
  confidence: number;
  needsConfirmation: boolean;
} {
  const scores: Record<ProjectType, number> = {
    website: 0,
    ecommerce: 0,
    app: 0,
    logo: 0,
    video: 0,
    custom: 0,
  };

  for (const rule of TYPE_RULES) {
    for (const kw of rule.keywords) {
      if (kw.pattern.test(rawText)) {
        scores[rule.type] += kw.weight;
      }
    }
  }

  let bestType: ProjectType = 'custom';
  let bestScore = 0;
  let totalScore = 0;

  (Object.keys(scores) as ProjectType[]).forEach((t) => {
    totalScore += scores[t];
    if (scores[t] > bestScore) {
      bestScore = scores[t];
      bestType = t;
    }
  });

  if (bestScore === 0) {
    return { type: 'custom', confidence: 0.25, needsConfirmation: true };
  }

  const confidence = Math.min(0.98, bestScore / Math.max(bestScore + 2, totalScore));
  return {
    type: bestType,
    confidence: Number(confidence.toFixed(2)),
    needsConfirmation: confidence < 0.48,
  };
}

/**
 * Extracts a verbatim sentence/clause span from the original text around a regex match.
 */
export function extractQuoteSpan(
  rawText: string,
  patterns: RegExp[]
): { quote: string; span: [number, number] } | null {
  for (const regex of patterns) {
    const match = rawText.match(regex);
    if (match && typeof match.index === 'number') {
      const idx = match.index;
      const before = rawText.slice(0, idx);
      const lastBreak = Math.max(
        before.lastIndexOf('.'),
        before.lastIndexOf('!'),
        before.lastIndexOf('?'),
        before.lastIndexOf('\n'),
        before.lastIndexOf('।')
      );
      const start = lastBreak === -1 ? 0 : lastBreak + 1;

      const afterSlice = rawText.slice(idx + match[0].length);
      const nextOffsets = [
        afterSlice.indexOf('.'),
        afterSlice.indexOf('!'),
        afterSlice.indexOf('?'),
        afterSlice.indexOf('\n'),
        afterSlice.indexOf('।'),
      ].filter((n) => n !== -1);
      const relEnd = nextOffsets.length ? Math.min(...nextOffsets) + 1 : afterSlice.length;
      const end = idx + match[0].length + relEnd;

      const rawSlice = rawText.slice(start, end);
      const trimmed = rawSlice.trim();
      const leadTrim = rawSlice.indexOf(trimmed);
      const adjStart = start + Math.max(0, leadTrim);
      const adjEnd = adjStart + trimmed.length;

      if (trimmed.length > 0) {
        return { quote: trimmed, span: [adjStart, adjEnd] };
      }
    }
  }
  return null;
}

/**
 * Checks whether a deadline or budget hit is concrete (`confirmed`) vs vague/soft (`assumed`).
 */
export function isVagueOnlyForChecklistKey(key: string, quote: string): boolean {
  const norm = normalizeForMatch(quote);
  if (key === 'deadline') {
    const hasExactDate =
      /\b(jan|feb|mar|apr|may|jun|june|jul|july|aug|sep|oct|nov|dec)\s*\d{1,2}\b/i.test(norm) ||
      /\b\d{1,2}[/-]\d{1,2}\b/.test(norm) ||
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday|somwar|shukrawar)\b/i.test(norm);
    return !hasExactDate;
  }
  if (key === 'budget') {
    if (/baad mein|discuss|later|tight|देखते|बाद में/.test(norm)) return true;
    const hasNumber = /\d/.test(norm);
    return !hasNumber;
  }
  if (key === 'revisions') {
    if (/unlimited/.test(norm)) return true;
  }
  return false;
}

const RED_FLAG_DICTIONARY: Array<{ pattern: RegExp; word: string; reason: string }> = [
  { pattern: /\bmodern\b/i, word: 'modern', reason: 'Subjective aesthetic — ask for 2–3 reference links.' },
  { pattern: /\bsimple(\s+sa)?\b/i, word: 'simple', reason: 'Hides unstated expectations around flows & states.' },
  { pattern: /\bquick(ly)?\b/i, word: 'quick', reason: 'Unbounded speed expectation without a calendar date.' },
  { pattern: /\basap\b/i, word: 'ASAP', reason: 'Creates deadline friction — lock an exact date.' },
  { pattern: /\bunlimited revisions?\b/i, word: 'unlimited revisions', reason: 'High burnout risk — cap at 2 structured rounds.' },
  { pattern: /\blike that site\b/i, word: 'like that site', reason: 'Missing URL reference — attach the exact link.' },
  { pattern: /\bjaldi\b|जल्दी/i, word: 'jaldi', reason: 'Urgency without a hard launch date causes crunch.' },
  { pattern: /\bbadhiya\b|बढ़िया/i, word: 'badhiya', reason: 'Subjective quality bar — define concrete examples.' },
  { pattern: /\bsleek\b/i, word: 'sleek', reason: 'Needs visual references before design starts.' },
  { pattern: /\bbaad mein\b|बाद में/i, word: 'baad mein', reason: 'Deferred scope or budget often triggers payment disputes.' },
  { pattern: /\baround\b/i, word: 'around', reason: 'Soft budget range — lock fixed milestone pricing.' },
];

export function detectRedFlags(rawText: string): RedFlag[] {
  const found: RedFlag[] = [];
  for (const item of RED_FLAG_DICTIONARY) {
    const m = rawText.match(item.pattern);
    if (m) {
      found.push({ word: m[0], reason: item.reason });
    }
  }
  return found;
}

export function priorityWeight(priority: PriorityLevel): number {
  if (priority === 'critical') return 3;
  if (priority === 'important') return 2;
  return 1;
}

export function rankByPriority<T extends { priority: PriorityLevel }>(items: T[]): T[] {
  return [...items].sort((a, b) => priorityWeight(b.priority) - priorityWeight(a.priority));
}

export function matchChecklistItemInMessage(
  messageText: string,
  checklist: ChecklistItemDef[]
): ChecklistItemDef | null {
  for (const item of checklist) {
    for (const pat of item.patterns) {
      if (pat.test(messageText)) {
        return item;
      }
    }
  }
  return null;
}
