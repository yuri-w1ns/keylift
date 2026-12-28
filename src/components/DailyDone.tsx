import { motion, MotionConfig } from 'framer-motion';
import React, { useEffect, useRef } from 'react';
import { DAILY_SESSION_MINUTES } from '../engine/dailySession';
import { useApp } from '../store/AppContext';
import { KeyWord } from './KeyWord';

/** The end of the "today" session: enough for today, with a way to go on */
export const DailyDone: React.FC = () => {
  const { startDaily, stopDaily, streakDays } = useApp();
  const mainRef = useRef<HTMLButtonElement>(null);
  useEffect(() => mainRef.current?.focus(), []);

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        className="wizard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="daily-done-title"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') stopDaily();
        }}
      >
        <div className="wizard__stage">
          <KeyWord word="ГОТОВО" />
          <div className="wizard__step">
            <h1 id="daily-done-title">На сегодня всё</h1>
            <p>
              {DAILY_SESSION_MINUTES} минут позади.{' '}
              {streakDays > 1 ? `Дней подряд: ${streakDays}. До завтра!` : 'Приходите завтра, и начнётся серия.'}
            </p>
            <div className="wizard__buttons">
              <button type="button" className="btn-secondary wizard__cta" onClick={startDaily}>
                Ещё {DAILY_SESSION_MINUTES} минут
              </button>
              <button
                ref={mainRef}
                type="button"
                id="daily-finish-btn"
                className="btn-primary wizard__cta"
                onClick={stopDaily}
              >
                Закончить
              </button>
            </div>
          </div>
        </div>
      </motion.div>
    </MotionConfig>
  );
};
