import { motion, useInView } from 'framer-motion';
import { Check, Cloud, Flame, Laptop, Smartphone } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { playKeyClick } from '../../engine/soundEngine';
import { WRONG_LAYOUT } from '../content';
import { useLanding } from '../language';
import type { SoundProfile } from '../../types';

/* ---------- small hooks ---------- */
function useTicker(active: boolean, ms: number, max: number) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!active) return;
    const id = window.setInterval(() => setI((v) => (v + 1) % max), ms);
    return () => window.clearInterval(id);
  }, [active, ms, max]);
  return i;
}

/* ---------- 1. Sound ---------- */
const SOUNDS: Array<{ id: SoundProfile; label?: string }> = [
  { id: 'thock', label: 'Thock' },
  { id: 'clicky', label: 'Clicky' },
  { id: 'laptop' },
];

const SoundCard: React.FC<{ active: boolean }> = ({ active }) => {
  const { t } = useLanding();
  const auto = useTicker(active, 2400, SOUNDS.length);
  const [picked, setPicked] = useState<number | null>(null);
  const current = picked ?? auto;
  const [pressKey, setPressKey] = useState(0);

  const press = () => {
    playKeyClick(SOUNDS[current].id);
    setPressKey((k) => k + 1);
  };

  return (
    <div className="l-bento__demo l-sound">
      <div className="l-sound__chips">
        {SOUNDS.map((s, i) => (
          <button
            key={s.id}
            type="button"
            className={`l-sound__chip ${i === current ? 'is-on' : ''}`}
            onClick={() => setPicked(i)}
          >
            {s.label ?? t.details.quiet}
          </button>
        ))}
      </div>
      <button type="button" className="l-sound__key" onClick={press} aria-label={t.details.pressKeyLabel}>
        <motion.span
          key={pressKey}
          className="l-sound__cap"
          initial={pressKey ? { y: 6 } : false}
          animate={{ y: 0 }}
          transition={{ type: 'spring', stiffness: 700, damping: 18 }}
        >
          K
        </motion.span>
      </button>
      <div className={`l-sound__wave l-sound__wave--${SOUNDS[current].id}`} aria-hidden="true">
        {Array.from({ length: 28 }, (_, i) => (
          <span key={i} style={{ ['--i' as string]: i }} />
        ))}
      </div>
      <span className="l-bento__hint">{t.details.pressKey}</span>
    </div>
  );
};

/* ---------- 2. Dark theme ---------- */
const ThemeCard: React.FC<{ active: boolean }> = ({ active }) => {
  const { t } = useLanding();
  const dark = useTicker(active, 2600, 2) === 1;
  return (
    <div className={`l-bento__demo l-theme ${dark ? 'is-dark' : ''}`}>
      <div className="l-theme__screen">
        <span className="l-theme__line">
          {t.details.themeWord}<i className="l-theme__caret" />
        </span>
        <span className="l-theme__bar" />
        <span className="l-theme__bar l-theme__bar--short" />
      </div>
      <span className="l-theme__switch" aria-hidden="true">
        <span />
      </span>
    </div>
  );
};

/* ---------- 3. Auto layout ---------- */
const LayoutCard: React.FC<{ active: boolean }> = ({ active }) => {
  const { lang, t } = useLanding();
  const { typed, meant } = WRONG_LAYOUT[lang];
  const step = useTicker(active, 260, typed.length + 8);
  const n = Math.min(typed.length, Math.max(0, step - 2));
  return (
    <div className="l-bento__demo l-layout">
      <span className="l-layout__word" aria-label={t.details.layoutLabel}>
        {meant.slice(0, n)}
        <span className="l-layout__wrong">{typed.slice(n)}</span>
      </span>
      <span className="l-layout__tags">
        <span className={n < typed.length ? 'is-on' : ''}>{lang === 'ru' ? 'EN' : 'RU'}</span>
        <span className={n >= typed.length ? 'is-on' : ''}>{lang.toUpperCase()}</span>
      </span>
    </div>
  );
};

/* ---------- 4. Zen ---------- */
const ZenCard: React.FC = () => {
  const { t } = useLanding();
  return (
    <div className="l-bento__demo l-zen" aria-hidden="true">
      <div className="l-zen__ui">
        <span className="l-zen__nav">
          <i />
          <i />
          <i />
        </span>
        <span className="l-zen__text">
          {t.details.zenWord}<b>.</b>
        </span>
        <span className="l-zen__footer" />
      </div>
    </div>
  );
};

