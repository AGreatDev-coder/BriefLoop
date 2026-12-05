import React, { lazy, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { analyzeBrief, PROJECT_TYPE_LABELS } from '../engine/index';
import { SAMPLE_FIXTURES } from '../engine/fixtures';
import { authApi } from '../api/auth';
import { useAppStore } from '../store/useAppStore';
import { AssumedGlyph, ConfirmedGlyph, MissingPunchGlyph, TallyPriority } from './Glyphs';
import { StampButton } from './PaperPrimitives';
import { SceneWrapper } from './three/SceneWrapper';

const SortingTrayScene = lazy(() => import('./three/SortingTrayScene'));

function highlightRedFlags(text, redFlags) {
  if (!redFlags.length) return text;
  const words = redFlags.map((r) => r.word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const regex = new RegExp(`(${words.join('|')})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) => {
    const flagIdx = redFlags.findIndex((r) => r.word.toLowerCase() === part.toLowerCase());
    if (flagIdx !== -1) {
      const rf = redFlags[flagIdx];
      return (
        <span key={idx} className="group relative inline-block mx-0.5">
          <span className="redflag-wavy">{part}</span>
          <sup className="font-mono text-[9px] text-terracotta-700 font-bold ml-0.5">
            [{flagIdx + 1}]
          </sup>
          <span
            role="tooltip"
            className="pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity absolute left-0 bottom-full mb-1.5 z-30 w-56 bg-sand-50 text-cobalt-800 border border-terracotta-500 shadow-paper-sm p-2 font-mono text-[10px] leading-snug"
          >
            {rf.reason}
          </span>
        </span>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function BriefEngineDemo() {
  const defaultFixture = SAMPLE_FIXTURES[15];
  const [input, setInput] = useState(defaultFixture.text);
  const [submittedText, setSubmittedText] = useState(defaultFixture.text);
  const [overrideType, setOverrideType] = useState('');
  const [runId, setRunId] = useState(1);
  const [saving, setSaving] = useState(false);

  const createProject = useAppStore((s) => s.createProject);
  const refreshSession = useAppStore((s) => s.refreshSession);
  const navigate = useNavigate();

  const result = useMemo(
    () => analyzeBrief(submittedText, overrideType || undefined),
    [submittedText, overrideType]
  );

  const confirmed = result.requirements.filter((r) => r.tag === 'confirmed');
  const assumed = result.requirements.filter((r) => r.tag === 'assumed');
  const missing = result.requirements.filter((r) => r.tag === 'missing');

  const handleAnalyze = (e) => {
    e.preventDefault();
    setSubmittedText(input);
    setRunId((n) => n + 1);
  };

  const handleSelectFixture = (e) => {
    const found = SAMPLE_FIXTURES.find((f) => f.id === e.target.value);
    if (!found) return;
    setInput(found.text);
    setSubmittedText(found.text);
    setOverrideType('');
    setRunId((n) => n + 1);
  };

  const handleSaveToApp = async () => {
    if (!input.trim()) return;
    setSaving(true);
    try {
      if (!authApi.getSession()) {
        await authApi.loginAsDemo('builder');
        refreshSession();
      }
      const bundle = await createProject({
        title: `${result.typeLabel.split('/')[0].trim()} Brief`,
        client_name: 'Demo Client',
        raw_message: input,
        override_type: overrideType || undefined,
      });
      navigate(`/app/p/${bundle.project.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      id="engine"
      data-surface="cobalt"
      className="on-cobalt relative bg-cobalt-800 texture-felt text-sand-50 torn-edge-top -mt-5 pt-16 pb-20 px-5 sm:px-10 lg:px-16"
    >
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
        <div className="max-w-2xl">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-terracotta-300">
            [ 02 · LIVE BRIEF ENGINE ]
          </p>
          <h2 className="mt-1 font-display font-wonky text-4xl sm:text-6xl font-black tracking-tight leading-[0.94]">
            Paste. Sort. <span className="italic font-normal text-terracotta-300">Ask.</span>
          </h2>
          <p className="mt-3 text-sand-50 text-base leading-relaxed max-w-xl">
            Works 100% offline in English, Hindi, or Hinglish. Every Confirmed item carries a
            verbatim client quote; the checklist decides what is missing.
          </p>
        </div>

        <div className="w-full lg:w-[400px] h-[185px] border border-sand-50/40 bg-cobalt-800/80 relative overflow-hidden">
          <span className="absolute top-2 left-3 z-10 font-mono text-[10px] uppercase tracking-[0.16em] text-sand-50">
            3D Sorting Trays · Confirmed / Assumed / Missing
          </span>
          <SceneWrapper
            camera={{ position: [0, 1.8, 5.1], fov: 38 }}
            fallback={
              <div className="h-full flex items-center justify-around px-4 pt-6 font-mono text-xs">
                <div className="bg-cobalt-600 text-sand-50 px-3 py-2">
                  Confirmed ({confirmed.length})
                </div>
                <div className="bg-sand-200 text-cobalt-800 px-3 py-2">
                  Assumed ({assumed.length})
                </div>
                <div className="bg-terracotta-600 text-sand-50 px-3 py-2">
                  Missing ({missing.length})
                </div>
              </div>
            }
          >
            <SortingTrayScene
              confirmedCount={confirmed.length}
              assumedCount={assumed.length}
              missingCount={missing.length}
              runId={runId}
            />
          </SceneWrapper>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        <form onSubmit={handleAnalyze} className="lg:col-span-5 paper-sheet p-6 -rotate-[0.6deg]">
          <div className="tape-strip -top-3 left-6 rotate-2" />
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="landing-raw-msg"
              className="font-mono text-xs uppercase tracking-[0.16em] font-medium text-cobalt-800"
            >
              Client Message
            </label>
            <select
              aria-label="Try a sample request"
              onChange={handleSelectFixture}
              defaultValue={defaultFixture.id}
              className="font-mono text-[11px] bg-sand-200 border border-cobalt-800 px-2 py-1 text-cobalt-800 max-w-[210px]"
            >
              <option value="" disabled>
                Try a sample request (20)...
              </option>
              {SAMPLE_FIXTURES.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <textarea
            id="landing-raw-msg"
            rows={5}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            className="mt-3 w-full bg-sand-100 border-2 border-cobalt-800 p-3 text-cobalt-800 text-sm leading-relaxed"
            placeholder="Paste a messy WhatsApp or email..."
          />

          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label htmlFor="type-override" className="font-mono text-[10px] uppercase text-cobalt-800">
                Type:
              </label>
              <select
                id="type-override"
                value={overrideType || result.projectType}
                onChange={(e) => setOverrideType(e.target.value)}
                className="font-mono text-[11px] bg-sand-200 border border-cobalt-800 px-2 py-1 text-cobalt-800"
              >
                {Object.entries(PROJECT_TYPE_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
            </div>
            <span className="font-mono text-[10px] uppercase text-terracotta-700">
              Lang: {result.languageMix}
            </span>
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            <StampButton type="submit" variant="terracotta">
              Run Checklist Sort
            </StampButton>
            <StampButton
              type="button"
              variant="outlineCobalt"
              onClick={handleSaveToApp}
              disabled={saving}
            >
              {saving ? 'Saving...' : 'Save & Open in App →'}
            </StampButton>
          </div>

          <div className="mt-5 pt-4 border-t border-sand-400">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700 mb-1.5">
              Red-Flag Words ({result.redFlags.length}) — hover for reason
            </p>
            <p className="text-xs leading-relaxed bg-sand-100 p-2.5 border border-sand-400 text-cobalt-800">
              {highlightRedFlags(submittedText, result.redFlags)}
            </p>
          </div>
        </form>

        <div className="lg:col-span-7 paper-sheet p-6 rotate-[0.4deg]">
          <div className="tape-strip-terracotta -top-3 right-10 -rotate-2" />
          <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-cobalt-800 pb-3">
            <div>
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
                {result.needsTypeConfirmation ? 'Low Confidence — Pick Type' : 'Checklist Verified'}
              </p>
              <h3 className="font-display text-2xl font-bold text-cobalt-800">{result.typeLabel}</h3>
            </div>

            <div className="bg-cobalt-800 text-sand-50 px-4 py-2 text-right shadow-paper-terracotta">
              <span className="block font-mono text-[10px] uppercase text-sand-200">
                Clarity Score
              </span>
              <span className="font-display text-3xl font-black text-sand-50">
                {result.clarityScore}%
              </span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="bg-sand-100 border border-sand-400 p-3">
              <ConfirmedGlyph label={`Confirmed (${confirmed.length})`} />
              <ul className="mt-2.5 space-y-2.5">
                {confirmed.map((item) => (
                  <li key={item.id} className="text-xs border-b border-sand-400 pb-2 last:border-0">
                    <p className="font-semibold text-cobalt-800">{item.title}</p>
                    <blockquote className="mt-1 italic highlighter-cobalt block">
                      &ldquo;{item.evidence_quote}&rdquo;
                    </blockquote>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-sand-100 border border-cobalt-400 border-dashed p-3 texture-hatch-sand">
              <AssumedGlyph label={`Assumed (${assumed.length})`} />
              <ul className="mt-2.5 space-y-2">
                {assumed.map((item) => (
                  <li
                    key={item.id}
                    className="text-xs bg-sand-50 p-2 border border-dashed border-cobalt-400"
                  >
                    <p className="font-semibold text-cobalt-800">{item.title}</p>
                    {item.evidence_quote && (
                      <p className="mt-0.5 italic text-terracotta-700">&ldquo;{item.evidence_quote}&rdquo;</p>
                    )}
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-cobalt-800 text-sand-50 p-3 border border-cobalt-950">
              <MissingPunchGlyph label={`Missing (${missing.length})`} />
              <ul className="mt-2.5 space-y-2">
                {missing.map((item) => (
                  <li key={item.id} className="text-xs border-b border-cobalt-400/30 pb-1.5 last:border-0">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold text-terracotta-300">{item.title}</span>
                      <TallyPriority
                        level={item.priority === 'critical' ? 3 : item.priority === 'important' ? 2 : 1}
                        className="!text-sand-200"
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {result.openItems.length > 0 && (
            <div className="mt-4 bg-sand-200 border border-cobalt-800 p-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
                Top Ranked Open Question ({result.languageMix})
              </p>
              <p className="mt-1 text-sm font-medium text-cobalt-800">
                &ldquo;{result.openItems[0].question}&rdquo;
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
