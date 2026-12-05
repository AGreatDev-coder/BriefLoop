import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import {
  getClientProfile,
  listClientRequests,
  listSavedBuilders,
  removeSavedBuilder,
  saveBuilder,
} from '../api/marketplace';
import type {
  BuilderProfileRecord,
  ClientProfileRecord,
  ProjectRequestRecord,
  SavedBuilderRecord,
} from '../api/types';
import AccountMenu from '../components/AccountMenu';
import PullTabIndex from '../components/PullTabIndex';
import { StampButton } from '../components/PaperPrimitives';
import { DiscoverBuildersSection } from '../features/marketplace/DiscoverBuildersSection';
import { SavedBuildersSection } from '../features/marketplace/SavedBuildersSection';
import { SendRequestModal } from '../features/marketplace/SendRequestModal';

type ClientTab = 'discover' | 'projects' | 'requests' | 'saved';

export default function ClientDashboardPage() {
  const { session, projects, loading, fetchProjects } = useAppStore();
  const navigate = useNavigate();

  const [tab, setTab] = useState<ClientTab>('discover');
  const [clientProfile, setClientProfile] = useState<ClientProfileRecord | null>(null);
  const [savedItems, setSavedItems] = useState<
    Array<{ saved: SavedBuilderRecord; builder: BuilderProfileRecord }>
  >([]);
  const [requests, setRequests] = useState<ProjectRequestRecord[]>([]);
  const [requestTarget, setRequestTarget] = useState<BuilderProfileRecord | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadClientWorkspace = useCallback(async () => {
    if (!session) return;
    await fetchProjects();
    const [prof, saved, reqs] = await Promise.all([
      getClientProfile(session.userId),
      listSavedBuilders(session.userId),
      listClientRequests(session.userId),
    ]);
    setClientProfile(prof);
    setSavedItems(saved);
    setRequests(reqs);
  }, [session, fetchProjects]);

  useEffect(() => {
    loadClientWorkspace();
  }, [loadClientWorkspace]);

  const savedIds = useMemo(
    () => new Set(savedItems.map((i) => i.builder.user_id)),
    [savedItems]
  );

  const activeProjects = useMemo(
    () => projects.filter((p) => p.status !== 'closed'),
    [projects]
  );
  const completedProjects = useMemo(
    () => projects.filter((p) => p.status === 'closed'),
    [projects]
  );
  const pendingRequests = useMemo(
    () =>
      requests.filter(
        (r) => r.status === 'pending' || r.status === 'clarification_requested'
      ),
    [requests]
  );

  const handleToggleSave = async (builder: BuilderProfileRecord) => {
    if (!session) return;
    if (savedIds.has(builder.user_id)) {
      await removeSavedBuilder(session.userId, builder.user_id);
      setNotice(`Removed ${builder.full_name} from Saved Builders.`);
    } else {
      await saveBuilder(session.userId, builder.user_id);
      setNotice(`Saved ${builder.full_name} to your shortlist.`);
    }
    await loadClientWorkspace();
  };

  return (
    <div data-surface="sand" className="min-h-screen bg-sand-100 text-cobalt-800 pb-20">
      <PullTabIndex />

      <header
        data-surface="cobalt"
        className="on-cobalt bg-cobalt-800 text-sand-50 pt-6 pb-10 px-4 sm:px-8"
      >
        <div className="max-w-[1180px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-terracotta-300">
              BriefLoop · Client Marketplace
            </span>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-sand-50 mt-1">
              Discover Builders & Manage Projects
            </h1>
            <p className="mt-1 text-[14px] text-sand-200 max-w-2xl">
              Explore builders fairly by skills and availability, compare shortlists, send structured requests, and track active collaborations.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <StampButton variant="sand" onClick={() => navigate('/client/profile')}>
              Client Profile
            </StampButton>
            <AccountMenu />
          </div>
        </div>
      </header>

      <div className="bg-sand-100 torn-edge-top -mt-4 pt-8 px-4 sm:px-8">
        <div className="max-w-[1180px] mx-auto space-y-6">
          {notice && (
            <div className="p-3 bg-cobalt-800 text-sand-50 font-mono text-xs flex items-center justify-between">
              <span>{notice}</span>
              <button
                type="button"
                onClick={() => setNotice(null)}
                className="underline cursor-pointer"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Overview Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="paper-sheet p-4">
              <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Active Projects</div>
              <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">
                {activeProjects.length}
              </div>
            </div>
            <div className="paper-sheet p-4">
              <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Pending Requests</div>
              <div className="text-2xl font-mono font-bold text-terracotta-700 mt-0.5">
                {pendingRequests.length}
              </div>
            </div>
            <div className="paper-sheet p-4">
              <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Completed Projects</div>
              <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">
                {completedProjects.length}
              </div>
            </div>
            <div className="paper-sheet p-4">
              <div className="text-[10px] font-mono uppercase text-cobalt-800/70">Saved Builders</div>
              <div className="text-2xl font-mono font-bold text-cobalt-950 mt-0.5">
                {savedItems.length}
              </div>
            </div>
          </div>

          {/* Workspace Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-cobalt-800/20 pb-3">
            {(
              [
                ['discover', 'Discover Builders'],
                ['projects', `Projects (${projects.length})`],
                ['requests', `My Requests (${requests.length})`],
                ['saved', `Saved Builders (${savedItems.length})`],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`px-4 py-2 text-xs font-mono uppercase tracking-wider border cursor-pointer ${
                  tab === key
                    ? 'bg-cobalt-800 text-sand-50 border-cobalt-950 font-bold'
                    : 'bg-sand-50 text-cobalt-950 border-cobalt-800/30 hover:bg-sand-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {tab === 'discover' && (
            <DiscoverBuildersSection
              clientProfile={clientProfile}
              savedIds={savedIds}
              onToggleSave={handleToggleSave}
              onSendRequest={(b) => setRequestTarget(b)}
            />
          )}

          {tab === 'projects' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-cobalt-950">
                Your Projects ({projects.length})
              </h2>
              {loading ? (
                <div className="h-32 sand-skeleton border border-sand-400" />
              ) : projects.length === 0 ? (
                <div className="paper-sheet p-8 space-y-3">
                  <h3 className="font-display text-xl font-bold text-cobalt-800">No active projects yet</h3>
                  <p className="text-sm text-cobalt-800/80">
                    Discover a builder and send a project request, or accept a builder&rsquo;s invite link.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {projects.map((p) => (
                    <article key={p.id} className="paper-sheet p-5 flex flex-col justify-between gap-4">
                      <div>
                        <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-sand-200 text-cobalt-950">
                          {p.status === 'closed' ? 'Completed' : 'Active'} · Weight: {p.project_weight ?? 'Medium'}
                        </span>
                        <h3 className="font-display text-2xl font-bold text-cobalt-800 mt-2">
                          {p.title}
                        </h3>
                        <p className="mt-1 text-xs font-mono text-cobalt-600">
                          Brief {p.clarity_score}% complete · Deadline {p.deadline_iso}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => navigate(`/client/p/${p.id}`)}
                        className="min-h-[40px] px-4 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-xs font-mono uppercase cursor-pointer self-start"
                      >
                        Open Project
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'requests' && (
            <section className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-cobalt-950">
                Sent Project Requests ({requests.length})
              </h2>
              {requests.length === 0 ? (
                <div className="paper-sheet p-8 text-center text-sm text-cobalt-800/80">
                  You haven&rsquo;t sent any project requests yet.
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {requests.map((req) => (
                    <article key={req.id} className="paper-sheet p-5 border border-cobalt-800/20 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block text-[10px] font-mono uppercase px-2 py-0.5 font-bold ${
                              req.status === 'accepted'
                                ? 'bg-cobalt-800 text-sand-50'
                                : req.status === 'rejected'
                                  ? 'bg-terracotta-600 text-sand-50'
                                  : 'bg-sand-200 text-cobalt-950'
                            }`}
                          >
                            {req.status.replace('_', ' ')}
                          </span>
                          <h3 className="font-display text-xl font-bold text-cobalt-950 mt-2">
                            {req.title}
                          </h3>
                        </div>
                        <div className="text-right font-mono text-xs">
                          <div className="font-bold">{req.budget}</div>
                          <div className="text-cobalt-800/70">Due {req.expected_deadline}</div>
                        </div>
                      </div>

                      <p className="text-xs text-cobalt-800/85">{req.description}</p>

                      {req.builder_response_note && (
                        <div className="p-2.5 bg-sand-100 border border-cobalt-800/20 text-xs">
                          <strong>Builder Note:</strong> {req.builder_response_note}
                        </div>
                      )}

                      {req.status === 'accepted' && req.project_id && (
                        <StampButton
                          variant="terracotta"
                          onClick={() => navigate(`/client/p/${req.project_id}`)}
                        >
                          Open Active Project
                        </StampButton>
                      )}
                    </article>
                  ))}
                </div>
              )}
            </section>
          )}

          {tab === 'saved' && (
            <SavedBuildersSection
              items={savedItems}
              onRemove={async (builderId) => {
                if (!session) return;
                await removeSavedBuilder(session.userId, builderId);
                await loadClientWorkspace();
              }}
              onSendRequest={(b) => setRequestTarget(b)}
              onRefresh={loadClientWorkspace}
            />
          )}
        </div>
      </div>

      <SendRequestModal
        builder={requestTarget}
        onClose={() => setRequestTarget(null)}
        onSuccess={() => {
          setNotice('Project request sent! Track its status in My Requests.');
          loadClientWorkspace();
        }}
      />
    </div>
  );
}
