import React, { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import AccountMenu from '../components/AccountMenu';
import PullTabIndex from '../components/PullTabIndex';

export default function ClientDashboardPage() {
  const { projects, loading, fetchProjects } = useAppStore();
  const navigate = useNavigate();

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  useEffect(() => {
    if (!loading && projects.length === 1) {
      navigate(`/client/p/${projects[0].id}`, { replace: true });
    }
  }, [loading, projects, navigate]);

  return (
    <div data-surface="sand" className="min-h-screen bg-sand-100 text-cobalt-800 pb-20">
      <PullTabIndex />

      <header
        data-surface="cobalt"
        className="on-cobalt bg-cobalt-800 text-sand-50 pt-6 pb-8 px-4 sm:px-8"
      >
        <div className="max-w-[900px] mx-auto flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-3xl sm:text-4xl font-bold text-sand-50">
              Your projects
            </h1>
            <p className="mt-1 text-[15px] text-sand-200">
              Projects shared with you on BriefLoop.
            </p>
          </div>
          <AccountMenu />
        </div>
      </header>

      <div className="bg-sand-100 torn-edge-top -mt-4 pt-8 px-4 sm:px-8">
        <div className="max-w-[900px] mx-auto">
          {loading ? (
            <div className="h-40 sand-skeleton border border-sand-400" />
          ) : projects.length === 0 ? (
            <div className="paper-sheet p-8 space-y-3">
              <h2 className="font-display text-2xl font-bold text-cobalt-800">No projects yet</h2>
              <p className="text-[16px] text-cobalt-800">
                Ask your builder to send you an invite link to join your project.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {projects.map((p) => (
                <article key={p.id} className="paper-sheet p-5 flex flex-col justify-between gap-4">
                  <div>
                    <h2 className="font-display text-2xl font-bold text-cobalt-800">{p.title}</h2>
                    <p className="mt-1 text-[14px] text-cobalt-600">
                      Brief {p.clarity_score}% complete ·{' '}
                      {p.status === 'closed' ? 'Closed' : 'Active'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate(`/client/p/${p.id}`)}
                    className="min-h-[42px] px-4 bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 text-[14px] font-medium cursor-pointer self-start"
                  >
                    Open project
                  </button>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
