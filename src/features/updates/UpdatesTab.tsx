import React, { lazy, useEffect, useMemo, useState } from 'react';
import { eachDayOfInterval, format, parseISO } from 'date-fns';
import { api, ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';
import { StampButton } from '../../components/PaperPrimitives';
import { WaxSealDot } from '../../components/Glyphs';
import { SceneWrapper } from '../../components/three/SceneWrapper';

const RolodexScene = lazy(() => import('../../components/three/RolodexScene'));

interface Props {
  bundle: ProjectBundle;
  isClient: boolean;
}

export default function UpdatesTab({ bundle, isClient }: Props) {
  const { postDailyUpdate, toggleOffDay, reactToDailyUpdate, updateSettings } = useAppStore();
  const { project, daily_updates, milestones } = bundle;

  const todayStr = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [note, setNote] = useState('');
  const [summary, setSummary] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [suggestedMilestoneId, setSuggestedMilestoneId] = useState('');
  const [suggestedStatus, setSuggestedStatus] = useState<'in_progress' | 'done'>('done');
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);

  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [activeCardIdx, setActiveCardIdx] = useState(0);
  const [reactionComment, setReactionComment] = useState('');
  const [notifEnabled, setNotifEnabled] = useState(false);

  useEffect(() => {
    let alive = true;
    const loadUrls = async () => {
      const next: Record<string, string> = {};
      for (const u of daily_updates) {
        if (u.media_id) {
          const url = await api.getMediaUrl(u.media_id);
          if (url) next[u.media_id] = url;
        }
      }
      if (alive) setMediaUrls(next);
    };
    loadUrls();
    return () => {
      alive = false;
    };
  }, [daily_updates]);

  const timelineCards = useMemo(() => {
    const startStr = daily_updates[0]?.date || project.created_at.slice(0, 10);
    const start = parseISO(startStr);
    const end = parseISO(todayStr);
    if (start > end) return [];

    const allDays = eachDayOfInterval({ start, end });
    const updateByDate = new Map(daily_updates.map((u) => [u.date, u]));
    const offSet = new Set(project.off_days);

    return allDays
      .map((d) => {
        const dStr = format(d, 'yyyy-MM-dd');
        if (offSet.has(dStr)) return { kind: 'off' as const, date: dStr };
        const upd = updateByDate.get(dStr);
        if (upd) return { kind: 'update' as const, date: dStr, update: upd };
        return { kind: 'missed' as const, date: dStr };
      })
      .reverse();
  }, [daily_updates, project.created_at, project.off_days, todayStr]);

  const hasTodayUpdate =
    daily_updates.some((u) => u.date === todayStr) || project.off_days.includes(todayStr);

  const generateRuleSummary = () => {
    const msTitle = milestones.find((m) => m.id === suggestedMilestoneId)?.title;
    const base = note.trim() || 'Completed daily build progress and viewport checks.';
    setSummary(msTitle ? `Progress on "${msTitle}": ${base}` : `Daily build update: ${base}`);
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    if (!note.trim()) {
      setFormErr('Write a short note describing today’s work.');
      return;
    }
    setSubmitting(true);
    try {
      await postDailyUpdate(project.id, {
        date,
        note,
        client_summary: summary.trim() || note.trim(),
        mediaFile,
        suggested_milestone_id: suggestedMilestoneId || undefined,
        suggested_status: suggestedMilestoneId ? suggestedStatus : undefined,
      });
      setNote('');
      setSummary('');
      setMediaFile(null);
    } catch (err: unknown) {
      setFormErr(err instanceof Error ? err.message : 'Could not post update.');
    } finally {
      setSubmitting(false);
    }
  };

  const enableBrowserReminder = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setNotifEnabled(true);
      new Notification('BriefLoop Reminder Enabled', {
        body: `Daily proof reminder set for ${project.reminder_time} (works while this tab is open).`,
      });
    }
  };

  const currentCard = timelineCards[activeCardIdx] || timelineCards[0];

  return (
    <div className="space-y-6">
      {!isClient && !hasTodayUpdate && (
        <div className="bg-sand-100 text-cobalt-800 border-2 border-terracotta-500 p-4 shadow-paper flex flex-wrap items-center justify-between gap-3">
          <div>
            <span className="font-mono text-[10px] uppercase font-bold block text-terracotta-700">
              Daily Proof Reminder · {todayStr}
            </span>
            <p className="text-sm font-medium">
              No update logged for today yet. Post 1 screenshot + note or mark today as an off day.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="time"
              aria-label="Reminder time"
              value={project.reminder_time}
              onChange={(e) => updateSettings(project.id, { reminder_time: e.target.value })}
              className="border border-cobalt-800 bg-sand-50 px-2 py-1 font-mono text-xs text-cobalt-800"
            />
            <button
              type="button"
              onClick={enableBrowserReminder}
              className="font-mono text-[10px] uppercase border border-cobalt-800 bg-cobalt-600 text-sand-50 px-2.5 py-1.5 cursor-pointer"
              title="Browser notifications fire only while this tab remains open."
            >
              {notifEnabled ? 'Tab Alerts On' : 'Enable Tab Alert'}
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {!isClient && (
          <form onSubmit={handlePost} className="lg:col-span-5 paper-sheet p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-sand-400 pb-2">
              <h3 className="font-display text-2xl font-bold text-cobalt-800">Post Daily Proof</h3>
              <button
                type="button"
                onClick={() => toggleOffDay(project.id, date)}
                className="font-mono text-[10px] uppercase underline text-terracotta-700 hover:text-cobalt-800 cursor-pointer"
              >
                {project.off_days.includes(date) ? 'Unmark Off Day' : 'Mark Off Day'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="upd-date" className="block font-mono text-[10px] uppercase mb-1 text-cobalt-800">
                  Date (1/day)
                </label>
                <input
                  id="upd-date"
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full border-2 border-cobalt-800 bg-sand-50 px-2.5 py-1.5 font-mono text-xs text-cobalt-800"
                />
              </div>
              <div>
                <label htmlFor="upd-media" className="block font-mono text-[10px] uppercase mb-1 text-cobalt-800">
                  Screenshot / Video
                </label>
                <input
                  id="upd-media"
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                  className="w-full text-[11px] text-cobalt-800"
                />
              </div>
            </div>

            <div>
              <label htmlFor="upd-note" className="block font-mono text-[10px] uppercase mb-1 text-cobalt-800">
                Builder Note
              </label>
              <textarea
                id="upd-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="What did you ship today?"
                className="w-full border-2 border-cobalt-800 bg-sand-50 p-2.5 text-sm text-cobalt-800"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Touched milestone"
                value={suggestedMilestoneId}
                onChange={(e) => setSuggestedMilestoneId(e.target.value)}
                className="border border-cobalt-800 bg-sand-200 px-2 py-1.5 text-xs text-cobalt-800"
              >
                <option value="">Link milestone (optional)</option>
                {milestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
              <select
                aria-label="Suggested milestone status"
                value={suggestedStatus}
                onChange={(e) => setSuggestedStatus(e.target.value as 'in_progress' | 'done')}
                disabled={!suggestedMilestoneId}
                className="border border-cobalt-800 bg-sand-200 px-2 py-1.5 text-xs text-cobalt-800"
              >
                <option value="in_progress">Mark In Progress</option>
                <option value="done">Mark Done</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label htmlFor="upd-summary" className="font-mono text-[10px] uppercase text-cobalt-800">
                  Client-Friendly Summary
                </label>
                <button
                  type="button"
                  onClick={generateRuleSummary}
                  className="font-mono text-[10px] uppercase underline text-cobalt-600 cursor-pointer"
                >
                  Auto-draft summary
                </button>
              </div>
              <input
                id="upd-summary"
                value={summary}
                onChange={(e) => setSummary(e.target.value)}
                placeholder="Plain-language summary for client..."
                className="w-full border border-cobalt-800 bg-sand-50 px-2.5 py-1.5 text-xs text-cobalt-800"
              />
            </div>

            {formErr && (
              <p className="font-mono text-xs bg-terracotta-600 text-sand-50 px-3 py-2">
                {formErr}
              </p>
            )}

            <StampButton type="submit" variant="cobalt" disabled={submitting}>
              {submitting ? 'Saving Proof...' : 'Stamp Daily Proof'}
            </StampButton>
          </form>
        )}

        <div className={`${isClient ? 'lg:col-span-12' : 'lg:col-span-7'} space-y-5`}>
          {timelineCards.length === 0 ? (
            <div className="paper-sheet p-8 text-center">
              <p className="font-display text-2xl font-bold text-cobalt-800">No daily updates yet.</p>
              <p className="mt-1 text-sm text-cobalt-800">
                Post your first screenshot and note to start the daily proof rolodex.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-12 gap-5 items-start">
              <div className="md:col-span-5 h-[280px] bg-cobalt-950 border-2 border-cobalt-950 shadow-paper relative overflow-hidden">
                <div className="absolute top-2 left-3 z-10 flex items-center gap-2">
                  <WaxSealDot variant={currentCard?.kind === 'missed' ? 'terracotta' : 'cobalt'} />
                  <span className="font-mono text-[10px] uppercase text-sand-200">
                    {currentCard?.date}
                  </span>
                </div>

                <SceneWrapper
                  camera={{ position: [0, 0.1, 4.4], fov: 40 }}
                  fallback={
                    <div className="h-full flex items-center justify-center font-mono text-xs text-terracotta-300">
                      {currentCard?.date} · {currentCard?.kind.toUpperCase()}
                    </div>
                  }
                >
                  <RolodexScene
                    activeIndex={activeCardIdx}
                    total={Math.max(1, timelineCards.length)}
                  />
                </SceneWrapper>

                <div className="absolute bottom-2 inset-x-2 flex justify-between z-10">
                  <button
                    type="button"
                    onClick={() =>
                      setActiveCardIdx((i) => (i - 1 + timelineCards.length) % timelineCards.length)
                    }
                    className="font-mono text-[10px] uppercase bg-cobalt-800 text-sand-100 border border-cobalt-400 px-2.5 py-1 cursor-pointer"
                  >
                    &larr; Newer
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveCardIdx((i) => (i + 1) % timelineCards.length)}
                    className="font-mono text-[10px] uppercase bg-cobalt-800 text-sand-100 border border-cobalt-400 px-2.5 py-1 cursor-pointer"
                  >
                    Older &rarr;
                  </button>
                </div>
              </div>

              <div className="md:col-span-7 paper-sheet p-5">
                {currentCard.kind === 'missed' && (
                  <div className="py-8 text-center texture-hatch-sand border-2 border-dashed border-terracotta-500 p-4">
                    <span className="inline-block bg-terracotta-600 text-sand-50 font-mono text-xs uppercase tracking-[0.18em] px-3 py-1 -rotate-2">
                      NO UPDATE
                    </span>
                    <p className="mt-3 font-mono text-xs text-cobalt-800">
                      {currentCard.date} · No proof-of-work logged.
                    </p>
                  </div>
                )}

                {currentCard.kind === 'off' && (
                  <div className="py-8 text-center bg-sand-200 border border-sand-400 p-4">
                    <span className="font-mono text-xs uppercase tracking-[0.16em] text-cobalt-800">
                      MARKED OFF DAY · {currentCard.date}
                    </span>
                  </div>
                )}

                {currentCard.kind === 'update' && (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between border-b border-sand-400 pb-2">
                      <span className="font-mono text-xs uppercase text-cobalt-600">
                        Proof · {currentCard.date}
                      </span>
                      <span className="font-mono text-[10px] uppercase bg-cobalt-600 text-sand-50 px-2 py-0.5">
                        {currentCard.update.reactions.length} reaction(s)
                      </span>
                    </div>

                    {currentCard.update.media_id && mediaUrls[currentCard.update.media_id] && (
                      <div className="border-2 border-cobalt-800 bg-cobalt-950 overflow-hidden">
                        {currentCard.update.media_type === 'video' ? (
                          <video
                            src={mediaUrls[currentCard.update.media_id]}
                            controls
                            className="w-full max-h-56 object-contain"
                          />
                        ) : (
                          <img
                            src={mediaUrls[currentCard.update.media_id]}
                            alt={`Daily proof for ${currentCard.date}`}
                            className="w-full max-h-56 object-cover"
                          />
                        )}
                      </div>
                    )}

                    <p className="text-sm font-medium text-cobalt-800">
                      {currentCard.update.client_summary}
                    </p>

                    {currentCard.update.reactions.length > 0 && (
                      <ul className="space-y-1.5 border-t border-sand-400 pt-2">
                        {currentCard.update.reactions.map((rx) => (
                          <li key={rx.id} className="text-xs bg-sand-200 px-2.5 py-1.5 text-cobalt-800">
                            <span className="font-mono uppercase text-[10px] font-bold mr-2 text-cobalt-600">
                              [{rx.kind === 'looks_good' ? 'Looks good' : 'Change suggested'}]
                            </span>
                            {rx.comment}
                          </li>
                        ))}
                      </ul>
                    )}

                    <div className="pt-2 border-t border-dashed border-sand-400 space-y-2">
                      <input
                        value={reactionComment}
                        onChange={(e) => setReactionComment(e.target.value)}
                        placeholder="Optional comment on this day's proof..."
                        className="w-full border border-cobalt-800 bg-sand-50 px-2.5 py-1.5 text-xs text-cobalt-800"
                      />
                      <div className="flex flex-wrap gap-2">
                        <StampButton
                          variant="cobalt"
                          className="text-[11px]"
                          onClick={async () => {
                            await reactToDailyUpdate(
                              project.id,
                              currentCard.update.id,
                              'looks_good',
                              reactionComment
                            );
                            setReactionComment('');
                          }}
                        >
                          Looks good
                        </StampButton>
                        <StampButton
                          variant="terracotta"
                          className="text-[11px]"
                          onClick={async () => {
                            await reactToDailyUpdate(
                              project.id,
                              currentCard.update.id,
                              'suggest_change',
                              reactionComment
                            );
                            setReactionComment('');
                          }}
                        >
                          Suggest a change
                        </StampButton>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
