import React from 'react';
import logoUrl from '../assets/logo-keycap.png';
import { VirtualKeyboard } from '../components/VirtualKeyboard';
import { CtaButtons } from './hero/CtaButtons';
import { Hero } from './hero/Hero';
import { PathSection } from './sections/PathSection';
import { Problem } from './sections/Problem';
import {
  APP_URL,
  DEMO_KEY_METRICS,
  DETAILS,
  DIAGNOSTIC_URL,
  NAV_LINKS,
  PROGRESS_POINTS,
  SLOW_BIGRAMS,
} from './content';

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

/* ---------- 3. Diagnostic ---------- */
const DiagnosticSection: React.FC = () => (
  <section id="diagnostic" className="l-section" aria-labelledby="diag-title">
    <div className="l-heading">
      <span className="l-eyebrow">Диагностика</span>
      <h2 id="diag-title" className="l-title">
        45 секунд, и мы знаем твои слабые места.
      </h2>
      <p className="l-sub">Скорость каждой клавиши, ошибки, ритм и медленные сочетания.</p>
    </div>
    <div className="l-keyboard-frame">
      <VirtualKeyboard language="ru" mode="heatmap" heatmapMetric="speed" keyMetrics={DEMO_KEY_METRICS} />
    </div>
    <div className="l-chips" aria-label="Медленные сочетания">
      {SLOW_BIGRAMS.map((b) => (
        <span key={b} className="l-chip">
          {b}
        </span>
      ))}
    </div>
  </section>
);

/* ---------- 4. Adaptive drills ---------- */
const AdaptiveSection: React.FC = () => (
  <section className="l-section" aria-labelledby="adaptive-title">
    <div className="l-heading">
      <span className="l-eyebrow">Адаптивные тренировки</span>
      <h2 id="adaptive-title" className="l-title">
        Упражнения из твоих же ошибок.
      </h2>
      <p className="l-sub">Тренажёр собирает строку из клавиш и связок, на которых ты спотыкаешься.</p>
    </div>
    <p className="l-drill" aria-label="Пример упражнения">
      <span className="l-drill__done">щи жэ эщ </span>
      <span className="l-drill__caret" />
      щука жэ эхо щит жест эра щи
    </p>
  </section>
);

/* ---------- 5. Progress ---------- */
function sparkPath(points: number[], w: number, h: number): string {
  const min = Math.min(...points);
  const max = Math.max(...points);
  return points
    .map((p, i) => {
      const x = (i / (points.length - 1)) * w;
      const y = h - ((p - min) / (max - min)) * h;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
}

const ProgressSection: React.FC = () => (
  <section id="progress" className="l-section l-progress" aria-labelledby="progress-title">
    <span className="l-eyebrow">Прогресс</span>
    <h2 id="progress-title" className="l-sr-only">
      Прогресс за 3 недели
    </h2>
    <div className="l-bignum">
      <span className="l-bignum__value">{PROGRESS_POINTS[PROGRESS_POINTS.length - 1]}</span>
      <span className="l-bignum__unit">WPM</span>
    </div>
    <p className="l-sub">Было {PROGRESS_POINTS[0]}. Три недели по 15 минут в день.</p>
    <svg className="l-spark" viewBox="0 0 600 80" preserveAspectRatio="none" aria-hidden="true">
      <path d={sparkPath(PROGRESS_POINTS, 600, 76)} transform="translate(0 2)" />
    </svg>
  </section>
);

/* ---------- 6. Two languages ---------- */
const RU_ROW = ['Й', 'Ц', 'У', 'К', 'Е', 'Н'];
const EN_ROW = ['Q', 'W', 'E', 'R', 'T', 'Y'];

const LanguagesSection: React.FC = () => (
  <section className="l-section" aria-labelledby="lang-title">
    <div className="l-heading">
      <span className="l-eyebrow">Два языка</span>
      <h2 id="lang-title" className="l-title">
        ЙЦУКЕН и QWERTY в одном тренажёре.
      </h2>
    </div>
    <div className="l-flip">
      {RU_ROW.map((ru, i) => (
        <span key={ru} className="l-flip__key">
          <span className="l-flip__ru">{ru}</span>
          <span className="l-flip__en">{EN_ROW[i]}</span>
        </span>
      ))}
    </div>
  </section>
);

/* ---------- 7. Details ---------- */
const DetailsSection: React.FC = () => (
  <section className="l-section" aria-labelledby="details-title">
    <h2 id="details-title" className="l-title l-title--small">
      И мелочи, которые приятно чувствовать.
    </h2>
    <ul className="l-details">
      {DETAILS.map((d) => (
        <li key={d.title}>
          <h3>{d.title}</h3>
          <p>{d.text}</p>
        </li>
      ))}
    </ul>
  </section>
);

/* ---------- Final CTA ---------- */
const FinalCta: React.FC = () => (
  <section className="l-final" aria-labelledby="final-title">
    <h2 id="final-title" className="l-final__title">
      Нажми <kbd className="l-final__key">Enter</kbd>, чтобы начать.
    </h2>
    <a href={APP_URL} className="l-btn l-btn--inverse">
      Открыть тренажёр
    </a>
  </section>
);

/* ---------- Footer ---------- */
const Footer: React.FC = () => (
  <footer className="l-footer">
    <div className="l-footer__top">
      <a href="/" className="l-brand">
        <img src={logoUrl} alt="" width={24} height={24} />
        <span>Keylift</span>
      </a>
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
      <span>© 2026 Keylift</span>
      <span>Сделано W1ns</span>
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
  </>
);
