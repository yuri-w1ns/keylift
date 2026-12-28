import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from 'framer-motion';
import React, { useMemo, useRef, useState } from 'react';
import { TARGET_WPM_BY_MODULE } from '../content';
import { useLanding } from '../language';

const W = 640;
const H = 140; // equals the svg height in landing.css

const clamp01 = (t: number) => Math.max(0, Math.min(1, t));

/** Pinned section: scrolling walks through the course and shows its target speed growing. */
export const ProgressSection: React.FC = () => {
  const { lang, t } = useLanding();
  const targets = TARGET_WPM_BY_MODULE[lang];
  const ref = useRef<HTMLElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const smooth = useSpring(scrollYProgress, { stiffness: 120, damping: 24, mass: 0.4 });
  const draw = useTransform(smooth, [0.05, 0.85], [0, 1]);
  const first = targets[0];
  const last = targets[targets.length - 1];
  const [drawn, setDrawn] = useState(0);
  useMotionValueEvent(draw, 'change', (v) => setDrawn(clamp01(v)));
  // The line is uncovered left to right, so its tip always meets the dot
  const lineClip = useTransform(draw, (v) => `inset(-8px ${100 - clamp01(v) * 100}% -8px -8px)`);

  const pts = useMemo(() => {
    const min = Math.min(...targets);
    const max = Math.max(...targets);
    return targets.map((p, i) => ({
      x: (i / (targets.length - 1)) * W,
      y: H - ((p - min) / (max - min)) * (H - 8) - 4,
    }));
  }, [targets]);
  const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');

  // Where the tip of the line is: between modules i and i + 1
  const f = drawn * (pts.length - 1);
  const i = Math.min(pts.length - 2, Math.floor(f));
  const k = f - i;
  const value = Math.round(targets[i] + (targets[i + 1] - targets[i]) * k);
  const dot = { x: pts[i].x + (pts[i + 1].x - pts[i].x) * k, y: pts[i].y + (pts[i + 1].y - pts[i].y) * k };

  return (
    <section id="progress" ref={ref} className="l-progress-track" aria-labelledby="progress-title">
      <div className="l-progress-sticky">
        <span className="l-eyebrow">{t.progress.eyebrow}</span>
        <h2 id="progress-title" className="l-sr-only">
          {t.progress.title(first, last)}
        </h2>
        <div className="l-bignum" aria-hidden="true">
          <span className="l-bignum__value">{value}</span>
          <span className="l-bignum__unit">WPM</span>
        </div>
        <p className="l-sub">{t.progress.text(first, last)}</p>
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
            <span>{t.progress.firstModule}</span>
            <span>{t.progress.lastModule}</span>
          </div>
        </div>
      </div>
    </section>
  );
};
