import { AnimatePresence, motion } from 'framer-motion';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createAltShiftDetector } from '../lib/altShift';
import { loadLandingLanguage, saveLandingLanguage } from '../lib/siteLanguage';
import { COPY } from './content';
import { LanguageContext } from './language';

const BADGE_MS = 1100;

/**
 * Holds the landing language. Alt+Shift switches it, the same keys that switch the system layout.
 * A page cannot change the system layout itself, so both simply react to the same press.
 */
export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [lang, setLang] = useState(loadLandingLanguage);
  const [badge, setBadge] = useState(false);
  const badgeTimer = useRef(0);
  const pageRef = useRef<HTMLDivElement>(null);

  const toggle = useCallback(() => {
    const next = lang === 'ru' ? 'en' : 'ru';
    saveLandingLanguage(next);
    setLang(next);
    setBadge(true);
    window.clearTimeout(badgeTimer.current);
    badgeTimer.current = window.setTimeout(() => setBadge(false), BADGE_MS);
    pageRef.current?.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 360, easing: 'ease-out' });
  }, [lang]);

  useEffect(() => () => window.clearTimeout(badgeTimer.current), []);

  useEffect(() => {
    document.documentElement.lang = lang;
    document.title = COPY[lang].meta.title;
  }, [lang]);

  useEffect(() => {
    const detector = createAltShiftDetector(toggle);
    window.addEventListener('keydown', detector.keydown);
    window.addEventListener('keyup', detector.keyup);
    window.addEventListener('blur', detector.reset);
    return () => {
      window.removeEventListener('keydown', detector.keydown);
      window.removeEventListener('keyup', detector.keyup);
      window.removeEventListener('blur', detector.reset);
    };
  }, [toggle]);

  const value = useMemo(() => ({ lang, t: COPY[lang], toggle }), [lang, toggle]);

  return (
    <LanguageContext.Provider value={value}>
      <div ref={pageRef}>{children}</div>
      <div className="l-langbadge" role="status">
        <AnimatePresence>
          {badge && (
            <motion.div
              className="l-langbadge__card"
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
            >
              <motion.span
                key={lang}
                className="l-langbadge__key"
                initial={{ rotateX: -90 }}
                animate={{ rotateX: 0 }}
                transition={{ type: 'spring', stiffness: 420, damping: 22 }}
              >
                {lang.toUpperCase()}
              </motion.span>
              <span>{COPY[lang].layoutName}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </LanguageContext.Provider>
  );
};
