import React, { useState, useEffect } from 'react';
import type { ProjectBundle } from '../../api/types';
import { computeBundleProgressPercent } from '../../api/buildScore';
import { useAppStore } from '../../store/useAppStore';
import { StampButton } from '../../components/PaperPrimitives';

interface QuickUpdateModalProps {
  bundle: ProjectBundle | null;
  onClose: () => void;
}

export const QuickUpdateModal: React.FC<QuickUpdateModalProps> = ({ bundle, onClose }) => {
  const { postDailyUpdate, fetchDashboardData } = useAppStore();

  const [workCompleted, setWorkCompleted] = useState('');
  const [progressPercent, setProgressPercent] = useState(0);
  const [pendingTasks, setPendingTasks] = useState('');
  const [blockers, setBlockers] = useState('');
  const [nextActions, setNextActions] = useState('');
  const [suggestedMilestoneId, setSuggestedMilestoneId] = useState('');
  const [markMilestoneDone, setMarkMilestoneDone] = useState(false);
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!bundle) return;
    setProgressPercent(computeBundleProgressPercent(bundle));
    const activeMilestone = bundle.milestones.find((m) => m.status !== 'done' && m.status !== 'approved');
    setSuggestedMilestoneId(activeMilestone?.id ?? '');
    setMarkMilestoneDone(false);
    setWorkCompleted('');
    setPendingTasks('');
    setBlockers('');
    setNextActions('');
    setMediaFile(null);
    setError(null);
  }, [bundle]);

  if (!bundle) return null;

  const { project, milestones } = bundle;
  const openMilestones = milestones.filter((m) => m.status !== 'done' && m.status !== 'approved');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!workCompleted.trim()) {
      setError('Please describe the work completed today.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const today = new Date().toISOString().slice(0, 10);
      const summaryParts = [workCompleted.trim()];
      if (pendingTasks.trim()) summaryParts.push(`Pending: ${pendingTasks.trim()}`);
      if (blockers.trim()) summaryParts.push(`Blockers: ${blockers.trim()}`);
      if (nextActions.trim()) summaryParts.push(`Next: ${nextActions.trim()}`);

      await postDailyUpdate(project.id, {
        date: today,
        note: workCompleted.trim(),
        client_summary: summaryParts.join(' · '),
        mediaFile,
        suggested_milestone_id: suggestedMilestoneId || undefined,
        suggested_status: suggestedMilestoneId ? (markMilestoneDone ? 'done' : 'in_progress') : undefined,
        pending_tasks: pendingTasks.trim() || undefined,
        blockers: blockers.trim() || undefined,
        next_actions: nextActions.trim() || undefined,
        progress_percent: progressPercent,
      });

      await fetchDashboardData();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send update.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cobalt-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-update-title"
    >
      <div className="paper-sheet w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-sm p-6 border border-cobalt-800/30">
        <div className="flex items-start justify-between gap-4 border-b border-cobalt-800/15 pb-4 mb-5">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-terracotta-700 font-bold">
              Daily Client Update (30% Rating Factor)
            </div>
            <h2 id="quick-update-title" className="text-xl font-bold text-cobalt-950 mt-1">
              {project.title}
            </h2>
            <p className="text-xs font-mono text-cobalt-800/75 mt-0.5">
              Client: {project.client_name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-mono uppercase tracking-wider px-2.5 py-1 border border-cobalt-800/25 text-cobalt-950 hover:bg-sand-200 rounded-sm"
          >
            Close
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1.5">
              Work Completed Today *
            </label>
            <textarea
              rows={3}
              value={workCompleted}
              onChange={(e) => setWorkCompleted(e.target.value)}
              placeholder="Summarize what you built, fixed, or shipped today..."
              className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/25 rounded-sm text-cobalt-950 focus:outline-none focus:border-terracotta-600"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1.5">
                <label htmlFor="quick-progress">Current Progress</label>
                <span className="text-terracotta-700 font-bold">{progressPercent}%</span>
              </div>
              <input
                id="quick-progress"
                type="range"
                min={0}
                max={100}
                step={5}
                value={progressPercent}
                onChange={(e) => setProgressPercent(Number(e.target.value))}
                className="w-full accent-terracotta-600"
              />
            </div>

            {openMilestones.length > 0 && (
              <div>
                <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1.5">
                  Active Milestone
                </label>
                <select
                  value={suggestedMilestoneId}
                  onChange={(e) => setSuggestedMilestoneId(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs font-mono bg-sand-100 border border-cobalt-800/25 rounded-sm text-cobalt-950 focus:outline-none focus:border-terracotta-600"
                >
                  <option value="">No milestone link</option>
                  {openMilestones.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.title}
                    </option>
                  ))}
                </select>
                {suggestedMilestoneId && (
                  <label className="flex items-center gap-2 mt-2 text-xs text-cobalt-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={markMilestoneDone}
                      onChange={(e) => setMarkMilestoneDone(e.target.checked)}
                      className="accent-terracotta-600"
                    />
                    <span>Mark this milestone complete</span>
                  </label>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1.5">
                Pending Tasks
              </label>
              <input
                type="text"
                value={pendingTasks}
                onChange={(e) => setPendingTasks(e.target.value)}
                placeholder="Remaining items for current sprint"
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/25 rounded-sm text-cobalt-950 focus:outline-none focus:border-terracotta-600"
              />
            </div>

            <div>
              <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1.5">
                Blockers (if any)
              </label>
              <input
                type="text"
                value={blockers}
                onChange={(e) => setBlockers(e.target.value)}
                placeholder="Waiting on assets, API keys, etc."
                className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/25 rounded-sm text-cobalt-950 focus:outline-none focus:border-terracotta-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1.5">
              Next Planned Actions
            </label>
            <input
              type="text"
              value={nextActions}
              onChange={(e) => setNextActions(e.target.value)}
              placeholder="What you will tackle in the next session"
              className="w-full px-3 py-2 text-sm bg-sand-100 border border-cobalt-800/25 rounded-sm text-cobalt-950 focus:outline-none focus:border-terracotta-600"
            />
          </div>

          <div>
            <label className="block text-xs font-mono uppercase tracking-wider text-cobalt-950 font-semibold mb-1.5">
              Optional Proof Attachment
            </label>
            <input
              type="file"
              accept="image/*,video/*,.pdf"
              onChange={(e) => setMediaFile(e.target.files?.[0] ?? null)}
              className="block w-full text-xs font-mono text-cobalt-800 file:mr-3 file:py-1.5 file:px-3 file:rounded-sm file:border file:border-cobalt-800/30 file:text-xs file:font-mono file:bg-sand-200 file:text-cobalt-950 hover:file:bg-sand-400/40"
            />
          </div>

          {error && (
            <div className="p-2.5 text-xs font-mono bg-terracotta-500/15 border border-terracotta-600 text-terracotta-700 rounded-sm">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-cobalt-800/15">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-mono uppercase tracking-wider text-cobalt-800 hover:text-cobalt-950"
            >
              Cancel
            </button>
            <StampButton type="submit" disabled={submitting} variant="terracotta">
              {submitting ? 'Sending...' : 'Send Client Update'}
            </StampButton>
          </div>
        </form>
      </div>
    </div>
  );
};
