import React, { useState } from 'react';
import { ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';
import { AssumedGlyph, ConfirmedGlyph, MissingPunchGlyph, TallyPriority } from '../../components/Glyphs';
import { StampButton } from '../../components/PaperPrimitives';

interface Props {
  bundle: ProjectBundle;
  isClient: boolean;
}

export default function BriefTab({ bundle, isClient }: Props) {
  const { freezeBrief, rotateClientToken } = useAppStore();
  const [selectedVersion, setSelectedVersion] = useState<number | 'live'>('live');
  const [overrideReason, setOverrideReason] = useState('');
  const [showOverride, setShowOverride] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const { project, requirements, open_items, brief_versions } = bundle;

  const criticalOpen = open_items.filter((o) => !o.resolved && o.priority === 'critical');
  const canFreezeClean = criticalOpen.length === 0;

  const activeSnapshot =
    selectedVersion === 'live'
      ? null
      : brief_versions.find((v) => v.version === selectedVersion) || null;

  const displayReqs = activeSnapshot ? activeSnapshot.requirements : requirements;
  const displayDod = activeSnapshot ? activeSnapshot.definition_of_done : project.definition_of_done;

  const confirmed = displayReqs.filter((r) => r.tag === 'confirmed');
  const assumed = displayReqs.filter((r) => r.tag === 'assumed');
  const missing = displayReqs.filter((r) => r.tag === 'missing');

  const clientUrl = `${window.location.origin}/c/${project.client_token_plain}`;

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(clientUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleFreeze = async () => {
    if (canFreezeClean) {
      await freezeBrief(project.id);
      setShowOverride(false);
    } else if (showOverride && overrideReason.trim().length >= 5) {
      await freezeBrief(project.id, overrideReason.trim());
      setOverrideReason('');
      setShowOverride(false);
    } else {
      setShowOverride(true);
    }
  };

  const prevSnapshot =
    activeSnapshot && activeSnapshot.version > 1
      ? brief_versions.find((v) => v.version === activeSnapshot.version - 1)
      : null;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {!isClient && (
          <div className="lg:col-span-7 paper-sheet p-5">
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
              Client Share Link (No Login Required)
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input
                readOnly
                value={clientUrl}
                aria-label="Shareable client link"
                className="flex-1 min-w-[200px] bg-sand-200 border border-cobalt-800 px-3 py-2 font-mono text-xs text-cobalt-800"
              />
              <StampButton variant="cobalt" onClick={handleCopyLink} className="text-[11px]">
                {copiedLink ? 'Copied!' : 'Copy Link'}
              </StampButton>
              <button
                type="button"
                onClick={() => rotateClientToken(project.id)}
                className="font-mono text-[10px] uppercase underline text-terracotta-700 hover:text-cobalt-800 cursor-pointer"
              >
                Revoke &amp; Rotate
              </button>
            </div>
          </div>
        )}

        <div className={`${isClient ? 'lg:col-span-12' : 'lg:col-span-5'} paper-sheet p-5 flex flex-wrap items-center justify-between gap-4`}>
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
              Brief Version
            </p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelectedVersion('live')}
                className={`font-mono text-xs px-2.5 py-1 border border-cobalt-800 cursor-pointer ${
                  selectedVersion === 'live'
                    ? 'bg-cobalt-600 text-sand-50 font-bold'
                    : 'bg-sand-200 text-cobalt-800'
                }`}
              >
                Live ({project.clarity_score}%)
              </button>
              {brief_versions.map((v) => (
                <button
                  key={v.version}
                  type="button"
                  onClick={() => setSelectedVersion(v.version)}
                  className={`font-mono text-xs px-2.5 py-1 border border-cobalt-800 cursor-pointer ${
                    selectedVersion === v.version
                      ? 'bg-cobalt-800 text-sand-50'
                      : 'bg-sand-200 text-cobalt-800'
                  }`}
                >
                  v{v.version}
                </button>
              ))}
            </div>
          </div>

          {!isClient && selectedVersion === 'live' && (
            <StampButton variant="terracotta" onClick={handleFreeze} className="text-[11px]">
              {project.frozen_version === 0 ? 'Freeze Brief v1' : `Freeze v${project.frozen_version + 1}`}
            </StampButton>
          )}
        </div>
      </div>

      {showOverride && !canFreezeClean && !isClient && (
        <div className="paper-sheet p-5 border-2 border-terracotta-500 bg-sand-200">
          <p className="font-mono text-xs uppercase font-bold text-terracotta-700">
            {criticalOpen.length} critical open item(s) unresolved. Enter override reason to freeze:
          </p>
          <div className="mt-3 flex flex-wrap gap-3">
            <input
              value={overrideReason}
              onChange={(e) => setOverrideReason(e.target.value)}
              placeholder="e.g. Client confirmed budget verbally on call; locking v1 wireframe."
              className="flex-1 min-w-[240px] border-2 border-cobalt-800 bg-sand-50 px-3 py-2 text-sm text-cobalt-800"
            />
            <StampButton variant="terracotta" onClick={handleFreeze}>
              Confirm Freeze Override
            </StampButton>
          </div>
        </div>
      )}

      {prevSnapshot && activeSnapshot && (
        <div className="bg-cobalt-950 text-sand-100 p-4 border-l-4 border-terracotta-500 text-xs font-mono">
          Diff vs v{prevSnapshot.version}:{' '}
          {activeSnapshot.requirements.length - prevSnapshot.requirements.length} added requirement(s)
          · Clarity {prevSnapshot.clarity_score}% &rarr; {activeSnapshot.clarity_score}%
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="paper-sheet p-5">
          <ConfirmedGlyph label={`Confirmed (${confirmed.length})`} />
          <ul className="mt-4 space-y-3">
            {confirmed.map((r) => (
              <li key={r.id} className="border-b border-sand-400 pb-2.5 last:border-0 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-cobalt-800">{r.title}</span>
                  <span className="font-mono text-[10px] uppercase text-cobalt-600">{r.source}</span>
                </div>
                {r.evidence_quote && (
                  <blockquote className="mt-1.5 text-xs italic highlighter-cobalt block">
                    &ldquo;{r.evidence_quote}&rdquo;
                  </blockquote>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="paper-sheet p-5 texture-hatch-sand border-dashed border-cobalt-400">
          <AssumedGlyph label={`Assumed (${assumed.length})`} />
          <ul className="mt-4 space-y-3">
            {assumed.map((r) => (
              <li
                key={r.id}
                className="bg-sand-50/95 p-3 border border-dashed border-cobalt-400 text-sm"
              >
                <p className="font-semibold text-cobalt-800">{r.title}</p>
                {r.evidence_quote && (
                  <p className="mt-1 text-xs italic text-terracotta-700">
                    &ldquo;{r.evidence_quote}&rdquo;
                  </p>
                )}
              </li>
            ))}
          </ul>
        </div>

        <div className="bg-cobalt-950 text-sand-100 p-5 border-2 border-cobalt-950 shadow-paper">
          <MissingPunchGlyph label={`Missing (${missing.length})`} />
          <ul className="mt-4 space-y-3">
            {missing.map((r) => (
              <li key={r.id} className="border-b border-cobalt-800 pb-2.5 last:border-0 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-terracotta-300">{r.title}</span>
                  <TallyPriority
                    level={r.priority === 'critical' ? 3 : r.priority === 'important' ? 2 : 1}
                    className="!text-sand-200"
                  />
                </div>
                <p className="mt-1 text-xs text-sand-200">{r.text}</p>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="paper-sheet p-5 border-l-4 border-l-cobalt-600">
        <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-cobalt-600">
          Definition of Done
        </p>
        <ul className="mt-2 space-y-1 text-sm text-cobalt-800">
          {displayDod.map((line, i) => (
            <li key={i}>• {line}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
