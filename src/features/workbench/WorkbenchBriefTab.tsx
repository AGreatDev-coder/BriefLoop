import React, { useState } from 'react';
import { ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';

interface Props {
  bundle: ProjectBundle;
  onAskInChat: (question: string) => void;
}

export default function WorkbenchBriefTab({ bundle, onAskInChat }: Props) {
  const { freezeBrief, rotateClientToken } = useAppStore();
  const [selectedVersion, setSelectedVersion] = useState<number | 'live'>('live');
  const [showMore, setShowMore] = useState(false);
  const [overrideReason, setOverrideReason] = useState('');
  const [copiedLink, setCopiedLink] = useState(false);

  const { project, requirements, open_items, brief_versions } = bundle;
  const criticalOpen = open_items.filter((o) => !o.resolved && o.priority === 'critical');
  const canFreezeClean = criticalOpen.length === 0;

  const activeSnapshot =
    selectedVersion === 'live'
      ? null
      : brief_versions.find((v) => v.version === selectedVersion) || null;

  const displayReqs = activeSnapshot ? activeSnapshot.requirements : requirements;
  const confirmed = displayReqs.filter((r) => r.tag === 'confirmed');
  const assumed = displayReqs.filter((r) => r.tag === 'assumed');
  const missing = displayReqs.filter((r) => r.tag === 'missing');

  const openByKey = new Map(open_items.map((o) => [o.checklist_key, o]));
  const clientUrl = `${window.location.origin}/c/${project.client_token_plain}`;

  const handleCopyLink = async () => {
    await navigator.clipboard.writeText(clientUrl);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  };

  const prevSnapshot =
    activeSnapshot && activeSnapshot.version > 1
      ? brief_versions.find((v) => v.version === activeSnapshot.version - 1)
      : null;

  return (
    <div className="space-y-6">
      {/* Status & Freeze strip */}
      <div className="bg-sand-50 border border-sand-400 shadow-paper p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="font-display text-2xl font-bold text-cobalt-800">
            Brief is {project.clarity_score}% complete
          </p>
          {!canFreezeClean ? (
            <p className="mt-1 text-[14px] text-terracotta-700">
              {criticalOpen.length === 1
                ? '1 must-answer question is still open before freezing.'
                : `${criticalOpen.length} must-answer questions are still open before freezing.`}
            </p>
          ) : (
            <p className="mt-1 text-[14px] text-cobalt-600">
              All must-answer questions are settled. Ready to freeze.
            </p>
          )}
        </div>

        <button
          type="button"
          disabled={!canFreezeClean}
          onClick={() => freezeBrief(project.id)}
          className={`min-h-[42px] px-5 py-2.5 border-2 border-cobalt-950 text-[15px] font-medium ${
            canFreezeClean
              ? 'bg-terracotta-600 text-sand-50 shadow-paper-sm hover:bg-terracotta-700 cursor-pointer'
              : 'bg-sand-200 text-sand-600 border-sand-400 cursor-not-allowed'
          }`}
        >
          {project.frozen_version === 0 ? 'Freeze brief' : `Freeze version ${project.frozen_version + 1}`}
        </button>
      </div>

      {/* Confirmed */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-3">
        <h3 className="font-display text-xl font-bold text-cobalt-800">
          Confirmed ({confirmed.length})
        </h3>
        {confirmed.length === 0 ? (
          <p className="text-[15px] text-cobalt-800">
            Nothing confirmed yet. Ask your client in Chat to confirm details.
          </p>
        ) : (
          <ul className="divide-y divide-sand-400">
            {confirmed.map((r) => (
              <li key={r.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <p className="text-[16px] font-semibold text-cobalt-800">{r.title}</p>
                {r.evidence_quote && (
                  <p className="text-[15px] text-cobalt-800 bg-sand-200/70 px-3 py-1.5 border-l-4 border-cobalt-600">
                    &ldquo;{r.evidence_quote}&rdquo;
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Assumed */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-3">
        <h3 className="font-display text-xl font-bold text-cobalt-800">
          Assumed ({assumed.length})
        </h3>
        {assumed.length === 0 ? (
          <p className="text-[15px] text-cobalt-800">No unverified assumptions.</p>
        ) : (
          <ul className="divide-y divide-sand-400">
            {assumed.map((r) => (
              <li key={r.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                <p className="text-[16px] font-semibold text-cobalt-800">{r.title}</p>
                {r.evidence_quote && (
                  <p className="text-[15px] text-terracotta-700">
                    Client wrote: &ldquo;{r.evidence_quote}&rdquo;
                  </p>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Missing */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-3">
        <h3 className="font-display text-xl font-bold text-cobalt-800">
          Missing ({missing.length})
        </h3>
        {missing.length === 0 ? (
          <p className="text-[15px] text-cobalt-600">No missing items left.</p>
        ) : (
          <ul className="divide-y divide-sand-400">
            {missing.map((r) => {
              const openItem = openByKey.get(r.checklist_key);
              const priorityLabel =
                r.priority === 'critical'
                  ? 'Must answer'
                  : r.priority === 'important'
                    ? 'Good to know'
                    : 'Optional';
              return (
                <li
                  key={r.id}
                  className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <span
                      className={`inline-block text-[13px] font-medium px-2 py-0.5 mb-1 ${
                        r.priority === 'critical'
                          ? 'bg-terracotta-600 text-sand-50'
                          : 'bg-sand-200 text-cobalt-800'
                      }`}
                    >
                      {priorityLabel}
                    </span>
                    <p className="text-[16px] font-semibold text-cobalt-800">{r.title}</p>
                  </div>
                  {openItem && !openItem.resolved && (
                    <button
                      type="button"
                      onClick={() => onAskInChat(openItem.question)}
                      className="shrink-0 min-h-[40px] px-4 py-2 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                    >
                      Ask in chat
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* More options (collapsed) */}
      <div className="bg-sand-50 border border-sand-400 p-4">
        <button
          type="button"
          onClick={() => setShowMore((s) => !s)}
          className="min-h-[40px] text-[15px] font-semibold text-cobalt-800 flex items-center justify-between w-full cursor-pointer"
        >
          <span>More options (versions, client link, freeze override)</span>
          <span className="text-[14px] text-cobalt-600">{showMore ? 'Hide' : 'Show'}</span>
        </button>

        {showMore && (
          <div className="mt-4 pt-4 border-t border-sand-400 space-y-5">
            {/* Version switcher */}
            <div>
              <p className="text-[14px] font-medium text-cobalt-800 mb-2">Brief versions</p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedVersion('live')}
                  className={`min-h-[40px] px-3.5 py-1.5 border border-cobalt-800 text-[14px] cursor-pointer ${
                    selectedVersion === 'live'
                      ? 'bg-cobalt-600 text-sand-50'
                      : 'bg-sand-100 text-cobalt-800'
                  }`}
                >
                  Live ({project.clarity_score}%)
                </button>
                {brief_versions.map((v) => (
                  <button
                    key={v.version}
                    type="button"
                    onClick={() => setSelectedVersion(v.version)}
                    className={`min-h-[40px] px-3.5 py-1.5 border border-cobalt-800 text-[14px] cursor-pointer ${
                      selectedVersion === v.version
                        ? 'bg-cobalt-800 text-sand-50'
                        : 'bg-sand-100 text-cobalt-800'
                    }`}
                  >
                    Version {v.version}
                  </button>
                ))}
              </div>
              {prevSnapshot && activeSnapshot && (
                <p className="mt-2 text-[14px] text-cobalt-800 bg-sand-200 p-3">
                  Changes since version {prevSnapshot.version}:{' '}
                  {activeSnapshot.requirements.length - prevSnapshot.requirements.length} added
                  item(s), completeness {prevSnapshot.clarity_score}% to{' '}
                  {activeSnapshot.clarity_score}%.
                </p>
              )}
            </div>

            {/* Client link */}
            <div>
              <p className="text-[14px] font-medium text-cobalt-800 mb-2">
                Shareable client link (no login required)
              </p>
              <div className="flex flex-wrap gap-2">
                <input
                  readOnly
                  value={clientUrl}
                  aria-label="Shareable client link"
                  className="flex-1 min-w-[220px] min-h-[40px] border border-cobalt-800 bg-sand-100 px-3 text-[14px] text-cobalt-800"
                />
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="min-h-[40px] px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                >
                  {copiedLink ? 'Copied' : 'Copy link'}
                </button>
                <button
                  type="button"
                  onClick={() => rotateClientToken(project.id)}
                  className="min-h-[40px] px-4 border border-terracotta-600 text-terracotta-700 text-[14px] font-medium hover:bg-terracotta-600 hover:text-sand-50 cursor-pointer"
                >
                  Reset link
                </button>
              </div>
            </div>

            {/* Freeze override */}
            {!canFreezeClean && selectedVersion === 'live' && (
              <div>
                <p className="text-[14px] font-medium text-terracotta-700 mb-2">
                  Freeze anyway (if client confirmed on a call)
                </p>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={overrideReason}
                    onChange={(e) => setOverrideReason(e.target.value)}
                    placeholder="Reason for freezing early, e.g. Budget agreed on phone call"
                    className="flex-1 min-w-[240px] min-h-[40px] border border-cobalt-800 bg-sand-100 px-3 text-[14px] text-cobalt-800"
                  />
                  <button
                    type="button"
                    disabled={overrideReason.trim().length < 4}
                    onClick={async () => {
                      await freezeBrief(project.id, overrideReason.trim());
                      setOverrideReason('');
                    }}
                    className="min-h-[40px] px-4 bg-cobalt-600 text-sand-50 text-[14px] font-medium disabled:opacity-50 cursor-pointer"
                  >
                    Freeze with reason
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
