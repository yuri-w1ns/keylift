import { motion } from 'framer-motion';
import React, { useMemo } from 'react';
import { FINGER_META, findKeyForChar } from '../data/keyboardLayouts';
import type { FingerId, Language } from '../types';

interface HandGuideProps {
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

const LEFT_FINGERS: FingerShape[] = [
  { id: 'l-pinky', x: 14, y: 26, w: 18, h: 42 },
  { id: 'l-ring', x: 37, y: 12, w: 18, h: 52 },
  { id: 'l-middle', x: 60, y: 4, w: 19, h: 58 },
  { id: 'l-index', x: 84, y: 12, w: 19, h: 52 },
  { id: 'l-thumb', x: 112, y: 46, w: 20, h: 36, rotate: 28 },
];

const RIGHT_FINGERS: FingerShape[] = [
  { id: 'r-thumb', x: 18, y: 46, w: 20, h: 36, rotate: -28 },
  { id: 'r-index', x: 47, y: 12, w: 19, h: 52 },
  { id: 'r-middle', x: 71, y: 4, w: 19, h: 58 },
  { id: 'r-ring', x: 95, y: 12, w: 18, h: 52 },
  { id: 'r-pinky', x: 118, y: 26, w: 18, h: 42 },
];

function renderHandSvg(
  fingers: FingerShape[],
  palmX: number,
  activeSet: Set<FingerId>,
  label: string
) {
  return (
    <svg className="hand-svg" viewBox="0 0 154 96" aria-label={label}>
      {/* Minimalist palm base */}
      <rect
        x={palmX}
        y="56"
        width="88"
        height="34"
        rx="16"
        fill="#F8F9FA"
        stroke="#E8EAED"
        strokeWidth="1.5"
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
            animate={{ y: isActive ? -6 : 0 }}
            transition={{ type: 'spring', stiffness: 420, damping: 26 }}
          >
            <rect
              x={f.x}
              y={f.y}
              width={f.w}
              height={f.h}
              rx={f.w / 2}
              transform={transform}
              fill={isActive ? meta.hex : '#FFFFFF'}
              stroke={isActive ? meta.hex : '#DADCE0'}
              strokeWidth={isActive ? 2 : 1.4}
              opacity={isActive ? 1 : 0.88}
            />
            {!isActive && (
              <circle
                cx={cx}
                cy={f.y + 8}
                r="2.4"
                fill={meta.hex}
                opacity="0.65"
                transform={transform}
              />
            )}
          </motion.g>
        );
      })}
    </svg>
  );
}

export const HandGuide: React.FC<HandGuideProps> = ({ language, expectedChar }) => {
  const info = useMemo(() => {
    if (!expectedChar) return null;
    const lookup = findKeyForChar(expectedChar, language);
    if (!lookup) return null;

    const active = new Set<FingerId>([lookup.key.finger]);
    if (lookup.shiftFinger) {
      active.add(lookup.shiftFinger);
    }

    const mainMeta = FINGER_META[lookup.key.finger];
    const shiftMeta = lookup.shiftFinger ? FINGER_META[lookup.shiftFinger] : null;
    const displayChar = expectedChar === ' ' ? (language === 'ru' ? 'Пробел' : 'Space') : expectedChar;

    return {
      active,
      mainMeta,
      shiftMeta,
      displayChar,
    };
  }, [expectedChar, language]);

  const activeSet = info?.active ?? new Set<FingerId>();

  return (
    <div className="hand-guide">
      <div className="hand-svg-wrap hand-svg-wrap--left">
        {renderHandSvg(LEFT_FINGERS, 14, activeSet, 'Левая рука')}
      </div>

      {info ? (
        <div className="hand-instruction-pill">
          <span
            className="hand-instruction-dot"
            style={{ backgroundColor: info.mainMeta.hex }}
          />
          <span>
            {info.shiftMeta ? `${info.shiftMeta.shortNameRu} (Shift) + ` : ''}
            {info.mainMeta.nameRu}
          </span>
          <span className="hand-instruction-key">{info.displayChar}</span>
        </div>
      ) : (
        <div className="hand-instruction-pill">Нажмите любую клавишу для начала</div>
      )}

      <div className="hand-svg-wrap hand-svg-wrap--right">
        {renderHandSvg(RIGHT_FINGERS, 48, activeSet, 'Правая рука')}
      </div>
    </div>
  );
};