/* ---------- 5. Cloud ---------- */
const CloudCard: React.FC = () => {
  const { t } = useLanding();
  return (
    <div className="l-bento__demo l-cloud" aria-hidden="true">
      <Laptop size={40} strokeWidth={1.4} />
      <span className="l-cloud__path">
        <span className="l-cloud__dot" />
        <Cloud size={22} strokeWidth={1.6} className="l-cloud__icon" />
      </span>
      <Smartphone size={34} strokeWidth={1.4} />
      <span className="l-cloud__ok">
        <Check size={13} strokeWidth={2.4} /> {t.details.synced}
      </span>
    </div>
  );
};

/* ---------- 6. Streak ---------- */
const WEEKS = 18;
const STREAK_LEVELS = Array.from({ length: WEEKS * 7 }, (_, i) => {
  const r = Math.sin(i * 12.9898) * 43758.5453;
  const v = r - Math.floor(r);
  if (i > WEEKS * 7 - 22) return 3 + Math.round(v); // the last 3 weeks: every day
  return v < 0.35 ? 0 : v < 0.6 ? 1 : v < 0.85 ? 2 : 3;
});

const StreakCard: React.FC = () => {
  const { t } = useLanding();
  return (
    <div className="l-bento__demo l-streak">
      <div className="l-streak__grid" aria-hidden="true">
        {STREAK_LEVELS.map((lvl, i) => (
          <span key={i} className={`lvl-${Math.min(4, lvl)}`} style={{ ['--i' as string]: i }} />
        ))}
      </div>
      <span className="l-streak__badge">
        <Flame size={16} strokeWidth={2} /> {t.details.streakBadge}
      </span>
    </div>
  );
};

/* ---------- 7. Shortcuts ---------- */
const ShortcutsCard: React.FC = () => {
  const { t } = useLanding();
  const { pause, restart, hints } = t.details.shortcuts;
  return (
    <div className="l-bento__demo l-keys">
      {[
        { keys: ['Esc'], text: pause },
        { keys: ['Tab'], text: restart },
        { keys: ['Ctrl', 'Shift', 'G'], text: hints },
      ].map((row) => (
        <div key={row.text} className="l-keys__row">
          <span className="l-keys__caps">
            {row.keys.map((k) => (
              <kbd key={k}>{k}</kbd>
            ))}
          </span>
          <span>{row.text}</span>
        </div>
      ))}
    </div>
  );
};

type CardId = 'sound' | 'theme' | 'layout' | 'zen' | 'cloud' | 'streak' | 'keys';

const CARDS: Array<{ id: CardId; span: string; render: (active: boolean) => React.ReactNode }> = [
  { id: 'sound', span: 'l-bento--wide', render: (a) => <SoundCard active={a} /> },
  { id: 'theme', span: 'l-bento--narrow', render: (a) => <ThemeCard active={a} /> },
  { id: 'layout', span: 'l-bento--third', render: (a) => <LayoutCard active={a} /> },
  { id: 'zen', span: 'l-bento--third', render: () => <ZenCard /> },
  { id: 'cloud', span: 'l-bento--third', render: () => <CloudCard /> },
  { id: 'streak', span: 'l-bento--half', render: () => <StreakCard /> },
  { id: 'keys', span: 'l-bento--half', render: () => <ShortcutsCard /> },
];

/** Apple-style bento grid: every card carries a small live demo of the feature. */
export const DetailsBento: React.FC = () => {
  const { t } = useLanding();
  const ref = useRef<HTMLDivElement>(null);
  const active = useInView(ref, { margin: '-10% 0px' });

  return (
    <section className="l-section l-details-sec" aria-labelledby="details-title">
      <div className="l-heading">
        <span className="l-eyebrow">{t.details.eyebrow}</span>
        <h2 id="details-title" className="l-title">
          {t.details.title[0]}
          <br />
          {t.details.title[1]}
        </h2>
      </div>
      <div ref={ref} className={`l-bento ${active ? 'is-active' : ''}`}>
        {CARDS.map((c, i) => (
          <motion.article
            key={c.id}
            className={`l-bento__card ${c.span} l-bento__card--${c.id}`}
            initial={{ opacity: 0, y: 28 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-10% 0px' }}
            transition={{ delay: (i % 3) * 0.08, duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          >
            <header>
              <h3>{t.details[c.id].title}</h3>
              <p>{t.details[c.id].text}</p>
            </header>
            {c.render(active)}
          </motion.article>
        ))}
      </div>
    </section>
  );
};
