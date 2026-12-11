import { useInView } from 'framer-motion';
import React, { useEffect, useRef, useState } from 'react';
import { APP_URL } from '../content';

/* A huge keyboard lying in perspective behind the headline.
   Keys flash in finger-zone colours on their own (CSS, staggered delays),
   and the real keys you press light up instantly. */
const BOARD_ROWS: Array<Array<[code: string, label: string]>> = [
  [['Backquote', 'ё'], ['Digit1', '1'], ['Digit2', '2'], ['Digit3', '3'], ['Digit4', '4'], ['Digit5', '5'], ['Digit6', '6'], ['Digit7', '7'], ['Digit8', '8'], ['Digit9', '9'], ['Digit0', '0'], ['Minus', '-'], ['Equal', '=']],
  [['KeyQ', 'й'], ['KeyW', 'ц'], ['KeyE', 'у'], ['KeyR', 'к'], ['KeyT', 'е'], ['KeyY', 'н'], ['KeyU', 'г'], ['KeyI', 'ш'], ['KeyO', 'щ'], ['KeyP', 'з'], ['BracketLeft', 'х'], ['BracketRight', 'ъ']],
  [['KeyA', 'ф'], ['KeyS', 'ы'], ['KeyD', 'в'], ['KeyF', 'а'], ['KeyG', 'п'], ['KeyH', 'р'], ['KeyJ', 'о'], ['KeyK', 'л'], ['KeyL', 'д'], ['Semicolon', 'ж'], ['Quote', 'э']],
  [['KeyZ', 'я'], ['KeyX', 'ч'], ['KeyC', 'с'], ['KeyV', 'м'], ['KeyB', 'и'], ['KeyN', 'т'], ['KeyM', 'ь'], ['Comma', 'б'], ['Period', 'ю']],
];

// column index -> finger zone (same palette as the trainer)
const ZONES = ['pinky', 'pinky', 'ring', 'middle', 'index', 'index', 'index', 'index', 'middle', 'ring', 'pinky', 'pinky', 'pinky'];

// deterministic pseudo-random so SSR/CSR and every render agree
const rand = (n: number) => {
  const r = Math.sin(n * 91.7 + 13.3) * 43758.5453;
  return r - Math.floor(r);
};

const KeyBoard: React.FC<{ lit: Set<string> }> = ({ lit }) => (
  <div className="l-board" aria-hidden="true">
    <div className="l-board__plane">
      {BOARD_ROWS.map((row, r) => (
        <div key={r} className="l-board__row" style={{ ['--r' as string]: r }}>
          {row.map(([code, label], c) => {
            const n = r * 13 + c;
            return (
              <span
                key={code}
                className={`l-board__key l-board__key--${ZONES[Math.min(c + (r === 3 ? 1 : 0), 12)]} ${lit.has(code) ? 'is-lit' : ''}`}
                style={{ ['--d' as string]: `${(rand(n) * 9).toFixed(2)}s`, ['--t' as string]: `${(7 + rand(n + 50) * 5).toFixed(2)}s` }}
              >
                {label}
              </span>
            );
          })}
        </div>
      ))}
    </div>
  </div>
);

/** Fullscreen black finale. Pressing the real Enter key (or clicking the keycap) opens the trainer. */
export const FinalCta: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const inView = useInView(ref, { amount: 0.5 });
  const [pressed, setPressed] = useState(false);
  const [lit, setLit] = useState<Set<string>>(() => new Set());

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
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const code = e.code;
      setLit((prev) => new Set(prev).add(code));
      window.setTimeout(() => {
        setLit((prev) => {
          const next = new Set(prev);
          next.delete(code);
          return next;
        });
      }, 420);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inView]);

  return (
    <section ref={ref} className={`l-final ${inView ? 'is-in' : ''}`} aria-labelledby="final-title">
      <KeyBoard lit={lit} />
      <div className="l-final__glow" aria-hidden="true" />
      <div className="l-final__content">
        <span className="l-final__eyebrow">Первые 45 секунд — диагностика</span>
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
            ,
            <br />
            чтобы начать.
          </span>
          <span className="l-final__touch">
            Начни
            <br />
            прямо сейчас.
          </span>
        </h2>
        <p className="l-final__sub">Бесплатно. Без установки. Прямо в браузере.</p>
        <a href={APP_URL} className="l-btn l-btn--inverse">
          Открыть тренажёр
        </a>
      </div>
    </section>
  );
};
