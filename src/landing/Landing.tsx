import { motion } from 'framer-motion';
import React from 'react';
import logoUrl from '../assets/logo-keycap.png';
import { APP_URL, DETAILS, DIAGNOSTIC_URL, NAV_LINKS } from './content';
import { CtaButtons } from './hero/CtaButtons';
import { Hero } from './hero/Hero';
import { AdaptiveSection } from './sections/AdaptiveSection';
import { DiagnosticSection } from './sections/DiagnosticSection';
import { FinalCta } from './sections/FinalCta';
import { KeyFx } from './sections/KeyFx';
import { LanguagesSection } from './sections/LanguagesSection';
import { PathSection } from './sections/PathSection';
import { Problem } from './sections/Problem';
import { ProgressSection } from './sections/ProgressSection';

/* ---------- Nav ---------- */
const LandingNav: React.FC = () => (
  <header className="l-nav">
    <div className="l-nav__inner">
      <a href="/" className="l-brand" aria-label="Keylift, на главную">
        <img src={logoUrl} alt="" width={28} height={28} />
        <span>Keylift</span>
      </a>
      <nav className="l-nav__links" aria-label="Разделы">
        {NAV_LINKS.map((l) => (
          <a key={l.href} href={l.href}>
            {l.label}
          </a>
        ))}
      </nav>
      <CtaButtons size="small" />
    </div>
  </header>
);

/* ---------- Details: calm, staggered fade-up ---------- */
const DetailsSection: React.FC = () => (
  <section className="l-section" aria-labelledby="details-title">
    <h2 id="details-title" className="l-title l-title--small">
      И мелочи, которые приятно чувствовать.
    </h2>
    <ul className="l-details">
      {DETAILS.map((d, i) => (
        <motion.li
          key={d.title}
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-15% 0px' }}
          transition={{ delay: i * 0.08, duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
        >
          <h3>{d.title}</h3>
          <p>{d.text}</p>
        </motion.li>
      ))}
    </ul>
  </section>
);

/* ---------- Footer ---------- */
const Footer: React.FC = () => (
  <footer className="l-footer">
    <div className="l-footer__top">
      <div className="l-footer__brandcol">
        <a href="/" className="l-brand">
          <img src={logoUrl} alt="" width={24} height={24} />
          <span>Keylift</span>
        </a>
        <p className="l-footer__tagline">Печатай вслепую. Быстрее, чем думаешь.</p>
      </div>
      <div className="l-footer__cols">
        <div>
          <h3>Продукт</h3>
          <a href={APP_URL}>Тренажёр</a>
          <a href={DIAGNOSTIC_URL}>Диагностика</a>
          <a href="/app/levels">Уроки</a>
        </div>
        <div>
          <h3>Ресурсы</h3>
          <a href="#path">Как это работает</a>
          <a href="#progress">Что такое WPM</a>
        </div>
        <div>
          <h3>Связь</h3>
          <a href="https://github.com/yuri-w1ns/keylift" target="_blank" rel="noreferrer">
            GitHub
          </a>
        </div>
      </div>
    </div>
    <div className="l-footer__bottom">
      <span>© 2026 Keylift · Сделано W1ns</span>
      <span className="l-footer__secret">
        Напечатай <kbd>keylift</kbd>
      </span>
    </div>
  </footer>
);

export const Landing: React.FC = () => (
  <>
    <LandingNav />
    <main>
      <Hero />
      <Problem />
      <PathSection />
      <DiagnosticSection />
      <AdaptiveSection />
      <ProgressSection />
      <LanguagesSection />
      <DetailsSection />
      <FinalCta />
    </main>
    <Footer />
    <KeyFx />
  </>
);
