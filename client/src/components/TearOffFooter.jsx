import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { HandInkArrow } from './Glyphs';
import { StampButton } from './PaperPrimitives';

const FOOTER_LINKS = [
  { id: 'cover', num: '00', label: 'Cover' },
  { id: 'problem', num: '01', label: 'The Message' },
  { id: 'engine', num: '02', label: 'Brief Engine' },
  { id: 'four-in-one', num: '03', label: '4-in-1 & Flow' },
  { id: 'team', num: '04', label: 'Team Rasmalai' },
];

export default function TearOffFooter() {
  const [torn, setTorn] = useState(false);
  const navigate = useNavigate();

  return (
    <footer className="relative">
      {/* Sand-100 separator strip so Terracotta-500 never touches Cobalt-800 directly */}
      <div
        data-surface="sand"
        className="bg-sand-100 torn-edge-top -mt-5 pt-8 pb-6 px-5 sm:px-10 lg:px-16"
        aria-hidden="true"
      >
        <div className="border-t border-dashed border-sand-400" />
      </div>

      {/* Solid Terracotta-500 full-width CTA block */}
      <div
        data-surface="cobalt"
        className="bg-terracotta-500 text-sand-50 torn-edge-top -mt-4 pt-14 pb-12 px-5 sm:px-10 lg:px-16"
      >
        <div
          className={`flex flex-col lg:flex-row lg:items-end justify-between gap-8 transition-transform duration-300 ease-spring ${
            torn ? 'translate-y-1' : ''
          }`}
        >
          <div className="max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.2em] text-sand-50">
              [ ADMIT ONE · END OF BRIEF ]
            </p>
            <h2 className="mt-2 font-display font-wonky text-5xl sm:text-6xl font-black tracking-tight leading-[0.95] text-sand-50">
              Ready to stop <span className="italic font-normal">guessing?</span>
            </h2>
            <p className="mt-3 text-base sm:text-lg text-sand-50 max-w-xl leading-relaxed">
              Paste one messy WhatsApp message and run the full brief-to-delivery workflow in your
              browser.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <StampButton
              variant="sand"
              onClick={() => {
                setTorn(true);
                navigate('/app/new');
              }}
            >
              <span>START A BRIEF</span>
              <HandInkArrow direction="right" className="w-5" />
            </StampButton>
          </div>
        </div>

        {/* Perforated tear-off strip at the bottom edge */}
        <div className="mt-10 pt-6 border-t-2 border-dashed border-sand-50/60 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <nav aria-label="Footer Chapter Index">
            <ul className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-xs uppercase tracking-[0.12em]">
              {FOOTER_LINKS.map((ch) => (
                <li key={ch.id}>
                  <a
                    href={`#${ch.id}`}
                    className="text-sand-50 hover:underline underline-offset-4"
                  >
                    {ch.num} {ch.label}
                  </a>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={() => navigate('/app')}
                  className="text-sand-50 font-bold underline underline-offset-4 cursor-pointer"
                >
                  Open App
                </button>
              </li>
            </ul>
          </nav>

          <div className="font-mono text-[11px] text-sand-50">
            <a href="mailto:hello@briefloop.in" className="underline mr-3">
              hello@briefloop.in
            </a>
            · Team Rasmalai (KR Mangalam University)
          </div>
        </div>
      </div>

      {/* Bottom perforation notches */}
      <div className="perforation-line h-3 w-full bg-sand-100" aria-hidden="true" />
    </footer>
  );
}
