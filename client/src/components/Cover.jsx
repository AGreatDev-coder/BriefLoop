import React, { Component, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { StampButton } from './PaperPrimitives';
import { ConfirmedGlyph, MissingPunchGlyph, WaxSealDot } from './Glyphs';
import { useCalmMode } from '../context/CalmModeContext';
import { useAppStore } from '../store/useAppStore';

const HeroPaper = lazy(() => import('./three/HeroPaper'));

class Hero3DErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError() {
    return { hasError: true };
  }
  render() {
    if (this.state.hasError) return this.props.fallback;
    return this.props.children;
  }
}

function StaticHeroFallback({ unfolded, onToggle }) {
  const [imgFailed, setImgFailed] = useState(false);
  const src = unfolded ? '/fallback/hero-open.webp' : '/images/crumpled-paper.png';

  if (!imgFailed) {
    return (
      <div className="h-full flex items-center justify-center p-2">
        <img
          src={src}
          alt={unfolded ? 'Unfolded brief sheet' : 'Crumpled client message'}
          onError={() => setImgFailed(true)}
          onClick={onToggle}
          className="max-h-full max-w-full object-contain cursor-pointer drop-shadow-[0_14px_24px_rgba(7,19,68,0.55)]"
        />
      </div>
    );
  }

  return (
    <div
      onClick={onToggle}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onToggle()}
      className="paper-sheet p-6 max-w-sm mx-auto rotate-2 cursor-pointer"
    >
      <div className="tape-strip -top-3 left-8 -rotate-3" />
      <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-terracotta-700">
        {unfolded ? 'Brief · E-Commerce' : 'Raw WhatsApp Message'}
      </p>
      {!unfolded ? (
        <p className="mt-3 font-display italic text-xl leading-snug text-cobalt-800">
          &ldquo;Bhai website chahiye, modern look, next month tak ready kar dena.&rdquo;
        </p>
      ) : (
        <div className="mt-3 space-y-2.5 text-sm">
          <ConfirmedGlyph label="Confirmed (3)" />
          <p className="highlighter-cobalt font-medium">
            &ldquo;4 pages: Home, Shop, About, Contact&rdquo;
          </p>
          <MissingPunchGlyph label="Missing: Budget & Launch date" className="!text-terracotta-700" />
        </div>
      )}
    </div>
  );
}

function isLowPowerOrReduced() {
  if (typeof window === 'undefined') return false;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return true;
  if (typeof navigator !== 'undefined') {
    if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 2) return true;
    const conn = navigator.connection;
    if (conn?.saveData) return true;
  }
  return false;
}

export default function Cover() {
  const [unfolded, setUnfolded] = useState(true);
  const [pinnedOpen, setPinnedOpen] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [inView, setInView] = useState(true);
  const [isMobile, setIsMobile] = useState(false);
  const [lowPower] = useState(() => isLowPowerOrReduced());

  const heroRef = useRef(null);

  const { calmMode, toggleCalmMode, soundEnabled, toggleSound } = useCalmMode();
  const { session } = useAppStore();
  const navigate = useNavigate();

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  useEffect(() => {
    if (!heroRef.current) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) setInView(true);
      },
      { threshold: 0.1 }
    );
    io.observe(heroRef.current);
    return () => io.disconnect();
  }, []);

  const scrollToEngine = () => {
    const el = document.getElementById('engine');
    if (el) el.scrollIntoView({ behavior: calmMode ? 'auto' : 'smooth', block: 'start' });
  };

  const handleHoverEnter = () => {
    setHovered(true);
  };

  const handleHoverLeave = () => {
    setHovered(false);
  };

  const handleTogglePin = () => {
    setPinnedOpen(true);
    setUnfolded((prev) => !prev);
  };

  const showStaticOnly = calmMode || lowPower;
  const effectiveUnfolded = showStaticOnly ? true : unfolded;

  return (
    <header
      ref={heroRef}
      id="cover"
      data-surface="cobalt"
      className="on-cobalt relative hero-cobalt-backdrop texture-felt text-sand-50 overflow-visible pt-6 pb-20 px-5 sm:px-10 lg:px-16"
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

      <div className="relative mt-6 lg:mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-6 relative z-20">
          <p className="font-mono text-xs uppercase tracking-[0.22em] text-terracotta-300 mb-3">
            [ 00 · THE DESK ]
          </p>

          <h1 className="font-display font-wonky font-black text-[14vw] sm:text-[10vw] lg:text-[7.6vw] leading-[0.86] tracking-[-0.03em] text-sand-50 risograph-ghost-dark -ml-1 select-none">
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

        {/* Hero 3D Paper Stage — overflow-visible with safe padding so nothing clips */}
        <div className="lg:col-span-6 relative overflow-visible px-2 sm:px-4">
          {/* Top-right status tag — constrained cleanly inside container */}
          <div className="flex justify-end mb-2">
            <span className="font-mono text-[clamp(10px,1.1vw,12px)] uppercase tracking-[0.14em] bg-cobalt-800 text-sand-50 border border-sand-50/80 px-3 py-1 whitespace-nowrap max-w-full">
              {effectiveUnfolded ? 'Unfolded Brief · Live' : 'Hover / Tap to Unfold'}
            </span>
          </div>

          <div
            data-hero-canvas
            onMouseEnter={handleHoverEnter}
            onMouseLeave={handleHoverLeave}
            className="relative h-[320px] sm:h-[400px] lg:h-[440px] w-full"
          >
            {/* Accessible button overlay for keyboard & tap */}
            <button
              type="button"
              onClick={handleTogglePin}
              aria-label="Unfold the brief"
              aria-pressed={effectiveUnfolded}
              className="absolute inset-0 z-20 w-full h-full bg-transparent cursor-pointer focus-visible:outline-3 focus-visible:outline-terracotta-500"
            />

            {showStaticOnly || !inView ? (
              <StaticHeroFallback unfolded={effectiveUnfolded} onToggle={handleTogglePin} />
            ) : (
              <Hero3DErrorBoundary
                fallback={
                  <StaticHeroFallback unfolded={effectiveUnfolded} onToggle={handleTogglePin} />
                }
              >
                <Suspense
                  fallback={
                    <StaticHeroFallback unfolded={effectiveUnfolded} onToggle={handleTogglePin} />
                  }
                >
                  <HeroPaper
                    unfolded={effectiveUnfolded}
                    hovered={hovered}
                    pinned={pinnedOpen}
                    isMobile={isMobile}
                  />
                </Suspense>
              </Hero3DErrorBoundary>
            )}

            {/* Desktop stamp positioned outside printed brief area at bottom-left outer corner */}
            <div className="hidden sm:block absolute left-0 bottom-2 z-30 -rotate-[5deg] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 shadow-paper px-3.5 py-2 pointer-events-none">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] font-bold whitespace-nowrap">
                Hinglish · Invite-Link Join
              </span>
            </div>
          </div>

          {/* Mobile stamp sits cleanly below the 3D object */}
          <div className="sm:hidden mt-3 flex justify-center">
            <div className="-rotate-[3deg] bg-terracotta-600 text-sand-50 border-2 border-cobalt-950 shadow-paper px-3.5 py-1.5">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] font-bold">
                Hinglish · Invite-Link Join
              </span>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
