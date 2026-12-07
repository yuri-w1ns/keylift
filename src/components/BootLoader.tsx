import { motion } from 'framer-motion';
import React, { useEffect, useState } from 'react';
import { LogoMark } from './LogoMark';

interface BootLoaderProps {
  onComplete: () => void;
}

const BRAND_LETTERS = ['K', 'e', 'y', 'l', 'i', 'f', 't'];
const ORBS = [
  { color: '#4285F4', startX: -48, startY: -36 },
  { color: '#EA4335', startX: 48, startY: -36 },
  { color: '#FBBC04', startX: -44, startY: 36 },
  { color: '#34A853', startX: 44, startY: 36 },
];

export const BootLoader: React.FC<BootLoaderProps> = ({ onComplete }) => {
  const [typedCount, setTypedCount] = useState(0);

  useEffect(() => {
    const stepTimers: number[] = [];
    BRAND_LETTERS.forEach((_, idx) => {
      const t = window.setTimeout(() => {
        setTypedCount(idx + 1);
      }, 260 + idx * 78);
      stepTimers.push(t);
    });

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 1680);

    const handleKeySkip = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onComplete();
      }
    };
    window.addEventListener('keydown', handleKeySkip);

    return () => {
      stepTimers.forEach(clearTimeout);
      clearTimeout(doneTimer);
      window.removeEventListener('keydown', handleKeySkip);
    };
  }, [onComplete]);

  return (
    <motion.div
      className="boot-overlay"
      onClick={onComplete}
      initial={{ opacity: 1 }}
      exit={{
        opacity: 0,
        scale: 1.025,
        filter: 'blur(8px)',
        transition: { duration: 0.48, ease: [0.22, 1, 0.36, 1] },
      }}
      role="status"
      aria-label="Загрузка Keylift"
    >
      <div className="boot-stage">
        <div className="boot-orb-orbit">
          {ORBS.map((orb, idx) => (
            <motion.span
              key={orb.color}
              style={{
                position: 'absolute',
                width: 9,
                height: 9,
                borderRadius: '50%',
                backgroundColor: orb.color,
              }}
              initial={{ x: orb.startX, y: orb.startY, opacity: 0, scale: 0.4 }}
              animate={{
                x: [orb.startX, orb.startX * 0.25, 0],
                y: [orb.startY, orb.startY * 0.25, 0],
                opacity: [0, 1, 0],
                scale: [0.4, 1.15, 0.4],
              }}
              transition={{
                duration: 0.78,
                delay: idx * 0.05,
                ease: [0.22, 1, 0.36, 1],
              }}
            />
          ))}

          <motion.div
            initial={{ opacity: 0, scale: 0.72, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.25, ease: [0.22, 1, 0.36, 1] }}
          >
            <LogoMark size={64} />
          </motion.div>
        </div>

        <div className="boot-wordmark-row" aria-label="Keylift">
          <span>{BRAND_LETTERS.slice(0, typedCount).join('')}</span>
          <motion.span
            className="boot-caret"
            animate={{ opacity: [1, 0.15, 1] }}
            transition={{ duration: 0.75, repeat: Infinity }}
          />
        </div>

        <div className="boot-progress-track">
          <motion.div
            className="boot-progress-fill"
            initial={{ width: '0%' }}
            animate={{ width: '100%' }}
            transition={{ duration: 1.48, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>

        <motion.p
          className="boot-caption"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.35 }}
        >
          Система слепой печати · RU / EN
        </motion.p>
      </div>
    </motion.div>
  );
};
