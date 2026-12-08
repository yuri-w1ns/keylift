import { motion } from 'framer-motion';
import { Check, Moon, Play, RotateCcw, Sun, Target, X } from 'lucide-react';
import React from 'react';
import { getCurriculum, useApp } from '../store/AppContext';
import type { ErrorMode, SoundProfile } from '../types';

interface QuickPauseModalProps {
  onResume: () => void;
  onRestart: () => void;
}

const SOUND_PILLS: Array<{ id: SoundProfile; label: string }> = [
  { id: 'thock', label: 'Thock' },
  { id: 'laptop', label: 'Ноутбук' },
  { id: 'clicky', label: 'Clicky' },
  { id: 'off', label: 'Выкл' },
];

const ERROR_PILLS: Array<{ id: ErrorMode; label: string }> = [
  { id: 'stop', label: 'Стоп' },
  { id: 'flow', label: 'Поток + ⌫' },
];

export const QuickPauseModal: React.FC<QuickPauseModalProps> = ({ onResume, onRestart }) => {
  const {
    activeProfile,
    activeLesson,
    settings,
    startLesson,
    startAdaptivePractice,
    setSoundProfile,
    setErrorMode,
    toggleTheme,
  } = useApp();

  const modules = getCurriculum(activeProfile.language);
  const completedSet = new Set(activeProfile.completedLessonIds);

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onResume}
    >
      <motion.div
        className="modal-card modal-card--wide"
        initial={{ opacity: 0, scale: 0.96, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 6 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <h2 style={{ fontSize: '1.25rem' }}>Пауза и быстрый выбор уровня</h2>
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                Esc — продолжить · Tab — начать строку заново · Ctrl+Shift+G — режим подсказок
              </p>
            </div>
            <button type="button" className="icon-btn" onClick={onResume} aria-label="Закрыть паузу">
              <X size={18} />
            </button>
          </div>

          {/* Quick Actions */}
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn-primary" onClick={onResume}>
              <Play size={14} />
              <span>Продолжить</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                onRestart();
                onResume();
              }}
            >
              <RotateCcw size={14} />
              <span>Сначала (Tab)</span>
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => {
                startAdaptivePractice();
                onResume();
              }}
            >
              <Target size={14} />
              <span>Слабые места</span>
            </button>
            <button type="button" className="btn-secondary" onClick={toggleTheme}>
              {settings.theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
              <span>{settings.theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}</span>
            </button>
          </div>

          {/* Compact Sound & Error Preferences */}
          <div className="pause-prefs-row">
            <div className="pause-pref-group">
              <span className="pause-pref-label">Звук:</span>
              <div className="pause-pill-row" role="group" aria-label="Профиль звука">
                {SOUND_PILLS.map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    className={`pause-pill-btn ${
                      settings.soundProfile === pill.id ? 'pause-pill-btn--active' : ''
                    }`}
                    onClick={() => setSoundProfile(pill.id)}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="pause-pref-group">
              <span className="pause-pref-label">Ошибки:</span>
              <div className="pause-pill-row" role="group" aria-label="Реакция на ошибку">
                {ERROR_PILLS.map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    className={`pause-pill-btn ${
                      settings.errorMode === pill.id ? 'pause-pill-btn--active' : ''
                    }`}
                    onClick={() => setErrorMode(pill.id)}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Scrollable 15-Module Picker */}
          <div className="quick-modules-grid">
            {modules.map((mod) => (
              <div key={mod.id} className="quick-module-item">
                <div style={{ fontSize: '0.78rem', fontWeight: 560, color: 'var(--ink-primary)' }}>
                  {mod.index}. {mod.title}
                </div>
                <div style={{ display: 'flex', gap: 5, marginTop: 6 }}>
                  {mod.lessons.map((lesson, idx) => {
                    const isCurrent = lesson.id === activeLesson.id;
                    const isDone = completedSet.has(lesson.id);
                    return (
                      <button
                        key={lesson.id}
                        type="button"
                        className={`quick-step-pill ${isCurrent ? 'quick-step-pill--active' : ''} ${
                          isDone ? 'quick-step-pill--done' : ''
                        }`}
                        onClick={() => {
                          startLesson(lesson);
                          onResume();
                        }}
                        title={lesson.title}
                      >
                        {isDone && <Check size={11} />}
                        <span>{idx + 1}. {lesson.stepLabel}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
