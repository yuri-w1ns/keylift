import { useInView } from 'framer-motion';
import React, { useEffect, useRef, useState } from 'react';
import { APP_URL } from '../content';

/** Black finale. Pressing the real Enter key (or clicking the keycap) opens the trainer. */
export const FinalCta: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { amount: 0.5 });
  const [pressed, setPressed] = useState(false);

  const go = () => {
    setPressed(true);
    window.setTimeout(() => {
      window.location.href = APP_URL;
    }, 260);
  };

  useEffect(() => {
    if (!inView) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' && !e.repeat && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        go();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inView]);

  return (
    <section ref={ref} className={`l-final ${inView ? 'is-in' : ''}`} aria-labelledby="final-title">
      <h2 id="final-title" className="l-final__title">
        <span className="l-final__desktop">
          Нажми{' '}
          <button
            type="button"
            className={`l-final__key ${pressed ? 'is-pressed' : ''}`}
            onClick={go}
            aria-label="Enter — открыть тренажёр"
          >
            Enter
          </button>
          , чтобы начать.
        </span>
        <span className="l-final__touch">Начни прямо сейчас.</span>
      </h2>
      <a href={APP_URL} className="l-btn l-btn--inverse">
        Открыть тренажёр
      </a>
    </section>
  );
};
