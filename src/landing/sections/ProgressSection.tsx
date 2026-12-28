import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion';
import React, { useMemo, useRef, useState } from 'react';
import { TARGET_WPM_BY_MODULE } from '../content';

const W = 640;
const H = 140; // equals the svg height in landing.css

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Pinned section: scrolling walks through the course and shows its target speed growing. */
export const ProgressSection: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const draw = useTransform(smooth, [0.05, 0.85], [0, 1]);
  const first = TARGET_WPM_BY_MODULE[0];
  const last = TARGET_WPM_BY_MODULE[TARGET_WPM_BY_MODULE.length - 1];
  const [value, setValue] = useState(first);
  const [dot, setDot] = useState({ x: 0, y: H });
  // The line is uncovered left to right, so its tip always meets the dot
  const lineClip = useTransform(draw, (t) => `inset(-8px ${100 - clamp01(t) * 100}% -8px -8px)`);

  const pts = useMemo(() => {
    const min = Math.min(...TARGET_WPM_BY_MODULE);
    const max = Math.max(...TARGET_WPM_BY_MODULE);
    return TARGET_WPM_BY_MODULE.map((p, i) => ({
      x: (i / (TARGET_WPM_BY_MODULE.length - 1)) * W,
      y: H - ((p - min) / (max - min)) * (H - 8) - 4,
    }));
  }, []);
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  useMotionValueEvent(draw, 'change', (t) => {
    const f = clamp01(t) * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const k = f - i;
    const [from, to] = [TARGET_WPM_BY_MODULE[i], TARGET_WPM_BY_MODULE[i + 1]];
    setValue(Math.round(from + (to - from) * k));
    setDot({ x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k });
  });

  return (
    <section id="progress" ref={ref} className="l-progress-track" aria-labelledby="progress-title">
      <div className="l-progress-sticky">
        <span className="l-eyebrow">Прогресс</span>
        <h2 id="progress-title" className="l-sr-only">
          Цель по скорости растёт с {first} до {last} слов в минуту за 15 модулей
        </h2>
        <div className="l-bignum" aria-hidden="true">
          <span className="l-bignum__value">{value}</span>
          <span className="l-bignum__unit">WPM</span>
        </div>
        <p className="l-sub">Начинаешь с цели {first}. К последнему модулю она вырастает до {last}.</p>
        <div className="l-chart">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <path d={d} className="l-chart__ghost" />
          </svg>
          <motion.svg
            viewBox={`0 0 ${W} ${H}`}
            preserveAspectRatio="none"
            className="l-chart__progress"
            style={{ clipPath: lineClip }}
            aria-hidden="true"
          >
            <path d={d} className="l-chart__line" />
          </motion.svg>
          <span
            className="l-chart__dot"
            style={{ left: `${(dot.x / W) * 100}%`, top: dot.y }}
            aria-hidden="true"
          />
          <div className="l-chart__axis" aria-hidden="true">
            <span>Модуль 1</span>
            <span>Модуль 15</span>
          </div>
        </div>
      </div>
    </section>
  );
};
