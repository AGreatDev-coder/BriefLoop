import React from 'react';
import { useNavigate } from 'react-router-dom';
import { HandInkArrow, StapleMark, WaxSealDot } from './Glyphs';
import { StampButton } from './PaperPrimitives';

const FOUR_PARTS = [
  {
    num: 'A',
    title: 'Brief Engine',
    line: 'Sorts Hinglish/English chats into Confirmed, Assumed & Missing with quote proof.',
  },
  {
    num: 'B',
    title: 'Two-Way Chat',
    line: 'One-click open questions; client replies stamp directly onto the brief.',
  },
  {
    num: 'C',
    title: 'Daily Proof',
    line: 'One screenshot + note per day on a 3D rolodex. Missed days show honestly.',
  },
  {
    num: 'D',
    title: 'Progress & Scope',
    line: 'Fill tube milestones, On-track gauge, and Accept/Price/Decline change requests.',
  },
];

const FIVE_STEP_TAPE = [
  '01 Paste message',
  '02 Sort & ask',
  '03 Freeze v1',
  '04 Daily proof',
  '05 Approve & export',
];

export default function FourInOneStrip() {
  const navigate = useNavigate();

  return (
    <section
      id="four-in-one"
      data-surface="sand"
      className="relative bg-sand-100 texture-halftone-sand text-cobalt-800 torn-edge-top -mt-5 pt-16 pb-20 px-5 sm:px-10 lg:px-16"
    >
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-terracotta-700">
            [ 03 · THE FULL LOOP IN ONE APP ]
          </p>
          <h2 className="mt-1 font-display font-wonky text-4xl sm:text-5xl font-black tracking-tight text-cobalt-800 risograph-ghost">
            Four tools on <span className="italic font-normal text-terracotta-500">one</span> desk.
          </h2>
        </div>

        <p className="font-mono text-xs uppercase tracking-[0.14em] bg-cobalt-800 text-sand-50 px-3.5 py-2 shadow-paper-sm">
          −72% rework* · 4m intake* · Invite-link join
        </p>
      </div>

      <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {FOUR_PARTS.map((part, idx) => (
          <article
            key={part.num}
            style={{ transform: `rotate(${idx % 2 === 0 ? '-1deg' : '1deg'})` }}
            className="paper-sheet p-5 flex flex-col justify-between transition-transform duration-200 ease-spring hover:rotate-0"
          >
            <div>
              <div className="flex items-center justify-between border-b border-sand-400 pb-2">
                <span className="font-mono text-xs font-bold bg-cobalt-600 text-sand-50 px-2 py-0.5 border border-cobalt-950">
                  Part {part.num}
                </span>
                <StapleMark />
              </div>
              <h3 className="mt-3 font-display text-2xl font-bold text-cobalt-800">{part.title}</h3>
              <p className="mt-1.5 text-sm text-cobalt-800 leading-relaxed">{part.line}</p>
            </div>

            <div className="mt-4 pt-3 border-t border-dashed border-sand-400">
              <StampButton
                variant="outlineCobalt"
                onClick={() => navigate('/app')}
                className="w-full justify-center text-[11px]"
              >
                Open in App
              </StampButton>
            </div>
          </article>
        ))}
      </div>

      {/* Compact 5-step tape line on sand-200 with terracotta seals */}
      <div className="mt-10 bg-sand-200 border-2 border-cobalt-800 shadow-paper px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        {FIVE_STEP_TAPE.map((step, idx) => (
          <React.Fragment key={step}>
            <span className="inline-flex items-center gap-2 font-mono text-xs font-medium uppercase tracking-[0.12em] text-cobalt-800">
              <WaxSealDot variant="terracotta" />
              {step}
            </span>
            {idx < FIVE_STEP_TAPE.length - 1 && (
              <HandInkArrow direction="right" className="w-4 hidden md:inline-block text-terracotta-700" />
            )}
          </React.Fragment>
        ))}
      </div>
    </section>
  );
}
