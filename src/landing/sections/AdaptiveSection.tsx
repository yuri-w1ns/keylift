import { motion, useInView } from 'framer-motion';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { findKeyForChar } from '../../data/keyboardLayouts';
import { WEAK_DEMO } from '../content';
import { useLanding } from '../language';
import { LandingKeyboard } from './LandingKeyboard';

interface Flight {
  ch: string;
  from: DOMRect;
  to: DOMRect;
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Weak keys lift off the keyboard, fly up into a row of slots,
 * then a drill built from them types itself out.
 */
export const AdaptiveSection: React.FC = () => {
  const { lang, t } = useLanding();
  const { keys: weak, drill } = WEAK_DEMO[lang];
  const stageRef = useRef<HTMLDivElement>(null);
  const slotRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const inView = useInView(stageRef, { once: true, margin: '-30% 0px' });

  const weakCodes = useMemo(() => {
    const map = new Map<string, string>();
    for (const ch of weak) {
      const hit = findKeyForChar(ch, lang);
      if (hit) map.set(ch, hit.key.code);
    }
    return map;
  }, [lang, weak]);
  const weakSet = useMemo(() => new Set(weakCodes.values()), [weakCodes]);

  const [reduced] = useState(prefersReducedMotion);
  const [flights, setFlights] = useState<Flight[]>([]);
  const [landed, setLanded] = useState<Set<string>>(() => (reduced ? new Set(weak) : new Set()));
  const [typed, setTyped] = useState(() => (reduced ? drill.length : 0));
  const allLanded = landed.size === weak.length;

  // Measure key → slot positions once the section is visible
  useLayoutEffect(() => {
    if (!inView || reduced || !stageRef.current) return;
    const stage = stageRef.current;
    const base = stage.getBoundingClientRect();
    const rel = (r: DOMRect) => new DOMRect(r.left - base.left, r.top - base.top, r.width, r.height);
    const next: Flight[] = [];
    weak.forEach((ch, i) => {
      const key = stage.querySelector<HTMLElement>(`[data-code="${weakCodes.get(ch)}"]`);
      const slot = slotRefs.current[i];
      if (key && slot) next.push({ ch, from: rel(key.getBoundingClientRect()), to: rel(slot.getBoundingClientRect()) });
    });
    setFlights(next);
  }, [inView, reduced, weak, weakCodes]);

  // Type the drill once every key has landed
  useEffect(() => {
    if (!allLanded || typed >= drill.length) return;
    const id = window.setTimeout(() => setTyped((t) => t + 1), typed === 0 ? 350 : 55 + Math.random() * 40);
    return () => window.clearTimeout(id);
  }, [allLanded, typed, drill]);

  return (
    <section className="l-section l-adaptive" aria-labelledby="adaptive-title">
      <div className="l-heading">
        <span className="l-eyebrow">{t.adaptive.eyebrow}</span>
        <h2 id="adaptive-title" className="l-title">
          {t.adaptive.title}
        </h2>
      </div>

      <div ref={stageRef} className="l-adaptive-stage">
        <div className="l-slots" aria-label={t.adaptive.weakKeys}>
          {weak.map((ch, i) => (
            <span
              key={ch}
              ref={(el) => {
                slotRefs.current[i] = el;
              }}
              className={`l-slot ${landed.has(ch) ? 'is-landed' : ''}`}
            >
              {ch.toUpperCase()}
            </span>
          ))}
        </div>

        <p className="l-drill" aria-label={`${t.adaptive.drill}: ${drill}`}>
          {drill.split('').map((c, i) => (
            <React.Fragment key={i}>
              {i === typed && allLanded && <span className="l-drill__caret" aria-hidden="true" />}
              <span className={`${i < typed ? 'is-typed' : ''} ${weak.includes(c) ? 'is-weak' : ''}`}>{c}</span>
            </React.Fragment>
          ))}
          {typed >= drill.length && <span className="l-drill__caret is-blink" aria-hidden="true" />}
        </p>

        <div className="l-adaptive-kb">
          <LandingKeyboard weak={weakSet} />
        </div>

        {flights.map((f, i) => (
          <motion.span
            key={f.ch}
            className="l-flyer"
            initial={{ x: f.from.x, y: f.from.y, width: f.from.width, height: f.from.height, opacity: 1 }}
            animate={{ x: f.to.x, y: f.to.y, width: f.to.width, height: f.to.height }}
            transition={{ delay: 0.5 + i * 0.1, type: 'spring', stiffness: 140, damping: 18, mass: 0.9 }}
            onAnimationComplete={() => {
              setLanded((prev) => new Set(prev).add(f.ch));
              setFlights((prev) => prev.filter((x) => x.ch !== f.ch));
            }}
            aria-hidden="true"
          >
            {f.ch.toUpperCase()}
          </motion.span>
        ))}
      </div>
    </section>
  );
};
