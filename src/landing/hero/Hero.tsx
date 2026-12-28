import React from 'react';
import logoUrl from '../../assets/logo-keycap.png';
import { HotLogo } from '../../components/HotLogo';
import { useLanding } from '../language';
import { CtaButtons } from './CtaButtons';
import { GlyphField } from './GlyphField';
import { useTypewriter } from './useTypewriter';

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
  const { t } = useLanding();
  const { line1, line2, hint } = t.hero;
  const { count, done } = useTypewriter(line1.length + line2.length);
  const onLine2 = count > line1.length;

  return (
    <section className={`l-hero ${done ? 'is-ready' : ''}`} aria-labelledby="hero-title">
      <GlyphField active={done} />

      <div className="l-hero__brand l-reveal">
        <HotLogo src={logoUrl} size={44} />
        <span>Keylift</span>
      </div>

      <h1 id="hero-title" className="l-display" aria-label={`${line1} ${line2}`}>
        <TypedLine text={line1} typed={count} showCaret={!onLine2} className="l-display__line" />
        <TypedLine
          text={line2}
          typed={count - line1.length}
          showCaret={onLine2}
          className="l-display__line l-display__ghost"
        />
      </h1>

      <CtaButtons className="l-reveal l-reveal--late" />

      <p className="l-hero__hint l-reveal l-reveal--later">
        <kbd>{hint}</kbd>
      </p>
    </section>
  );
};
