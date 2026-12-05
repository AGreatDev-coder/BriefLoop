import React, { useState } from 'react';
import { VAGUE_NOTES } from '../data/briefData';
import { MissingPunchGlyph, StapleMark, TallyPriority } from './Glyphs';

export default function ProblemNotes() {
  const [revealedId, setRevealedId] = useState('note-1');

  return (
    <section
      id="problem"
      data-surface="sand"
      className="relative bg-sand-100 texture-halftone-sand text-cobalt-800 torn-edge-top -mt-5 pt-14 pb-20 px-5 sm:px-10 lg:px-16"
    >
      <div className="max-w-2xl">
        <p className="font-mono text-xs uppercase tracking-[0.2em] text-terracotta-700">
          [ 01 · THE MESSAGE ]
        </p>
        <h2 className="mt-1 font-display font-wonky text-4xl sm:text-5xl font-black tracking-tight leading-[0.95] text-cobalt-800 risograph-ghost">
          Every dispute starts with a{' '}
          <span className="italic font-normal text-terracotta-500">harmless</span> text.
        </h2>
        <p className="mt-3 text-base text-cobalt-800 leading-relaxed max-w-xl">
          Pages, owner, deadline, and definition of done are missing. Hover or tap any note to
          punch out the hidden gaps.
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-3 gap-6 items-start">
        {VAGUE_NOTES.map((note, idx) => {
          const isOpen = revealedId === note.id;
          return (
            <article
              key={note.id}
              onMouseEnter={() => setRevealedId(note.id)}
              onClick={() => setRevealedId(note.id)}
              style={{ transform: `rotate(${note.tilt})` }}
              className="paper-sheet paper-crease p-5 transition-transform duration-200 ease-spring hover:rotate-0 hover:-translate-y-1 cursor-pointer"
            >
              {idx === 1 ? (
                <div className="tape-strip-terracotta -top-3 right-8 rotate-2" />
              ) : (
                <StapleMark className="mb-2" />
              )}

              <div className="flex items-center justify-between gap-2 border-b border-sand-400 pb-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-cobalt-800">
                  {note.sender}
                </span>
                <TallyPriority level={3} />
              </div>

              <p className="mt-3 font-display italic text-lg leading-snug text-cobalt-800">
                {note.message}
              </p>

              <div
                className={`mt-4 pt-3 border-t border-dashed border-sand-400 transition-opacity ${
                  isOpen ? 'opacity-100' : 'opacity-65'
                }`}
              >
                <ul className="space-y-1">
                  {note.gaps.slice(0, 3).map((gap) => (
                    <li key={gap} className="flex items-center gap-2 text-xs font-medium text-cobalt-800">
                      <MissingPunchGlyph label="" size={14} />
                      <span>{gap}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2.5 inline-block bg-terracotta-600 text-sand-50 font-mono text-[10px] uppercase tracking-[0.12em] px-2 py-0.5">
                  {note.cost}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
