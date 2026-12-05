import { LanguageMix } from './types';

/**
 * Normalize text with Unicode NFKC for matching while keeping original intact for verbatim quotes.
 */
export function normalizeForMatch(text: string): string {
  return (text || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

const HINGLISH_MARKERS = [
  'bhai',
  'bro',
  'chahiye',
  'hoga',
  'honge',
  'karna',
  'karwa',
  'tak',
  'hazaar',
  'hazar',
  'lakh',
  'dukaan',
  'kapde',
  'kal',
  'jaldi',
  'badhiya',
  'aur',
  'mein',
  'ke liye',
  'bhej',
  'baad',
  'kuch',
  'thoda',
  'banwana',
  'banana',
  'rakho',
  'rakhna',
  'abhi',
  'sirf',
];

export function detectLanguageMix(text: string): LanguageMix {
  const nfkc = (text || '').normalize('NFKC');
  const devanagariMatches = nfkc.match(/[\u0900-\u097F]/g) || [];
  if (devanagariMatches.length >= 4) {
    return 'hi';
  }
  const lower = normalizeForMatch(nfkc);
  let hits = 0;
  for (const marker of HINGLISH_MARKERS) {
    if (lower.includes(marker)) hits += 1;
  }
  if (hits >= 2) return 'hinglish';
  return 'en';
}

export function levenshteinRatio(a: string, b: string): number {
  const s1 = normalizeForMatch(a);
  const s2 = normalizeForMatch(b);
  if (!s1 && !s2) return 1;
  if (!s1 || !s2) return 0;

  const len1 = s1.length;
  const len2 = s2.length;
  const dp: number[] = Array.from({ length: len2 + 1 }, (_, j) => j);

  for (let i = 1; i <= len1; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= len2; j++) {
      const temp = dp[j];
      const cost = s1[i - 1] === s2[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }

  const dist = dp[len2];
  return 1 - dist / Math.max(len1, len2);
}

/**
 * Evidence validator: a requirement is `confirmed` only if its quote is a normalized
 * substring of the source text, or passes fuzzy fallback (Levenshtein ratio > 0.9 on a window).
 */
export function validateEvidenceQuote(sourceText: string, quote: string | null | undefined): boolean {
  if (!quote || !quote.trim()) return false;
  const normSource = normalizeForMatch(sourceText);
  const normQuote = normalizeForMatch(quote);
  if (normQuote.length < 2) return false;
  if (normSource.includes(normQuote)) return true;

  // Fuzzy fallback over sliding word windows
  const sourceWords = normSource.split(' ');
  const quoteWords = normQuote.split(' ');
  const win = quoteWords.length;
  if (win === 0 || sourceWords.length < win) {
    return levenshteinRatio(normSource, normQuote) > 0.9;
  }
  for (let i = 0; i <= sourceWords.length - win; i++) {
    const slice = sourceWords.slice(i, i + win).join(' ');
    if (levenshteinRatio(slice, normQuote) > 0.9) return true;
  }
  return false;
}
