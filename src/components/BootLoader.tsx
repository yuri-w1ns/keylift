import { motion } from 'framer-motion';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { playKeyClick } from '../engine/soundEngine';
import { LogoMark } from './LogoMark';

interface BootLoaderProps {
  onComplete: () => void;
}

type BootPhase = 'enter' | 'pressing' | 'released';

export const BootLoader: React.FC<BootLoaderProps> = ({ onComplete }) => {
  const [phase, setPhase] = useState<BootPhase>('enter');
  const [ringActive, setRingActive] = useState(false);

  const phaseRef = useRef<BootPhase>('enter');
  const timersRef = useRef<number[]>([]);
  const completedRef = useRef(false);

  const clearTimers = useCallback(() => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, delayMs: number) => {
    const id = window.setTimeout(fn, delayMs);
    timersRef.current.push(id);
  }, []);

  const completeOnce = useCallback(() => {
    if (completedRef.current) return;
    completedRef.current = true;
    clearTimers();
    onComplete();
  }, [clearTimers, onComplete]);

  const setBootPhase = useCallback((next: BootPhase) => {
    phaseRef.current = next;
    setPhase(next);
  }, []);

  const handlePressAction = useCallback(
    (withSound: boolean) => {
      if (completedRef.current) return;

      // Second tap/press during actuation finishes immediately
      if (phaseRef.current !== 'enter') {
        completeOnce();
        return;
      }

      clearTimers();
      setBootPhase('pressing');
      if (withSound) {
        playKeyClick(true);
      }

      schedule(() => setRingActive(true), 80);
      schedule(() => setBootPhase('released'), 180);
      schedule(() => completeOnce(), 420);
    },
    [clearTimers, completeOnce, schedule, setBootPhase]
  );

  useEffect(() => {
    // Auto press-to-open sequence (~1.06s + 0.42s exit transition)
    schedule(() => {
      setBootPhase('pressing');
    }, 460);

    schedule(() => {
      setRingActive(true);
    }, 570);

    schedule(() => {
      setBootPhase('released');
    }, 740);

    schedule(() => {
      completeOnce();
    }, 1060);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' ||
        e.key === 'Enter' ||
        e.key === ' ' ||
        e.key === 'k' ||
        e.key === 'K' ||
        e.key === 'л' ||
        e.key === 'Л'
      ) {
        e.preventDefault();
        handlePressAction(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      clearTimers();
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [clearTimers, completeOnce, handlePressAction, schedule, setBootPhase]);

  const isPressed = phase === 'pressing';
  const isReleased = phase === 'released';

  return (
    <motion.div
      className="boot-overlay"
      onClick={() => handlePressAction(true)}
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        scale: 1.06,
        filter: 'blur(8px)',
        transition: { duration: 0.42, ease: [0.22, 1, 0.36, 1] },
      }}
      role="status"
      aria-label="Загрузка Keylift"
    >
      <div className="boot-stage">
        <div className="boot-keycap-stage">
          <motion.span
            className="boot-actuation-ring"
            initial={{ opacity: 0, scale: 0.72 }}
            animate={
              ringActive
                ? { opacity: [0.38, 0.16, 0], scale: [0.8, 1.32, 1.56] }
                : { opacity: 0, scale: 0.72 }
            }
            transition={{ duration: 0.52, ease: [0.22, 1, 0.36, 1] }}
          />

          <motion.span
            className="boot-keycap-shadow"
            initial={{ opacity: 0, scaleX: 0.9, scaleY: 0.9 }}
            animate={
              isPressed
                ? { opacity: 0.62, scaleX: 0.74, scaleY: 0.65 }
                : isReleased
                  ? { opacity: 0.34, scaleX: 1.04, scaleY: 1 }
                  : { opacity: 0.4, scaleX: 1, scaleY: 1 }
            }
            transition={{ duration: isPressed ? 0.16 : 0.24, ease: [0.22, 1, 0.36, 1] }}
          />

          <motion.div
            className="boot-keycap-body"
            initial={{ opacity: 0, y: -16, scale: 0.9 }}
            animate={
              isPressed
                ? { opacity: 1, y: 14, scale: 0.955 }
                : { opacity: 1, y: 0, scale: 1 }
            }
            transition={
              isPressed
                ? { duration: 0.18, ease: [0.38, 0, 0.2, 1] }
                : isReleased
                  ? { type: 'spring', stiffness: 520, damping: 24 }
                  : { duration: 0.36, ease: [0.22, 1, 0.36, 1] }
            }
          >
            <LogoMark size={116} />
          </motion.div>
        </div>

        <motion.div
          className="boot-wordmark-row"
          aria-label="Keylift"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.34, delay: 0.12, ease: [0.22, 1, 0.36, 1] }}
        >
          <span>Keylift</span>
        </motion.div>

        <motion.p
          className="boot-caption"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.22 }}
        >
          {phase === 'enter'
            ? 'Нажмите на клавишу или K, чтобы открыть'
            : 'Система слепой печати · RU / EN'}
        </motion.p>
      </div>
    </motion.div>
  );
};
