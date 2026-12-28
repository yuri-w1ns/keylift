import { useEffect, useState } from 'react';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Reveals `total` characters one by one with a slightly uneven, human rhythm.
 * Returns how many characters are typed and whether typing is finished.
 * A finished count is Infinity: a longer text in another language must not start typing again.
 */
export function useTypewriter(total: number, { startDelay = 450, baseDelay = 55 } = {}) {
  const [count, setCount] = useState(() => (prefersReducedMotion() ? Infinity : 0));

  useEffect(() => {
    if (count >= total) return;
    // Longer pause at the start and after punctuation, tiny jitter elsewhere
    const delay = count === 0 ? startDelay : baseDelay + Math.random() * 45;
    const id = window.setTimeout(() => setCount((c) => (c + 1 >= total ? Infinity : c + 1)), delay);
    return () => window.clearTimeout(id);
  }, [count, total, startDelay, baseDelay]);

  return { count, done: count >= total };
}
