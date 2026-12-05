import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';

const CalmModeContext = createContext({
  calmMode: false,
  toggleCalmMode: () => {},
  soundEnabled: false,
  toggleSound: () => {},
  playTactile: () => {},
});

export function CalmModeProvider({ children }) {
  const [calmMode, setCalmMode] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }
    return false;
  });

  const [soundEnabled, setSoundEnabled] = useState(false);

  useEffect(() => {
    const root = document.documentElement;
    if (calmMode) {
      root.classList.add('calm-mode');
    } else {
      root.classList.remove('calm-mode');
    }
  }, [calmMode]);

  const toggleCalmMode = useCallback(() => setCalmMode((prev) => !prev), []);
  const toggleSound = useCallback(() => setSoundEnabled((prev) => !prev), []);

  const playTactile = useCallback(
    (type = 'stamp') => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type === 'paper' ? 'triangle' : 'sine';
        const now = ctx.currentTime;
        osc.frequency.setValueAtTime(type === 'paper' ? 280 : 120, now);
        osc.frequency.exponentialRampToValueAtTime(type === 'paper' ? 90 : 42, now + 0.08);
        gain.gain.setValueAtTime(0.08, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 0.1);
      } catch {
        // Ignore audio errors if blocked by browser policy
      }
    },
    [soundEnabled]
  );

  return (
    <CalmModeContext.Provider
      value={{ calmMode, toggleCalmMode, soundEnabled, toggleSound, playTactile }}
    >
      {children}
    </CalmModeContext.Provider>
  );
}

export function useCalmMode() {
  return useContext(CalmModeContext);
}
