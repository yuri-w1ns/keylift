import React from 'react';
import logoUrl from '../../assets/logo-keycap.png';
import { CtaButtons } from './CtaButtons';
import { GlyphField } from './GlyphField';
import { useTypewriter } from './useTypewriter';

const LINE_1 = 'Печатай вслепую.';
const LINE_2 = 'Быстрее, чем думаешь.';
const TOTAL = LINE_1.length + LINE_2.length;

/** Full text stays in the DOM (SEO, no layout shift); untyped letters are just invisible. */
function TypedLine({ text, typed, showCaret, className }: { text: string; typed: number; showCaret: boolean; className?: string }) {
  const visible = Math.max(0, Math.min(text.length, typed));
  return (
    <span className={className}>
      {text.slice(0, visible)}
      {showCaret && <span className="l-caret" aria-hidden="true" />}
      <span className="l-untyped">{text.slice(visible)}</span>
    </span>
  );
}

export const Hero: React.FC = () => {
  const { count, done } = useTypewriter(TOTAL);
  const onLine2 = count > LINE_1.length;

  return (
    <section className={`l-hero ${done ? 'is-ready' : ''}`} aria-labelledby="hero-title">
      <GlyphField active={done} />

      <div className="l-hero__brand l-reveal">
        <img src={logoUrl} alt="" width={44} height={44} />
        <span>Keylift</span>
      </div>

      <h1 id="hero-title" className="l-display" aria-label={`${LINE_1} ${LINE_2}`}>
        <TypedLine text={LINE_1} typed={count} showCaret={!onLine2} className="l-display__line" />
        <TypedLine
          text={LINE_2}
          typed={count - LINE_1.length}
          showCaret={onLine2}
          className="l-display__line l-display__ghost"
        />
      </h1>

      <CtaButtons className="l-reveal l-reveal--late" />

      <p className="l-hero__hint l-reveal l-reveal--later">
        <kbd>Нажми любую клавишу</kbd>
      </p>
    </section>
  );
};
