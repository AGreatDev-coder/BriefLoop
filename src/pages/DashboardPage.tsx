import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAppStore } from '../store/useAppStore';
import { getLlmSettings, saveLlmSettings } from '../engine/llmAdapter';
import PullTabIndex from '../components/PullTabIndex';
import AccountMenu from '../components/AccountMenu';
import { StampButton } from '../components/PaperPrimitives';
import { HandInkArrow, StapleMark, WaxSealDot } from '../components/Glyphs';

export default function DashboardPage() {
  const {
    projects,
    loading,
    fetchProjects,
    loadSampleProject,
    resetDemoData,
    deleteProject,
  } = useAppStore();
  const navigate = useNavigate();

  const [confirmReset, setConfirmReset] = useState(false);
  const [showLlm, setShowLlm] = useState(false);
  const [llm, setLlm] = useState(() => getLlmSettings());
  const [llmSaved, setLlmSaved] = useState(false);

  useEffect(() => {
    fetchProjects();
  }, [fetchProjects]);

  const handleLoadSample = async () => {
    const bundle = await loadSampleProject();
    navigate(`/app/p/${bundle.project.id}`);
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

  return (
    <div className="on-cobalt min-h-screen bg-cobalt-800 texture-felt text-sand-100 pb-24 px-5 sm:px-10 lg:px-16 pt-8">
      <PullTabIndex />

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

          {!confirmReset ? (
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
          )}

          <AccountMenu />
        </div>
      </div>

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

      <div className="mt-8 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div>
          <h1 className="font-display font-wonky text-5xl sm:text-6xl font-black tracking-tight">
            Active <span className="italic font-normal text-terracotta-300">Briefs.</span>
          </h1>
          <p className="mt-2 text-sand-200 text-base max-w-xl">
            Every project lives in your browser&rsquo;s IndexedDB. Open a folder, invite your
            client with one link, or load the sample Hinglish store.
          </p>
        </div>

        <div className="flex flex-wrap gap-3">
          <StampButton variant="terracotta" onClick={() => navigate('/app/new')}>
            + New Brief
          </StampButton>
          <StampButton variant="sand" onClick={handleLoadSample}>
            Load Sample Project
          </StampButton>
        </div>
      </div>

      <div className="mt-10">
        {loading && projects.length === 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-48 border-2 border-sand-400 sand-skeleton p-6" />
            ))}
          </div>
        ) : projects.length === 0 ? (
          <div className="paper-sheet p-8 max-w-xl -rotate-1">
            <StapleMark className="mb-3" />
            <h2 className="font-display text-3xl font-bold text-cobalt-800">Your desk is empty.</h2>
            <p className="mt-2 text-cobalt-800">
              Start by pasting a raw client message, or load our pre-seeded Hinglish clothing-store
              project to test chat, daily proof, and change control right away.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <StampButton variant="terracotta" onClick={handleLoadSample}>
                Load Sample Project
              </StampButton>
              <StampButton variant="cobalt" onClick={() => navigate('/app/new')}>
                Paste a New Brief
              </StampButton>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-7">
            {projects.map((p, idx) => (
              <article
                key={p.id}
                style={{ transform: `rotate(${idx % 2 === 0 ? '-0.8deg' : '0.8deg'})` }}
                className="paper-sheet p-6 flex flex-col justify-between transition-transform duration-200 ease-spring hover:rotate-0"
              >
                <div>
                  <div className="flex items-center justify-between border-b border-sand-400 pb-2">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] bg-cobalt-600 text-sand-50 px-2 py-0.5">
                      {p.project_type}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-terracotta-700">
                      {p.status === 'closed'
                        ? 'CLOSED'
                        : p.frozen_version > 0
                          ? `Frozen v${p.frozen_version}`
                          : 'Draft'}
                    </span>
                  </div>

                  <h2 className="mt-3 font-display text-2xl font-bold leading-tight text-cobalt-800">
                    {p.title}
                  </h2>
                  <p className="mt-1 font-mono text-xs text-cobalt-800">
                    Client: {p.client_name} · Clarity: {p.clarity_score}%
                  </p>
                  <p className="mt-3 text-xs text-cobalt-800 line-clamp-2 italic">
                    &ldquo;{p.raw_message}&rdquo;
                  </p>
                </div>

                <div className="mt-5 pt-3 border-t border-dashed border-sand-400 flex items-center justify-between gap-2">
                  <StampButton
                    variant="cobalt"
                    onClick={() => navigate(`/app/p/${p.id}`)}
                    className="text-[11px]"
                  >
                    <span>Open Folder</span>
                    <HandInkArrow direction="right" className="w-4" />
                  </StampButton>

                  <button
                    type="button"
                    onClick={() => deleteProject(p.id)}
                    className="font-mono text-[10px] uppercase text-terracotta-700 hover:text-cobalt-800 underline cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
