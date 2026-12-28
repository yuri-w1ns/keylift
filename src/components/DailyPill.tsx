import { Play, X } from 'lucide-react';
import React from 'react';
import { DAILY_SESSION_MINUTES, dailyMinutes } from '../engine/dailySession';
import { useApp } from '../store/AppContext';

/** Starts the "today" session, then shows how much of it is done */
export const DailyPill: React.FC<{ canStart: boolean }> = ({ canStart }) => {
  const { daily, startDaily, stopDaily } = useApp();

  if (!daily) {
    if (!canStart) return null;
    return (
      <button
        type="button"
        id="daily-start-btn"
        className="daily-pill"
        title="Подберём упражнения сами, выбирать ничего не нужно"
        onClick={(e) => {
          // Otherwise Space would press the button again instead of typing
          e.currentTarget.blur();
          startDaily();
        }}
      >
        <Play size={12} fill="currentColor" />
        <span>{DAILY_SESSION_MINUTES} минут на сегодня</span>
      </button>
    );
  }

  return (
    <span className="daily-pill daily-pill--active" id="daily-progress">
      <span className="tabular">
        {dailyMinutes(daily)} из {DAILY_SESSION_MINUTES} мин
      </span>
      <button type="button" aria-label="Закончить раньше" title="Закончить раньше" onClick={stopDaily}>
        <X size={13} />
      </button>
    </span>
  );
};
