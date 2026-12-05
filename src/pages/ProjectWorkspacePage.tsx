import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { differenceInCalendarDays, parseISO } from 'date-fns';
import { subscribeCrossTabSync } from '../api';
import { useAppStore } from '../store/useAppStore';
import PullTabIndex from '../components/PullTabIndex';
import { WaxSealDot } from '../components/Glyphs';
import NextStepCard, { WorkbenchTab } from '../features/workbench/NextStepCard';
import WorkbenchBriefTab from '../features/workbench/WorkbenchBriefTab';
import WorkbenchChatTab from '../features/workbench/WorkbenchChatTab';
import WorkbenchUpdatesTab from '../features/workbench/WorkbenchUpdatesTab';
import WorkbenchProgressTab from '../features/workbench/WorkbenchProgressTab';
import BriefTab from '../features/brief/BriefTab';
import ChatTab from '../features/chat/ChatTab';
import UpdatesTab from '../features/updates/UpdatesTab';
import MilestonesTab from '../features/milestones/MilestonesTab';
import FeedbackTab from '../features/feedback/FeedbackTab';
import ActivityTab from '../features/activity/ActivityTab';

type ClientTabKey = 'brief' | 'chat' | 'updates' | 'milestones' | 'feedback' | 'activity';

const BUILDER_TABS: Array<{ key: WorkbenchTab; label: string }> = [
  { key: 'brief', label: 'Brief' },
  { key: 'chat', label: 'Chat' },
  { key: 'updates', label: 'Daily updates' },
  { key: 'progress', label: 'Progress' },
];

