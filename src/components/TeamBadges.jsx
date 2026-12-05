import React from 'react';
import { motion } from 'framer-motion';
import { TEAM_MEMBERS } from '../data/briefData';
import { WaxSealDot } from './Glyphs';
import { useCalmMode } from '../context/CalmModeContext';

export default function TeamBadges() {
  const { calmMode } = useCalmMode();

  return (
    <section
      id="team"
      data-surface="cobalt"
      className="on-cobalt relative bg-cobalt-800 texture-felt text-sand-50 torn-edge-top -mt-5 pt-16 pb-24 px-5 sm:px-10 lg:px-16"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-terracotta-300">
            [ 04 · TEAM RASMALAI · WE CODE CODERS ]
          </p>
          <h2 className="mt-1 font-display font-wonky text-4xl sm:text-6xl font-black tracking-tight leading-[0.94]">
            Press passes from the <span className="italic font-normal text-terracotta-300">desk.</span>
          </h2>
        </div>
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-sand-200">
          KR Mangalam University
        </p>
      </div>

      <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12 items-start">
        {TEAM_MEMBERS.map((member) => (
          <div key={member.passId} className="relative pt-10">
            {/* Lanyard strap with terracotta clip */}
            <div
              aria-hidden="true"
              className="absolute top-0 left-1/2 -translate-x-1/2 w-5 h-12 bg-cobalt-950 border-x border-cobalt-400/50 flex items-end justify-center pb-1"
            >
              <span className="w-3 h-3 rounded-full bg-terracotta-500 border border-sand-50" />
            </div>

            <motion.article
              style={{ transformOrigin: 'top center', rotate: member.tilt }}
              whileHover={
                calmMode
                  ? undefined
                  : {
                      rotate: 0,
                      y: -4,
                      transition: { type: 'spring', stiffness: 320, damping: 14 },
                    }
              }
              className="paper-sheet p-6 cursor-default"
            >
              <div className="mx-auto w-12 h-2.5 rounded-full bg-terracotta-500 mb-4" />

              {/* Top rule & small round marker in terracotta */}
              <div className="flex items-center justify-between border-b-2 border-terracotta-500 pb-2">
                <span className="font-mono text-[11px] uppercase tracking-[0.16em] text-terracotta-700">
                  Pass · {member.passId}
                </span>
                <WaxSealDot variant="terracotta" />
              </div>

              <h3 className="mt-4 font-display text-3xl font-black tracking-tight text-cobalt-800">
                {member.name}
              </h3>
              <p className="mt-1 inline-block bg-cobalt-600 text-sand-50 font-mono text-[11px] uppercase tracking-[0.12em] px-2 py-0.5">
                {member.role}
              </p>

              <p className="mt-4 text-sm text-cobalt-800 leading-relaxed">{member.note}</p>

              <div className="mt-5 pt-3 border-t border-dashed border-sand-400 font-mono text-[10px] uppercase tracking-[0.16em] text-terracotta-700">
                {member.college}
              </div>
            </motion.article>
          </div>
        ))}
      </div>
    </section>
  );
}
