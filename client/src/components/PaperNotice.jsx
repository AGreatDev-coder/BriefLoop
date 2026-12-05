import React, { useEffect } from 'react';
import { useAppStore } from '../store/useAppStore';
import { WaxSealDot } from './Glyphs';

export default function PaperNotice() {
  const { notice, error, clearNotice, clearError } = useAppStore();

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(clearNotice, 4200);
    return () => clearTimeout(t);
  }, [notice, clearNotice]);

  if (!notice && !error) return null;

  return (
    <div className="fixed bottom-5 left-5 z-[75] max-w-sm space-y-2 print:hidden" role="status">
      {error && (
        <div className="bg-cobalt-950 text-sand-100 border-2 border-terracotta-300 p-3.5 shadow-paper flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 text-xs">
            <WaxSealDot variant="terracotta" className="mt-0.5" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={clearError}
            className="font-mono text-[10px] uppercase text-terracotta-300 underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div className="bg-cobalt-600 text-sand-50 border-2 border-cobalt-950 p-3.5 shadow-paper flex items-start justify-between gap-3">
          <div className="flex items-start gap-2 text-xs font-medium">
            <WaxSealDot variant="sand" className="mt-0.5" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={clearNotice}
            className="font-mono text-[10px] uppercase underline cursor-pointer"
          >
            OK
          </button>
        </div>
      )}
    </div>
  );
}