const CLIENT_TABS: Array<{ key: ClientTabKey; label: string }> = [
  { key: 'brief', label: 'Brief' },
  { key: 'chat', label: 'Chat' },
  { key: 'updates', label: 'Updates' },
  { key: 'milestones', label: 'Milestones' },
  { key: 'feedback', label: 'Feedback' },
  { key: 'activity', label: 'Activity' },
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

  const [builderTab, setBuilderTab] = useState<WorkbenchTab>('brief');
  const [clientTab, setClientTab] = useState<ClientTabKey>('brief');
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

  const isClient = isTokenRoute || viewRole === 'client';

  useEffect(() => {
    const activeIsChat = isClient ? clientTab === 'chat' : builderTab === 'chat';
    if (activeIsChat && unreadChatCount > 0) {
      clearUnreadChat();
    }
  }, [isClient, clientTab, builderTab, unreadChatCount, clearUnreadChat]);

  const builderBadges = useMemo(() => {
    if (!activeBundle) return { brief: 0, chat: 0, updates: 0, progress: 0 };
    const { project, brief_updates_proposed, daily_updates, feedback } = activeBundle;
    const todayStr = new Date().toISOString().slice(0, 10);
    const pendingProps = brief_updates_proposed.filter((p) => p.status === 'pending').length;
    const chatCount = unreadChatCount + pendingProps;
    const needsUpdateToday =
      project.status !== 'closed' &&
      !daily_updates.some((u) => u.date === todayStr) &&
      !project.off_days.includes(todayStr)
        ? 1
        : 0;
    const pendingCR = feedback.filter((f) => !f.decision && f.classification !== 'tweak').length;

    return { brief: 0, chat: chatCount, updates: needsUpdateToday, progress: pendingCR };
  }, [activeBundle, unreadChatCount]);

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

  // CLIENT VIEW (unchanged look & 3D rolodex)
  if (isClient) {
    return (
      <div className="on-cobalt min-h-screen bg-cobalt-800 texture-felt text-sand-100 pb-28 sm:pb-20 px-4 sm:px-10 lg:px-16 pt-6">
        <PullTabIndex />

        <div className="mb-4 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 px-4 py-2 flex flex-wrap items-center justify-between gap-2 shadow-paper-sm print:hidden">
          <span className="font-mono text-xs uppercase tracking-[0.14em] font-bold">
            You are viewing as the client (no login required)
          </span>
          {!isTokenRoute && (
            <button
              type="button"
              onClick={() => setViewRole('builder')}
              className="font-mono text-[11px] uppercase underline cursor-pointer text-sand-50"
            >
              Switch back to Builder
            </button>
          )}
        </div>

        <header className="border-b border-cobalt-400/40 pb-4 flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="mt-1 flex flex-wrap items-center gap-3">
              <WaxSealDot variant={project.status === 'closed' ? 'approved' : 'sand'} />
              <h1 className="font-display font-wonky text-3xl sm:text-5xl font-black tracking-tight text-sand-100">
                {project.title}
              </h1>
              {project.status === 'closed' && (
                <span className="bg-cobalt-600 text-sand-50 font-mono text-xs uppercase px-2.5 py-0.5 border border-sand-100 -rotate-2">
                  CLOSED
                </span>
              )}
            </div>
            <p className="mt-1 font-mono text-xs text-sand-200">
              Client: {project.client_name} · Clarity: {project.clarity_score}% ·{' '}
              {project.frozen_version > 0 ? `Frozen v${project.frozen_version}` : 'Draft'}
            </p>
          </div>
        </header>

        <div
          role="tablist"
          aria-label="Client Workspace Tabs"
          className="hidden sm:flex flex-wrap gap-2 mt-6 border-b-2 border-sand-400 print:hidden"
        >
          {CLIENT_TABS.map((t) => {
            const active = clientTab === t.key;
            return (
              <button
                key={t.key}
                role="tab"
                aria-selected={active}
                type="button"
                onClick={() => setClientTab(t.key)}
                className={`px-4 py-2.5 font-mono text-xs uppercase tracking-[0.14em] border-2 border-b-0 transition-transform cursor-pointer ${
                  active
                    ? 'bg-sand-100 text-cobalt-600 border-cobalt-950 -translate-y-0.5 font-bold'
                    : 'bg-cobalt-950 text-sand-200 border-cobalt-400/50 hover:text-terracotta-300'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <main className="mt-6">
          {clientTab === 'brief' && <BriefTab bundle={activeBundle} isClient />}
          {clientTab === 'chat' && <ChatTab bundle={activeBundle} isClient />}
          {clientTab === 'updates' && <UpdatesTab bundle={activeBundle} isClient />}
          {clientTab === 'milestones' && <MilestonesTab bundle={activeBundle} isClient />}
          {clientTab === 'feedback' && <FeedbackTab bundle={activeBundle} isClient />}
          {clientTab === 'activity' && <ActivityTab bundle={activeBundle} />}
        </main>
      </div>
    );
  }

  // SIMPLIFIED BUILDER WORKBENCH
  const daysLeft = Math.max(
    0,
    differenceInCalendarDays(parseISO(project.deadline_iso), new Date())
  );
  const statusSentence =
    project.status === 'closed'
      ? 'Closed · All steps approved'
      : project.frozen_version > 0
        ? `Building · ${daysLeft} days left`
        : `Brief ${project.clarity_score}% complete · Draft`;

  return (
    <div
      data-surface="sand"
      className="min-h-screen bg-sand-100 text-cobalt-800 pb-28 sm:pb-20"
    >
      <PullTabIndex />

      {/* Cobalt-800 Header Strip with sand text */}
      <header
        data-surface="cobalt"
        className="on-cobalt bg-cobalt-800 text-sand-50 pt-6 pb-8 px-4 sm:px-8 print:hidden"
      >
        <div className="max-w-[900px] mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => navigate('/app')}
              className="min-h-[40px] inline-flex items-center text-[14px] font-medium text-sand-100 hover:underline cursor-pointer"
            >
              &larr; All projects
            </button>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-sand-50 leading-tight">
              {project.title}
            </h1>
            <p className="text-[15px] text-sand-200">{statusSentence}</p>
          </div>

          <div className="flex flex-col sm:items-end gap-1.5">
            <a
              href={`/c/${project.client_token_plain}`}
              target="_blank"
              rel="noopener noreferrer"
              className="min-h-[40px] inline-flex items-center justify-center px-4 border-2 border-sand-50 text-sand-50 text-[14px] font-medium hover:bg-sand-50 hover:text-cobalt-800"
            >
              Try as client
            </a>
            <span className="text-[13px] text-sand-200">You are the builder</span>
          </div>
        </div>
      </header>

      {/* Torn paper transition from cobalt header to sand-100 body */}
      <div className="bg-sand-100 torn-edge-top -mt-4 pt-6 px-4 sm:px-8">
        <div className="max-w-[900px] mx-auto space-y-6">
          {/* Desktop 4-tab bar */}
          <nav
            role="tablist"
            aria-label="Builder Workbench Tabs"
            className="hidden sm:flex border-b-2 border-sand-400 gap-2 print:hidden"
          >
            {BUILDER_TABS.map((t) => {
              const active = builderTab === t.key;
              const badge = builderBadges[t.key];
              return (
                <button
                  key={t.key}
                  role="tab"
                  aria-selected={active}
                  type="button"
                  onClick={() => setBuilderTab(t.key)}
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

          {/* Next step card (top of every tab) */}
          <NextStepCard
            bundle={activeBundle}
            onSelectTab={setBuilderTab}
            onFreeze={() => freezeBrief(project.id)}
            onCloseProject={() => closeProject(project.id)}
          />

          {/* Active Tab Content */}
          <main>
            {builderTab === 'brief' && (
              <WorkbenchBriefTab
                bundle={activeBundle}
                onAskInChat={(q) => {
                  setChatPrefill(q);
                  setBuilderTab('chat');
                }}
              />
            )}
            {builderTab === 'chat' && (
              <WorkbenchChatTab
                bundle={activeBundle}
                prefillText={chatPrefill}
                onClearPrefill={() => setChatPrefill('')}
              />
            )}
            {builderTab === 'updates' && <WorkbenchUpdatesTab bundle={activeBundle} />}
            {builderTab === 'progress' && <WorkbenchProgressTab bundle={activeBundle} />}
          </main>
        </div>
      </div>

      {/* Mobile bottom 4-tab bar */}
      <nav
        role="tablist"
        aria-label="Mobile Workbench Tabs"
        className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-sand-50 text-cobalt-800 border-t-2 border-cobalt-800 grid grid-cols-4 print:hidden"
      >
        {BUILDER_TABS.map((t) => {
          const active = builderTab === t.key;
          const badge = builderBadges[t.key];
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setBuilderTab(t.key)}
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
