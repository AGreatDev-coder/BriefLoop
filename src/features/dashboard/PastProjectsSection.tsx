import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import type { ProjectBundle, ScoreTransactionRecord } from '../../api/types';

interface PastProjectsSectionProps {
  bundles: ProjectBundle[];
  transactions: ScoreTransactionRecord[];
}

export const PastProjectsSection: React.FC<PastProjectsSectionProps> = ({
  bundles,
  transactions,
}) => {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'on_time' | 'late'>('all');
  const [sortBy, setSortBy] = useState<'recent' | 'score' | 'title'>('recent');

  const scoreByProject = useMemo(() => {
    const map = new Map<string, number>();
    for (const tx of transactions) {
      if (!tx.project_id) continue;
      map.set(tx.project_id, (map.get(tx.project_id) ?? 0) + tx.delta);
    }
    return map;
  }, [transactions]);

  const rows = useMemo(() => {
    return bundles
      .map((bundle) => {
        const { project, milestones } = bundle;
        const completedDate = project.completed_at ?? project.updated_at ?? project.created_at;
        const deadlineDate = project.deadline_iso;
        const wasOnTime =
          !deadlineDate || new Date(completedDate).getTime() <= new Date(deadlineDate).getTime();
        const approvalCount = milestones.filter((m) => m.status === 'approved').length;
        const scoreEarned = scoreByProject.get(project.id) ?? 0;

        return {
          bundle,
          completedDate,
          deadlineDate,
          wasOnTime,
          approvalCount,
          scoreEarned,
        };
      })
      .filter((row) => {
        const q = search.trim().toLowerCase();
        if (q) {
          const match =
            row.bundle.project.title.toLowerCase().includes(q) ||
            row.bundle.project.client_name.toLowerCase().includes(q);
          if (!match) return false;
        }
        if (statusFilter === 'on_time' && !row.wasOnTime) return false;
        if (statusFilter === 'late' && row.wasOnTime) return false;
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'score') return b.scoreEarned - a.scoreEarned;
        if (sortBy === 'title') return a.bundle.project.title.localeCompare(b.bundle.project.title);
        return b.completedDate.localeCompare(a.completedDate);
      });
  }, [bundles, scoreByProject, search, statusFilter, sortBy]);

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-sand-200/80">
            Completed Archive
          </span>
          <h2 className="text-xl font-bold text-sand-50">
            Past Projects ({bundles.length})
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search project or client..."
            className="px-3 py-1.5 text-xs font-mono bg-sand-50 text-cobalt-950 border border-cobalt-800/30 rounded-sm focus:outline-none focus:border-terracotta-500"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as 'all' | 'on_time' | 'late')}
            className="px-2.5 py-1.5 text-xs font-mono bg-sand-50 text-cobalt-950 border border-cobalt-800/30 rounded-sm"
          >
            <option value="all">All Outcomes</option>
            <option value="on_time">On Time</option>
            <option value="late">Late Delivery</option>
          </select>
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'recent' | 'score' | 'title')}
            className="px-2.5 py-1.5 text-xs font-mono bg-sand-50 text-cobalt-950 border border-cobalt-800/30 rounded-sm"
          >
            <option value="recent">Sort: Most Recent</option>
            <option value="score">Sort: Score Earned</option>
            <option value="title">Sort: Title A-Z</option>
          </select>
        </div>
      </div>

      {rows.length === 0 ? (
        <div className="paper-sheet rounded-sm p-6 text-center text-sm text-cobalt-800/80">
          {bundles.length === 0
            ? 'No completed projects yet. Closed projects will appear here with their final delivery record.'
            : 'No past projects match your current search or filter.'}
        </div>
      ) : (
        <div className="paper-sheet rounded-sm overflow-x-auto border border-cobalt-800/20">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-cobalt-800/20 bg-sand-100 font-mono uppercase tracking-wider text-cobalt-800/75 text-[10px]">
                <th className="py-3 px-4">Project & Client</th>
                <th className="py-3 px-4">Original Deadline</th>
                <th className="py-3 px-4">Actual Delivery</th>
                <th className="py-3 px-4">Final Status</th>
                <th className="py-3 px-4">Approvals</th>
                <th className="py-3 px-4">Score Earned</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-cobalt-800/10">
              {rows.map(({ bundle, completedDate, deadlineDate, wasOnTime, approvalCount, scoreEarned }) => (
                <tr key={bundle.project.id} className="hover:bg-sand-100/70">
                  <td className="py-3 px-4">
                    <div className="font-bold text-cobalt-950 text-sm">{bundle.project.title}</div>
                    <div className="font-mono text-cobalt-800/75">
                      {bundle.project.client_name} · {bundle.project.project_weight ?? 'Medium'}
                    </div>
                  </td>
                  <td className="py-3 px-4 font-mono text-cobalt-950">
                    {deadlineDate ? deadlineDate.slice(0, 10) : '—'}
                  </td>
                  <td className="py-3 px-4 font-mono text-cobalt-950">
                    {completedDate.slice(0, 10)}
                  </td>
                  <td className="py-3 px-4">
                    <span
                      className={`inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider rounded-sm border font-bold ${
                        wasOnTime
                          ? 'bg-cobalt-800/10 text-cobalt-950 border-cobalt-800/30'
                          : 'bg-terracotta-500/20 text-terracotta-700 border-terracotta-600'
                      }`}
                    >
                      {wasOnTime ? 'Delivered On Time' : 'Delivered Late'}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-mono text-cobalt-950">
                    {approvalCount} / {bundle.milestones.length}
                  </td>
                  <td className="py-3 px-4 font-mono font-bold">
                    <span className={scoreEarned >= 0 ? 'text-cobalt-950' : 'text-terracotta-700'}>
                      {scoreEarned >= 0 ? `+${scoreEarned}` : scoreEarned} BR
                    </span>
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() => navigate(`/app/p/${bundle.project.id}`)}
                      className="px-2.5 py-1 text-[11px] font-mono uppercase tracking-wider border border-cobalt-800/30 text-cobalt-950 hover:bg-sand-200 rounded-sm"
                    >
                      View Archive
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};
