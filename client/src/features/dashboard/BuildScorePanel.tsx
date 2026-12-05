import React, { useState } from 'react';
import type { BuildScoreSummary, ProjectWeight } from '../../api/types';

interface Props {
  summary: BuildScoreSummary | null;
}

const WEIGHT_ORDER: ProjectWeight[] = ['Light', 'Medium', 'Heavy', 'Critical'];

export default function BuildScorePanel({ summary }: Props) {
  const [expanded, setExpanded] = useState(true);
  const [selectedTxId, setSelectedTxId] = useState<string | null>(null);

  const rating = summary?.score ?? 1000;
  const level = summary?.level ?? 'Rising';
  const transactions = summary?.transactions ?? [];
  const trend = summary?.trend ?? [{ label: 'Start', score: 1000 }];
  const avgDeadline = summary?.averageDeadlinePerformance ?? 100;
  const avgUpdates = summary?.averageUpdateConsistency ?? 100;
  const weightDist = summary?.weightDistribution ?? {
    Light: 0,
    Medium: 0,
    Heavy: 0,
    Critical: 0,
  };

  const netMovement = transactions.reduce((sum, t) => sum + t.delta, 0);

  const levelBadge =
    rating >= 1200
      ? 'bg-cobalt-600 text-sand-50'
      : rating >= 1000
        ? 'bg-sand-200 text-cobalt-800 border border-cobalt-800'
        : 'bg-terracotta-600 text-sand-50';

  // Auto-scale SVG Rating History Graph
  const chartW = 300;
  const chartH = 84;
  const scores = trend.map((t) => t.score);
  const minVal = Math.min(...scores, 950);
  const maxVal = Math.max(...scores, 1050);
  const span = Math.max(40, maxVal - minVal);

  const points = trend
    .map((pt, idx) => {
      const x = trend.length === 1 ? chartW / 2 : (idx / (trend.length - 1)) * (chartW - 20) + 10;
      const norm = (pt.score - minVal) / span;
      const y = chartH - 12 - norm * (chartH - 24);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <section aria-label="Build Rating" className="space-y-4">
      <div className="bg-sand-50 text-cobalt-800 border-2 border-cobalt-950 shadow-paper-lg p-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          {/* Current Build Rating & Movement */}
          <div className="lg:col-span-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-terracotta-700 font-bold">
                Elo Build Rating
              </p>
              <span className={`px-2.5 py-0.5 text-[11px] font-mono uppercase tracking-wider font-bold ${levelBadge}`}>
                {level}
              </span>
            </div>

            <div className="flex items-baseline gap-2.5">
              <span className="font-display text-5xl font-black text-cobalt-950 tracking-tight">
                {rating}
              </span>
              <span className="font-mono text-sm font-bold text-cobalt-800">BR</span>
              <span
                className={`ml-2 font-mono text-xs font-bold px-2 py-0.5 rounded-sm ${
                  netMovement >= 0
                    ? 'bg-cobalt-800/10 text-cobalt-950'
                    : 'bg-terracotta-500/20 text-terracotta-700'
                }`}
              >
                {netMovement >= 0 ? `+${netMovement}` : netMovement} BR net
              </span>
            </div>

            <p className="text-xs text-cobalt-800/80">
              Dynamic rating driven by Deadline Performance (50%), Daily Updates (30%), and Project Weight (20% impact multiplier).
            </p>
          </div>

          {/* 3 Primary Performance Factors */}
          <div className="lg:col-span-4 grid grid-cols-2 gap-3 border-y lg:border-y-0 lg:border-x border-cobalt-800/15 py-4 lg:py-0 lg:px-5">
            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70">
                Deadline Perf (50%)
              </div>
              <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">
                {avgDeadline}%
              </div>
              <div className="w-full h-1.5 bg-sand-200 mt-1.5 rounded-sm overflow-hidden">
                <div className="h-full bg-cobalt-800" style={{ width: `${avgDeadline}%` }} />
              </div>
            </div>

            <div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70">
                Daily Updates (30%)
              </div>
              <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">
                {avgUpdates}%
              </div>
              <div className="w-full h-1.5 bg-sand-200 mt-1.5 rounded-sm overflow-hidden">
                <div className="h-full bg-terracotta-600" style={{ width: `${avgUpdates}%` }} />
              </div>
            </div>

            <div className="col-span-2 pt-2 border-t border-cobalt-800/10">
              <div className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70 mb-1.5">
                Project Weight Distribution (20% Multiplier)
              </div>
              <div className="flex flex-wrap gap-1.5">
                {WEIGHT_ORDER.map((w) => (
                  <span
                    key={w}
                    className="px-2 py-0.5 text-[10px] font-mono bg-sand-200 text-cobalt-950 rounded-sm"
                  >
                    {w}: {weightDist[w] ?? 0}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Rating History Graph */}
          <div className="lg:col-span-4">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] font-mono uppercase tracking-wider text-cobalt-800/70">
                Rating History Graph
              </span>
              <button
                type="button"
                onClick={() => setExpanded((e) => !e)}
                className="text-[11px] font-mono uppercase tracking-wider text-terracotta-700 hover:underline cursor-pointer"
              >
                {expanded ? 'Hide Ledger' : `Show Ledger (${transactions.length})`}
              </button>
            </div>
            <svg
              viewBox={`0 0 ${chartW} ${chartH}`}
              className="w-full h-20 bg-sand-100 border border-cobalt-800/15 rounded-sm"
              aria-label="Build Rating History Chart"
            >
              <polyline
                fill="none"
                stroke="#1A3BB8"
                strokeWidth="2.5"
                points={points}
              />
              {trend.map((pt, idx) => {
                const x = trend.length === 1 ? chartW / 2 : (idx / (trend.length - 1)) * (chartW - 20) + 10;
                const norm = (pt.score - minVal) / span;
                const y = chartH - 12 - norm * (chartH - 24);
                return (
                  <circle
                    key={idx}
                    cx={x}
                    cy={y}
                    r="3.5"
                    fill="#A8432A"
                    stroke="#FAF5E8"
                    strokeWidth="1.5"
                  />
                );
              })}
            </svg>
          </div>
        </div>

        {/* Rating Transactions Ledger + Clickable Elo Calculation Breakdown */}
        {expanded && (
          <div className="mt-6 pt-5 border-t border-cobalt-800/20">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-mono uppercase tracking-[0.16em] text-cobalt-950 font-bold">
                Rating Transactions ({transactions.length}) — Click any row for exact Elo calculation
              </h3>
            </div>

            {transactions.length === 0 ? (
              <p className="text-xs font-mono text-cobalt-800/75 py-3">
                No completed project rating transactions yet. Close a project or load the sample project to inspect Elo calculations.
              </p>
            ) : (
              <div className="space-y-2">
                {transactions.map((tx) => {
                  const isSelected = selectedTxId === tx.id;
                  const b = tx.calculation_breakdown;

                  return (
                    <div
                      key={tx.id}
                      className="border border-cobalt-800/20 bg-sand-100 rounded-sm overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedTxId(isSelected ? null : tx.id)}
                        className="w-full text-left px-4 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-sand-200/70 transition-colors cursor-pointer"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span
                            className={`font-mono text-xs font-bold px-2 py-0.5 rounded-sm ${
                              tx.delta >= 0
                                ? 'bg-cobalt-800 text-sand-50'
                                : 'bg-terracotta-600 text-sand-50'
                            }`}
                          >
                            {tx.delta >= 0 ? `+${tx.delta}` : tx.delta} BR
                          </span>
                          <span className="font-bold text-sm text-cobalt-950">
                            {tx.project_title}
                          </span>
                          {tx.project_weight && (
                            <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-sand-50 border border-cobalt-800/20 text-cobalt-950 rounded-sm">
                              {tx.project_weight}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-4 text-xs font-mono text-cobalt-800">
                          <span>
                            {tx.previous_score} → <strong className="text-cobalt-950">{tx.current_score} BR</strong>
                          </span>
                          <span className="text-[11px] text-cobalt-800/70">
                            {tx.created_at.slice(0, 10)}
                          </span>
                          <span className="text-[10px] uppercase tracking-wider text-terracotta-700 font-bold">
                            {isSelected ? 'Hide Math' : 'Inspect Math'}
                          </span>
                        </div>
                      </button>

                      {isSelected && (
                        <div className="px-4 py-3 bg-sand-50 border-t border-cobalt-800/15 text-xs space-y-2">
                          <div className="text-cobalt-800/90">{tx.reason}</div>
                          {b ? (
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 font-mono text-[11px]">
                              <div className="col-span-2 sm:col-span-4 p-2 bg-sand-100 border border-cobalt-800/15 rounded-sm text-cobalt-950">
                                <strong>Formula:</strong> New = Old + K × W × (P − E) →{' '}
                                <span className="text-terracotta-700 font-bold">{b.formula}</span>
                              </div>
                              <div>
                                <span className="text-cobalt-800/65 block">Deadline Perf (50%)</span>
                                <strong>{Math.round(b.deadlineScore * 100)}%</strong> ({b.daysDelta >= 0 ? `${b.daysDelta}d early` : `${Math.abs(b.daysDelta)}d late`})
                              </div>
                              <div>
                                <span className="text-cobalt-800/65 block">Daily Updates (30%)</span>
                                <strong>{Math.round(b.updateScore * 100)}%</strong> ({b.timelyUpdates}/{b.requiredUpdateDays} timely)
                              </div>
                              <div>
                                <span className="text-cobalt-800/65 block">Weight Multiplier (W)</span>
                                <strong>{b.W}×</strong> (K = {b.K})
                              </div>
                              <div>
                                <span className="text-cobalt-800/65 block">Actual (P) vs Expected (E)</span>
                                <strong>{b.P}</strong> vs <strong>{b.E}</strong>
                              </div>
                            </div>
                          ) : (
                            <div className="font-mono text-[11px] text-cobalt-800/75">
                              Recorded before detailed breakdown metadata was enabled.
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
