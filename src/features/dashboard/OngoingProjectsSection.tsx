import React from 'react';
import { useNavigate } from 'react-router-dom';
import type { ProjectBundle, MilestoneRecord } from '../../api/types';
import { computeBundleProgressPercent } from '../../api/buildScore';
import { StampButton } from '../../components/PaperPrimitives';

interface OngoingProjectsSectionProps {
  bundles: ProjectBundle[];
  onOpenQuickUpdate: (bundle: ProjectBundle) => void;
  onTogglePause: (projectId: string) => Promise<void>;
  onMarkMilestoneComplete: (projectId: string, milestone: MilestoneRecord) => Promise<void>;
  onDeleteProject: (projectId: string) => Promise<void>;
}

function getRemainingDays(deadlineAt?: string): number | null {
  if (!deadlineAt) return null;
  const end = new Date(deadlineAt).getTime();
  if (Number.isNaN(end)) return null;
  const diffMs = end - Date.now();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function getLastUpdateText(bundle: ProjectBundle): string {
  if (bundle.daily_updates.length === 0) return 'No updates sent yet';
  const sorted = [...bundle.daily_updates].sort((a, b) => (b.created_at || b.date).localeCompare(a.created_at || a.date));
  const latest = sorted[0];
  return `${latest.date}`;
}

function isUpdateDueTodayMissing(bundle: ProjectBundle): boolean {
  if (bundle.project.paused || bundle.project.cancelled || bundle.project.status === 'closed') return false;
  const now = new Date();
  const todayStr = now.toISOString().slice(0, 10);
  const workingDays = bundle.project.working_days ?? [1, 2, 3, 4, 5];
  if (!workingDays.includes(now.getDay())) return false;
  const hasTodayUpdate = bundle.daily_updates.some((u) => u.date === todayStr);
  return !hasTodayUpdate;
}

function getOngoingStatus(bundle: ProjectBundle): {
  label: 'On Track' | 'Needs Attention' | 'Overdue' | 'Paused';
  badgeClass: string;
} {
  if (bundle.project.paused) {
    return {
      label: 'Paused',
      badgeClass: 'bg-sand-200 text-cobalt-800 border-cobalt-800/30',
    };
  }
  const remaining = getRemainingDays(bundle.project.deadline_iso);
  if (remaining !== null && remaining < 0) {
    return {
      label: 'Overdue',
      badgeClass: 'bg-terracotta-500/20 text-terracotta-700 border-terracotta-600',
    };
  }
  if (isUpdateDueTodayMissing(bundle) || (remaining !== null && remaining <= 2)) {
    return {
      label: 'Needs Attention',
      badgeClass: 'bg-terracotta-300/30 text-terracotta-700 border-terracotta-500',
    };
  }
  return {
    label: 'On Track',
    badgeClass: 'bg-cobalt-800/10 text-cobalt-950 border-cobalt-800/30',
  };
}

export const OngoingProjectsSection: React.FC<OngoingProjectsSectionProps> = ({
  bundles,
  onOpenQuickUpdate,
  onTogglePause,
  onMarkMilestoneComplete,
  onDeleteProject,
}) => {
  const navigate = useNavigate();

  if (bundles.length === 0) {
    return (
      <section className="paper-sheet rounded-sm p-8 text-center">
        <div className="text-[11px] font-mono uppercase tracking-[0.18em] text-cobalt-800/70">
          Ongoing Projects
        </div>
        <h3 className="text-lg font-bold text-cobalt-950 mt-2">No active projects right now</h3>
        <p className="text-sm text-cobalt-800/80 mt-1 max-w-md mx-auto">
          Create a new brief, load the sample project, or accept an incoming project request below.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-sand-200/80">
            Active Delivery Queue
          </span>
          <h2 className="text-xl font-bold text-sand-50">
            Ongoing Projects ({bundles.length})
          </h2>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {bundles.map((bundle) => {
          const { project, milestones } = bundle;
          const progress = computeBundleProgressPercent(bundle);
          const remaining = getRemainingDays(bundle.project.deadline_iso);
          const status = getOngoingStatus(bundle);
          const currentMilestone = milestones.find((m) => m.status !== 'done' && m.status !== 'approved');
          const lastUpdate = getLastUpdateText(bundle);

          return (
            <article
              key={project.id}
              className="paper-sheet rounded-sm p-5 flex flex-col justify-between gap-4 border border-cobalt-800/20"
            >
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 bg-sand-200 text-cobalt-950 rounded-sm">
                        {project.project_type || 'General'}
                      </span>
                      <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 bg-cobalt-800/10 text-cobalt-950 border border-cobalt-800/20 rounded-sm font-semibold">
                        Weight: {project.project_weight ?? 'Medium'}
                      </span>
                      <span className={`text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 border rounded-sm font-bold ${status.badgeClass}`}>
                        {status.label}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-cobalt-950 mt-2 leading-snug">
                      {project.title}
                    </h3>
                    <p className="text-xs font-mono text-cobalt-800/80 mt-0.5">
                      Client: {project.client_name}
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="text-2xl font-mono font-bold text-cobalt-950">{progress}%</div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70">
                      Complete
                    </div>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="mt-3 w-full h-2.5 bg-sand-200 rounded-sm overflow-hidden border border-cobalt-800/15">
                  <div
                    className={`h-full transition-all ${
                      status.label === 'Overdue'
                        ? 'bg-terracotta-600'
                        : status.label === 'Paused'
                        ? 'bg-cobalt-600/50'
                        : 'bg-cobalt-800'
                    }`}
                    style={{ width: `${progress}%` }}
                  />
                </div>

                {/* Key metadata grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 mt-4 pt-3 border-t border-cobalt-800/15 text-xs">
                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/65">
                      Start Date
                    </div>
                    <div className="font-mono font-semibold text-cobalt-950 mt-0.5">
                      {project.created_at.slice(0, 10)}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/65">
                      Deadline
                    </div>
                    <div className="font-mono font-semibold text-cobalt-950 mt-0.5">
                      {project.deadline_iso ? project.deadline_iso.slice(0, 10) : 'Not set'}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/65">
                      Remaining
                    </div>
                    <div
                      className={`font-mono font-semibold mt-0.5 ${
                        remaining !== null && remaining < 0
                          ? 'text-terracotta-700'
                          : remaining !== null && remaining <= 2
                          ? 'text-terracotta-600'
                          : 'text-cobalt-950'
                      }`}
                    >
                      {remaining === null
                        ? '—'
                        : remaining < 0
                        ? `${Math.abs(remaining)}d overdue`
                        : `${remaining}d left`}
                    </div>
                  </div>

                  <div className="col-span-2 sm:col-span-2">
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/65">
                      Current Milestone
                    </div>
                    <div className="font-semibold text-cobalt-950 mt-0.5 truncate">
                      {currentMilestone ? currentMilestone.title : 'All milestones completed'}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/65">
                      Last Update
                    </div>
                    <div className="font-mono font-semibold text-cobalt-950 mt-0.5">
                      {lastUpdate}
                    </div>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-cobalt-800/15">
                <StampButton
                  variant="terracotta"
                  onClick={() => navigate(`/app/p/${project.id}`)}
                >
                  Open Project
                </StampButton>

                <button
                  type="button"
                  onClick={() => onOpenQuickUpdate(bundle)}
                  className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-terracotta-600 bg-terracotta-500/15 text-terracotta-700 hover:bg-terracotta-500/25 rounded-sm font-semibold"
                >
                  Send Client Update
                </button>

                {currentMilestone && (
                  <button
                    type="button"
                    onClick={() => onMarkMilestoneComplete(project.id, currentMilestone)}
                    className="px-3 py-1.5 text-xs font-mono uppercase tracking-wider border border-cobalt-800/30 bg-sand-100 text-cobalt-950 hover:bg-sand-200 rounded-sm"
                  >
                    Mark Milestone Complete
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onTogglePause(project.id)}
                  className="px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider border border-cobalt-800/25 text-cobalt-800 hover:bg-sand-200 rounded-sm"
                >
                  {project.paused ? 'Resume' : 'Pause'}
                </button>

                <button
                  type="button"
                  onClick={() => onDeleteProject(project.id)}
                  className="ml-auto px-2.5 py-1.5 text-xs font-mono uppercase tracking-wider text-terracotta-700 hover:bg-terracotta-500/10 rounded-sm"
                >
                  Delete
                </button>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
