export type ProjectType = 'website' | 'ecommerce' | 'app' | 'logo' | 'video' | 'custom';

export type PriorityLevel = 'critical' | 'important' | 'nice';

export type RequirementTag = 'confirmed' | 'assumed' | 'missing';

export type LanguageMix = 'en' | 'hi' | 'hinglish';

export interface ChecklistItemDef {
  key: string;
  label: string;
  category: string;
  priority: PriorityLevel;
  patterns: RegExp[];
  questions: {
    en: string;
    hi: string;
    hinglish: string;
  };
}

export interface ExtractedRequirement {
  id: string;
  checklist_key: string;
  category: string;
  title: string;
  text: string;
  tag: RequirementTag;
  priority: PriorityLevel;
  evidence_quote: string | null;
  quote_span?: [number, number] | null;
  source: 'engine' | 'chat' | 'manual' | 'change_request' | 'llm';
}

export interface RedFlag {
  word: string;
  reason: string;
}

export interface OpenItem {
  id: string;
  checklist_key: string;
  title: string;
  priority: PriorityLevel;
  question: string;
  resolved: boolean;
  answer_quote?: string;
}

export interface ScoreBreakdown {
  criticalTotal: number;
  criticalCovered: number;
  importantTotal: number;
  importantCovered: number;
  niceTotal: number;
  niceCovered: number;
  totalWeight: number;
  earnedWeight: number;
}

export interface ExtractionResult {
  projectType: ProjectType;
  typeLabel: string;
  typeConfidence: number;
  needsTypeConfirmation: boolean;
  languageMix: LanguageMix;
  clarityScore: number;
  scoreBreakdown: ScoreBreakdown;
  redFlags: RedFlag[];
  requirements: ExtractedRequirement[];
  openItems: OpenItem[];
  definitionOfDone: string[];
}

export interface FeedbackClassification {
  kind: 'tweak' | 'change_request' | 'needs_decision';
  confidence: number;
  reason: string;
  matchedMilestoneId?: string;
}

export interface HealthReport {
  status: 'on_track' | 'at_risk';
  reason: string;
  remainingWork: number;
  daysLeft: number;
  missedUpdates: number;
}
