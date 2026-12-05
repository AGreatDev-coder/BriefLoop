import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useLocation, useNavigate } from 'react-router-dom';
import { HandInkArrow, WaxSealDot } from './Glyphs';
import { useCalmMode } from '../context/CalmModeContext';
import { useAppStore } from '../store/useAppStore';

const LANDING_CHAPTERS = [
  { id: 'cover', num: '00', label: 'Cover' },
  { id: 'problem', num: '01', label: 'The Message' },
  { id: 'engine', num: '02', label: 'Brief Engine' },
  { id: 'four-in-one', num: '03', label: '4-in-1 & Flow' },
  { id: 'team', num: '04', label: 'Team Rasmalai' },
];

export default function PullTabIndex({ activeChapter = 'cover' }) {
  const [open, setOpen] = useState(false);
  const { calmMode, toggleCalmMode, soundEnabled, toggleSound, playTactile } = useCalmMode();
  const { viewRole, setViewRole } = useAppStore();
  const location = useLocation();
  const navigate = useNavigate();

  const isApp = location.pathname.startsWith('/app') || location.pathname.startsWith('/c/');
  const isClientRoute = location.pathname.startsWith('/c/');

  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = e.target?.tagName?.toLowerCase();
      if (tag === 'textarea' || tag === 'input' || tag === 'select') return;

      if (e.key === 'i' || e.key === 'I') {
        e.preventDefault();
        playTactile('paper');
        setOpen((prev) => !prev);
        return;
      }
      if (e.key === 'Escape' && open) {
        setOpen(false);
        return;
      }
      if (!isApp) {
        const num = Number(e.key);
        if (!Number.isNaN(num) && num >= 0 && num < LANDING_CHAPTERS.length) {
          const target = LANDING_CHAPTERS[num];
          const el = document.getElementById(target.id);
          if (el) {
            playTactile('paper');
            el.scrollIntoView({ behavior: calmMode ? 'auto' : 'smooth', block: 'start' });
            setOpen(false);
          }
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, calmMode, playTactile, isApp]);

  const jumpTo = (id) => {
    playTactile('paper');
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: calmMode ? 'auto' : 'smooth', block: 'start' });
    }
    setOpen(false);
  };

  return (
    <nav aria-label="Chapter & App Index" className="fixed right-0 top-[26vh] z-50 print:hidden">
      {/* Terracotta-600 pull-tab sticking out of the right edge */}
      <button
        type="button"
        onClick={() => {
          playTactile('paper');
          setOpen((prev) => !prev);
        }}
        aria-expanded={open}
        aria-controls="folder-index-drawer"
        className="group flex flex-col items-center gap-2 bg-terracotta-600 text-sand-50 border-2 border-r-0 border-cobalt-950 px-2.5 py-4 shadow-paper cursor-pointer transition-transform duration-200 ease-spring hover:-translate-x-1"
      >
        <span
          className="font-mono text-[11px] font-medium uppercase tracking-[0.22em]"
          style={{ writingMode: 'vertical-rl' }}
        >
          INDEX
        </span>
        <span className="font-mono text-[10px] border border-sand-50 px-1 leading-tight">
          I
        </span>
      </button>

      <AnimatePresence>
        {open && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setOpen(false)}
              className="fixed inset-0 bg-cobalt-950/60 z-40"
              aria-hidden="true"
            />

            <motion.aside
              id="folder-index-drawer"
              initial={calmMode ? { x: 0 } : { x: '100%', rotateY: -14 }}
              animate={{ x: 0, rotateY: 0 }}
              exit={calmMode ? { x: '100%' } : { x: '100%', rotateY: -10 }}
              transition={{ type: 'spring', stiffness: 280, damping: 26 }}
              style={{ transformOrigin: 'right center', perspective: 900 }}
              className="fixed right-0 top-10 bottom-10 w-[min(90vw,360px)] z-50 bg-sand-100 text-cobalt-800 border-2 border-r-0 border-cobalt-950 shadow-paper-lg p-6 flex flex-col justify-between overflow-y-auto"
            >
              <div>
                <div className="flex items-center justify-between border-b-2 border-cobalt-800 pb-3">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-terracotta-700">
                      {isApp ? 'Workspace Dossier' : 'Desk Dossier · Press 0–4'}
                    </p>
                    <h2 className="font-display text-2xl font-bold tracking-tight text-cobalt-800">
                      BriefLoop Index
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="font-mono text-xs uppercase tracking-[0.14em] border-2 border-cobalt-800 px-2.5 py-1 hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                  >
                    Close
                  </button>
                </div>

                {isApp && !isClientRoute && (
                  <div className="mt-4 p-3 bg-sand-200 border-2 border-cobalt-800">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700 mb-2">
                      Demo Perspective Switch
                    </p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          playTactile('stamp');
                          setViewRole('builder');
                        }}
                        className={`font-mono text-xs uppercase py-2 border border-cobalt-800 cursor-pointer ${
                          viewRole === 'builder'
                            ? 'bg-cobalt-600 text-sand-50'
                            : 'bg-sand-100 text-cobalt-800'
                        }`}
                      >
                        Builder
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playTactile('stamp');
                          setViewRole('client');
                        }}
                        className={`font-mono text-xs uppercase py-2 border border-cobalt-800 cursor-pointer ${
                          viewRole === 'client'
                            ? 'bg-terracotta-600 text-sand-50 font-bold'
                            : 'bg-sand-100 text-cobalt-800'
                        }`}
                      >
                        Client View
                      </button>
                    </div>
                  </div>
                )}

                {!isApp ? (
                  <ul className="mt-5 space-y-2">
                    {LANDING_CHAPTERS.map((ch, idx) => {
                      const isActive = activeChapter === ch.id;
                      return (
                        <li key={ch.id}>
                          <button
                            type="button"
                            onClick={() => jumpTo(ch.id)}
                            className={`w-full text-left flex items-center justify-between px-3.5 py-2.5 border transition-transform duration-150 ease-spring cursor-pointer ${
                              isActive
                                ? 'bg-cobalt-600 border-cobalt-950 text-sand-50 -translate-x-1 shadow-paper-sm'
                                : 'bg-sand-200 border-sand-400 text-cobalt-800 hover:bg-sand-50'
                            }`}
                          >
                            <span className="flex items-center gap-3">
                              <span
                                className={`font-mono text-xs ${
                                  isActive ? 'text-sand-200' : 'text-terracotta-700'
                                }`}
                              >
                                [{idx}]
                              </span>
                              <span className="font-display text-lg font-semibold">{ch.label}</span>
                            </span>
                            {isActive ? (
                              <WaxSealDot variant="sand" />
                            ) : (
                              <HandInkArrow direction="right" className="w-5 opacity-60" />
                            )}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <ul className="mt-5 space-y-2">
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate('/app');
                        }}
                        className="w-full text-left flex items-center justify-between px-3.5 py-2.5 border bg-sand-200 border-sand-400 text-cobalt-800 hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                      >
                        <span className="font-display text-lg font-semibold">Projects Desk</span>
                        <HandInkArrow direction="right" className="w-5" />
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate('/app/new');
                        }}
                        className="w-full text-left flex items-center justify-between px-3.5 py-2.5 border bg-sand-200 border-sand-400 text-cobalt-800 hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                      >
                        <span className="font-display text-lg font-semibold">New Brief Intake</span>
                        <HandInkArrow direction="right" className="w-5" />
                      </button>
                    </li>
                    <li>
                      <button
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          navigate('/');
                        }}
                        className="w-full text-left flex items-center justify-between px-3.5 py-2.5 border bg-sand-200 border-sand-400 text-cobalt-800 hover:bg-cobalt-600 hover:text-sand-50 cursor-pointer"
                      >
                        <span className="font-display text-lg font-semibold">Landing Page</span>
                        <HandInkArrow direction="right" className="w-5" />
                      </button>
                    </li>
                  </ul>
                )}

                {!isApp && (
                  <div className="mt-5">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        navigate('/app');
                      }}
                      className="w-full bg-terracotta-600 text-sand-50 font-mono text-xs uppercase tracking-[0.16em] py-3 px-4 border-2 border-cobalt-950 shadow-paper-sm hover:bg-terracotta-700 cursor-pointer"
                    >
                      Open Working App &rarr;
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-6 pt-4 border-t border-sand-400 space-y-3">
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={toggleCalmMode}
                    className={`flex-1 font-mono text-[10px] uppercase tracking-[0.12em] border border-cobalt-800 py-1.5 cursor-pointer ${
                      calmMode ? 'bg-cobalt-600 text-sand-50' : 'bg-sand-200 text-cobalt-800'
                    }`}
                  >
                    Calm: {calmMode ? 'On' : 'Off'}
                  </button>
                  <button
                    type="button"
                    onClick={toggleSound}
                    className={`flex-1 font-mono text-[10px] uppercase tracking-[0.12em] border border-cobalt-800 py-1.5 cursor-pointer ${
                      soundEnabled ? 'bg-cobalt-600 text-sand-50' : 'bg-sand-200 text-cobalt-800'
                    }`}
                  >
                    Sound: {soundEnabled ? 'On' : 'Off'}
                  </button>
                </div>
                <p className="font-mono text-[11px] text-cobalt-800">
                  Keys: <kbd className="border border-cobalt-800 px-1">I</kbd> toggle ·{' '}
                  <kbd className="border border-cobalt-800 px-1">Esc</kbd> close
                </p>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </nav>
  );
}
