import React from 'react';
import { KEYBOARD_ROWS } from '../../data/keyboardLayouts';
import { useLanding } from '../language';

interface LandingKeyboardProps {
  /** Keys already learned: pastel zone colour */
  learned?: Set<string>;
  /** Keys introduced right now: solid zone colour */
  current?: Set<string>;
  /** Heatmap level per key code; shown once `heatOn` is true, as a left-to-right wave */
  heat?: Record<string, 'fast' | 'mid' | 'slow'>;
  heatOn?: boolean;
  /** Keys that pulse as weak spots */
  weak?: Set<string>;
}

/** Display-only keyboard for the landing: same keycap styles as the trainer, no input. */
export const LandingKeyboard: React.FC<LandingKeyboardProps> = ({ learned, current, heat, heatOn = false, weak }) => {
  const { lang: language } = useLanding();
  return (
    <div className={`keyboard-board l-kb ${heatOn ? 'l-kb--heat-on' : ''}`} aria-hidden="true">
      {KEYBOARD_ROWS.map((row, rowIdx) => (
        <div className="keyboard-row" key={rowIdx}>
          {row.map((key, colIdx) => {
            const heatLevel = heat?.[key.code];
            const isCurrent = current?.has(key.code) ?? false;
            const isLearned = !isCurrent && (learned?.has(key.code) ?? false);
            const mapping = key[language];
            let label = key.label ?? '';
            if (!key.isModifier && mapping) {
              label = key.code === 'Space' ? (language === 'ru' ? 'Пробел' : 'Space') : mapping.base.toUpperCase();
            }
            const classes = [
              'keycap',
              key.isModifier ? 'keycap--modifier' : '',
              isLearned ? `keycap--zoned zone-${key.zone}` : '',
              isCurrent ? `keycap--target zone-${key.zone} l-kb__new` : '',
              !isLearned && !isCurrent && !heat && !weak ? 'l-kb__idle' : '',
              heatLevel ? `l-kb__heat l-kb__heat--${heatLevel}` : '',
              weak?.has(key.code) ? 'l-kb__weak' : '',
            ]
              .filter(Boolean)
              .join(' ');
            return (
              <div
                key={key.code}
                className={classes}
                data-code={key.code}
                style={{ flex: key.widthU, ['--d' as string]: `${colIdx * 45 + rowIdx * 30}ms` }}
              >
                <span className="keycap__main">{label}</span>
                {key.isHomeRowBump && <span className="keycap__bump" />}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};
