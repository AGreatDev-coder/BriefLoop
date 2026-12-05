import { describe, expect, it } from 'vitest';
import {
  analyzeBrief,
  classifyFeedback,
  computeClarityScore,
  computeProjectHealth,
  detectLanguageMix,
  detectProjectType,
  levenshteinRatio,
  normalizeForMatch,
  rankByPriority,
  validateEvidenceQuote,
} from './index';
import { SAMPLE_FIXTURES } from './fixtures';

describe('BriefLoop Engine', () => {
  it('normalizes Unicode NFKC and detects language mix', () => {
    expect(normalizeForMatch('  Hello   Ｗｏｒｌｄ  ')).toBe('hello world');
    expect(detectLanguageMix('Need a website for my studio by May 18.')).toBe('en');
    expect(detectLanguageMix('Bhai website chahiye, modern look aur jaldi chahiye.')).toBe('hinglish');
    expect(detectLanguageMix('मुझे अपनी दुकान के लिए वेबसाइट बनवानी है।')).toBe('hi');
  });

  it('detects project types accurately', () => {
    expect(detectProjectType('clothing store with WhatsApp order button').type).toBe('ecommerce');
    expect(detectProjectType('Android and iOS booking app with admin dashboard').type).toBe('app');
    expect(detectProjectType('minimal wordmark logo and packaging files').type).toBe('logo');
    expect(detectProjectType('4 vertical 9:16 video edit reels').type).toBe('video');
  });

  it('extracts Hinglish budgets and dates, marking vague dates as assumed', () => {
    const res = analyzeBrief(
      'Bhai ek website chahiye mere clothing store ke liye. 4 pages honge aur WhatsApp order chahiye. Next month tak live karni hai, budget 50 hazaar hai.'
    );
    const budget = res.requirements.find((r) => r.checklist_key === 'budget');
    const deadline = res.requirements.find((r) => r.checklist_key === 'deadline');
    expect(budget?.tag).toBe('confirmed');
    expect(budget?.evidence_quote).toContain('50 hazaar');
    expect(deadline?.tag).toBe('assumed');
  });

  it('validates evidence quotes strictly and supports >0.9 fuzzy fallback', () => {
    const src = 'We need 4 pages (Home, Shop, About, Contact) and WhatsApp order button by May 18.';
    expect(validateEvidenceQuote(src, '4 pages (Home, Shop, About, Contact)')).toBe(true);
    expect(validateEvidenceQuote(src, '4 pages (Home, Shop, About, Contact) and WhatsApp order')).toBe(true);
    expect(validateEvidenceQuote(src, 'Completely fabricated requirement')).toBe(false);
    expect(levenshteinRatio('whatsapp order button', 'whatsap order button')).toBeGreaterThan(0.9);
  });

  it('ranks critical items before important and nice-to-have', () => {
    const res = analyzeBrief('Need a clothing store website.');
    const priorities = res.requirements.map((r) => r.priority);
    const firstImportant = priorities.indexOf('important');
    const lastCritical = priorities.lastIndexOf('critical');
    if (firstImportant !== -1 && lastCritical !== -1) {
      expect(lastCritical).toBeLessThan(firstImportant);
    }
    const sorted = rankByPriority([
      { id: '1', priority: 'nice' as const },
      { id: '2', priority: 'critical' as const },
      { id: '3', priority: 'important' as const },
    ]);
    expect(sorted.map((s) => s.priority)).toEqual(['critical', 'important', 'nice']);
  });

  it('computes weighted clarity score where assumed counts half', () => {
    const { clarityScore } = computeClarityScore([
      {
        id: '1',
        checklist_key: 'a',
        category: 'Scope',
        title: 'A',
        text: 'A',
        tag: 'confirmed',
        priority: 'critical',
        evidence_quote: 'A',
        source: 'engine',
      },
      {
        id: '2',
        checklist_key: 'b',
        category: 'Timeline',
        title: 'B',
        text: 'B',
        tag: 'assumed',
        priority: 'critical',
        evidence_quote: 'B',
        source: 'engine',
      },
    ]);
    // (3*1 + 3*0.5) / 6 = 4.5 / 6 = 75%
    expect(clarityScore).toBe(75);
  });

  it('classifies feedback into tweak vs change_request vs needs_decision', () => {
    const frozenReqs = [
      { title: 'Storefront Pages & Sitemap', text: 'Home, Shop, About, Contact' },
      { title: 'Order & Payment Flow', text: 'WhatsApp order button' },
    ];
    const milestones = [
      { id: 'ms-1', title: 'Storefront Pages & Mobile Grid' },
      { id: 'ms-2', title: 'WhatsApp Order Pre-fill Flow' },
    ];

    const tweak = classifyFeedback(
      'Can we adjust the spacing on the mobile grid storefront pages?',
      frozenReqs,
      milestones
    );
    expect(tweak.kind).toBe('tweak');

    const changeReq = classifyFeedback(
      'Ek aur coupon code system aur Razorpay payment gateway bhi chahiye.',
      frozenReqs,
      milestones
    );
    expect(changeReq.kind).toBe('change_request');
  });

  it('computes on-track vs at-risk project health', () => {
    const atRiskMissed = computeProjectHealth({
      milestones: [{ status: 'done' }, { status: 'todo' }],
      startDateIso: '2026-05-01T00:00:00Z',
      deadlineIso: '2026-05-20T00:00:00Z',
      missedUpdates: 2,
      nowIso: '2026-05-10T00:00:00Z',
    });
    expect(atRiskMissed.status).toBe('at_risk');

    const onTrack = computeProjectHealth({
      milestones: [{ status: 'done' }, { status: 'done' }, { status: 'todo' }],
      startDateIso: '2026-05-01T00:00:00Z',
      deadlineIso: '2026-05-25T00:00:00Z',
      missedUpdates: 0,
      nowIso: '2026-05-10T00:00:00Z',
    });
    expect(onTrack.status).toBe('on_track');
  });

  it('runs all 20 sample fixtures without crashing and detects sensible types on >= 18/20', () => {
    let matches = 0;
    const rows: Array<{ id: string; lang: string; detected: string; expected: string; score: number; missing: number }> = [];

    for (const f of SAMPLE_FIXTURES) {
      const res = analyzeBrief(f.text);
      const missingCount = res.requirements.filter((r) => r.tag === 'missing').length;
      if (res.projectType === f.expectedType) matches += 1;
      rows.push({
        id: f.id,
        lang: f.lang,
        detected: res.projectType,
        expected: f.expectedType,
        score: res.clarityScore,
        missing: missingCount,
      });
    }

    console.table(rows);
    expect(matches).toBeGreaterThanOrEqual(18);
  });
});
