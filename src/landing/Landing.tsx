import React from 'react';
import logoUrl from '../assets/logo-keycap.png';
import { HotLogo } from '../components/HotLogo';
import { W1nsEgg } from '../eggs/W1nsEgg';
import { APP_URL, DIAGNOSTIC_URL, type Copy } from './content';
import { CtaButtons } from './hero/CtaButtons';
import { Hero } from './hero/Hero';
import { useLanding } from './language';
import { LanguageProvider } from './LanguageProvider';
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
// We are already on this page: scroll up instead of reloading it
const scrollToTop = (e: React.MouseEvent) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  window.scrollTo({ top: 0 });
};

const LandingNav: React.FC = () => {
  const { lang, t, toggle } = useLanding();
  return (
    <header className="l-nav">
      <div className="l-nav__inner">
        <a href="/" className="l-brand" aria-label={t.nav.home} onClick={scrollToTop}>
          <HotLogo src={logoUrl} size={28} />
          <span>Keylift</span>
        </a>
        <nav className="l-nav__links" aria-label={t.nav.sections}>
          <a href="#path">{t.nav.path}</a>
          <a href="#diagnostic">{t.nav.diagnostic}</a>
          <a href="#progress">{t.nav.progress}</a>
        </nav>
        <div className="l-nav__end">
          <button
            type="button"
            className="l-langbtn"
            onClick={toggle}
            title={`${t.nav.switchLang} (Shift + Alt)`}
            aria-label={t.nav.switchLang}
          >
            {lang === 'ru' ? 'EN' : 'RU'}
          </button>
          <CtaButtons size="small" />
        </div>
      </div>
    </header>
  );
};

/* ---------- Footer: Apple/Google style, link columns + giant wordmark ---------- */
const footerCols = (t: Copy) => [
  {
    title: t.footer.trainer,
    links: [
      { href: APP_URL, label: t.cta.start },
      { href: DIAGNOSTIC_URL, label: t.nav.diagnostic },
      { href: '/app/levels', label: t.footer.lessons },
      { href: '/app/profile', label: t.footer.profile },
    ],
  },
  {
    title: t.footer.how,
    links: [
      { href: '#path', label: t.footer.modules },
      { href: '#diagnostic', label: t.footer.weakMap },
      { href: '#progress', label: t.footer.wpm },
      { href: '#details-title', label: t.footer.details },
    ],
  },
  {
    title: t.footer.community,
    links: [
      { href: 'https://github.com/yuri-w1ns/keylift', label: 'GitHub', external: true },
      { href: 'https://github.com/yuri-w1ns/keylift/issues', label: t.footer.report, external: true },
    ],
  },
];

const Footer: React.FC = () => {
  const { t } = useLanding();
  return (
    <footer className="l-footer">
      <div className="l-footer__inner">
        <div className="l-footer__top">
          <div className="l-footer__brandcol">
            <a href="/" className="l-brand" onClick={scrollToTop}>
              <HotLogo src={logoUrl} size={28} />
              <span>Keylift</span>
            </a>
            <p className="l-footer__tagline">
              {t.footer.tagline[0]}
              <br />
              {t.footer.tagline[1]}
            </p>
            <a href={APP_URL} className="l-btn l-btn--inverse l-btn--small">
              {t.cta.open}
            </a>
          </div>
          <nav className="l-footer__cols" aria-label={t.footer.links}>
            {footerCols(t).map((col) => (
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
          <span>© 2026 Keylift. {t.footer.madeBy}</span>
          <span className="l-footer__meta">
            <span>{t.footer.free}</span>
            <span>{t.footer.browser}</span>
            <span>RU · EN</span>
          </span>
          <span className="l-footer__secret">
            {t.footer.type} <kbd>keylift</kbd>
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
};

const LandingPage: React.FC = () => {
  const { lang } = useLanding();
  return (
    <>
      <LandingNav />
      <main>
        <Hero />
        <Problem />
        <PathSection />
        <DiagnosticSection />
        {/* Plays its scene again with the other letters */}
        <AdaptiveSection key={lang} />
        <ProgressSection />
        <LanguagesSection />
        <DetailsBento />
        <FinalCta />
      </main>
      <Footer />
      <KeyFx />
      <W1nsEgg lang={lang} />
    </>
  );
};

export const Landing: React.FC = () => (
  <LanguageProvider>
    <LandingPage />
  </LanguageProvider>
);
