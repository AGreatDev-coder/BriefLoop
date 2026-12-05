import React, { lazy, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SceneWrapper } from './three/SceneWrapper';
import { StampButton } from './PaperPrimitives';
import { ConfirmedGlyph, MissingPunchGlyph, WaxSealDot } from './Glyphs';
import { useCalmMode } from '../context/CalmModeContext';
import { useAppStore } from '../store/useAppStore';

const CrumpleHeroScene = lazy(() => import('./three/CrumpleHeroScene'));

function StaticCrumpleFallback({ unfolded, onToggle }) {
  return (
    <div
      onClick={onToggle}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => e.key === 'Enter' && onToggle()}
      className="paper-sheet p-6 max-w-sm mx-auto rotate-2 cursor-pointer transition-transform duration-300 ease-spring hover:rotate-0"
    >
      <div className="tape-strip -top-3 left-8 -rotate-3" />
      <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
        {unfolded ? 'Unfolded Brief · v1 Draft' : 'Raw WhatsApp Message'}
      </p>
      {!unfolded ? (
        <p className="mt-3 font-display italic text-xl leading-snug text-cobalt-800">
          &ldquo;Bhai website chahiye, modern look, next month tak ready kar dena.&rdquo;
        </p>
      ) : (
        <div className="mt-3 space-y-2.5 text-sm">
          <ConfirmedGlyph label="Confirmed" />
          <p className="highlighter-cobalt font-medium">Storefront · 4 pages · WhatsApp order</p>
          <MissingPunchGlyph label="Missing: exact date & photos" className="!text-terracotta-700" />
        </div>
      )}
    </div>
  );
}

export default function Cover() {
  const [unfolded, setUnfolded] = useState(false);
  const { calmMode, toggleCalmMode, soundEnabled, toggleSound } = useCalmMode();
  const { session } = useAppStore();
  const navigate = useNavigate();

  const scrollToEngine = () => {
    const el = document.getElementById('engine');
    if (el) el.scrollIntoView({ behavior: calmMode ? 'auto' : 'smooth', block: 'start' });
  };

  return (
    <header
      id="cover"
      data-surface="cobalt"
      className="on-cobalt relative hero-cobalt-backdrop texture-felt text-sand-50 overflow-hidden pt-6 pb-20 px-5 sm:px-10 lg:px-16"
    >
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-cobalt-400/40 pb-3">
        <div className="flex items-center gap-3">
          <WaxSealDot variant="terracotta" />
          <span className="font-mono text-xs uppercase tracking-[0.2em] text-sand-50">
            BriefLoop · Team Rasmalai
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={toggleSound}
            aria-pressed={soundEnabled}
            className="font-mono text-[11px] uppercase tracking-[0.14em] border border-sand-50/70 px-3 py-1.5 text-sand-50 hover:border-terracotta-300 hover:text-terracotta-300 cursor-pointer"
          >
            Sound: {soundEnabled ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={toggleCalmMode}
            aria-pressed={calmMode}
            className={`font-mono text-[11px] uppercase tracking-[0.14em] border px-3 py-1.5 cursor-pointer ${
              calmMode
                ? 'bg-terracotta-600 text-sand-50 border-sand-50'
                : 'border-sand-50/70 text-sand-50 hover:border-terracotta-300'
            }`}
          >
            Calm: {calmMode ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() =>
              navigate(session ? (session.role === 'builder' ? '/app' : '/client') : '/login')
            }
            className="min-h-[38px] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 shadow-paper-sm px-4 py-1.5 text-[14px] font-medium hover:bg-terracotta-700 cursor-pointer"
          >
            {session ? `Workspace (${session.name.split(' ')[0]})` : 'Log in'}
          </button>
        </div>
      </div>

      <div className="relative mt-6 lg:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-7 relative z-20">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-terracotta-300 mb-3">
            [ 00 · THE DESK ]
          </p>

          <h1 className="font-display font-wonky font-black text-[14vw] sm:text-[11vw] lg:text-[8.6vw] leading-[0.86] tracking-[-0.03em] text-sand-50 risograph-ghost-dark -ml-1 select-none">
            Vague <span className="italic font-normal text-terracotta-300">in.</span>
            <br />
            Clear <span className="italic font-normal">out.</span>
          </h1>

          <div className="mt-6 max-w-xl bg-cobalt-800/95 border border-sand-50/35 p-5 shadow-paper -rotate-1">
            <p className="text-lg text-sand-50 leading-relaxed">
              From a vague client message to a clear brief, and from the brief to live, visible
              delivery.
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4">
              <StampButton onClick={scrollToEngine} variant="terracotta">
                TRY THE BRIEF ENGINE
              </StampButton>
              <StampButton
                onClick={() =>
                  navigate(
                    session ? (session.role === 'builder' ? '/app' : '/client') : '/login'
                  )
                }
                variant="outlineOnCobalt"
              >
                {session ? `OPEN MY WORKSPACE (${session.name.split(' ')[0]})` : 'LOG IN'}
              </StampButton>
            </div>
          </div>
        </div>

        <div
          className="lg:col-span-5 relative h-[320px] sm:h-[380px] lg:h-[420px] z-10 lg:-ml-8"
          onMouseEnter={() => setUnfolded(true)}
          onMouseLeave={() => setUnfolded(false)}
        >
          {/* Large overlapping terracotta stamp bridging headline & 3D paper */}
          <div className="hidden sm:block absolute -left-8 top-10 z-30 -rotate-[5deg] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 shadow-paper px-3.5 py-2 pointer-events-none">
            <span className="font-mono text-[11px] uppercase tracking-[0.16em] font-bold">
              Hinglish · Invite-Link Join
            </span>
          </div>

          <div className="absolute top-2 right-4 z-20 pointer-events-none">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] bg-cobalt-800 text-sand-50 border border-sand-50 px-2.5 py-1">
              {unfolded ? 'Unfolded Brief · Live' : 'Hover / Tap to Unfold'}
            </span>
          </div>

          <SceneWrapper
            camera={{ position: [0, 0, 5.4], fov: 40 }}
            fallback={
              <div className="h-full flex items-center justify-center">
                <StaticCrumpleFallback
                  unfolded={unfolded}
                  onToggle={() => setUnfolded((u) => !u)}
                />
              </div>
            }
          >
            <CrumpleHeroScene unfoldFactor={unfolded ? 1 : 0} />
          </SceneWrapper>
        </div>
      </div>
    </header>
  );
}
