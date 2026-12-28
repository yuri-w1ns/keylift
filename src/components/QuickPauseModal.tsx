import { motion } from 'framer-motion';
import React from 'react';
import { useApp } from '../store/AppContext';
import type { ErrorMode, SoundProfile } from '../types';

interface QuickPauseModalProps {
  liveWpm: number;
  liveCpm: number;
  liveAccuracy: number;
  onResume: () => void;
  onRestart: () => void;
}

const SOUND_SEGMENTS: Array<{ id: SoundProfile; label: string; title: string }> = [
  { id: 'off', label: 'Выкл', title: 'Без звука клавиш' },
  { id: 'laptop', label: 'Тихий', title: 'Тихий звук ноутбука' },
  { id: 'thock', label: 'Thock', title: 'Глубокий звук механики (Thock)' },
  { id: 'clicky', label: 'Clicky', title: 'Чёткий щелчок (Clicky)' },
];

const ERROR_SEGMENTS: Array<{ id: ErrorMode; label: string; title: string }> = [
  { id: 'stop', label: 'Стоп', title: 'Останавливает курсор до верного нажатия' },
  { id: 'flow', label: 'Поток', title: 'Можно исправлять ошибки через Backspace' },
];

export const QuickPauseModal: React.FC<QuickPauseModalProps> = ({
  liveWpm,
  liveCpm,
  liveAccuracy,
  onResume,
  onRestart,
}) => {
  const {
    settings,
    englishEnabled,
    setEnglishEnabled,
    setSoundProfile,
    setErrorMode,
    setActiveView,
    toggleEmulateLayout,
  } = useApp();

  const speedLabel =
    settings.speedUnit === 'wpm' ? `${liveWpm} WPM` : `${liveCpm} зн/м`;

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onResume}
    >
      <motion.div
        className="modal-card pause-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pause-modal-title"
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 4 }}
        transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="pause-card__header">
          <h2 id="pause-modal-title" className="pause-card__title">
            Пауза
          </h2>
          <span className="pause-card__stats tabular">
            {speedLabel} · {liveAccuracy}%
          </span>
        </div>

        <div className="pause-actions">
          <button
            type="button"
            id="pause-resume-btn"
            className="pause-action-btn pause-action-btn--primary"
            title="Продолжить (Esc или Enter)"
            onClick={onResume}
          >
            <span>Продолжить</span>
            <kbd className="pause-kbd pause-kbd--primary">Esc</kbd>
          </button>

          <button
            type="button"
            id="pause-restart-btn"
            className="pause-action-btn pause-action-btn--secondary"
            title="Начать строку сначала (Tab)"
            onClick={() => {
              onRestart();
              onResume();
            }}
          >
            <span>Начать заново</span>
            <kbd className="pause-kbd">Tab</kbd>
          </button>
        </div>

        <div className="pause-divider" />

        <div className="pause-settings">
          <div className="pause-setting-row">
            <span className="pause-setting-label">Звук</span>
            <div className="pause-seg" role="group" aria-label="Звук клавиш">
              {SOUND_SEGMENTS.map((seg) => {
                const active = settings.soundProfile === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    id={`pause-sound-${seg.id}`}
                    className={`pause-seg__btn ${active ? 'pause-seg__btn--active' : ''}`}
                    aria-pressed={active}
                    title={seg.title}
                    onClick={() => setSoundProfile(seg.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="pause-sound-thumb"
                        className="pause-seg__thumb"
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      />
                    )}
                    <span className="pause-seg__label">{seg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pause-setting-row">
            <span className="pause-setting-label">Ошибки</span>
            <div className="pause-seg pause-seg--compact" role="group" aria-label="Режим ошибок">
              {ERROR_SEGMENTS.map((seg) => {
                const active = settings.errorMode === seg.id;
                return (
                  <button
                    key={seg.id}
                    type="button"
                    id={`pause-error-${seg.id}`}
                    className={`pause-seg__btn ${active ? 'pause-seg__btn--active' : ''}`}
                    aria-pressed={active}
                    title={seg.title}
                    onClick={() => setErrorMode(seg.id)}
                  >
                    {active && (
                      <motion.span
                        layoutId="pause-error-thumb"
                        className="pause-seg__thumb"
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      />
                    )}
                    <span className="pause-seg__label">{seg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pause-setting-row">
            <span className="pause-setting-label">Раскладка</span>
            <div className="pause-seg pause-seg--compact" role="group" aria-label="Авто-раскладка">
              {([
                { id: false, label: 'ОС', title: 'Символы как в раскладке системы' },
                { id: true, label: 'Авто', title: 'Физические клавиши независимо от раскладки ОС' },
              ] as const).map((seg) => {
                const active = settings.emulateLayout === seg.id;
                return (
                  <button
                    key={seg.label}
                    type="button"
                    id={`pause-layout-${seg.id ? 'auto' : 'os'}`}
                    className={`pause-seg__btn ${active ? 'pause-seg__btn--active' : ''}`}
                    aria-pressed={active}
                    title={seg.title}
                    onClick={() => {
                      if (!active) toggleEmulateLayout();
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="pause-layout-thumb"
                        className="pause-seg__thumb"
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      />
                    )}
                    <span className="pause-seg__label">{seg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="pause-setting-row">
            <span className="pause-setting-label">Английский</span>
            <div className="pause-seg pause-seg--compact" role="group" aria-label="Вкладка с английскими фразами">
              {([
                { on: false, label: 'Выкл', title: 'Скрыть вкладку с английскими фразами' },
                { on: true, label: 'Вкл', title: 'Показывать вкладку с английскими фразами' },
              ] as const).map((seg) => {
                const active = englishEnabled === seg.on;
                return (
                  <button
                    key={seg.label}
                    type="button"
                    id={`pause-english-${seg.on ? 'on' : 'off'}`}
                    className={`pause-seg__btn ${active ? 'pause-seg__btn--active' : ''}`}
                    aria-pressed={active}
                    title={seg.title}
                    onClick={() => {
                      if (!active) setEnglishEnabled(seg.on);
                    }}
                  >
                    {active && (
                      <motion.span
                        layoutId="pause-english-thumb"
                        className="pause-seg__thumb"
                        transition={{ type: 'spring', stiffness: 520, damping: 38 }}
                      />
                    )}
                    <span className="pause-seg__label">{seg.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        <div className="pause-divider" />

        <div className="pause-footer">
          <button
            type="button"
            id="pause-levels-link"
            className="pause-footer-link"
            onClick={() => {
              onResume();
              setActiveView('levels');
            }}
          >
            <span>Сменить уровень</span>
            <span className="pause-footer-link__arrow" aria-hidden="true">
              →
            </span>
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
};
