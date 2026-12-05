import React, { lazy, useMemo, useState } from 'react';
import { eachDayOfInterval, format, parseISO } from 'date-fns';
import { ProjectBundle } from '../../api';
import { computeProjectHealth } from '../../engine/index';
import { WaxSealDot } from '../../components/Glyphs';
import { StampButton } from '../../components/PaperPrimitives';
import { SceneWrapper } from '../../components/three/SceneWrapper';

const FillTubeScene = lazy(() => import('../../components/three/FillTubeScene'));

interface Props {
  bundle: ProjectBundle;
}

export default function ActivityTab({ bundle }: Props) {
  const { project, milestones, daily_updates, activity_log, requirements } = bundle;
  const [actorFilter, setActorFilter] = useState<'all' | 'builder' | 'client' | 'system'>('all');
  const [copiedMd, setCopiedMd] = useState(false);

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

  const doneCount = milestones.filter((m) => m.status === 'done' || m.status === 'approved').length;
  const progress = milestones.length ? Math.round((doneCount / milestones.length) * 100) : 0;

  const filteredLog = activity_log.filter(
    (a) => actorFilter === 'all' || a.actor === actorFilter
  );

  const handleCopyMarkdown = async () => {
    const lines = [
      `# ${project.title} (${project.project_type})`,
      `Client: ${project.client_name} | Clarity: ${project.clarity_score}% | Status: ${project.status}`,
      '',
      '## Confirmed Requirements',
      ...requirements
        .filter((r) => r.tag === 'confirmed')
        .map((r) => `- **${r.title}**: "${r.evidence_quote}"`),
      '',
      '## Milestones',
      ...milestones.map((m, i) => `${i + 1}. [${m.status}] ${m.title}`),
      '',
      '## Definition of Done',
      ...project.definition_of_done.map((d) => `- ${d}`),
    ];
    await navigator.clipboard.writeText(lines.join('\n'));
    setCopiedMd(true);
    setTimeout(() => setCopiedMd(false), 2000);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-cobalt-950 text-sand-100 p-5 border-2 border-cobalt-950 shadow-paper">
          <div className="flex items-center justify-between border-b border-cobalt-400/40 pb-3">
            <span className="font-mono text-xs uppercase tracking-[0.16em]">
              Progress Tube · {progress}%
            </span>
            <span
              className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase px-2.5 py-0.5 ${
                health.status === 'at_risk'
                  ? 'bg-terracotta-600 text-sand-50'
                  : 'bg-cobalt-600 text-sand-50'
              }`}
            >
              <WaxSealDot variant={health.status === 'at_risk' ? 'sand' : 'approved'} />
              {health.status === 'at_risk' ? 'At-Risk' : 'On-Track'}
            </span>
          </div>

          <div className="h-[250px] w-full mt-2">
            <SceneWrapper
              camera={{ position: [0.2, 0.1, 4.3], fov: 40 }}
              fallback={
                <div className="h-full flex flex-col items-center justify-center gap-3">
                  <div className="w-14 h-36 border-2 border-cobalt-400 bg-cobalt-800 flex items-end">
                    <div className="w-full bg-cobalt-600" style={{ height: `${progress}%` }} />
                  </div>
                  <span className="font-mono text-xs text-sand-100">{progress}%</span>
                </div>
              }
            >
              <FillTubeScene progress={progress} isAtRisk={health.status === 'at_risk'} />
            </SceneWrapper>
          </div>

          <p className="mt-3 text-xs text-sand-200 border-t border-cobalt-400/40 pt-3">
            <strong>Gauge Reason:</strong> {health.reason}
          </p>
        </div>

        <div className="paper-sheet p-5 space-y-3 print:hidden">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
            Export Pack
          </p>
          <div className="flex flex-wrap gap-3">
            <StampButton variant="cobalt" onClick={handleCopyMarkdown} className="text-[11px]">
              {copiedMd ? 'Copied Markdown!' : 'Copy Brief as Markdown'}
            </StampButton>
            <StampButton variant="terracotta" onClick={() => window.print()} className="text-[11px]">
              Print / Save PDF
            </StampButton>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 paper-sheet p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-sand-400 pb-3">
          <h3 className="font-display text-2xl font-bold text-cobalt-800">Activity Log</h3>
          <div className="flex flex-wrap gap-1.5 print:hidden">
            {(['all', 'builder', 'client', 'system'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setActorFilter(f)}
                className={`font-mono text-[10px] uppercase px-2.5 py-1 border border-cobalt-800 cursor-pointer ${
                  actorFilter === f ? 'bg-cobalt-600 text-sand-50 font-bold' : 'bg-sand-200 text-cobalt-800'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </div>

        <ul className="mt-4 space-y-3 max-h-[460px] overflow-y-auto pr-1">
          {filteredLog.map((entry) => (
            <li key={entry.id} className="border-l-2 border-cobalt-600 pl-3.5 py-1 text-sm">
              <div className="flex items-center justify-between font-mono text-[10px] uppercase text-terracotta-700">
                <span>
                  {entry.actor} · {entry.action}
                </span>
                <span>{new Date(entry.created_at).toLocaleString()}</span>
              </div>
              <p className="mt-0.5 text-cobalt-800">{entry.detail}</p>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
