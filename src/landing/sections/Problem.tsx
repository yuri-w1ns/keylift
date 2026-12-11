import { animate, motion, useInView, useScroll, useTransform, type MotionValue } from 'framer-motion';
import React, { useEffect, useRef, useState } from 'react';

const WORDS = 'Ты смотришь на клавиатуру {N} раз в день. Каждый взгляд вниз сбивает мысль.'.split(' ');

function Word({ word, index, total, progress }: { word: React.ReactNode; index: number; total: number; progress: MotionValue<number> }) {
  const start = index / total;
  const end = start + 1 / total;
  const opacity = useTransform(progress, [start, end], [0.14, 1]);
  return (
    <motion.span className="l-word" style={{ opacity }}>
      {word}{' '}
    </motion.span>
  );
}

function CountUp({ to }: { to: number }) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: '-20% 0px' });
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const controls = animate(0, to, {
      duration: 1.4,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setValue(Math.round(v)),
    });
    return () => controls.stop();
  }, [inView, to]);

  return (
    <span ref={ref} className="l-count">
      {value.toLocaleString('ru-RU')}
    </span>
  );
}

/** One sentence; words light up one by one as you scroll through it. */
export const Problem: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.8', 'end 0.55'] });

  return (
    <section ref={ref} className="l-section l-problem">
      <p className="l-statement" aria-label="Ты смотришь на клавиатуру 2 000 раз в день. Каждый взгляд вниз сбивает мысль.">
        {WORDS.map((w, i) => (
          <Word
            key={i}
            index={i}
            total={WORDS.length}
            progress={scrollYProgress}
            word={w === '{N}' ? <CountUp to={2000} /> : w}
          />
        ))}
      </p>
    </section>
  );
};
