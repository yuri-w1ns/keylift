import React, { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { createSequenceMatcher } from '../lib/codeSequence';
import type { Language } from '../types';

// Loaded only when somebody finds it
const BeatPad = lazy(() => import('./BeatPad'));

const SECRET = ['KeyW', 'Digit1', 'KeyN', 'KeyS'];

interface W1nsEggProps {
  lang: Language;
  /** Start the beat right away. Off when the user has muted the app. */
  autoplay?: boolean;
}

/** Easter egg: type "w1ns" outside of text fields and a drum pad opens. */
export const W1nsEgg: React.FC<W1nsEggProps> = ({ lang, autoplay = true }) => {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);

  useEffect(() => {
    if (open) return;
    const push = createSequenceMatcher(SECRET);
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (target?.closest?.('input, textarea, select, [contenteditable="true"]')) return;
      if (document.querySelector('[aria-modal="true"], dialog[open]')) return;
      if (push(e.code)) setOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <BeatPad lang={lang} autoplay={autoplay} onClose={close} />
    </Suspense>
  );
};
