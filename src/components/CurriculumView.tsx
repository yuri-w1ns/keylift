import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  ArrowRight,
  Check,
  ChevronDown,
  Code2,
  Flame,
  Target,
  Zap,
} from 'lucide-react';
import React, { useMemo, useState } from 'react';
import {
  getCurriculum,
  getRecommendedLessonForLevel,
  useApp,
} from '../store/AppContext';

export const CurriculumView: React.FC = () => {
  const {
    activeProfile,
    startLesson,
    startAdaptivePractice,
    startQuickWarmup,
    startCodePractice,
    startFreeSprint,
    setActiveView,
  } = useApp();

  const modules = useMemo(
    () => getCurriculum(activeProfile.language),
    [activeProfile.language]
  );
  const completedSet = useMemo(
    () => new Set(activeProfile.completedLessonIds),
    [activeProfile.completedLessonIds]
  );

  // Determine the user's current next course step
  const { nextCourseLesson, moduleObj, stepIndex } = useMemo(() => {
    if (activeProfile.completedLessonIds.length === 0) {
      const rec = getRecommendedLessonForLevel(
        activeProfile.language,
        activeProfile.level
      );
      const foundMod =
        modules.find((m) => m.id === rec.moduleId) ?? modules[0];
      const idx = Math.max(
        1,
        foundMod.lessons.findIndex((l) => l.id === rec.id) + 1
      );
      return { nextCourseLesson: rec, moduleObj: foundMod, stepIndex: idx };
    }

    for (const mod of modules) {
      for (let i = 0; i < mod.lessons.length; i++) {
        if (!completedSet.has(mod.lessons[i].id)) {
          return {
            nextCourseLesson: mod.lessons[i],
            moduleObj: mod,
            stepIndex: i + 1,
          };
        }
      }
    }

    const lastMod = modules[modules.length - 1];
    return {
      nextCourseLesson: lastMod.lessons[lastMod.lessons.length - 1],
      moduleObj: lastMod,
      stepIndex: lastMod.lessons.length,
    };
  }, [
    activeProfile.completedLessonIds,
    activeProfile.language,
    activeProfile.level,
    completedSet,
    modules,
  ]);

  const promoteWeakSpots = Boolean(
    activeProfile.lastDiagnostic ||
      activeProfile.completedLessonIds.length >= 6 ||
      activeProfile.level === 'advanced'
  );

  const slowestBigrams = useMemo(() => {
    return Object.entries(activeProfile.bigramMetrics)
      .filter(([, s]) => s.hits >= 1)
      .sort((a, b) => {
        const aScore =
          a[1].totalTimeMs / Math.max(1, a[1].hits) +
          (a[1].errors / Math.max(1, a[1].hits)) * 450;
        const bScore =
          b[1].totalTimeMs / Math.max(1, b[1].hits) +
          (b[1].errors / Math.max(1, b[1].hits)) * 450;
        return bScore - aScore;
      })
      .slice(0, 3)
      .map(([bg]) => bg);
  }, [activeProfile.bigramMetrics]);

  // Track user's explicit accordion selection; fall back to current active module
  const [selectedModuleId, setSelectedModuleId] = useState<string | null>(null);
  const expandedModuleId = useMemo(() => {
    if (selectedModuleId === '__collapsed__') return null;
    if (selectedModuleId && modules.some((m) => m.id === selectedModuleId)) {
      return selectedModuleId;
    }
    return moduleObj.id;
  }, [selectedModuleId, modules, moduleObj.id]);

  const handleToggleModule = (modId: string) => {
    setSelectedModuleId((prev) => {
      const currentOpen =
        prev === '__collapsed__'
          ? null
          : prev && modules.some((m) => m.id === prev)
            ? prev
            : moduleObj.id;
      return currentOpen === modId ? '__collapsed__' : modId;
    });
  };

  return (
    <div className="curriculum-container">
      {/* 1. Minimal Header Row */}
      <div className="curriculum-header">
        <div className="curriculum-title-group">
          <h1 style={{ fontSize: '1.55rem' }}>Программа обучения</h1>
          <span className="curriculum-lang-tag">
            {activeProfile.language === 'ru' ? 'RU · ЙЦУКЕН' : 'EN · QWERTY'}
          </span>
        </div>

        <button
          type="button"
          id="curriculum-diagnostic-link"
          className="curriculum-link-btn"
          onClick={() => setActiveView('diagnostic')}
        >
          <span>Определить мой уровень</span>
          <ArrowRight size={14} />
        </button>
      </div>

      {/* 2. Single Context-Aware Hero Card */}
      {promoteWeakSpots ? (
        <div className="curriculum-hero">
          <div className="curriculum-hero__body">
            <span className="curriculum-hero__eyebrow">
              Тренажёр дня · Адаптивная практика
            </span>
            <h2 className="curriculum-hero__title">Отработка слабых связок</h2>
            <p className="curriculum-hero__meta">
              {slowestBigrams.length > 0
                ? `Связки с задержкой: ${slowestBigrams.join(' · ')}`
                : 'Подбор слов и переходов под ваши самые медленные сочетания'}
            </p>
            <button
              type="button"
              className="curriculum-hero__sublink"
              onClick={() => startLesson(nextCourseLesson)}
            >
              Продолжить курс: Модуль {String(moduleObj.index).padStart(2, '0')} · {nextCourseLesson.stepLabel} →
            </button>
          </div>

          <button
            type="button"
            id="curriculum-weak-hero-btn"
            className="btn-primary"
            onClick={startAdaptivePractice}
          >
            <span>Тренировать</span>
            <ArrowRight size={15} />
          </button>
        </div>
      ) : (
        <div className="curriculum-hero">
          <div className="curriculum-hero__body">
            <span className="curriculum-hero__eyebrow">
              Модуль {String(moduleObj.index).padStart(2, '0')} · Шаг {stepIndex} из {moduleObj.lessons.length}
            </span>
            <h2 className="curriculum-hero__title">
              {nextCourseLesson.stepLabel} — {moduleObj.title}
            </h2>
            <p className="curriculum-hero__meta">
              Клавиши {moduleObj.focusKeys.slice(0, 5).map((k) => k.toUpperCase()).join(', ')} ·{' '}
              {nextCourseLesson.targetWpm} WPM
            </p>
          </div>

          <button
            type="button"
            id="curriculum-continue-btn"
            className="btn-primary"
            onClick={() => startLesson(nextCourseLesson)}
          >
            <span>
              {activeProfile.completedLessonIds.length > 0 ? 'Продолжить' : 'Начать'}
            </span>
            <ArrowRight size={15} />
          </button>
        </div>
      )}

      {/* 3. Single-Column 15-Module Accordion Track */}
      <div className="curriculum-track" role="list">
        {modules.map((mod) => {
          const doneCount = mod.lessons.filter((l) => completedSet.has(l.id)).length;
          const isAllDone = doneCount === mod.lessons.length;
          const isCurrentMod = mod.id === moduleObj.id;
          const isOpen = expandedModuleId === mod.id;

          return (
            <div
              key={mod.id}
              className={`track-row ${isOpen ? 'track-row--open' : ''}`}
              role="listitem"
            >
              <button
                type="button"
                className="track-row__trigger"
                aria-expanded={isOpen}
                onClick={() => handleToggleModule(mod.id)}
              >
                <div className="track-row__left">
                  <span
                    className={`track-row__num ${
                      isAllDone
                        ? 'track-row__num--done'
                        : isCurrentMod
                          ? 'track-row__num--current'
                          : ''
                    }`}
                  >
                    {isAllDone ? <Check size={13} strokeWidth={2.6} /> : String(mod.index).padStart(2, '0')}
                  </span>
                  <span className="track-row__title">{mod.title}</span>
                </div>

                <div className="track-row__right">
                  <div className="track-row__keys">
                    {mod.focusKeys.slice(0, 6).map((ch) => (
                      <span key={ch} className="mono-key-chip">
                        {ch.toUpperCase()}
                      </span>
                    ))}
                  </div>

                  <span
                    className={`track-row__count tabular ${
                      isAllDone ? 'track-row__count--done' : ''
                    }`}
                  >
                    {doneCount}/{mod.lessons.length}
                  </span>

                  <ChevronDown
                    size={15}
                    className={`track-row__chevron ${
                      isOpen ? 'track-row__chevron--open' : ''
                    }`}
                  />
                </div>
              </button>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                    style={{ overflow: 'hidden' }}
                  >
                    <div className="track-row__panel">
                      <p className="track-row__desc">{mod.description}</p>

                      {/* Unified Horizontal 3-Step Stepper */}
                      <div className="module-stepper">
                        {mod.lessons.map((lesson, idx) => {
                          const isDone = completedSet.has(lesson.id);
                          const isCurrentStep = lesson.id === nextCourseLesson.id;
                          const best = activeProfile.lessonBestWpm[lesson.id];
                          const prevDone = idx > 0 && completedSet.has(mod.lessons[idx - 1].id);

                          return (
                            <React.Fragment key={lesson.id}>
                              {idx > 0 && (
                                <span
                                  className={`stepper-connector ${
                                    prevDone ? 'stepper-connector--done' : ''
                                  }`}
                                  aria-hidden="true"
                                />
                              )}

                              <button
                                type="button"
                                className={`stepper-node ${
                                  isDone
                                    ? 'stepper-node--done'
                                    : isCurrentStep
                                      ? 'stepper-node--current'
                                      : ''
                                }`}
                                onClick={() => startLesson(lesson)}
                              >
                                <span className="stepper-dot" aria-hidden="true">
                                  {isDone && <Check size={10} strokeWidth={3} />}
                                </span>
                                <span className="stepper-label">
                                  <span className="stepper-label__title">
                                    {idx + 1}. {lesson.stepLabel}
                                  </span>
                                  <span className="stepper-label__wpm tabular">
                                    {best ? `${best} WPM` : `${lesson.targetWpm} WPM`}
                                  </span>
                                </span>
                              </button>
                            </React.Fragment>
                          );
                        })}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* 4. Quiet Contextual Extra Modes Row (2x2 Grid) */}
      <div className="curriculum-extras">
        <button
          type="button"
          id="extra-warmup-btn"
          className="extra-mode-btn"
          onClick={startQuickWarmup}
        >
          <Flame size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
          <div>
            <div className="extra-mode-btn__title">Разминка (60с)</div>
            <div className="extra-mode-btn__desc">
              Короткий разогрев на 3 самые сложные клавиши
            </div>
          </div>
          <ArrowRight size={14} style={{ color: 'var(--ink-ghost)', marginLeft: 'auto' }} />
        </button>

        <button
          type="button"
          id="extra-code-btn"
          className="extra-mode-btn"
          onClick={startCodePractice}
        >
          <Code2 size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
          <div>
            <div className="extra-mode-btn__title">Символы кода</div>
            <div className="extra-mode-btn__desc">
              Скобки, стрелки и знаки {'{} [] () => ;'} для разработки
            </div>
          </div>
          <ArrowRight size={14} style={{ color: 'var(--ink-ghost)', marginLeft: 'auto' }} />
        </button>

        <button
          type="button"
          className="extra-mode-btn"
          onClick={startFreeSprint}
        >
          <Zap size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
          <div>
            <div className="extra-mode-btn__title">Свободная практика</div>
            <div className="extra-mode-btn__desc">
              Цельный текст для ровного ритма и скорости
            </div>
          </div>
          <ArrowRight size={14} style={{ color: 'var(--ink-ghost)', marginLeft: 'auto' }} />
        </button>

        {!promoteWeakSpots ? (
          <button
            type="button"
            className="extra-mode-btn"
            onClick={startAdaptivePractice}
          >
            <Target size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
            <div>
              <div className="extra-mode-btn__title">Слабые места</div>
              <div className="extra-mode-btn__desc">
                Слова и переходы для медленных сочетаний
              </div>
            </div>
            <ArrowRight size={14} style={{ color: 'var(--ink-ghost)', marginLeft: 'auto' }} />
          </button>
        ) : (
          <button
            type="button"
            className="extra-mode-btn"
            onClick={() => setActiveView('diagnostic')}
          >
            <Activity size={15} style={{ color: 'var(--ink-muted)', flexShrink: 0 }} />
            <div>
              <div className="extra-mode-btn__title">Обновить диагностику</div>
              <div className="extra-mode-btn__desc">
                Перемерить скорость, ритм и просадки по словам
              </div>
            </div>
            <ArrowRight size={14} style={{ color: 'var(--ink-ghost)', marginLeft: 'auto' }} />
          </button>
        )}
      </div>
    </div>
  );
};
