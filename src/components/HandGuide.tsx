import { motion } from 'framer-motion';
import React, { useMemo } from 'react';
import { FINGER_META, findKeyForChar } from '../data/keyboardLayouts';
import type { FingerId, Language } from '../types';

interface HandOverlayProps {
  language: Language;
  expectedChar: string | null;
}

interface FingerShape {
  id: FingerId;
  x: number;
  y: number;
  w: number;
  h: number;
  rotate?: number;
}

// Aligned to 15u ANSI home row: Ф/A(15%) Ы/S(21.7%) В/D(28.3%) А/F(35%)
const LEFT_FINGERS: FingerShape[] = [
  { id: 'l-pinky', x: 11, y: 34, w: 22, h: 66 },
  { id: 'l-ring', x: 54, y: 16, w: 22, h: 82 },
  { id: 'l-middle', x: 96, y: 6, w: 23, h: 92 },
  { id: 'l-index', x: 138, y: 16, w: 23, h: 82 },
  { id: 'l-thumb', x: 176, y: 78, w: 25, h: 46, rotate: 28 },
];

// Aligned to 15u ANSI home row: О/J(55%) Л/K(61.7%) Д/L(68.3%) Ж/;(75%)
const RIGHT_FINGERS: FingerShape[] = [
  { id: 'r-thumb', x: 9, y: 78, w: 25, h: 46, rotate: -28 },
  { id: 'r-index', x: 31, y: 16, w: 23, h: 82 },
  { id: 'r-middle', x: 73, y: 6, w: 23, h: 92 },
  { id: 'r-ring', x: 115, y: 16, w: 22, h: 82 },
  { id: 'r-pinky', x: 158, y: 34, w: 22, h: 66 },
];

function renderTranslucentHand(
  fingers: FingerShape[],
  palmX: number,
  sideClass: string,
  activeSet: Set<FingerId>,
  label: string
) {
  return (
    <svg
      className={`hand-overlay-svg ${sideClass}`}
      viewBox="0 0 210 150"
      aria-label={label}
    >
      <rect
        x={palmX}
        y="96"
        width="148"
        height="46"
        rx="22"
        fill="none"
        stroke="var(--ink-muted)"
        strokeOpacity="0.14"
        strokeWidth="1.4"
      />
      {fingers.map((f) => {
        const meta = FINGER_META[f.id];
        const isActive = activeSet.has(f.id);
        const cx = f.x + f.w / 2;
        const cy = f.y + f.h / 2;
        const transform = f.rotate ? `rotate(${f.rotate} ${cx} ${cy})` : undefined;

        return (
          <motion.g
            key={f.id}
            animate={{ y: isActive ? -5 : 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 28 }}
          >
            <rect
              x={f.x}
              y={f.y}
              width={f.w}
              height={f.h}
              rx={f.w / 2}
              transform={transform}
              fill={isActive ? meta.hex : 'transparent'}
              fillOpacity={isActive ? 0.16 : 0}
              stroke={isActive ? meta.hex : 'var(--ink-muted)'}
              strokeOpacity={isActive ? 0.72 : 0.16}
              strokeWidth={isActive ? 2 : 1.3}
            />
            {isActive && (
              <circle
                cx={cx}
                cy={f.y + 11}
                r="4"
                fill={meta.hex}
                fillOpacity="0.88"
                transform={transform}
              />
            )}
          </motion.g>
        );
      })}
    </svg>
  );
}

export const HandOverlay: React.FC<HandOverlayProps> = ({ language, expectedChar }) => {
  const activeSet = useMemo(() => {
    const set = new Set<FingerId>();
    if (!expectedChar) return set;
    const lookup = findKeyForChar(expectedChar, language);
    if (!lookup) return set;
    set.add(lookup.key.finger);
    if (lookup.shiftFinger) {
      set.add(lookup.shiftFinger);
    }
    return set;
  }, [expectedChar, language]);

  return (
    <div className="hand-overlay" aria-hidden="true">
      {renderTranslucentHand(LEFT_FINGERS, 14, 'hand-overlay-svg--left', activeSet, 'Левая рука')}
      {renderTranslucentHand(RIGHT_FINGERS, 32, 'hand-overlay-svg--right', activeSet, 'Правая рука')}
    </div>
  );
};
