import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import React from 'react';

const ZONES = ['index', 'pinky', 'ring', 'middle'] as const;

interface KeyWordProps {
  word: string;
  /** How many letters are typed. Without it the word just plays by itself. */
  typed?: number;
  /** Shakes the key that is waiting for a press */
  wrong?: boolean;
}

/** A word on keycaps: the keys drop in one by one, then a press runs along the row */
export const KeyWord: React.FC<KeyWordProps> = ({ word, typed, wrong = false }) => {
  const still = useReducedMotion();
  const complete = typed === undefined || typed >= word.length;

  return (
    <div className="key-word" aria-hidden="true">
      <AnimatePresence mode="wait">
        <motion.div
          key={word}
          className="key-word__row"
          exit={{ opacity: 0, y: -14 }}
          transition={{ duration: 0.16 }}
        >
          {word.split('').map((letter, idx) => {
            const lit = complete || idx < typed;
            const waiting = !complete && idx === typed;
            return (
              <motion.span
                key={idx}
                initial={{ opacity: 0, y: -42, rotate: idx % 2 ? 9 : -9 }}
                animate={{ opacity: 1, y: 0, rotate: 0 }}
                transition={{ delay: idx * 0.055, type: 'spring', stiffness: 420, damping: 19 }}
              >
                <motion.span
                  className={[
                    'key-cap',
                    lit ? `key-cap--${ZONES[idx % ZONES.length]}` : '',
                    waiting ? 'is-waiting' : '',
                    waiting && wrong ? 'is-wrong' : '',
                  ].join(' ')}
                  animate={complete && !still ? { y: [0, 7, 0] } : { y: 0 }}
                  transition={
                    complete && !still
                      ? {
                          delay: (typed === undefined ? 0.9 : 0.1) + idx * 0.11,
                          duration: 0.26,
                          repeat: Infinity,
                          repeatDelay: 3,
                        }
                      : { duration: 0.1 }
                  }
                >
                  {letter}
                </motion.span>
              </motion.span>
            );
          })}
        </motion.div>
      </AnimatePresence>
    </div>
  );
};
