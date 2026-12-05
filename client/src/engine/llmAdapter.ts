import { analyzeBrief, ExtractionResult, ProjectType, validateEvidenceQuote } from './index';

export interface LlmSettings {
  provider: 'gemini' | 'claude';
  apiKey: string;
}

const SETTINGS_KEY = 'briefloop_llm_settings';

export function getLlmSettings(): LlmSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { provider: 'gemini', apiKey: '' };
    const parsed = JSON.parse(raw);
    return {
      provider: parsed.provider === 'claude' ? 'claude' : 'gemini',
      apiKey: typeof parsed.apiKey === 'string' ? parsed.apiKey : '',
    };
  } catch {
    return { provider: 'gemini', apiKey: '' };
  }
}

export function saveLlmSettings(settings: LlmSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

/**
 * Optional AI upgrade: calls Gemini or Claude if a browser-stored API key is present,
 * validates every quote through the same evidence validator, and falls back silently
 * to the deterministic rule engine if unconfigured or on any error.
 */
export async function analyzeBriefWithOptionalLlm(
  rawText: string,
  overrideType?: ProjectType
): Promise<{ result: ExtractionResult; usedLlm: boolean }> {
  const base = analyzeBrief(rawText, overrideType);
  const { provider, apiKey } = getLlmSettings();
  if (!apiKey.trim()) {
    return { result: base, usedLlm: false };
  }

  try {
    const prompt = `Extract requirements from this client message as strict JSON: {"items":[{"checklist_key":string,"quote":string}]}. Only use exact verbatim quotes from the message. Message:\n${rawText}`;
    let jsonText = '';

    if (provider === 'gemini') {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          apiKey.trim()
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: 'application/json' },
          }),
        }
      );
      if (!res.ok) throw new Error('Gemini request failed');
      const data = await res.json();
      jsonText = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': apiKey.trim(),
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: 'claude-3-5-haiku-latest',
          max_tokens: 600,
          messages: [{ role: 'user', content: prompt }],
        }),
      });
      if (!res.ok) throw new Error('Claude request failed');
      const data = await res.json();
      jsonText = data?.content?.[0]?.text || '';
    }

    const parsed = JSON.parse(jsonText);
    const items: Array<{ checklist_key: string; quote: string }> = Array.isArray(parsed?.items)
      ? parsed.items
      : [];

    if (!items.length) return { result: base, usedLlm: false };

    const updatedReqs = base.requirements.map((req) => {
      const hit = items.find((i) => i.checklist_key === req.checklist_key);
      if (hit && validateEvidenceQuote(rawText, hit.quote)) {
        return {
          ...req,
          tag: 'confirmed' as const,
          evidence_quote: hit.quote,
          source: 'llm' as const,
        };
      }
      return req;
    });

    return {
      result: { ...base, requirements: updatedReqs },
      usedLlm: true,
    };
  } catch {
    return { result: base, usedLlm: false };
  }
}
