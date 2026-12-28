import { motion, useScroll, useTransform, type MotionValue } from 'framer-motion';
import React, { useRef } from 'react';

const WORDS = 'Ты смотришь на клавиатуру, а не на экран. Каждый взгляд вниз сбивает мысль.'.split(' ');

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
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.55'] });

  return (
    <section ref={ref} className="l-section l-problem">
      <p className="l-statement" aria-label="Ты смотришь на клавиатуру, а не на экран. Каждый взгляд вниз сбивает мысль.">
        {WORDS.map((w, i) => (
          <Word
            key={i}
            index={i}
            total={WORDS.length}
            progress={scrollYProgress}
            word={w}
          />
        ))}
      </p>
    </section>
  );
};
