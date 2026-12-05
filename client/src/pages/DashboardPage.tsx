import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api, isHttpApiMode } from '../api';
import { useAppStore } from '../store/useAppStore';
import { getLlmSettings, saveLlmSettings } from '../engine/llmAdapter';
import { computeBuilderProfileCompletion } from '../api/marketplace';
import type { BuilderProfileRecord, MilestoneRecord, ProjectBundle } from '../api/types';
import PullTabIndex from '../components/PullTabIndex';
import AccountMenu from '../components/AccountMenu';
import { StampButton } from '../components/PaperPrimitives';
import { HandInkArrow, WaxSealDot } from '../components/Glyphs';
import BuildScorePanel from '../features/dashboard/BuildScorePanel';
import { OngoingProjectsSection } from '../features/dashboard/OngoingProjectsSection';
import { PastProjectsSection } from '../features/dashboard/PastProjectsSection';
import { ProjectRequestsSection } from '../features/dashboard/ProjectRequestsSection';
import AnalyticsSection from '../features/dashboard/AnalyticsSection';
import { QuickUpdateModal } from '../features/dashboard/QuickUpdateModal';

type DashboardTab = 'all' | 'ongoing' | 'past' | 'requests' | 'analytics';

export default function DashboardPage() {
  const {
    session,
    projectBundles,
    buildScore,
    projectRequests,
    loading,
    fetchDashboardData,
    loadSampleProject,
    resetDemoData,
    deleteProject,
    toggleProjectPause,
    updateMilestoneStatus,
    respondToProjectRequest,
  } = useAppStore();
  const navigate = useNavigate();

  const [confirmReset, setConfirmReset] = useState(false);
  const [showLlm, setShowLlm] = useState(false);
  const [llm, setLlm] = useState(() => getLlmSettings());
  const [llmSaved, setLlmSaved] = useState(false);
  const [activeTab, setActiveTab] = useState<DashboardTab>('all');
  const [quickUpdateBundle, setQuickUpdateBundle] = useState<ProjectBundle | null>(null);
  const [builderProfile, setBuilderProfile] = useState<BuilderProfileRecord | null>(null);

  useEffect(() => {
    fetchDashboardData();
    if (session) {
      api.getBuilderProfile(session.userId).then(setBuilderProfile).catch(() => undefined);
    }
  }, [fetchDashboardData, session]);

  const ongoingBundles = useMemo(
    () => projectBundles.filter((b) => b.project.status !== 'closed' && !b.project.cancelled),
    [projectBundles]
  );

  const pastBundles = useMemo(
    () => projectBundles.filter((b) => b.project.status === 'closed' || b.project.cancelled),
    [projectBundles]
  );

  const pendingRequestsCount = useMemo(
    () =>
      projectRequests.filter(
        (r) => r.status === 'pending' || r.status === 'clarification_requested'
      ).length,
    [projectRequests]
  );

  const pendingApprovalsCount = useMemo(
    () =>
      ongoingBundles.reduce(
        (sum, b) => sum + b.milestones.filter((m) => m.status === 'done').length,
        0
      ),
    [ongoingBundles]
  );

  const profileCompletion = useMemo(
    () => (builderProfile ? computeBuilderProfileCompletion(builderProfile) : null),
    [builderProfile]
  );

  // Compute attention / deadline warnings for active projects
  const attentionAlerts = useMemo(() => {
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const alerts: { id: string; projectId: string; title: string; message: string; severity: 'high' | 'medium' }[] = [];

    for (const bundle of ongoingBundles) {
      const { project, daily_updates } = bundle;
      if (project.paused) continue;

      if (project.deadline_iso) {
        const diffDays = Math.ceil(
          (new Date(project.deadline_iso).getTime() - now.getTime()) / (1000 * 60 * 60 * 24)
        );
        if (diffDays < 0) {
          alerts.push({
            id: `overdue-${project.id}`,
            projectId: project.id,
            title: project.title,
            message: `Project deadline passed ${Math.abs(diffDays)} day(s) ago (impacts Deadline Performance).`,
            severity: 'high',
          });
        } else if (diffDays <= 2) {
          alerts.push({
            id: `due-soon-${project.id}`,
            projectId: project.id,
            title: project.title,
            message: `Deadline approaching in ${diffDays} day(s).`,
            severity: 'medium',
          });
        }
      }

      const workingDays = project.working_days ?? [1, 2, 3, 4, 5];
      if (workingDays.includes(now.getDay())) {
        const hasTodayUpdate = daily_updates.some((u) => u.date === todayStr);
        if (!hasTodayUpdate) {
          const deadlineHour = project.update_deadline_hour ?? 20;
          alerts.push({
            id: `update-due-${project.id}`,
            projectId: project.id,
            title: project.title,
            message: `Daily client update due today by ${deadlineHour}:00 (counts toward 30% update consistency).`,
            severity: now.getHours() >= deadlineHour ? 'high' : 'medium',
          });
        }
      }
    }

    return alerts;
  }, [ongoingBundles]);

  const handleLoadSample = async () => {
    await loadSampleProject();
    await fetchDashboardData();
  };

  const handleReset = async () => {
    await resetDemoData();
    setConfirmReset(false);
  };

  const handleSaveLlm = (e: React.FormEvent) => {
    e.preventDefault();
    saveLlmSettings(llm);
    setLlmSaved(true);
    setTimeout(() => setLlmSaved(false), 2000);
  };

  const handleMarkMilestoneComplete = async (projectId: string, milestone: MilestoneRecord) => {
    await updateMilestoneStatus(projectId, milestone.id, 'done');
    await fetchDashboardData();
  };

  const handleTogglePause = async (projectId: string) => {
    await toggleProjectPause(projectId);
  };

  const handleDeleteProject = async (projectId: string) => {
    await deleteProject(projectId);
    await fetchDashboardData();
  };

  return (
    <div className="on-cobalt min-h-screen bg-cobalt-800 texture-felt text-sand-100 pb-24 px-5 sm:px-10 lg:px-16 pt-8">
      <PullTabIndex />

      {/* Top Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cobalt-400/40 pb-4">
        <div className="flex items-center gap-3">
          <WaxSealDot variant="terracotta" />
          <button
            type="button"
            onClick={() => navigate('/')}
            className="font-mono text-xs uppercase tracking-[0.2em] text-sand-100 hover:text-terracotta-300 cursor-pointer"
          >
            BriefLoop · Projects Desk
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => setShowLlm((s) => !s)}
            className="font-mono text-[11px] uppercase tracking-[0.14em] border border-cobalt-400 px-3 py-1.5 text-sand-100 hover:border-terracotta-300 cursor-pointer"
          >
            {llm.apiKey ? 'AI Key: Set' : 'Optional AI Key'}
          </button>

          {!isHttpApiMode && (
            !confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="font-mono text-[11px] uppercase tracking-[0.14em] border border-cobalt-400 px-3 py-1.5 text-sand-200 hover:border-terracotta-300 hover:text-terracotta-300 cursor-pointer"
              >
                Reset Demo Data
              </button>
            ) : (
              <div className="flex items-center gap-2 bg-cobalt-950 px-3 py-1 border border-terracotta-300">
                <span className="font-mono text-[10px] uppercase text-terracotta-300">Clear IndexedDB?</span>
                <button
                  type="button"
                  onClick={handleReset}
                  className="font-mono text-[10px] uppercase bg-terracotta-600 text-sand-50 px-2 py-0.5 cursor-pointer"
                >
                  Yes, Clear
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmReset(false)}
                  className="font-mono text-[10px] uppercase text-sand-200 underline cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            )
          )}

          <AccountMenu />
        </div>
      </div>

      {/* Optional AI Key Drawer */}
      {showLlm && (
        <form onSubmit={handleSaveLlm} className="mt-6 max-w-xl paper-sheet p-5">
          <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
            Optional AI Upgrade (Stored only in your browser)
          </p>
          <div className="mt-3 grid grid-cols-1 sm:grid-cols-3 gap-3">
            <select
              value={llm.provider}
              onChange={(e) => setLlm({ ...llm, provider: e.target.value as 'gemini' | 'claude' })}
              className="border-2 border-cobalt-800 bg-sand-200 px-3 py-2 font-mono text-xs text-cobalt-800"
            >
              <option value="gemini">Gemini</option>
              <option value="claude">Claude</option>
            </select>
            <input
              type="password"
              value={llm.apiKey}
              onChange={(e) => setLlm({ ...llm, apiKey: e.target.value })}
              placeholder="Paste API key (optional)"
              className="sm:col-span-2 border-2 border-cobalt-800 bg-sand-50 px-3 py-2 text-xs text-cobalt-800"
            />
          </div>
          <div className="mt-3 flex items-center gap-3">
            <StampButton type="submit" variant="cobalt">
              Save Key
            </StampButton>
            {llmSaved && (
              <span className="font-mono text-xs text-sand-50 bg-cobalt-600 px-2 py-0.5">
                Saved to browser
              </span>
            )}
          </div>
        </form>
      )}

      {/* Header & Quick Actions */}
      <div className="mt-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-display font-wonky text-4xl sm:text-5xl font-black tracking-tight">
            Builder <span className="italic font-normal text-terracotta-300">Command Desk.</span>
          </h1>
          <p className="mt-2 text-sand-200 text-sm sm:text-base max-w-2xl">
            Track your Build Score, manage ongoing client projects, respond to incoming requests,
            and monitor delivery analytics in one place.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <StampButton variant="sand" onClick={() => navigate('/app/profile')}>
            Builder Profile {profileCompletion ? `(${profileCompletion.percent}%)` : ''}
          </StampButton>
          <StampButton variant="sand" onClick={handleLoadSample}>
            Load Sample Project
          </StampButton>
          <StampButton variant="terracotta" onClick={() => navigate('/app/new')}>
            <span>+ New Brief</span>
            <HandInkArrow direction="right" />
          </StampButton>
        </div>
      </div>

      {/* Quick Builder Overview Strip */}
      <div className="mt-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="paper-sheet p-3.5">
          <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Active Projects</div>
          <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">{ongoingBundles.length}</div>
        </div>
        <div className="paper-sheet p-3.5">
          <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Pending Client Approvals</div>
          <div className="text-2xl font-mono font-bold text-terracotta-700 mt-0.5">{pendingApprovalsCount}</div>
        </div>
        <div className="paper-sheet p-3.5">
          <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Incoming Requests</div>
          <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">{pendingRequestsCount}</div>
        </div>
        <div className="paper-sheet p-3.5 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Profile Status</div>
            <div className="text-sm font-mono font-bold text-cobalt-950 mt-1">
              {builderProfile?.published ? 'Published' : 'Draft'} · {profileCompletion?.percent ?? 0}%
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('/app/profile')}
            className="text-[11px] font-mono uppercase text-terracotta-700 hover:underline cursor-pointer"
          >
            Edit
          </button>
        </div>
      </div>

      {/* Build Score Hero Panel */}
      {buildScore && (
        <div className="mt-8">
          <BuildScorePanel summary={buildScore} />
        </div>
      )}

      {/* Attention & Deadline Warnings */}
      {attentionAlerts.length > 0 && (
        <div className="mt-6 paper-sheet rounded-sm p-4 border-l-4 border-l-terracotta-600">
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-[11px] font-mono uppercase tracking-[0.18em] text-terracotta-700 font-bold">
              Attention Required ({attentionAlerts.length})
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {attentionAlerts.map((alert) => {
              const targetBundle = ongoingBundles.find((b) => b.project.id === alert.projectId) ?? null;
              return (
                <div
                  key={alert.id}
                  className={`flex items-center justify-between gap-3 p-2.5 rounded-sm border text-xs ${
                    alert.severity === 'high'
                      ? 'bg-terracotta-500/15 border-terracotta-600/40 text-cobalt-950'
                      : 'bg-sand-100 border-cobalt-800/20 text-cobalt-950'
                  }`}
                >
                  <div>
                    <div className="font-bold">{alert.title}</div>
                    <div className="text-cobalt-800/85 mt-0.5">{alert.message}</div>
                  </div>
                  {targetBundle && (
                    <button
                      type="button"
                      onClick={() => setQuickUpdateBundle(targetBundle)}
                      className="shrink-0 px-2.5 py-1 text-[10px] font-mono uppercase tracking-wider bg-terracotta-600 text-sand-50 hover:bg-terracotta-700 rounded-sm"
                    >
                      Send Update
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Section Switcher */}
      <div className="mt-8 flex flex-wrap items-center gap-2 border-b border-cobalt-400/30 pb-3">
        {(
          [
            { key: 'all', label: 'All Sections' },
            { key: 'ongoing', label: `Ongoing (${ongoingBundles.length})` },
            { key: 'requests', label: `Requests (${pendingRequestsCount})` },
            { key: 'past', label: `Past (${pastBundles.length})` },
            { key: 'analytics', label: 'Analytics' },
          ] as { key: DashboardTab; label: string }[]
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key)}
            className={`px-3.5 py-1.5 text-xs font-mono uppercase tracking-wider rounded-sm transition-colors cursor-pointer ${
              activeTab === tab.key
                ? 'bg-sand-50 text-cobalt-950 font-bold shadow-paper'
                : 'bg-cobalt-950/50 text-sand-200 hover:bg-cobalt-950 hover:text-sand-50 border border-cobalt-400/30'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading && projectBundles.length === 0 ? (
        <div className="mt-8 paper-sheet rounded-sm p-8 text-center font-mono text-xs uppercase tracking-wider text-cobalt-800">
          Loading Projects Desk...
        </div>
      ) : (
        <div className="mt-8 space-y-12">
          {(activeTab === 'all' || activeTab === 'ongoing') && (
            <OngoingProjectsSection
              bundles={ongoingBundles}
              onOpenQuickUpdate={(b) => setQuickUpdateBundle(b)}
              onTogglePause={handleTogglePause}
              onMarkMilestoneComplete={handleMarkMilestoneComplete}
              onDeleteProject={handleDeleteProject}
            />
          )}

          {(activeTab === 'all' || activeTab === 'requests') && (
            <ProjectRequestsSection
              requests={projectRequests}
              onAccept={async (id) => {
                await respondToProjectRequest(id, 'accept');
              }}
              onReject={async (id) => {
                await respondToProjectRequest(id, 'reject');
              }}
              onClarify={async (id, note) => {
                await respondToProjectRequest(id, 'clarify', note);
              }}
            />
          )}

          {(activeTab === 'all' || activeTab === 'past') && (
            <PastProjectsSection
              bundles={pastBundles}
              transactions={buildScore?.transactions ?? []}
            />
          )}

          {(activeTab === 'all' || activeTab === 'analytics') && (
            <AnalyticsSection
              bundles={projectBundles}
              buildScore={
                buildScore ?? {
                  score: 1000,
                  level: 'Rising',
                  transactions: [],
                  trend: [{ label: 'Start', score: 1000 }],
                  averageDeadlinePerformance: 100,
                  averageUpdateConsistency: 100,
                  weightDistribution: { Light: 0, Medium: 0, Heavy: 0, Critical: 0 },
                }
              }
            />
          )}
        </div>
      )}

      {/* Quick Daily Update Modal */}
      <QuickUpdateModal
        bundle={quickUpdateBundle}
        onClose={() => setQuickUpdateBundle(null)}
      />
    </div>
  );
}
