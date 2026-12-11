import React, { useEffect, useRef } from 'react';

// Finger-zone colours from the trainer keyboard
const COLORS = ['#4285F4', '#34A853', '#F9AB00', '#EA4335', '#4285F4', '#9AA0A6'];
const GLYPHS = 'аоврлдпжэкенгшуцщйзмитсьбяфыюASDFJKLQWERTYUIOP'.split('');

interface Glyph {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drift: number;
  size: number;
  char: string;
  color: string;
  alpha: number;
}

interface GlyphFieldProps {
  active: boolean;
}

/**
 * Canvas of small letters slowly lifting upward ("key lift").
 * Letters near the cursor are pushed away and spring back into their drift.
 */
export const GlyphField: React.FC<GlyphFieldProps> = ({ active }) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let width = 0;
    let height = 0;
    let dpr = 1;
    let glyphs: Glyph[] = [];
    let raf = 0;
    let visible = true;
    let fade = 0; // 0 → 1 fade-in once typing is done
    const mouse = { x: -9999, y: -9999 };

    const spawn = (y?: number): Glyph => ({
      x: Math.random() * width,
      y: y ?? Math.random() * height,
      vx: 0,
      vy: 0,
      drift: 0.12 + Math.random() * 0.32,
      size: 10 + Math.random() * 6,
      char: GLYPHS[Math.floor(Math.random() * GLYPHS.length)],
      color: COLORS[Math.floor(Math.random() * COLORS.length)],
      alpha: 0.25 + Math.random() * 0.45,
    });

    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      width = rect.width;
      height = rect.height;
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const target = Math.round((width * height) / 9000);
      glyphs = Array.from({ length: Math.min(target, 260) }, () => spawn());
    };

    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (const g of glyphs) {
        // Keep the centre (headline area) calmer: letters there are fainter
        const dx = (g.x - width / 2) / (width / 2);
        const dy = (g.y - height * 0.45) / (height / 2);
        const centre = Math.max(0, 1 - Math.sqrt(dx * dx * 1.4 + dy * dy * 2.2));
        ctx.globalAlpha = g.alpha * fade * (1 - centre * 0.85);
        ctx.fillStyle = g.color;
        ctx.font = `500 ${g.size}px "JetBrains Mono Variable", monospace`;
        ctx.fillText(g.char, g.x, g.y);
      }
      ctx.globalAlpha = 1;
    };

    const step = () => {
      raf = requestAnimationFrame(step);
      if (!visible) return;
      if (activeRef.current && fade < 1) fade = Math.min(1, fade + 0.02);
      for (const g of glyphs) {
        const mx = g.x - mouse.x;
        const my = g.y - mouse.y;
        const dist2 = mx * mx + my * my;
        const radius = 130;
        if (dist2 < radius * radius && dist2 > 0.01) {
          const dist = Math.sqrt(dist2);
          const force = (1 - dist / radius) * 1.6;
          g.vx += (mx / dist) * force;
          g.vy += (my / dist) * force;
        }
        g.vx *= 0.9;
        g.vy *= 0.9;
        g.x += g.vx;
        g.y += g.vy - g.drift;
        if (g.y < -20) Object.assign(g, spawn(height + 20));
        if (g.x < -20) g.x = width + 20;
        if (g.x > width + 20) g.x = -20;
      }
      draw();
    };

    const onMove = (e: PointerEvent) => {
      const rect = canvas.getBoundingClientRect();
      mouse.x = e.clientX - rect.left;
      mouse.y = e.clientY - rect.top;
    };
    const onLeave = () => {
      mouse.x = -9999;
      mouse.y = -9999;
    };

    resize();
    window.addEventListener('resize', resize);
    window.addEventListener('pointermove', onMove, { passive: true });
    document.addEventListener('pointerleave', onLeave);
    const io = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
    });
    io.observe(canvas);

    if (reduced) {
      fade = 1;
      draw();
    } else {
      raf = requestAnimationFrame(step);
    }

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onMove);
      document.removeEventListener('pointerleave', onLeave);
    };
  }, []);

  return <canvas ref={canvasRef} className="l-glyphs" aria-hidden="true" />;
};
