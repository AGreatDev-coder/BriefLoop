import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { subscribeCrossTabSync } from '../api';
import { useAppStore } from '../store/useAppStore';
import PullTabIndex from '../components/PullTabIndex';
import NextStepCard, { SharedTabKey } from '../features/workbench/NextStepCard';
import WorkbenchOverviewTab from '../features/workbench/WorkbenchOverviewTab';
import WorkbenchBriefTab from '../features/workbench/WorkbenchBriefTab';
import WorkbenchChatTab from '../features/workbench/WorkbenchChatTab';
import WorkbenchUpdatesTab from '../features/workbench/WorkbenchUpdatesTab';
import WorkbenchPreviewTab from '../features/workbench/WorkbenchPreviewTab';

const SHARED_TABS: Array<{ key: SharedTabKey; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'brief', label: 'Brief' },
  { key: 'chat', label: 'Chat' },
  { key: 'updates', label: 'Updates' },
  { key: 'preview', label: 'Preview' },
];

export default function ProjectWorkspacePage() {
  const { id, token } = useParams();
  const navigate = useNavigate();
  const isTokenRoute = Boolean(token);

  const {
    activeBundle,
    loading,
    error,
    viewRole,
    setViewRole,
    unreadChatCount,
    clearUnreadChat,
    loadProject,
    loadProjectByToken,
    freezeBrief,
    closeProject,
  } = useAppStore();

  const [tab, setTab] = useState<SharedTabKey>('overview');
  const [chatPrefill, setChatPrefill] = useState('');

  useEffect(() => {
    if (token) {
      loadProjectByToken(token);
    } else if (id) {
      loadProject(id);
    }
  }, [id, token, loadProject, loadProjectByToken]);

  useEffect(() => {
    const unsub = subscribeCrossTabSync(() => {
      if (token) loadProjectByToken(token, true);
      else if (id) loadProject(id, true);
    });
    return unsub;
  }, [id, token, loadProject, loadProjectByToken]);

  useEffect(() => {
    if (tab === 'chat' && unreadChatCount > 0) {
      clearUnreadChat();
    }
  }, [tab, unreadChatCount, clearUnreadChat]);

  const role: 'builder' | 'client' = isTokenRoute || viewRole === 'client' ? 'client' : 'builder';

  const badges = useMemo(() => {
    if (!activeBundle) {
      return { overview: 0, brief: 0, chat: 0, updates: 0, preview: 0 };
    }
    const { project, open_items, brief_updates_proposed, daily_updates, milestones, feedback } =
      activeBundle;
    const todayStr = new Date().toISOString().slice(0, 10);

    if (role === 'builder') {
      const pendingProps = brief_updates_proposed.filter((p) => p.status === 'pending').length;
      const pendingCR = feedback.filter((f) => !f.decision && f.classification !== 'tweak').length;
      const needsUpdateToday =
        project.status !== 'closed' &&
        !daily_updates.some((u) => u.date === todayStr) &&
        !project.off_days.includes(todayStr)
          ? 1
          : 0;
      return {
        overview: pendingCR,
        brief: 0,
        chat: unreadChatCount + pendingProps,
        updates: needsUpdateToday,
        preview: 0,
      };
    }

    const openQ = open_items.filter((o) => !o.resolved).length;
    const doneToApprove = milestones.filter((m) => m.status === 'done').length;
    const unseenUpdates = daily_updates.filter((u) => u.reactions.length === 0).length;
    return {
      overview: doneToApprove,
      brief: openQ,
      chat: unreadChatCount,
      updates: unseenUpdates,
      preview: 0,
    };
  }, [activeBundle, role, unreadChatCount]);

  if (loading && !activeBundle) {
    return (
      <div className="min-h-screen bg-sand-100 p-8 sm:p-16 space-y-6">
        <div className="h-12 w-72 sand-skeleton border border-sand-400" />
        <div className="max-w-[900px] mx-auto space-y-4">
          <div className="h-28 sand-skeleton border border-sand-400" />
          <div className="h-56 sand-skeleton border border-sand-400" />
        </div>
      </div>
    );
  }

  if (!activeBundle) {
    return (
      <div className="min-h-screen bg-sand-100 text-cobalt-800 flex flex-col items-center justify-center p-6 text-center">
        <div className="paper-sheet p-8 max-w-md">
          <h1 className="font-display text-3xl font-bold text-cobalt-800">Folder Unavailable</h1>
          <p className="mt-2 text-[15px] text-cobalt-800">
            {error || 'This project or client link could not be found in browser storage.'}
          </p>
          <button
            type="button"
            onClick={() => navigate('/app')}
            className="mt-5 min-h-[42px] px-5 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[14px] font-medium cursor-pointer"
          >
            All projects
          </button>
        </div>
      </div>
    );
  }

  const { project } = activeBundle;
  const daysLeft = Math.max(
    0,
    differenceInCalendarDays(parseISO(project.deadline_iso), new Date())
  );
  const statusSentence =
    project.status === 'closed'
      ? 'Closed · All steps approved'
      : project.frozen_version > 0
        ? `Building · ${daysLeft} days left`
        : `Getting the brief clear · ${project.clarity_score}% complete`;

  return (
    <div
      data-surface="sand"
      className="min-h-screen bg-sand-100 text-cobalt-800 pb-28 sm:pb-20"
    >
      <PullTabIndex />

      {/* Shared Cobalt-800 Header Strip */}
      <header
        data-surface="cobalt"
        className="on-cobalt bg-cobalt-800 text-sand-50 pt-6 pb-8 px-4 sm:px-8 print:hidden"
      >
        <div className="max-w-[900px] mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            {role === 'builder' && !isTokenRoute && (
              <button
                type="button"
                onClick={() => navigate('/app')}
                className="min-h-[40px] inline-flex items-center text-[14px] font-medium text-sand-100 hover:underline cursor-pointer"
              >
                &larr; All projects
              </button>
            )}
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-sand-50 leading-tight">
              {project.title}
            </h1>
            <p className="text-[15px] text-sand-200">{statusSentence}</p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5">
            {role === 'builder' ? (
              <>
                <a
                  href={`/c/${project.client_token_plain}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[40px] inline-flex items-center justify-center px-4 border-2 border-sand-50 text-sand-50 text-[14px] font-medium hover:bg-sand-50 hover:text-cobalt-800"
                >
                  Try as client
                </a>
                <span className="text-[13px] text-sand-200">You are the builder</span>
              </>
            ) : (
              <>
                {!isTokenRoute && (
                  <button
                    type="button"
                    onClick={() => setViewRole('builder')}
                    className="min-h-[40px] px-4 border-2 border-sand-50 text-sand-50 text-[14px] font-medium hover:bg-sand-50 hover:text-cobalt-800 cursor-pointer"
                  >
                    Back to builder
                  </button>
                )}
                <span className="text-[13px] text-sand-200">
                  Shared with you by BriefLoop Builder
                </span>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Torn paper transition */}
      <div className="bg-sand-100 torn-edge-top -mt-4 pt-6 px-4 sm:px-8">
        <div className="max-w-[900px] mx-auto space-y-6">
          {/* Desktop 5-tab bar */}
          <nav
            role="tablist"
            aria-label="Project Tabs"
            className="hidden sm:flex border-b-2 border-sand-400 gap-2 print:hidden"
          >
            {SHARED_TABS.map((t) => {
              const active = tab === t.key;
              const badge = badges[t.key];
              return (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setTab(t.key)}
                  className={`min-h-[44px] px-5 py-2.5 text-[15px] font-semibold border-2 border-b-0 flex items-center gap-2 cursor-pointer ${
                    active
                      ? 'bg-sand-50 text-cobalt-600 border-cobalt-800 -mb-[2px]'
                      : 'bg-sand-200 text-cobalt-800 border-sand-400 hover:bg-sand-50'
                  }`}
                >
                  <span>{t.label}</span>
                  {badge > 0 && (
                    <span className="bg-terracotta-600 text-sand-50 text-[13px] font-bold px-2 py-0.5 rounded-full leading-none">
                      {badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Slim Next step strip on non-Overview tabs */}
          {tab !== 'overview' && (
            <NextStepCard
              bundle={activeBundle}
              role={role}
              slim
              onSelectTab={setTab}
              onFreeze={() => freezeBrief(project.id)}
              onCloseProject={() => closeProject(project.id)}
            />
          )}

          {/* Active Shared Tab */}
          <main>
            {tab === 'overview' && (
              <WorkbenchOverviewTab
                bundle={activeBundle}
                role={role}
                onSelectTab={setTab}
                onAskStepQuestion={(stepTitle) => {
                  setChatPrefill(`Question about "${stepTitle}": `);
                  setTab('chat');
                }}
              />
            )}
            {tab === 'brief' && (
              <WorkbenchBriefTab
                bundle={activeBundle}
                role={role}
                onAskInChat={(q) => {
                  setChatPrefill(q);
                  setTab('chat');
                }}
              />
            )}
            {tab === 'chat' && (
              <WorkbenchChatTab
                bundle={activeBundle}
                role={role}
                prefillText={chatPrefill}
                onClearPrefill={() => setChatPrefill('')}
              />
            )}
            {tab === 'updates' && <WorkbenchUpdatesTab bundle={activeBundle} role={role} />}
            {tab === 'preview' && <WorkbenchPreviewTab bundle={activeBundle} role={role} />}
          </main>
        </div>
      </div>

      {/* Mobile bottom 5-tab bar */}
      <nav
        role="tablist"
        aria-label="Mobile Project Tabs"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-sand-50 text-cobalt-800 border-t-2 border-cobalt-800 grid grid-cols-5 print:hidden"
      >
        {SHARED_TABS.map((t) => {
          const active = tab === t.key;
          const badge = badges[t.key];
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key)}
              className={`min-h-[48px] py-2 px-1 text-[13px] font-medium text-center border-r border-sand-400 last:border-r-0 flex items-center justify-center gap-1 ${
                active ? 'bg-cobalt-600 text-sand-50 font-bold' : ''
              }`}
            >
              <span>{t.label}</span>
              {badge > 0 && (
                <span className="bg-terracotta-600 text-sand-50 text-[13px] px-1.5 rounded-full leading-tight">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
