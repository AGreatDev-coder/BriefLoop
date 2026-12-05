import React, { useEffect, useMemo, useState } from 'react';
import { addDays, eachDayOfInterval, format, parseISO } from 'date-fns';
import { api, MilestoneRecord, ProjectBundle } from '../../api';
import { computeProjectHealth } from '../../engine/index';
import { useAppStore } from '../../store/useAppStore';
import NextStepCard, { SharedTabKey } from './NextStepCard';

interface Props {
  bundle: ProjectBundle;
  role: 'builder' | 'client';
  onSelectTab: (tab: SharedTabKey) => void;
  onAskStepQuestion: (stepTitle: string) => void;
}

const STATUS_CYCLE: Array<MilestoneRecord['status']> = ['todo', 'in_progress', 'done'];
const STATUS_LABELS: Record<MilestoneRecord['status'], string> = {
  todo: 'To do',
  in_progress: 'Doing',
  done: 'Done',
  approved: 'Approved',
};

export default function WorkbenchOverviewTab({
  bundle,
  role,
  onSelectTab,
  onAskStepQuestion,
}: Props) {
  const {
    freezeBrief,
    closeProject,
    addMilestone,
    renameMilestone,
    deleteMilestone,
    updateMilestoneStatus,
    reorderMilestones,
    approveMilestone,
    reactToDailyUpdate,
    submitFeedback,
    decideChangeRequest,
  } = useAppStore();

  const { project, milestones, daily_updates, feedback, activity_log, requirements, open_items } =
    bundle;
  const isBuilder = role === 'builder';

  const [expandedStepIds, setExpandedStepIds] = useState<Record<string, boolean>>({});
  const [newStep, setNewStep] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const [latestMediaUrl, setLatestMediaUrl] = useState<string | null>(null);
  const [showChangeBox, setShowChangeBox] = useState(false);
  const [changeText, setChangeText] = useState('');

  const [pricingId, setPricingId] = useState<string | null>(null);
  const [priceText, setPriceText] = useState('');

  const [showHistory, setShowHistory] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'builder' | 'client' | 'system'>('all');
  const [copiedText, setCopiedText] = useState(false);

  const latestUpdate = daily_updates[daily_updates.length - 1] || null;

  useEffect(() => {
    let alive = true;
    if (!latestUpdate?.media_id) {
      setLatestMediaUrl(null);
      return;
    }
    api.getMediaUrl(latestUpdate.media_id).then((url) => {
      if (alive) setLatestMediaUrl(url);
    });
    return () => {
      alive = false;
    };
  }, [latestUpdate?.media_id]);

  const missedUpdates = useMemo(() => {
    if (!daily_updates.length) return 0;
    const start = parseISO(daily_updates[0].date);
    const today = parseISO(new Date().toISOString().slice(0, 10));
    if (start > today) return 0;
    const updDates = new Set(daily_updates.map((u) => u.date));
    const offDates = new Set(project.off_days);
    return eachDayOfInterval({ start, end: today })
      .map((d) => format(d, 'yyyy-MM-dd'))
      .filter((d) => !updDates.has(d) && !offDates.has(d)).length;
  }, [daily_updates, project.off_days]);

  const health = useMemo(
    () =>
      computeProjectHealth({
        milestones,
        startDateIso: project.created_at,
        deadlineIso: project.deadline_iso,
        missedUpdates,
      }),
    [milestones, project.created_at, project.deadline_iso, missedUpdates]
  );

  const workingDaysCount = useMemo(() => {
    const start = parseISO(new Date().toISOString().slice(0, 10));
    const end = parseISO(project.deadline_iso || format(addDays(start, 14), 'yyyy-MM-dd'));
    if (start > end) return 0;
    const offSet = new Set(project.off_days);
    return eachDayOfInterval({ start, end })
      .map((d) => format(d, 'yyyy-MM-dd'))
      .filter((d) => !offSet.has(d)).length;
  }, [project.deadline_iso, project.off_days]);

  const isFrozen = project.frozen_version > 0;
  const criticalOpenCount = open_items.filter(
    (o) => !o.resolved && o.priority === 'critical'
  ).length;

  const doneSteps = milestones.filter((m) => m.status === 'done' || m.status === 'approved');
  const leftSteps = milestones.filter((m) => m.status === 'todo' || m.status === 'in_progress');

  const workPercent = milestones.length
    ? Math.round((doneSteps.length / milestones.length) * 100)
    : 0;
  const displayPercent = isFrozen ? workPercent : project.clarity_score;

  const confirmedBullets = requirements
    .filter((r) => r.tag === 'confirmed')
    .map((r) => (r.evidence_quote ? `${r.title}: "${r.evidence_quote}"` : r.title));

  const cycleStatus = async (m: MilestoneRecord) => {
    if (!isBuilder || m.status === 'approved') return;
    const idx = STATUS_CYCLE.indexOf(m.status);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    await updateMilestoneStatus(project.id, m.id, next);
  };

  const handleDropOn = async (targetId: string) => {
    if (!isBuilder || !dragId || dragId === targetId) return;
    const ids = milestones.map((m) => m.id);
    const fromIdx = ids.indexOf(dragId);
    const toIdx = ids.indexOf(targetId);
    if (fromIdx === -1 || toIdx === -1) return;
    ids.splice(fromIdx, 1);
    ids.splice(toIdx, 0, dragId);
    setDragId(null);
    await reorderMilestones(project.id, ids);
  };

  const handleAddStep = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStep.trim()) return;
    await addMilestone(project.id, newStep);
    setNewStep('');
  };

  const handleCopyAsText = async () => {
    const lines = [
      `${project.title} — Client: ${project.client_name}`,
      `Brief ${project.clarity_score}% complete | Progress: ${workPercent}%`,
      '',
      'Confirmed:',
      ...requirements
        .filter((r) => r.tag === 'confirmed')
        .map((r) => `- ${r.title}: "${r.evidence_quote}"`),
      '',
      'Steps:',
      ...milestones.map((m, i) => `${i + 1}. [${STATUS_LABELS[m.status]}] ${m.title}`),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedText(true);
    setTimeout(() => setCopiedText(false), 2000);
  };

  const filteredHistory = activity_log.filter(
    (a) => historyFilter === 'all' || a.actor === historyFilter
  );

  const renderStepRow = (m: MilestoneRecord) => {
    const isExpanded = Boolean(expandedStepIds[m.id]);
    const includedLines = (m.notes.length ? m.notes : confirmedBullets).slice(0, 3);
    const statusStyle =
      m.status === 'approved'
        ? 'bg-cobalt-800 text-sand-50 border-cobalt-800'
        : m.status === 'done'
          ? 'bg-cobalt-600 text-sand-50 border-cobalt-600'
          : m.status === 'in_progress'
            ? 'bg-terracotta-600 text-sand-50 border-terracotta-600'
            : 'bg-sand-200 text-cobalt-800 border-sand-400';

    return (
      <li
        key={m.id}
        draggable={isBuilder}
        onDragStart={() => isBuilder && setDragId(m.id)}
        onDragOver={(e) => isBuilder && e.preventDefault()}
        onDrop={() => handleDropOn(m.id)}
        className="bg-sand-100 border border-sand-400 p-3.5 space-y-2.5"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 flex-1 min-w-[200px]">
            {isBuilder && (
              <span
                className="cursor-grab text-cobalt-800/60 select-none px-1 text-[16px]"
                title="Drag to reorder"
                aria-hidden="true"
              >
                ::
              </span>
            )}

            {isBuilder && editingId === m.id ? (
              <div className="flex gap-2 flex-1">
                <input
                  value={editingTitle}
                  onChange={(e) => setEditingTitle(e.target.value)}
                  className="flex-1 min-h-[40px] border border-cobalt-800 bg-sand-50 px-3 text-[15px]"
                />
                <button
                  type="button"
                  onClick={async () => {
                    await renameMilestone(project.id, m.id, editingTitle);
                    setEditingId(null);
                  }}
                  className="min-h-[40px] px-3 bg-cobalt-600 text-sand-50 text-[14px] cursor-pointer"
                >
                  Save
                </button>
              </div>
            ) : isBuilder ? (
              <button
                type="button"
                onClick={() => {
                  setEditingId(m.id);
                  setEditingTitle(m.title);
                }}
                className="text-left text-[16px] font-medium text-cobalt-800 hover:underline cursor-pointer"
                title="Click to rename"
              >
                {m.title}
              </button>
            ) : (
              <span className="text-[16px] font-medium text-cobalt-800">{m.title}</span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 relative">
            {isBuilder ? (
              <>
                <button
                  type="button"
                  onClick={() => cycleStatus(m)}
                  disabled={m.status === 'approved'}
                  className={`min-h-[40px] px-3.5 border text-[14px] font-medium ${statusStyle} ${
                    m.status === 'approved' ? 'cursor-default' : 'cursor-pointer'
                  }`}
                >
                  {STATUS_LABELS[m.status]}
                </button>
                <button
                  type="button"
                  onClick={() => setMenuOpenId(menuOpenId === m.id ? null : m.id)}
                  aria-label={`More actions for ${m.title}`}
                  className="min-h-[40px] px-3 border border-sand-400 bg-sand-50 text-cobalt-800 text-[14px] cursor-pointer"
                >
                  ...
                </button>
                {menuOpenId === m.id && (
                  <div className="absolute right-0 top-11 z-20 bg-sand-50 border-2 border-cobalt-800 shadow-paper p-1.5 min-w-[140px]">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(m.id);
                        setEditingTitle(m.title);
                        setMenuOpenId(null);
                      }}
                      className="w-full text-left min-h-[40px] px-3 text-[14px] text-cobalt-800 hover:bg-sand-200 cursor-pointer"
                    >
                      Rename
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        deleteMilestone(project.id, m.id);
                        setMenuOpenId(null);
                      }}
                      className="w-full text-left min-h-[40px] px-3 text-[14px] text-terracotta-700 hover:bg-sand-200 cursor-pointer"
                    >
                      Delete step
                    </button>
                  </div>
                )}
              </>
            ) : m.status === 'approved' ? (
              <span className="min-h-[40px] inline-flex items-center px-3.5 bg-cobalt-800 text-sand-50 text-[14px] font-medium">
                Approved{m.approved_at ? ` · ${m.approved_at.slice(0, 10)}` : ''}
              </span>
            ) : m.status === 'done' ? (
              <button
                type="button"
                onClick={() => approveMilestone(project.id, m.id)}
                className="min-h-[40px] px-4 bg-terracotta-600 text-sand-50 border border-cobalt-950 text-[14px] font-medium hover:bg-terracotta-700 cursor-pointer"
              >
                Approve
              </button>
            ) : (
              <span className={`min-h-[40px] inline-flex items-center px-3.5 border text-[14px] ${statusStyle}`}>
                {STATUS_LABELS[m.status]}
              </span>
            )}

            {!isBuilder && (
              <button
                type="button"
                onClick={() => onAskStepQuestion(m.title)}
                className="min-h-[40px] px-3 border border-cobalt-800 bg-sand-50 text-cobalt-800 text-[14px] hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
              >
                Ask a question
              </button>
            )}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() =>
              setExpandedStepIds((prev) => ({ ...prev, [m.id]: !prev[m.id] }))
            }
            className="min-h-[40px] px-2 text-[14px] text-cobalt-600 font-medium cursor-pointer"
          >
            {isExpanded ? "Hide what's included" : "What's included"}
          </button>
        </div>

        {isExpanded && (
          <ul className="pl-4 space-y-1 text-[14px] text-cobalt-800 border-t border-sand-400 pt-2">
            {includedLines.length > 0 ? (
              includedLines.map((line, i) => <li key={i}>• {line}</li>)
            ) : (
              <li>• Agreed scope for {m.title}</li>
            )}
          </ul>
        )}
      </li>
    );
  };

  return (
    <div className="space-y-6">
      {/* Builder top-right export buttons */}
      {isBuilder && (
        <div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="min-h-[40px] px-4 border-2 border-cobalt-800 bg-sand-50 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
          >
            Download PDF
          </button>
          <button
            type="button"
            onClick={handleCopyAsText}
            className="min-h-[40px] px-4 border-2 border-cobalt-800 bg-sand-50 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
          >
            {copiedText ? 'Copied!' : 'Copy as text'}
          </button>
        </div>
      )}

      {/* 3.1 Segmented Progress Bar (the very first thing) */}
      <section
        aria-label="Project progress"
        className="bg-sand-50 border border-sand-400 shadow-paper p-5 sm:p-6 space-y-3"
      >
        <div className="flex items-baseline justify-between gap-4">
          <h2 className="font-display text-2xl font-bold text-cobalt-800">
            {isFrozen ? 'Work progress' : 'Getting the brief clear'}
          </h2>
          <span className="font-display text-3xl font-black text-cobalt-800">
            {displayPercent}%
          </span>
        </div>

        {!isFrozen ? (
          <div className="w-full h-5 bg-sand-200 border border-cobalt-800 overflow-hidden">
            <div
              className="h-full bg-cobalt-600 transition-all duration-300"
              style={{ width: `${project.clarity_score}%` }}
            />
          </div>
        ) : (
          <>
            <div
              className="grid gap-1.5"
              style={{
                gridTemplateColumns: `repeat(${Math.max(1, milestones.length)}, minmax(0, 1fr))`,
              }}
            >
              {milestones.map((m) => {
                if (m.status === 'approved') {
                  return (
                    <div
                      key={m.id}
                      title={`${m.title}: Approved`}
                      className="h-7 bg-cobalt-600 border border-cobalt-950 flex items-center justify-center"
                    >
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                        <path
                          d="M3 7.5L5.8 10.2L11 4"
                          stroke="#FAF5E9"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </div>
                  );
                }
                if (m.status === 'done') {
                  return (
                    <div
                      key={m.id}
                      title={`${m.title}: Done`}
                      className="h-7 texture-hatch-cobalt border border-cobalt-600"
                    />
                  );
                }
                if (m.status === 'in_progress') {
                  return (
                    <div
                      key={m.id}
                      title={`${m.title}: Doing`}
                      className="h-7 texture-stripe-terracotta border border-terracotta-500"
                    />
                  );
                }
                return (
                  <div
                    key={m.id}
                    title={`${m.title}: To do`}
                    className="h-7 bg-sand-50 border border-cobalt-800"
                  />
                );
              })}
            </div>

            {/* Legend: four words only */}
            <div className="flex flex-wrap gap-4 text-[13px] text-cobalt-800 pt-1">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-cobalt-600 inline-block border border-cobalt-950" />
                Approved
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 texture-hatch-cobalt inline-block border border-cobalt-600" />
                Done
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 texture-stripe-terracotta inline-block border border-terracotta-500" />
                Doing
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-3.5 h-3.5 bg-sand-50 inline-block border border-cobalt-800" />
                To do
              </span>
            </div>
          </>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <p className="text-[15px] text-cobalt-800">
            {!isFrozen
              ? `${project.clarity_score}% complete. ${criticalOpenCount} important question(s) still open.`
              : `${doneSteps.length} of ${milestones.length} steps finished · ${leftSteps.length} left · ${workingDaysCount} working days left`}
          </p>

          {isFrozen && (
            <span
              className={`px-3 py-1 text-[13px] font-semibold ${
                health.status === 'at_risk'
                  ? 'bg-terracotta-600 text-sand-50'
                  : 'bg-cobalt-600 text-sand-50'
              }`}
            >
              {health.status === 'at_risk' ? 'At risk' : 'On track'}
            </span>
          )}
        </div>

        {isFrozen && health.status === 'at_risk' && (
          <p className="text-[14px] text-terracotta-700">{health.reason}</p>
        )}
      </section>

      {/* 3.2 Next step card */}
      <NextStepCard
        bundle={bundle}
        role={role}
        onSelectTab={onSelectTab}
        onFreeze={() => freezeBrief(project.id)}
        onCloseProject={() => closeProject(project.id)}
      />

      {/* 3.3 What is done and what is left */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-400 pb-3">
          <h3 className="font-display text-xl font-bold text-cobalt-800">
            Left to do ({leftSteps.length})
          </h3>
          <span className="text-[14px] text-cobalt-800">
            Deadline {project.deadline_iso} · {workingDaysCount} working days left
          </span>
        </div>

        {leftSteps.length === 0 ? (
          <p className="text-[15px] text-cobalt-800">No steps left to do.</p>
        ) : (
          <ul className="space-y-2.5">{leftSteps.map(renderStepRow)}</ul>
        )}

        {isBuilder && (
          <form onSubmit={handleAddStep} className="flex gap-2">
            <input
              value={newStep}
              onChange={(e) => setNewStep(e.target.value)}
              placeholder="Add a step, e.g. Set up custom domain"
              className="flex-1 min-h-[42px] border-2 border-cobalt-800 bg-sand-100 px-3 text-[15px] text-cobalt-800"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
            >
              + Add step
            </button>
          </form>
        )}

        <div className="pt-4 border-t border-sand-400 space-y-3">
          <h3 className="font-display text-xl font-bold text-cobalt-800">
            Done ({doneSteps.length})
          </h3>
          {doneSteps.length === 0 ? (
            <p className="text-[15px] text-cobalt-800">No finished steps yet.</p>
          ) : (
            <ul className="space-y-2.5">{doneSteps.map(renderStepRow)}</ul>
          )}
        </div>
      </section>

      {/* 3.4 Latest update */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-xl font-bold text-cobalt-800">Latest update</h3>
          <button
            type="button"
            onClick={() => onSelectTab('updates')}
            className="min-h-[40px] px-3 text-[14px] text-cobalt-600 font-medium cursor-pointer"
          >
            All updates
          </button>
        </div>

        {!latestUpdate ? (
          <p className="text-[15px] text-cobalt-800">
            {isBuilder ? 'No updates yet. Post your first one in Updates.' : 'No updates posted yet.'}
          </p>
        ) : (
          <div className="flex flex-col sm:flex-row gap-4">
            {latestMediaUrl && (
              <div className="sm:w-40 shrink-0 border border-sand-400 bg-cobalt-800 overflow-hidden">
                <img
                  src={latestMediaUrl}
                  alt={`Latest update ${latestUpdate.date}`}
                  className="w-full h-28 object-cover"
                />
              </div>
            )}
            <div className="flex-1 space-y-2">
              <span className="font-mono text-[13px] text-cobalt-600 block">
                {latestUpdate.date}
              </span>
              <p className="text-[16px] text-cobalt-800">
                {isBuilder ? latestUpdate.note : latestUpdate.client_summary}
              </p>

              {!isBuilder && (
                <div className="space-y-2 pt-1">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        reactToDailyUpdate(project.id, latestUpdate.id, 'looks_good')
                      }
                      className="min-h-[40px] px-4 bg-cobalt-600 text-sand-50 text-[14px] font-medium cursor-pointer"
                    >
                      Looks good
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowChangeBox((s) => !s)}
                      className="min-h-[40px] px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium cursor-pointer"
                    >
                      Suggest a change
                    </button>
                  </div>
                  {showChangeBox && (
                    <div className="flex gap-2">
                      <input
                        value={changeText}
                        onChange={(e) => setChangeText(e.target.value)}
                        placeholder="What would you like changed?"
                        className="flex-1 min-h-[40px] border border-cobalt-800 bg-sand-100 px-3 text-[14px]"
                      />
                      <button
                        type="button"
                        onClick={async () => {
                          if (!changeText.trim()) return;
                          await reactToDailyUpdate(
                            project.id,
                            latestUpdate.id,
                            'suggest_change',
                            changeText
                          );
                          await submitFeedback(project.id, {
                            target_type: 'update',
                            target_id: latestUpdate.id,
                            target_label: `Update ${latestUpdate.date}`,
                            text: changeText,
                          });
                          setChangeText('');
                          setShowChangeBox(false);
                        }}
                        className="min-h-[40px] px-4 bg-terracotta-600 text-sand-50 text-[14px] cursor-pointer"
                      >
                        Send
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* 3.5 Requests */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-4">
        <h3 className="font-display text-xl font-bold text-cobalt-800">
          {isBuilder ? 'Change requests' : 'Your requests'}
        </h3>

        {feedback.length === 0 ? (
          <p className="text-[15px] text-cobalt-800">
            {isBuilder ? 'No change requests.' : 'You have not sent any requests yet.'}
          </p>
        ) : (
          <ul className="space-y-3">
            {feedback.map((fb) => {
              const plainLabel =
                fb.classification === 'change_request'
                  ? 'New request'
                  : fb.classification === 'tweak'
                    ? 'Small tweak'
                    : 'Not sure';
              const clientStatus = !fb.decision
                ? 'Waiting'
                : fb.decision === 'accepted'
                  ? 'Accepted'
                  : fb.decision === 'priced'
                    ? `Priced at ${fb.price_amount || '₹—'}`
                    : 'Declined';

              return (
                <li key={fb.id} className="bg-sand-100 border border-sand-400 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`px-2.5 py-0.5 text-[13px] font-medium ${
                        fb.classification === 'change_request'
                          ? 'bg-terracotta-600 text-sand-50'
                          : 'bg-cobalt-600 text-sand-50'
                      }`}
                    >
                      {isBuilder ? plainLabel : clientStatus}
                    </span>
                    <span className="text-[13px] text-cobalt-800/80">On: {fb.target_label}</span>
                  </div>

                  <p className="text-[16px] text-cobalt-800">&ldquo;{fb.text}&rdquo;</p>

                  {isBuilder && fb.decision && (
                    <p className="text-[14px] font-semibold text-cobalt-600">
                      Decision: {clientStatus}
                    </p>
                  )}

                  {isBuilder && !fb.decision && fb.classification !== 'tweak' && (
                    <div className="space-y-2">
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => decideChangeRequest(project.id, fb.id, 'accepted')}
                          className="min-h-[40px] px-4 bg-terracotta-600 text-sand-50 text-[14px] font-medium cursor-pointer"
                        >
                          Accept
                        </button>
                        <button
                          type="button"
                          onClick={() => setPricingId(pricingId === fb.id ? null : fb.id)}
                          className="min-h-[40px] px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium cursor-pointer"
                        >
                          Set a price
                        </button>
                        <button
                          type="button"
                          onClick={() => decideChangeRequest(project.id, fb.id, 'declined')}
                          className="min-h-[40px] px-4 border border-cobalt-800 text-cobalt-800 text-[14px] cursor-pointer"
                        >
                          Decline
                        </button>
                      </div>

                      {pricingId === fb.id && (
                        <div className="flex gap-2">
                          <input
                            value={priceText}
                            onChange={(e) => setPriceText(e.target.value)}
                            placeholder="Amount, e.g. ₹4,500"
                            className="min-h-[40px] border border-cobalt-800 bg-sand-50 px-3 text-[14px]"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              await decideChangeRequest(
                                project.id,
                                fb.id,
                                'priced',
                                priceText.trim() || '₹4,500'
                              );
                              setPricingId(null);
                              setPriceText('');
                            }}
                            className="min-h-[40px] px-4 bg-cobalt-600 text-sand-50 text-[14px] cursor-pointer"
                          >
                            Save price
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 3.6 History (collapsed by default) */}
      <section className="bg-sand-50 border border-sand-400 p-4">
        <button
          type="button"
          onClick={() => setShowHistory((s) => !s)}
          className="min-h-[40px] w-full flex items-center justify-between text-[16px] font-semibold text-cobalt-800 cursor-pointer"
        >
          <span>History ({activity_log.length})</span>
          <span className="text-[14px] text-cobalt-600">{showHistory ? 'Hide' : 'Show'}</span>
        </button>

        {showHistory && (
          <div className="mt-4 pt-4 border-t border-sand-400 space-y-4">
            <div className="flex items-center gap-2">
              <label htmlFor="ov-history-filter" className="text-[14px] text-cobalt-800">
                Show:
              </label>
              <select
                id="ov-history-filter"
                value={historyFilter}
                onChange={(e) =>
                  setHistoryFilter(e.target.value as 'all' | 'builder' | 'client' | 'system')
                }
                className="min-h-[40px] border border-cobalt-800 bg-sand-100 px-3 text-[14px] text-cobalt-800"
              >
                <option value="all">Everything</option>
                <option value="builder">Me</option>
                <option value="client">Client</option>
                <option value="system">Auto</option>
              </select>
            </div>

            <ul className="space-y-2.5 max-h-80 overflow-y-auto">
              {filteredHistory.map((entry) => (
                <li key={entry.id} className="border-l-2 border-cobalt-600 pl-3 py-1 text-[14px]">
                  <p className="text-cobalt-800">
                    <strong>{entry.action}:</strong> {entry.detail}
                  </p>
                  <p className="text-[13px] text-cobalt-800/75">
                    {entry.actor === 'builder' ? 'Me' : entry.actor === 'system' ? 'Auto' : 'Client'} ·{' '}
                    {new Date(entry.created_at).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}
