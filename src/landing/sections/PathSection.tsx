import { AnimatePresence, motion, useMotionValueEvent, useScroll } from 'framer-motion';
import React, { useMemo, useRef, useState } from 'react';
import { findKeyForChar } from '../../data/keyboardLayouts';
import type { Language } from '../../types';
import { STAGE_CHARS } from '../content';
import { useLanding } from '../language';
import { LandingKeyboard } from './LandingKeyboard';

// Keys without a character of their own
const STAGE_EXTRA = [[], [], [], ['ShiftLeft', 'ShiftRight', 'Equal']];
// First module number of each stage, for the counter
const STAGE_START = [1, 6, 11, 14];

function codesFor(chars: string, extra: string[], lang: Language): Set<string> {
  const set = new Set<string>(extra);
  for (const ch of chars) {
    const hit = findKeyForChar(ch, lang);
    if (hit) set.add(hit.key.code);
  }
  return set;
}

/**
 * Tall scroll track with a pinned keyboard. Scrolling walks through the 4 stages:
 * keys of the current stage glow solid, earlier stages stay pastel.
 */
export const PathSection: React.FC = () => {
  const { lang, t } = useLanding();
  const trackRef = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: trackRef, offset: ['start start', 'end end'] });
  const [progress, setProgress] = useState(0);
  useMotionValueEvent(scrollYProgress, 'change', setProgress);

  const stageCodes = useMemo(() => STAGE_CHARS[lang].map((c, i) => codesFor(c, STAGE_EXTRA[i], lang)), [lang]);
  const stage = Math.min(3, Math.floor(progress * 4));
  const stageProgress = Math.min(1, progress * 4 - stage);
  const nextStart = stage < 3 ? STAGE_START[stage + 1] : 16;
  const moduleNum = Math.min(15, STAGE_START[stage] + Math.floor(stageProgress * (nextStart - STAGE_START[stage])));

  const learned = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < stage; i++) stageCodes[i].forEach((c) => set.add(c));
    return set;
  }, [stage, stageCodes]);

  const s = t.path.stages[stage];

  return (
    <section id="path" ref={trackRef} className="l-path-track" aria-labelledby="path-title">
      <div className="l-path-sticky">
        <div className="l-path-head">
          <span className="l-eyebrow">
            {t.path.module} <span className="l-tabular">{String(moduleNum).padStart(2, '0')}</span> / 15
          </span>
          <h2 id="path-title" className="l-title">
            {t.path.title}
          </h2>
        </div>

        <div className="l-path-kb">
          <LandingKeyboard learned={learned} current={stageCodes[stage]} />
        </div>

        <div className="l-path-caption">
          <AnimatePresence mode="wait">
            <motion.div
              key={stage}
              initial={{ opacity: 0, y: 10, filter: 'blur(4px)' }}
              animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
              exit={{ opacity: 0, y: -8, filter: 'blur(4px)' }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            >
              <h3>{s.title}</h3>
              <p>{s.text}</p>
            </motion.div>
          </AnimatePresence>
          <div className="l-path-dots" aria-hidden="true">
            {t.path.stages.map((_, i) => (
              <span key={i} className={i <= stage ? 'is-on' : ''} />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
