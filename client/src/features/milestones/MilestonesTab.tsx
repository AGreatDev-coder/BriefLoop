import React, { useMemo, useState } from 'react';
import { addDays, eachDayOfInterval, format, parseISO } from 'date-fns';
import { MilestoneRecord, ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';
import { ConfirmedGlyph, WaxSealDot } from '../../components/Glyphs';
import { StampButton } from '../../components/PaperPrimitives';

interface Props {
  bundle: ProjectBundle;
  isClient: boolean;
}

export default function MilestonesTab({ bundle, isClient }: Props) {
  const {
    addMilestone,
    renameMilestone,
    deleteMilestone,
    updateMilestoneStatus,
    reorderMilestones,
    approveMilestone,
  } = useAppStore();

  const { project, milestones } = bundle;
  const [newTitle, setNewTitle] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const workingDays = useMemo(() => {
    const start = parseISO(project.created_at.slice(0, 10));
    const end = parseISO(project.deadline_iso || format(addDays(start, 14), 'yyyy-MM-dd'));
    if (start > end) return [];
    const offSet = new Set(project.off_days);
    return eachDayOfInterval({ start, end })
      .map((d) => format(d, 'yyyy-MM-dd'))
      .filter((d) => !offSet.has(d));
  }, [project.created_at, project.deadline_iso, project.off_days]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await addMilestone(project.id, newTitle);
    setNewTitle('');
  };

  const moveMilestone = async (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= milestones.length) return;
    const next = [...milestones];
    const [item] = next.splice(idx, 1);
    next.splice(target, 0, item);
    await reorderMilestones(
      project.id,
      next.map((m) => m.id)
    );
  };

  return (
    <div className="space-y-6">
      {project.status === 'closed' && (
        <div className="bg-cobalt-600 text-sand-50 border-2 border-cobalt-950 p-6 shadow-paper-lg flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-block bg-terracotta-600 text-sand-50 font-mono text-xs uppercase tracking-[0.2em] px-3 py-1 -rotate-2">
              CLOSED
            </span>
            <h3 className="mt-2 font-display text-3xl font-black">
              All milestones approved! Project cleanly closed.
            </h3>
          </div>
          <WaxSealDot variant="approved" />
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 paper-sheet p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-sand-400 pb-3">
            <h3 className="font-display text-2xl font-bold text-cobalt-800">Project Milestones</h3>
            <span className="font-mono text-xs text-cobalt-600">
              {milestones.filter((m) => m.status === 'approved').length}/{milestones.length} approved
            </span>
          </div>

          <ul className="space-y-3">
            {milestones.map((m, idx) => (
              <li
                key={m.id}
                className="p-3.5 border border-sand-400 bg-sand-200/60 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-1">
                    <WaxSealDot variant={m.status} />
                    <span className="font-mono text-xs text-terracotta-700">M{idx + 1}</span>
                    {editingId === m.id ? (
                      <div className="flex gap-2 flex-1">
                        <input
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          className="flex-1 border border-cobalt-800 bg-sand-50 px-2 py-1 text-sm text-cobalt-800"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            await renameMilestone(project.id, m.id, editingTitle);
                            setEditingId(null);
                          }}
                          className="font-mono text-[10px] uppercase bg-cobalt-600 text-sand-50 px-2 cursor-pointer"
                        >
                          Save
                        </button>
                      </div>
                    ) : (
                      <span className="font-semibold text-sm sm:text-base text-cobalt-800">
                        {m.title}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!isClient ? (
                      <>
                        <select
                          aria-label={`Status for ${m.title}`}
                          value={m.status}
                          onChange={(e) =>
                            updateMilestoneStatus(
                              project.id,
                              m.id,
                              e.target.value as MilestoneRecord['status']
                            )
                          }
                          className="border border-cobalt-800 bg-sand-50 px-2 py-1 font-mono text-[11px] text-cobalt-800"
                        >
                          <option value="todo">Todo</option>
                          <option value="in_progress">In Progress</option>
                          <option value="done">Done</option>
                          <option value="approved">Approved</option>
                        </select>
                        <button
                          type="button"
                          onClick={() => moveMilestone(idx, -1)}
                          className="font-mono text-xs border border-sand-400 px-1.5 py-0.5 text-cobalt-800 cursor-pointer"
                          title="Move up"
                        >
                          &uarr;
                        </button>
                        <button
                          type="button"
                          onClick={() => moveMilestone(idx, 1)}
                          className="font-mono text-xs border border-sand-400 px-1.5 py-0.5 text-cobalt-800 cursor-pointer"
                          title="Move down"
                        >
                          &darr;
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(m.id);
                            setEditingTitle(m.title);
                          }}
                          className="font-mono text-[10px] uppercase underline text-cobalt-600 cursor-pointer"
                        >
                          Rename
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteMilestone(project.id, m.id)}
                          className="font-mono text-[10px] uppercase underline text-terracotta-700 cursor-pointer"
                        >
                          Del
                        </button>
                      </>
                    ) : m.status === 'approved' ? (
                      <ConfirmedGlyph label="Approved" />
                    ) : (
                      <StampButton
                        variant="cobalt"
                        className="text-[11px]"
                        onClick={() => approveMilestone(project.id, m.id)}
                      >
                        Approve Milestone
                      </StampButton>
                    )}
                  </div>
                </div>

                {m.notes.length > 0 && (
                  <ul className="pl-6 space-y-1 text-xs text-cobalt-800">
                    {m.notes.map((n, ni) => (
                      <li key={ni} className="italic">
                        • {n}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>

          {!isClient && (
            <form onSubmit={handleAdd} className="pt-3 border-t border-sand-400 flex gap-2">
              <input
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="Add new milestone..."
                className="flex-1 border-2 border-cobalt-800 bg-sand-50 px-3 py-2 text-sm text-cobalt-800"
              />
              <StampButton type="submit" variant="cobalt">
                + Add
              </StampButton>
            </form>
          )}
        </div>

        <div className="lg:col-span-4 paper-sheet p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
            Delivery Cadence
          </p>
          <h4 className="mt-1 font-display text-xl font-bold text-cobalt-800">
            {workingDays.length} Working Days Left
          </h4>
          <p className="mt-1 font-mono text-xs text-cobalt-800">
            Target deadline: {project.deadline_iso} ({project.off_days.length} off-day(s) excluded)
          </p>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {workingDays.slice(0, 14).map((d) => (
              <span
                key={d}
                className="font-mono text-[10px] bg-sand-200 border border-sand-400 px-2 py-0.5 text-cobalt-800"
              >
                {d.slice(5)}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
