import React, { useEffect, useMemo, useState } from 'react';
import { eachDayOfInterval, format, parseISO } from 'date-fns';
import { api, ProjectBundle } from '../../api';
import { useAppStore } from '../../store/useAppStore';

interface Props {
  bundle: ProjectBundle;
  role: 'builder' | 'client';
}

export default function WorkbenchUpdatesTab({ bundle, role }: Props) {
  const { postDailyUpdate, toggleOffDay, reactToDailyUpdate, submitFeedback, updateSettings } =
    useAppStore();
  const { project, daily_updates, milestones } = bundle;
  const isBuilder = role === 'builder';

  const todayStr = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [note, setNote] = useState('');
  const [summary, setSummary] = useState('');
  const [mediaFile, setMediaFile] = useState<File | null>(null);
  const [suggestedMilestoneId, setSuggestedMilestoneId] = useState('');
  const [markDone, setMarkDone] = useState(true);
  const [showMore, setShowMore] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formErr, setFormErr] = useState<string | null>(null);
  const [mediaUrls, setMediaUrls] = useState<Record<string, string>>({});
  const [notifEnabled, setNotifEnabled] = useState(false);

  const [changeOpenId, setChangeOpenId] = useState<string | null>(null);
  const [changeText, setChangeText] = useState('');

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

  const timelineRows = useMemo(() => {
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

  const isTodayPosted = daily_updates.some((u) => u.date === todayStr);
  const isTodayOff = project.off_days.includes(todayStr);

  const handleWriteForMe = () => {
    const stepTitle = milestones.find((m) => m.id === suggestedMilestoneId)?.title;
    const base = note.trim() || 'Completed today’s build tasks and checks.';
    setSummary(stepTitle ? `Update on "${stepTitle}": ${base}` : base);
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormErr(null);
    if (!note.trim()) {
      setFormErr('Write a short note about what you did today.');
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
        suggested_status: suggestedMilestoneId ? (markDone ? 'done' : 'in_progress') : undefined,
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

  const enableTabAlert = async () => {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setNotifEnabled(true);
      new Notification('BriefLoop reminder on', {
        body: `Reminder set for ${project.reminder_time} while this tab stays open.`,
      });
    }
  };

  return (
    <div className="space-y-6">
      {isBuilder && (
        <>
          <div className="bg-sand-50 border border-sand-400 px-5 py-3.5 flex items-center justify-between">
            <p className="text-[16px] font-semibold text-cobalt-800">
              {isTodayPosted
                ? 'Today: posted'
                : isTodayOff
                  ? 'Today: marked as day off'
                  : 'Today: not posted yet'}
            </p>
            <span className="font-mono text-[13px] text-cobalt-600">{todayStr}</span>
          </div>

          <form
            onSubmit={handlePost}
            className="bg-sand-50 border border-sand-400 shadow-paper p-6 space-y-5"
          >
            <div>
              <label
                htmlFor="wb-screenshot"
                className="block text-[14px] font-semibold text-cobalt-800 mb-2"
              >
                Screenshot or short video
              </label>
              <label
                htmlFor="wb-screenshot"
                className="flex flex-col items-center justify-center min-h-[110px] border-2 border-dashed border-cobalt-600 bg-sand-100 px-4 py-5 text-center cursor-pointer hover:bg-sand-200 transition-colors"
              >
                <span className="text-[16px] font-medium text-cobalt-800">
                  {mediaFile ? `Selected: ${mediaFile.name}` : 'Add screenshot'}
                </span>
                <span className="mt-1 text-[13px] text-cobalt-800/80">
                  PNG/JPG up to 5 MB or short video up to 2 minutes
                </span>
                <input
                  id="wb-screenshot"
                  type="file"
                  accept="image/*,video/*"
                  onChange={(e) => setMediaFile(e.target.files?.[0] || null)}
                  className="sr-only"
                />
              </label>
            </div>

            <div>
              <label
                htmlFor="wb-note"
                className="block text-[14px] font-semibold text-cobalt-800 mb-2"
              >
                What did you do today?
              </label>
              <textarea
                id="wb-note"
                rows={3}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="e.g. Built the mobile shop grid and connected the WhatsApp order button."
                className="w-full border-2 border-cobalt-800 bg-sand-100 p-3 text-[16px] text-cobalt-800"
              />
            </div>

            {formErr && (
              <p className="bg-terracotta-600 text-sand-50 px-4 py-2.5 text-[14px]">{formErr}</p>
            )}

            <div className="flex flex-wrap items-center justify-between gap-4">
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[44px] px-6 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 shadow-paper-sm text-[15px] font-medium hover:bg-terracotta-700 cursor-pointer"
              >
                {submitting ? 'Posting...' : 'Post update'}
              </button>

              <button
                type="button"
                onClick={() => toggleOffDay(project.id, date)}
                className="min-h-[40px] px-3 text-[14px] font-medium text-cobalt-600 hover:text-terracotta-700 cursor-pointer"
              >
                {project.off_days.includes(date)
                  ? 'Working today? Remove day off'
                  : 'Not working today? Mark as day off'}
              </button>
            </div>

            <div className="pt-3 border-t border-sand-400">
              <button
                type="button"
                onClick={() => setShowMore((s) => !s)}
                className="min-h-[40px] text-[14px] font-semibold text-cobalt-800 flex items-center justify-between w-full cursor-pointer"
              >
                <span>More options</span>
                <span className="text-cobalt-600">{showMore ? 'Hide' : 'Show'}</span>
              </button>

              {showMore && (
                <div className="mt-4 space-y-4 pt-3 border-t border-sand-400">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="wb-date" className="block text-[14px] font-medium text-cobalt-800 mb-1">
                        Update date
                      </label>
                      <input
                        id="wb-date"
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full min-h-[40px] border border-cobalt-800 bg-sand-100 px-3 text-[14px] text-cobalt-800"
                      />
                    </div>

                    <div>
                      <label htmlFor="wb-step" className="block text-[14px] font-medium text-cobalt-800 mb-1">
                        Link to a step
                      </label>
                      <select
                        id="wb-step"
                        value={suggestedMilestoneId}
                        onChange={(e) => setSuggestedMilestoneId(e.target.value)}
                        className="w-full min-h-[40px] border border-cobalt-800 bg-sand-100 px-3 text-[14px] text-cobalt-800"
                      >
                        <option value="">None</option>
                        {milestones.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.title}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {suggestedMilestoneId && (
                    <label className="flex items-center gap-2 text-[14px] text-cobalt-800 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={markDone}
                        onChange={(e) => setMarkDone(e.target.checked)}
                        className="w-4 h-4 accent-cobalt-600"
                      />
                      <span>Mark this step as Done</span>
                    </label>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="wb-summary" className="text-[14px] font-medium text-cobalt-800">
                        Message for client
                      </label>
                      <button
                        type="button"
                        onClick={handleWriteForMe}
                        className="min-h-[40px] px-3 text-[14px] text-cobalt-600 font-medium cursor-pointer"
                      >
                        Write it for me
                      </button>
                    </div>
                    <input
                      id="wb-summary"
                      value={summary}
                      onChange={(e) => setSummary(e.target.value)}
                      placeholder="Optional plain summary shown to your client..."
                      className="w-full min-h-[40px] border border-cobalt-800 bg-sand-100 px-3 text-[14px] text-cobalt-800"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-sand-400">
                    <label htmlFor="wb-rem-time" className="text-[14px] text-cobalt-800">
                      Daily reminder time:
                    </label>
                    <input
                      id="wb-rem-time"
                      type="time"
                      value={project.reminder_time}
                      onChange={(e) => updateSettings(project.id, { reminder_time: e.target.value })}
                      className="min-h-[40px] border border-cobalt-800 bg-sand-100 px-2.5 text-[14px] text-cobalt-800"
                    />
                    <button
                      type="button"
                      onClick={enableTabAlert}
                      className="min-h-[40px] px-3.5 border border-cobalt-800 text-[14px] text-cobalt-800 cursor-pointer"
                    >
                      {notifEnabled ? 'Tab reminder on' : 'Notify me in this tab'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </form>
        </>
      )}

      {/* Timeline (shared by both roles, no 3D rolodex) */}
      <section className="space-y-3" aria-label="Updates timeline">
        <h3 className="font-display text-xl font-bold text-cobalt-800">
          {isBuilder ? 'Past days' : 'Daily updates'}
        </h3>

        {timelineRows.length === 0 ? (
          <div className="bg-sand-50 border border-sand-400 p-6 text-[16px] text-cobalt-800">
            {isBuilder ? 'No updates yet. Post your first one above.' : 'No updates posted yet.'}
          </div>
        ) : (
          <ul className="space-y-3">
            {timelineRows.map((row) => {
              if (row.kind === 'missed') {
                return (
                  <li
                    key={row.date}
                    className="bg-sand-200/70 border border-dashed border-sand-400 px-5 py-3.5 flex items-center justify-between text-[14px] text-cobalt-800/80"
                  >
                    <span className="font-mono text-[13px]">{row.date}</span>
                    <span>No update</span>
                  </li>
                );
              }

              if (row.kind === 'off') {
                return (
                  <li
                    key={row.date}
                    className="bg-sand-200/70 border border-sand-400 px-5 py-3.5 flex items-center justify-between text-[14px] text-cobalt-800"
                  >
                    <span className="font-mono text-[13px]">{row.date}</span>
                    <span>Day off</span>
                  </li>
                );
              }

              const upd = row.update;
              const lastReaction = upd.reactions[upd.reactions.length - 1];
              return (
                <li
                  key={upd.id}
                  className="bg-sand-50 border border-sand-400 shadow-paper-sm p-4 flex flex-col sm:flex-row gap-4"
                >
                  {upd.media_id && mediaUrls[upd.media_id] && (
                    <div className="sm:w-44 shrink-0 border border-sand-400 bg-cobalt-800 overflow-hidden">
                      {upd.media_type === 'video' ? (
                        <video
                          src={mediaUrls[upd.media_id]}
                          controls
                          className="w-full h-32 object-cover"
                        />
                      ) : (
                        <img
                          src={mediaUrls[upd.media_id]}
                          alt={`Update for ${row.date}`}
                          className="w-full h-32 object-cover"
                        />
                      )}
                    </div>
                  )}

                  <div className="flex-1 space-y-2">
                    <span className="font-mono text-[13px] text-cobalt-600 block">{row.date}</span>
                    <p className="text-[16px] text-cobalt-800">
                      {isBuilder ? upd.note : upd.client_summary}
                    </p>

                    {lastReaction && (
                      <p className="text-[14px] font-medium text-terracotta-700 bg-sand-200/70 px-3 py-1.5 inline-block">
                        Client:{' '}
                        {lastReaction.kind === 'looks_good'
                          ? 'Looks good'
                          : 'Suggested a change'}
                        {lastReaction.comment ? ` — "${lastReaction.comment}"` : ''}
                      </p>
                    )}

                    {!isBuilder && (
                      <div className="pt-1 space-y-2">
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={() => reactToDailyUpdate(project.id, upd.id, 'looks_good')}
                            className="min-h-[40px] px-4 bg-cobalt-600 text-sand-50 text-[14px] font-medium cursor-pointer"
                          >
                            Looks good
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setChangeOpenId(changeOpenId === upd.id ? null : upd.id)
                            }
                            className="min-h-[40px] px-4 border-2 border-cobalt-800 text-cobalt-800 text-[14px] font-medium cursor-pointer"
                          >
                            Suggest a change
                          </button>
                        </div>

                        {changeOpenId === upd.id && (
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
                                  upd.id,
                                  'suggest_change',
                                  changeText
                                );
                                await submitFeedback(project.id, {
                                  target_type: 'update',
                                  target_id: upd.id,
                                  target_label: `Update ${row.date}`,
                                  text: changeText,
                                });
                                setChangeText('');
                                setChangeOpenId(null);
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
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
