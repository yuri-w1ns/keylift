import { AnimatePresence, motion } from 'framer-motion';
import React, { useEffect, useRef, useState } from 'react';
import { emulateCharFromCode } from '../../data/keyboardLayouts';
import { useLanding } from '../language';

const SECRET_EN = 'keylift';
const SECRET_RU = 'лундшае'; // "keylift" typed with the Russian layout on
const RAIN_CHARS = 'KEYLIFTКЕЙЛИФТ'.split('');

interface Particle {
  id: number;
  char: string;
  x: number; // vw
  delay: number;
  rotate: number;
  size: number;
  fall: number;
}

interface Riser {
  id: number;
  char: string;
  left: number;
  top: number;
  tilt: number;
}

let nextId = 1;

/**
 * Global keyboard effects for the landing:
 * - in the hero, each key you press pops up as a keycap that lifts and fades
 * - typing "keylift" anywhere makes keycaps rain down (easter egg)
 */
export const KeyFx: React.FC = () => {
  const { lang } = useLanding();
  const buffer = useRef('');
  const [rain, setRain] = useState<Particle[]>([]);
  const [risers, setRisers] = useState<Riser[]>([]);

  useEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.key.length !== 1) return;
      const ch = e.key.toLowerCase();
      buffer.current = (buffer.current + ch).slice(-SECRET_EN.length);

      if (!reduced && (buffer.current === SECRET_EN || buffer.current === SECRET_RU)) {
        buffer.current = '';
        const batch = Array.from({ length: 36 }, () => ({
          id: nextId++,
          char: RAIN_CHARS[Math.floor(Math.random() * RAIN_CHARS.length)],
          x: Math.random() * 100,
          delay: Math.random() * 0.6,
          rotate: Math.random() * 120 - 60,
          size: 34 + Math.random() * 26,
          fall: window.innerHeight + 120,
        }));
        setRain((r) => [...r, ...batch]);
        window.setTimeout(() => setRain((r) => r.filter((p) => !batch.includes(p))), 3200);
        return;
      }

      // Hero key pops only while the hero is on screen
      const hint = document.querySelector('.l-hero__hint');
      if (!hint || reduced) return;
      const rect = hint.getBoundingClientRect();
      if (rect.bottom < 0 || rect.top > window.innerHeight) return;
      const offset = Math.random() * 160 - 80;
      const riser: Riser = {
        id: nextId++,
        // The keycap shows the site's language, whatever the system layout is
        char: (emulateCharFromCode(e.code, e.shiftKey, lang) ?? e.key).toUpperCase(),
        left: rect.left + rect.width / 2 + offset,
        top: rect.top,
        tilt: offset / 6,
      };
      setRisers((r) => [...r.slice(-12), riser]);
      window.setTimeout(() => setRisers((r) => r.filter((x) => x.id !== riser.id)), 1400);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lang]);

  return (
    <div className="l-keyfx" aria-hidden="true">
      <AnimatePresence>
        {risers.map((r) => (
          <motion.span
            key={r.id}
            className="l-riser"
            style={{ left: r.left, top: r.top }}
            initial={{ y: 0, opacity: 0, scale: 0.6 }}
            animate={{ y: -220, opacity: [0, 1, 1, 0], scale: 1, rotate: r.tilt }}
            transition={{ duration: 1.3, ease: [0.22, 1, 0.36, 1] }}
          >
            {r.char}
          </motion.span>
        ))}
      </AnimatePresence>
      {rain.map((p) => (
        <motion.span
          key={p.id}
          className="l-rain"
          style={{ left: `${p.x}vw`, width: p.size, height: p.size, fontSize: p.size * 0.42 }}
          initial={{ y: -80, rotate: 0, opacity: 1 }}
          animate={{ y: p.fall, rotate: p.rotate }}
          transition={{ duration: 2.2, delay: p.delay, ease: [0.55, 0, 0.75, 0.4] }}
        >
          {p.char}
        </motion.span>
      ))}
    </div>
  );
};
