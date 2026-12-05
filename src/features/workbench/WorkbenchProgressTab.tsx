import React, { useMemo, useState } from 'react';
import { addDays, eachDayOfInterval, format, parseISO } from 'date-fns';
import { MilestoneRecord, ProjectBundle } from '../../api';
import { computeProjectHealth } from '../../engine/index';
import { useAppStore } from '../../store/useAppStore';

interface Props {
  bundle: ProjectBundle;
}

const STATUS_CYCLE: Array<MilestoneRecord['status']> = ['todo', 'in_progress', 'done'];
const STATUS_LABELS: Record<MilestoneRecord['status'], string> = {
  todo: 'To do',
  in_progress: 'Doing',
  done: 'Done',
  approved: 'Approved',
};

export default function WorkbenchProgressTab({ bundle }: Props) {
  const {
    addMilestone,
    renameMilestone,
    deleteMilestone,
    updateMilestoneStatus,
    reorderMilestones,
    decideChangeRequest,
  } = useAppStore();

  const { project, milestones, daily_updates, feedback, activity_log, requirements } = bundle;

  const [newStep, setNewStep] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);

  const [pricingId, setPricingId] = useState<string | null>(null);
  const [priceText, setPriceText] = useState('');

  const [showHistory, setShowHistory] = useState(false);
  const [historyFilter, setHistoryFilter] = useState<'all' | 'builder' | 'client' | 'system'>('all');
  const [copiedText, setCopiedText] = useState(false);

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

  const approvedCount = milestones.filter((m) => m.status === 'approved').length;
  const doneOrApprovedCount = milestones.filter(
    (m) => m.status === 'done' || m.status === 'approved'
  ).length;
  const percent = milestones.length
    ? Math.round((doneOrApprovedCount / milestones.length) * 100)
    : 0;

  const cycleStatus = async (m: MilestoneRecord) => {
    if (m.status === 'approved') return;
    const idx = STATUS_CYCLE.indexOf(m.status);
    const next = STATUS_CYCLE[(idx + 1) % STATUS_CYCLE.length];
    await updateMilestoneStatus(project.id, m.id, next);
  };

  const handleDropOn = async (targetId: string) => {
    if (!dragId || dragId === targetId) return;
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
      `Brief ${project.clarity_score}% complete | Progress: ${percent}%`,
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

  return (
    <div className="space-y-6">
      {/* Top right export buttons */}
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <h2 className="font-display text-2xl font-bold text-cobalt-800">Progress</h2>
        <div className="flex flex-wrap gap-2">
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
      </div>

      {/* 1. Plain horizontal progress bar + one sentence */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-3">
        <div className="flex items-center justify-between">
          <span
            className={`text-[14px] font-semibold ${
              health.status === 'at_risk' ? 'text-terracotta-700' : 'text-cobalt-600'
            }`}
          >
            {health.status === 'at_risk' ? 'At risk' : 'On track'}
          </span>
          <span className="text-[16px] font-bold text-cobalt-800">{percent}%</span>
        </div>

        <div className="w-full h-4 bg-sand-200 border border-cobalt-800 overflow-hidden">
          <div
            className={`h-full transition-all duration-300 ${
              health.status === 'at_risk' ? 'bg-terracotta-500' : 'bg-cobalt-600'
            }`}
            style={{ width: `${percent}%` }}
          />
        </div>

        <p className="text-[15px] text-cobalt-800">
          {health.status === 'at_risk'
            ? `At risk. ${health.reason}`
            : `On track. ${approvedCount} of ${milestones.length} steps approved, ${workingDaysCount} days left.`}
        </p>
      </section>

      {/* 2. Steps (was Milestones) */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-sand-400 pb-3">
          <h3 className="font-display text-xl font-bold text-cobalt-800">Steps</h3>
          <span className="text-[14px] text-cobalt-800">
            Deadline: {project.deadline_iso} · {workingDaysCount} working days left
          </span>
        </div>

        {milestones.length === 0 ? (
          <p className="text-[15px] text-cobalt-800">
            No steps yet. Add your first step below.
          </p>
        ) : (
          <ul className="space-y-2.5">
            {milestones.map((m) => {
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
                  draggable
                  onDragStart={() => setDragId(m.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropOn(m.id)}
                  className="bg-sand-100 border border-sand-400 p-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-[200px]">
                    <span
                      className="cursor-grab text-cobalt-800/60 select-none px-1 text-[16px]"
                      title="Drag to reorder"
                      aria-hidden="true"
                    >
                      ::
                    </span>

                    {editingId === m.id ? (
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
                    ) : (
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
                    )}
                  </div>

                  <div className="flex items-center gap-2 relative">
                    <button
                      type="button"
                      onClick={() => cycleStatus(m)}
                      disabled={m.status === 'approved'}
                      className={`min-h-[40px] px-3.5 border text-[14px] font-medium ${statusStyle} ${
                        m.status === 'approved' ? 'cursor-default' : 'cursor-pointer'
                      }`}
                      title={m.status === 'approved' ? 'Approved by client' : 'Click to change status'}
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
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        <form onSubmit={handleAddStep} className="pt-2 flex gap-2">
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
      </section>

      {/* 3. Change requests (was Feedback) */}
      <section className="bg-sand-50 border border-sand-400 shadow-paper p-5 space-y-4">
        <h3 className="font-display text-xl font-bold text-cobalt-800">Change requests</h3>

        {feedback.length === 0 ? (
          <p className="text-[15px] text-cobalt-800">No change requests.</p>
        ) : (
          <ul className="space-y-3">
            {feedback.map((fb) => {
              const plainLabel =
                fb.classification === 'change_request'
                  ? 'New request'
                  : fb.classification === 'tweak'
                    ? 'Small tweak'
                    : 'Not sure';
              const badgeClass =
                fb.classification === 'change_request'
                  ? 'bg-terracotta-600 text-sand-50'
                  : fb.classification === 'tweak'
                    ? 'bg-cobalt-600 text-sand-50'
                    : 'bg-sand-200 text-terracotta-700 border border-terracotta-500';

              return (
                <li key={fb.id} className="bg-sand-100 border border-sand-400 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className={`px-2.5 py-0.5 text-[13px] font-medium ${badgeClass}`}>
                      {plainLabel}
                    </span>
                    <span className="text-[13px] text-cobalt-800/80">On: {fb.target_label}</span>
                  </div>

                  <p className="text-[16px] text-cobalt-800">&ldquo;{fb.text}&rdquo;</p>

                  {fb.decision ? (
                    <p className="text-[14px] font-semibold text-cobalt-600">
                      Decision: {fb.decision}
                      {fb.price_amount ? ` (${fb.price_amount})` : ''}
                    </p>
                  ) : (
                    fb.classification !== 'tweak' && (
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
                          <div className="flex gap-2 pt-1">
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
                    )
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* 4. History (collapsed by default, was Activity) */}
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
              <label htmlFor="wb-history-filter" className="text-[14px] text-cobalt-800">
                Show:
              </label>
              <select
                id="wb-history-filter"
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
