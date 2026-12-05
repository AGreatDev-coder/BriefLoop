import React, { useEffect, useState } from 'react';
import PullTabIndex from '../components/PullTabIndex';
import Cover from '../components/Cover';
import ProblemNotes from '../components/ProblemNotes';
import BriefEngineDemo from '../components/BriefEngineDemo';
import FourInOneStrip from '../components/FourInOneStrip';
import TeamBadges from '../components/TeamBadges';
import TearOffFooter from '../components/TearOffFooter';

const SECTION_IDS = ['cover', 'problem', 'engine', 'four-in-one', 'team'];

export default function LandingPage() {
  const [activeChapter, setActiveChapter] = useState('cover');

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio);
        if (visible[0]?.target?.id) {
          setActiveChapter(visible[0].target.id);
        }
      },
      { rootMargin: '-25% 0px -45% 0px', threshold: [0.1, 0.35] }
    );

    SECTION_IDS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  return (
    <div className="relative min-h-screen">
      <PullTabIndex activeChapter={activeChapter} />
      <Cover />
      <main>
        <ProblemNotes />
        <BriefEngineDemo />
        <FourInOneStrip />
        <TeamBadges />
      </main>
      <TearOffFooter />
    </div>
  );
}
