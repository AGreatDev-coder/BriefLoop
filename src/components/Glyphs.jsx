import React from 'react';

/**
 * Custom physical glyph system for BriefLoop (Sand + Terracotta + Cobalt).
 * Zero standard icon sets, zero emojis.
 */

export function ConfirmedGlyph({ className = '', label = 'Confirmed' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-cobalt-800 ${className}`}
      title={label}
    >
      <svg width="24" height="16" viewBox="0 0 24 16" fill="none" aria-hidden="true" className="shrink-0">
        {/* Cobalt highlighter swipe */}
        <path
          d="M2 10.5C6.5 8.8 14.2 8.2 22 9.4L20.5 14.2C13.5 13.5 6.8 14.1 1.2 14.8L2 10.5Z"
          fill="#1A3BB8"
          fillOpacity="0.85"
        />
        <path
          d="M3 12.2C8.5 11.4 15.5 11.3 20.8 11.9"
          stroke="#FAF5E9"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
      </svg>
      <span className="font-semibold text-cobalt-600">{label}</span>
    </span>
  );
}

export function AssumedGlyph({ className = '', label = 'Assumed' }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-cobalt-800 ${className}`}
      title={label}
    >
      <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
        <defs>
          <pattern
            id="assumedHatchSand"
            width="4"
            height="4"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="4" stroke="#C9B68F" strokeWidth="1.6" />
          </pattern>
        </defs>
        <rect
          x="1.5"
          y="1.5"
          width="17"
          height="17"
          rx="2"
          fill="url(#assumedHatchSand)"
          stroke="#5A7AE0"
          strokeWidth="1.4"
          strokeDasharray="3 2"
        />
        <path
          d="M7.6 7.4C7.7 5.9 8.8 5.2 10.1 5.2C11.4 5.2 12.4 6 12.4 7.2C12.4 8.5 11.1 9 10.3 9.7C9.9 10.1 9.8 10.6 9.8 11.3"
          stroke="#12288A"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
        <circle cx="9.9" cy="14" r="1" fill="#12288A" />
      </svg>
      <span>{label}</span>
    </span>
  );
}

export function MissingPunchGlyph({ className = '', label = 'Missing', size = 18 }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-[0.14em] text-terracotta-300 ${className}`}
      title={label}
    >
      <svg width={size} height={size} viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0">
        {/* Terracotta ring around punched hole */}
        <circle cx="10" cy="10" r="8.2" fill="#E6D8BC" stroke="#C4553A" strokeWidth="1.6" />
        {/* Cobalt-950 shadow cavity */}
        <circle cx="10" cy="10" r="5.8" fill="#071344" />
      </svg>
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export function TallyPriority({ level = 3, className = '' }) {
  const count = Math.max(1, Math.min(3, level));
  const label = count === 3 ? 'Critical' : count === 2 ? 'Important' : 'Nice-to-have';
  return (
    <span
      className={`inline-flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.14em] text-terracotta-700 ${className}`}
      aria-label={`Priority: ${label}`}
      title={label}
    >
      <svg width="20" height="16" viewBox="0 0 20 16" fill="none" aria-hidden="true">
        {Array.from({ length: count }).map((_, idx) => {
          const x = 4 + idx * 5;
          return (
            <path
              key={idx}
              d={`M${x} 2.5L${x - 1.2} 13.5`}
              stroke="#C4553A"
              strokeWidth="2"
              strokeLinecap="round"
            />
          );
        })}
      </svg>
      <span>{label}</span>
    </span>
  );
}

export function HandInkArrow({ direction = 'right', className = '' }) {
  const rotations = {
    right: 'rotate-0',
    down: 'rotate-90',
    left: 'rotate-180',
    up: '-rotate-90',
  };
  return (
    <svg
      width="28"
      height="16"
      viewBox="0 0 28 16"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 ${rotations[direction] || ''} ${className}`}
    >
      <path d="M2 8.6C8.2 7.4 16.5 7.9 24.5 8.1" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      <path
        d="M19.5 3.2C21.8 5.4 23.6 6.9 25.4 8.1C23.4 9.5 21.3 11.1 19.2 13.2"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function PaperClipGlyph({ className = '' }) {
  return (
    <svg width="22" height="36" viewBox="0 0 22 36" fill="none" aria-hidden="true" className={className}>
      <path
        d="M7 26V9.5C7 6.2 9.7 3.5 13 3.5C16.3 3.5 19 6.2 19 9.5V27.5C19 31.4 15.9 34.5 12 34.5C8.1 34.5 5 31.4 5 27.5V11"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function WaxSealDot({ variant = 'cobalt', className = '' }) {
  const map = {
    todo: { fill: '#C9B68F', inner: '#12288A' },
    in_progress: { fill: '#C4553A', inner: '#FAF5E9' },
    done: { fill: '#1A3BB8', inner: '#FAF5E9' },
    approved: { fill: '#12288A', inner: '#FAF5E9', tick: true },
    cobalt: { fill: '#1A3BB8', inner: '#FAF5E9' },
    terracotta: { fill: '#C4553A', inner: '#FAF5E9' },
    sand: { fill: '#F3EAD7', inner: '#12288A' },
  };
  const cfg = map[variant] || map.cobalt;

  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 18 18"
      fill="none"
      aria-hidden="true"
      className={`inline-block shrink-0 ${className}`}
    >
      <path
        d="M9.2 1.2C11.4 1 13.1 2.4 14.7 3.7C16.2 5 17.1 7 16.7 9.2C16.4 11.4 15.8 13.7 13.8 15C11.9 16.3 9.5 16.9 7.2 16.3C4.8 15.7 2.5 14.3 1.7 12C0.9 9.7 1.4 6.9 2.9 4.9C4.4 2.9 6.8 1.4 9.2 1.2Z"
        fill={cfg.fill}
      />
      {cfg.tick ? (
        <path
          d="M5.5 9.2L8 11.6L12.8 6.4"
          stroke={cfg.inner}
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : (
        <circle cx="9" cy="9" r="3.2" stroke={cfg.inner} strokeWidth="1.2" strokeOpacity="0.65" />
      )}
    </svg>
  );
}

export function StapleMark({ className = '' }) {
  return (
    <svg width="24" height="10" viewBox="0 0 24 10" fill="none" aria-hidden="true" className={className}>
      <path d="M3 8V3.5C3 2.7 3.7 2 4.5 2H19.5C20.3 2 21 2.7 21 3.5V8" stroke="#071344" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="3" cy="8" r="1.1" fill="#071344" />
      <circle cx="21" cy="8" r="1.1" fill="#071344" />
    </svg>
  );
}
