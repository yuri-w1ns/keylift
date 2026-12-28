import { animate, motion, useInView } from 'framer-motion';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { findKeyForChar } from '../../data/keyboardLayouts';
import { DEMO_KEY_METRICS, SLOW_BIGRAMS } from '../content';
import { useLanding } from '../language';
import { LandingKeyboard } from './LandingKeyboard';

type Heat = 'fast' | 'mid' | 'slow';

const STATS = [
  { id: 'speed', value: 42, suffix: ' WPM' },
  { id: 'accuracy', value: 94, suffix: '%' },
  { id: 'rhythm', value: 71, suffix: '%' },
] as const;

function useCount(target: number, run: boolean, delay: number) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (!run) return;
    const c = animate(0, target, { duration: 1.2, delay, ease: [0.22, 1, 0.36, 1], onUpdate: (x) => setV(Math.round(x)) });
    return () => c.stop();
  }, [run, target, delay]);
  return v;
}

function Stat({ label, value, suffix, run, delay }: { label: string; value: number; suffix: string; run: boolean; delay: number }) {
  const v = useCount(value, run, delay);
  return (
    <div className="l-diag-stat">
      <span className="l-diag-stat__value">
        {v}
        {suffix}
      </span>
      <span className="l-diag-stat__label">{label}</span>
    </div>
  );
}

/**
 * A scan line sweeps over the keyboard, keys fill with heat colours behind it,
 * then the slow bigrams pop out as chips and the summary numbers count up.
 */
export const DiagnosticSection: React.FC = () => {
  const { lang, t } = useLanding();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, margin: '-25% 0px' });

  const heat = useMemo(() => {
    const map: Record<string, Heat> = {};
    for (const [ch, s] of Object.entries(DEMO_KEY_METRICS[lang])) {
      const hit = findKeyForChar(ch, lang);
      if (!hit) continue;
      const ms = s.totalTimeMs / s.hits;
      map[hit.key.code] = ms <= 205 ? 'fast' : ms <= 330 ? 'mid' : 'slow';
    }
    return map;
  }, [lang]);

  return (
    <section id="diagnostic" className="l-section l-diag" aria-labelledby="diag-title">
      <div className="l-heading">
        <span className="l-eyebrow">{t.diagnostic.eyebrow}</span>
        <h2 id="diag-title" className="l-title">
          {t.diagnostic.title}
        </h2>
      </div>

      <div ref={ref} className={`l-diag-board ${inView ? 'is-scanning' : ''}`}>
        <LandingKeyboard heat={heat} heatOn={inView} />
        <span className="l-scan" aria-hidden="true" />
      </div>

      <div className="l-diag-legend" aria-hidden="true">
        <span className="is-fast">{t.diagnostic.fast}</span>
        <span className="is-mid">{t.diagnostic.mid}</span>
        <span className="is-slow">{t.diagnostic.slow}</span>
      </div>

      <div className="l-diag-stats">
        {STATS.map((s, i) => (
          <Stat key={s.id} label={t.diagnostic[s.id]} value={s.value} suffix={s.suffix} run={inView} delay={1.1 + i * 0.12} />
        ))}
      </div>

      <div className="l-chips" aria-label={t.diagnostic.bigrams}>
        <span className="l-chips__label">{t.diagnostic.bigrams}</span>
        {SLOW_BIGRAMS[lang].map((b, i) => (
          <motion.span
            key={b}
            className="l-chip"
            initial={{ opacity: 0, y: 12, scale: 0.9 }}
            animate={inView ? { opacity: 1, y: 0, scale: 1 } : undefined}
            transition={{ delay: 1.5 + i * 0.09, type: 'spring', stiffness: 420, damping: 26 }}
          >
            {b}
          </motion.span>
        ))}
      </div>
    </section>
  );
};
