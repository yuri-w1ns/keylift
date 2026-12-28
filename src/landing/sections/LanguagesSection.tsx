import { useInView } from 'framer-motion';
import React, { useEffect, useRef, useState } from 'react';
import { useLanding } from '../language';

const RU = ['Й', 'Ц', 'У', 'К', 'Е', 'Н', 'Г', 'Ш', 'Щ', 'З'];
const EN = ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'];

/** A row of keycaps that flip between ЙЦУКЕН and QWERTY in a wave while visible. */
export const LanguagesSection: React.FC = () => {
  const { t } = useLanding();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: '-20% 0px' });
  const [en, setEn] = useState(false);

  useEffect(() => {
    if (!inView) return;
    const id = window.setInterval(() => setEn((v) => !v), 2600);
    return () => window.clearInterval(id);
  }, [inView]);

  return (
    <section className="l-section l-langs" aria-labelledby="lang-title">
      <div className="l-heading">
        <span className="l-eyebrow">{t.languages.eyebrow}</span>
        <h2 id="lang-title" className="l-title">
          {t.languages.title[0]}
          <br />
          {t.languages.title[1]}
        </h2>
      </div>
      <div ref={ref} className={`l-flip ${en ? 'is-en' : ''}`} aria-hidden="true">
        {RU.map((ru, i) => (
          <span key={ru} className="l-flip__key" style={{ ['--i' as string]: i }}>
            <span className="l-flip__face l-flip__face--ru">{ru}</span>
            <span className="l-flip__face l-flip__face--en">{EN[i]}</span>
          </span>
        ))}
      </div>
      <p className="l-langs__caption">
        <span className={en ? '' : 'is-on'}>Русский</span>
        <span className={en ? 'is-on' : ''}>English</span>
      </p>
    </section>
  );
};
