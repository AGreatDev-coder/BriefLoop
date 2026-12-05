import React, { useMemo } from 'react';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { BuildScoreSummary, ProjectBundle } from '../../api';

interface Props {
  bundles: ProjectBundle[];
  buildScore: BuildScoreSummary | null;
}

export default function AnalyticsSection({ bundles, buildScore }: Props) {
  const stats = useMemo(() => {
    const todayStr = new Date().toISOString().slice(0, 10);
    const total = bundles.length;
    const completed = bundles.filter((b) => b.project.status === 'closed');
    const ongoing = bundles.filter((b) => b.project.status !== 'closed');
    const overdue = ongoing.filter(
      (b) => !b.project.paused && b.project.deadline_iso && todayStr > b.project.deadline_iso
    );

    const avgCompletionDays = completed.length
      ? Math.round(
          completed.reduce((sum, b) => {
            const end = b.project.completed_at || b.project.updated_at;
            return (
              sum +
              Math.max(1, differenceInCalendarDays(parseISO(end), parseISO(b.project.created_at)))
            );
          }, 0) / completed.length
        )
      : 0;

    const onTimeCount = completed.filter((b) => {
      const endStr = (b.project.completed_at || b.project.updated_at).slice(0, 10);
      return !b.project.deadline_iso || endStr <= b.project.deadline_iso;
    }).length;
    const onTimePct = completed.length ? Math.round((onTimeCount / completed.length) * 100) : 100;

    // Client communication consistency: updates logged vs missed update penalties
    const totalUpdates = bundles.reduce((s, b) => s + b.daily_updates.length, 0);
    const missedPenalties = (buildScore?.transactions || []).filter((t) =>
      t.event_key.startsWith('missed_update:')
    ).length;
    const consistencyPct =
      totalUpdates + missedPenalties > 0
        ? Math.round((totalUpdates / (totalUpdates + missedPenalties)) * 100)
        : 100;

    return {
      total,
      completed: completed.length,
      ongoing: ongoing.length,
      overdue: overdue.length,
      avgCompletionDays,
      onTimePct,
      consistencyPct,
    };
  }, [bundles, buildScore]);

  const maxBar = Math.max(1, stats.total);

  return (
    <section aria-label="Project Analytics" className="space-y-5">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="paper-sheet p-4">
          <p className="font-mono text-[12px] uppercase text-terracotta-700">Total Projects</p>
          <p className="mt-1 font-display text-4xl font-black text-cobalt-800">{stats.total}</p>
        </div>
        <div className="paper-sheet p-4">
          <p className="font-mono text-[12px] uppercase text-cobalt-600">Ongoing</p>
          <p className="mt-1 font-display text-4xl font-black text-cobalt-800">{stats.ongoing}</p>
        </div>
        <div className="paper-sheet p-4">
          <p className="font-mono text-[12px] uppercase text-cobalt-600">Completed</p>
          <p className="mt-1 font-display text-4xl font-black text-cobalt-800">{stats.completed}</p>
        </div>
        <div className="paper-sheet p-4">
          <p className="font-mono text-[12px] uppercase text-terracotta-700">Overdue</p>
          <p className="mt-1 font-display text-4xl font-black text-terracotta-700">{stats.overdue}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Delivery & Communication Consistency */}
        <div className="paper-sheet p-5 space-y-4">
          <h3 className="font-display text-xl font-bold text-cobalt-800">
            Delivery &amp; Communication
          </h3>

          <div className="space-y-3">
            <div>
              <div className="flex justify-between text-[14px] mb-1">
                <span>On-time delivery rate</span>
                <strong>{stats.onTimePct}%</strong>
              </div>
              <div className="h-3 bg-sand-200 border border-cobalt-800">
                <div className="h-full bg-cobalt-600" style={{ width: `${stats.onTimePct}%` }} />
              </div>
            </div>

            <div>
              <div className="flex justify-between text-[14px] mb-1">
                <span>Daily client update consistency</span>
                <strong>{stats.consistencyPct}%</strong>
              </div>
              <div className="h-3 bg-sand-200 border border-cobalt-800">
                <div
                  className="h-full bg-terracotta-600"
                  style={{ width: `${stats.consistencyPct}%` }}
                />
              </div>
            </div>

            <p className="text-[14px] text-cobalt-800 pt-1">
              Average completion time:{' '}
              <strong>
                {stats.avgCompletionDays > 0 ? `${stats.avgCompletionDays} day(s)` : 'No closed projects yet'}
              </strong>
            </p>
          </div>
        </div>

        {/* Project Breakdown Bar Chart */}
        <div className="paper-sheet p-5 space-y-4">
          <h3 className="font-display text-xl font-bold text-cobalt-800">Portfolio Breakdown</h3>
          <div className="space-y-3 text-[14px]">
            {[
              { label: 'Ongoing', val: stats.ongoing, color: 'bg-cobalt-600' },
              { label: 'Completed', val: stats.completed, color: 'bg-cobalt-800' },
              { label: 'Overdue', val: stats.overdue, color: 'bg-terracotta-600' },
            ].map((row) => (
              <div key={row.label} className="space-y-1">
                <div className="flex justify-between">
                  <span>{row.label}</span>
                  <span className="font-mono">{row.val}</span>
                </div>
                <div className="h-3 bg-sand-200 border border-sand-400">
                  <div
                    className={`h-full ${row.color}`}
                    style={{ width: `${Math.round((row.val / maxBar) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
