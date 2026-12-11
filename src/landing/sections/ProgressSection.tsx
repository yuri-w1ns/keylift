import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion';
import React, { useMemo, useRef, useState } from 'react';
import { PROGRESS_POINTS } from '../content';

const W = 640;
const H = 140;

/** Pinned section: scrolling grows the big number from 18 to 64 and draws the line. */
export const ProgressSection: React.FC = () => {
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const draw = useTransform(smooth, [0.05, 0.85], [0, 1]);
  const first = PROGRESS_POINTS[0];
  const last = PROGRESS_POINTS[PROGRESS_POINTS.length - 1];
  const [value, setValue] = useState(first);
  const [dot, setDot] = useState({ x: 0, y: H });

  const pts = useMemo(() => {
    const min = Math.min(...PROGRESS_POINTS);
    const max = Math.max(...PROGRESS_POINTS);
    return PROGRESS_POINTS.map((p, i) => ({
      x: (i / (PROGRESS_POINTS.length - 1)) * W,
      y: H - ((p - min) / (max - min)) * (H - 8) - 4,
    }));
  }, []);
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  useMotionValueEvent(draw, 'change', (t) => {
    const clamped = Math.max(0, Math.min(1, t));
    setValue(Math.round(first + (last - first) * clamped));
    const f = clamped * (pts.length - 1);
    const i = Math.min(pts.length - 2, Math.floor(f));
    const k = f - i;
    setDot({ x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k });
  });

  return (
    <section id="progress" ref={ref} className="l-progress-track" aria-labelledby="progress-title">
      <div className="l-progress-sticky">
        <span className="l-eyebrow">Прогресс</span>
        <h2 id="progress-title" className="l-sr-only">
          Скорость растёт с {first} до {last} слов в минуту за три недели
        </h2>
        <div className="l-bignum" aria-hidden="true">
          <span className="l-bignum__value">{value}</span>
          <span className="l-bignum__unit">WPM</span>
        </div>
        <p className="l-sub">Было {first}. Три недели по 15 минут в день.</p>
        <div className="l-chart">
          <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            <path d={d} className="l-chart__ghost" />
            <motion.path d={d} className="l-chart__line" style={{ pathLength: draw }} />
          </svg>
          <span
            className="l-chart__dot"
            style={{ left: `${(dot.x / W) * 100}%`, top: `${(dot.y / H) * 100}%` }}
            aria-hidden="true"
          />
          <div className="l-chart__axis" aria-hidden="true">
            <span>День 1</span>
            <span>День 21</span>
          </div>
        </div>
      </div>
    </section>
  );
};
