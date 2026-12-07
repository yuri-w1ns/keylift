import { Activity, ArrowRight, CheckCircle2, Play, Target, Zap } from 'lucide-react';
import React from 'react';
import { FINGER_META, findKeyForChar } from '../data/keyboardLayouts';
import { getCurriculum, useApp } from '../store/AppContext';

export const CurriculumView: React.FC = () => {
  const {
    activeProfile,
    startLesson,
    startAdaptivePractice,
    startFreeSprint,
    setActiveView,
    openOnboarding,
  } = useApp();

  const modules = getCurriculum(activeProfile.language);
  const completedSet = new Set(activeProfile.completedLessonIds);

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <h1 style={{ fontSize: '1.65rem' }}>
            Программа обучения · {activeProfile.language === 'ru' ? 'Русский (ЙЦУКЕН)' : 'English (QWERTY)'}
          </h1>
          <p className="page-subtitle">
            Каждый модуль устроен в 3 шага: сначала тренировка отдельных клавиш, затем комбинации и финальная практика в текстах.
          </p>
        </div>

        <button
          type="button"
          className="btn-secondary"
          onClick={openOnboarding}
        >
          <span>Выбрать уровень / тест</span>
        </button>
      </div>

      {/* Quick Modes Strip */}
      <div className="quick-actions-grid">
        <button
          type="button"
          className="surface-card"
          style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}
          onClick={startAdaptivePractice}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="step-badge step-badge--adaptive">
              <Target size={13} />
              <span>Слабые места</span>
            </span>
            <ArrowRight size={15} style={{ color: 'var(--ink-muted)' }} />
          </div>
          <div style={{ fontWeight: 560, color: 'var(--ink-primary)', fontSize: '0.96rem' }}>
            Адаптивный тренажёр просадок
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            Генерирует слова и связки на основе ваших самых медленных или ошибочных букв
          </div>
        </button>

        <button
          type="button"
          className="surface-card"
          style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}
          onClick={startFreeSprint}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="step-badge step-badge--practice">
              <Zap size={13} />
              <span>Свободная практика</span>
            </span>
            <ArrowRight size={15} style={{ color: 'var(--ink-muted)' }} />
          </div>
          <div style={{ fontWeight: 560, color: 'var(--ink-primary)', fontSize: '0.96rem' }}>
            Цельный текст на ритм
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            Подходит продвинутым для разминки и поддержания стабильной высокой скорости
          </div>
        </button>

        <button
          type="button"
          className="surface-card"
          style={{ textAlign: 'left', display: 'flex', flexDirection: 'column', gap: 8 }}
          onClick={() => setActiveView('diagnostic')}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="step-badge step-badge--drill">
              <Activity size={13} />
              <span>Тест уровня</span>
            </span>
            <ArrowRight size={15} style={{ color: 'var(--ink-muted)' }} />
          </div>
          <div style={{ fontWeight: 560, color: 'var(--ink-primary)', fontSize: '0.96rem' }}>
            Полный анализ техники
          </div>
          <div style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
            Определит текущий уровень и укажет проблемные сочетания и слова
          </div>
        </button>
      </div>

      {/* 8 Modules Grid */}
      <div className="module-list">
        {modules.map((mod) => {
          const doneCount = mod.lessons.filter((l) => completedSet.has(l.id)).length;
          return (
            <div key={mod.id} className="module-card">
              <div className="module-card__header">
                <div>
                  <div className="module-card__index">
                    МОДУЛЬ 0{mod.index} · {doneCount}/{mod.lessons.length}
                  </div>
                  <h2 style={{ fontSize: '1.08rem', marginTop: 3 }}>{mod.title}</h2>
                </div>
                <div className="module-card__keys">
                  {mod.focusKeys.slice(0, 7).map((ch) => {
                    const lookup = findKeyForChar(ch, activeProfile.language);
                    const hex = lookup ? FINGER_META[lookup.key.finger].hex : '#5F6368';
                    return (
                      <span
                        key={ch}
                        className="key-pill"
                        style={{ borderColor: `${hex}55`, color: 'var(--ink-primary)' }}
                      >
                        {ch.toUpperCase()}
                      </span>
                    );
                  })}
                </div>
              </div>

              <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                {mod.description}
              </p>

              <div className="module-steps-row">
                {mod.lessons.map((lesson, idx) => {
                  const isDone = completedSet.has(lesson.id);
                  const best = activeProfile.lessonBestWpm[lesson.id];
                  return (
                    <button
                      key={lesson.id}
                      type="button"
                      className={`step-btn ${isDone ? 'step-btn--done' : ''}`}
                      onClick={() => startLesson(lesson)}
                    >
                      <span className="step-btn__kind">
                        {isDone ? (
                          <CheckCircle2 size={13} style={{ color: 'var(--status-success)' }} />
                        ) : (
                          <Play size={12} style={{ color: 'var(--ink-muted)' }} />
                        )}
                        <span>
                          {idx + 1}. {lesson.stepLabel}
                        </span>
                      </span>
                      <span className="step-btn__meta">
                        {best ? `лучший: ${best} WPM` : `цель: ${lesson.targetWpm} WPM`}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
