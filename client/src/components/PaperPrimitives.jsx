import React from 'react';
import { HandInkArrow } from './Glyphs';
import { useCalmMode } from '../context/CalmModeContext';

export function PageTurnLink({ targetId, chapterLabel, variant = 'on-cobalt' }) {
  const { playTactile } = useCalmMode();
  const isDark = variant === 'on-cobalt';

  const handleClick = (e) => {
    e.preventDefault();
    playTactile('paper');
    const el = document.getElementById(targetId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="mt-12 flex justify-end">
      <a
        href={`#${targetId}`}
        onClick={handleClick}
        className={`group relative inline-flex items-center gap-3 px-5 py-3 font-mono text-xs uppercase tracking-[0.14em] transition-transform duration-200 ease-spring hover:-translate-y-0.5 ${
          isDark
            ? 'bg-sand-50 text-cobalt-800 shadow-paper-terracotta'
            : 'bg-cobalt-800 text-sand-50 shadow-paper-sand'
        }`}
      >
        <span>Turn page · {chapterLabel}</span>
        <HandInkArrow
          direction="right"
          className="transition-transform duration-200 ease-spring group-hover:translate-x-1"
        />
      </a>
    </div>
  );
}

export function StampButton({
  children,
  onClick = undefined,
  variant = 'terracotta',
  className = '',
  type = 'button',
  ...props
}) {
  const { playTactile } = useCalmMode();

  const styles = {
    terracotta:
      'bg-terracotta-600 text-sand-50 border-cobalt-950 shadow-paper hover:bg-terracotta-700',
    cobalt:
      'bg-cobalt-600 text-sand-50 border-cobalt-950 shadow-paper hover:bg-cobalt-800',
    sand:
      'bg-sand-50 text-cobalt-800 border-cobalt-950 shadow-paper hover:bg-sand-200',
    outlineOnCobalt:
      'bg-transparent text-sand-50 border-sand-50 hover:bg-sand-50 hover:text-cobalt-800',
    outlineCobalt:
      'bg-transparent text-cobalt-800 border-cobalt-800 hover:bg-cobalt-600 hover:text-sand-50',
  };

  return (
    <button
      type={type}
      onClick={(e) => {
        playTactile('stamp');
        if (onClick) onClick(e);
      }}
      className={`ink-stamp cursor-pointer text-xs font-medium ${styles[variant] || styles.terracotta} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function PaperPenCursor() {
  const { calmMode } = useCalmMode();
  const [pos, setPos] = React.useState({ x: -100, y: -100, visible: false, onCobalt: true });

  React.useEffect(() => {
    if (calmMode) return;
    const isTouch = window.matchMedia('(pointer: coarse)').matches;
    if (isTouch) return;

    const onMove = (e) => {
      const el = document.elementFromPoint(e.clientX, e.clientY);
      const surfaceEl = el?.closest?.('[data-surface]');
      const onCobalt = surfaceEl ? surfaceEl.getAttribute('data-surface') === 'cobalt' : true;
      setPos({ x: e.clientX, y: e.clientY, visible: true, onCobalt });
    };
    const onLeave = () => setPos((p) => ({ ...p, visible: false }));

    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('pointerleave', onLeave);
    return () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerleave', onLeave);
    };
  }, [calmMode]);

  if (calmMode || !pos.visible) return null;

  // On cobalt: sand-50 pen with terracotta-500 tip. On sand: cobalt-600 pen with sand-50 outline.
  const bodyFill = pos.onCobalt ? '#FAF5E9' : '#1A3BB8';
  const strokeColor = pos.onCobalt ? '#071344' : '#FAF5E9';
  const tipFill = pos.onCobalt ? '#C4553A' : '#071344';

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 pointer-events-none z-[70] transition-transform duration-75 ease-out"
      style={{
        transform: `translate3d(${pos.x + 10}px, ${pos.y + 10}px, 0)`,
      }}
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none">
        <path
          d="M3 21L7.5 19.5L19.5 7.5L16.5 4.5L4.5 16.5L3 21Z"
          fill={bodyFill}
          stroke={strokeColor}
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <circle cx="2.5" cy="21.5" r="1.8" fill={tipFill} />
      </svg>
    </div>
  );
}
