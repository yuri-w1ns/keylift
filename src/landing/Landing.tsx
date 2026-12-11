import React from 'react';
import logoUrl from '../assets/logo-keycap.png';
import { APP_URL, DIAGNOSTIC_URL, NAV_LINKS } from './content';
import { CtaButtons } from './hero/CtaButtons';
import { Hero } from './hero/Hero';
import { AdaptiveSection } from './sections/AdaptiveSection';
import { DetailsBento } from './sections/DetailsBento';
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

/* ---------- Footer: Apple/Google style, link columns + giant wordmark ---------- */
const FOOTER_COLS = [
  {
    title: 'Тренажёр',
    links: [
      { href: APP_URL, label: 'Начать печатать' },
      { href: DIAGNOSTIC_URL, label: 'Диагностика' },
      { href: '/app/levels', label: 'Уроки' },
      { href: '/app/profile', label: 'Профиль и статистика' },
    ],
  },
  {
    title: 'Как это работает',
    links: [
      { href: '#path', label: '15 модулей' },
      { href: '#diagnostic', label: 'Карта слабых клавиш' },
      { href: '#progress', label: 'Прогресс в WPM' },
      { href: '#details-title', label: 'Детали' },
    ],
  },
  {
    title: 'Сообщество',
    links: [
      { href: 'https://github.com/yuri-w1ns/keylift', label: 'GitHub', external: true },
      { href: 'https://github.com/yuri-w1ns/keylift/issues', label: 'Сообщить об ошибке', external: true },
    ],
  },
];

const Footer: React.FC = () => (
  <footer className="l-footer">
    <div className="l-footer__inner">
      <div className="l-footer__top">
        <div className="l-footer__brandcol">
          <a href="/" className="l-brand">
            <img src={logoUrl} alt="" width={28} height={28} />
            <span>Keylift</span>
          </a>
          <p className="l-footer__tagline">
            Тренажёр слепой печати
            <br />
            для русского и английского.
          </p>
          <a href={APP_URL} className="l-btn l-btn--inverse l-btn--small">
            Открыть тренажёр
          </a>
        </div>
        <nav className="l-footer__cols" aria-label="Ссылки в подвале">
          {FOOTER_COLS.map((col) => (
            <div key={col.title}>
              <h3>{col.title}</h3>
              {col.links.map((l) => (
                <a
                  key={l.label}
                  href={l.href}
                  {...('external' in l && l.external ? { target: '_blank', rel: 'noreferrer' } : {})}
                >
                  {l.label}
                </a>
              ))}
            </div>
          ))}
        </nav>
      </div>
      <div className="l-footer__bottom">
        <span>© 2026 Keylift. Сделано W1ns.</span>
        <span className="l-footer__meta">
          <span>Бесплатно</span>
          <span>Работает в браузере</span>
          <span>RU · EN</span>
        </span>
        <span className="l-footer__secret">
          Напечатай <kbd>keylift</kbd>
        </span>
      </div>
    </div>
    <div className="l-footer__wordmark" aria-hidden="true">
      {'Keylift'.split('').map((ch, i) => (
        <span key={i} style={{ ['--i' as string]: i }}>
          {ch}
        </span>
      ))}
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
      <DetailsBento />
      <FinalCta />
    </main>
    <Footer />
    <KeyFx />
  </>
);
