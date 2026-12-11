import React from 'react';
import { KEYBOARD_ROWS } from '../../data/keyboardLayouts';
import type { Language } from '../../types';

interface LandingKeyboardProps {
  language?: Language;
  /** Keys already learned: pastel zone colour */
  learned?: Set<string>;
  /** Keys introduced right now: solid zone colour */
  current?: Set<string>;
}

/** Display-only keyboard for the landing: same keycap styles as the trainer, no input. */
export const LandingKeyboard: React.FC<LandingKeyboardProps> = ({ language = 'ru', learned, current }) => (
  <div className="keyboard-board l-kb" aria-hidden="true">
    {KEYBOARD_ROWS.map((row, rowIdx) => (
      <div className="keyboard-row" key={rowIdx}>
        {row.map((key) => {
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
            !isLearned && !isCurrent ? 'l-kb__idle' : '',
          ]
            .filter(Boolean)
            .join(' ');
          return (
            <div key={key.code} className={classes} style={{ flex: key.widthU }}>
              <span className="keycap__main">{label}</span>
              {key.isHomeRowBump && <span className="keycap__bump" />}
            </div>
          );
        })}
      </div>
    ))}
  </div>
);
