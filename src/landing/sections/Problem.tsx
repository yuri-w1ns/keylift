import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import React, { useRef } from 'react';
import { useLanding } from '../language';

function Word({ word, index, total, progress }: { word: string; index: number; total: number; progress: MotionValue<number> }) {
  const start = index / total;
  const end = start + 1 / total;
  const opacity = useTransform(progress, [start, end], [0.14, 1]);
  return (
    <motion.span className="l-word" style={{ opacity }}>
      {word}{' '}
    </motion.span>
  );
}

/** One sentence; words light up one by one as you scroll through it. */
export const Problem: React.FC = () => {
  const { lang, t } = useLanding();
  const words = t.problem.split(' ');
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.55'] });

  return (
    <section ref={ref} className="l-section l-problem">
      <p className="l-statement" aria-label={t.problem}>
        {words.map((w, i) => (
          <Word
            key={`${lang}-${i}`}
            index={i}
            total={words.length}
            progress={scrollYProgress}
            word={w}
          />
        ))}
      </p>
    </section>
  );
};
