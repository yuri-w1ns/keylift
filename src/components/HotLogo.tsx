import React, { useEffect, useRef } from 'react';
import { coolDown, glow, heatUp } from '../lib/heat';
import './hotLogo.css';

interface HotLogoProps {
  src: string;
  size: number;
  imgClassName?: string;
}

const SPARKS_PER_CLICK = 5;

function throwSparks(root: HTMLElement, size: number) {
  for (let i = 0; i < SPARKS_PER_CLICK; i++) {
    const spark = document.createElement('i');
    spark.className = 'hot-logo__spark';
    root.append(spark);
    const x = (Math.random() - 0.5) * size * 3.2;
    const up = size * (0.5 + Math.random() * 0.8);
    spark.animate(
      [
        { transform: 'translate(0, 0) scale(1)', opacity: 1 },
        { transform: `translate(${x * 0.6}px, ${-up}px) scale(0.9)`, opacity: 1, offset: 0.4 },
        { transform: `translate(${x}px, ${size * 1.2}px) scale(0.2)`, opacity: 0 },
      ],
      { duration: 480 + Math.random() * 320, easing: 'ease-out' }
    ).onfinish = () => spark.remove();
  }
}

/**
 * Easter egg: click the logo many times in a row and it heats up like metal.
 * It grows, turns red, throws sparks, then slowly cools down.
 * The heat lives outside React state: it changes every frame.
 */
export const HotLogo: React.FC<HotLogoProps> = ({ src, size, imgClassName }) => {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    // The whole logo button counts, including the "Keylift" text next to the picture
    const target = root.closest<HTMLElement>('a, button') ?? root;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let heat = 0;
    let raf = 0;
    let last = 0;

    const paint = () => {
      const g = glow(heat);
      root.style.setProperty('--heat', g.toFixed(3));
      root.classList.toggle('is-hot', g > 0);
      const shake = g > 0.7 && !reduced.matches ? (g - 0.7) * 4 : 0;
      root.style.translate = shake
        ? `${(Math.random() - 0.5) * shake}px ${(Math.random() - 0.5) * shake}px`
        : '';
    };

    const frame = (now: number) => {
      heat = coolDown(heat, now - last);
      last = now;
      paint();
      raf = heat > 0 ? requestAnimationFrame(frame) : 0;
    };

    const onClick = () => {
      heat = heatUp(heat);
      if (glow(heat) > 0.55 && !reduced.matches) throwSparks(root, size);
      if (!raf) {
        last = performance.now();
        raf = requestAnimationFrame(frame);
      }
    };

    target.addEventListener('click', onClick);
    return () => {
      target.removeEventListener('click', onClick);
      cancelAnimationFrame(raf);
    };
  }, [size]);

  return (
    <span
      ref={ref}
      className="hot-logo"
      style={{ width: size, height: size, ['--logo' as string]: `url("${src}")` }}
      aria-hidden="true"
    >
      <span className="hot-logo__body">
        <img src={src} alt="" width={size} height={size} draggable={false} className={imgClassName} />
        <span className="hot-logo__glow" />
      </span>
    </span>
  );
};
