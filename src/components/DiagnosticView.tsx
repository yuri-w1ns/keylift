import { Activity, ArrowRight, RotateCcw, Sparkles, Target } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { DIAGNOSTIC_TEXT_EN } from '../data/curriculumEn';
import { DIAGNOSTIC_TEXT_RU } from '../data/curriculumRu';
import { buildAdaptiveDrill } from '../engine/adaptiveDrill';
import { evaluateDiagnostic } from '../engine/typingMetrics';
import { getAllLessons, useApp } from '../store/AppContext';
import type { DiagnosticReport, Lesson, SessionAnalysis, SkillLevel } from '../types';
import { TypingStage } from './TypingStage';
import { VirtualKeyboard } from './VirtualKeyboard';

const LEVEL_LABEL: Record<SkillLevel, string> = {
  zero: 'Полный ноль',
  beginner: 'Новичок',
  advanced: 'Продвинутый',
};

export const DiagnosticView: React.FC = () => {
  const { activeProfile, recordDiagnostic, startLesson } = useApp();
  const [isRetesting, setIsRetesting] = useState<boolean>(false);
  const [heatmapMetric, setHeatmapMetric] = useState<'speed' | 'errors'>('speed');

  const latestReport: DiagnosticReport | null = activeProfile.lastDiagnostic ?? null;

  const diagnosticLesson: Lesson = useMemo(
    () => ({
      id: `diag-${activeProfile.language}`,
      moduleId: 'diagnostic',
      moduleIndex: 0,
      title:
        activeProfile.language === 'ru'
          ? 'Диагностика техники печати (RU)'
          : 'Touch Typing Diagnostic (EN)',
      stepKind: 'practice',
      stepLabel: 'Диагностика',
      language: activeProfile.language,
      focusKeys: [],
      targetWpm: 40,
      text: activeProfile.language === 'ru' ? DIAGNOSTIC_TEXT_RU : DIAGNOSTIC_TEXT_EN,
    }),
    [activeProfile.language]
  );

  const handleCompleteTest = (analysis: SessionAnalysis) => {
    const report = evaluateDiagnostic(analysis, activeProfile.language);
    recordDiagnostic(report);
    setIsRetesting(false);
  };

  const handleStartRecommended = () => {
    if (!latestReport) return;
    const all = getAllLessons(latestReport.language);
    const target =
      all.find((l) => l.id === latestReport.recommendedLessonId) ?? all[0];
    startLesson(target);
  };

  const handleStartAdaptive = () => {
    if (!latestReport) return;
    const drill = buildAdaptiveDrill(
      latestReport.language,
      latestReport.analysis.weakKeys.map((k) => k.key),
      latestReport.analysis.weakBigrams.map((b) => b.bigram)
    );
    startLesson(drill);
  };

  if (isRetesting || !latestReport) {
    return (
      <div className="page-stack">
        <div className="page-header-row">
          <div>
            <h1 style={{ fontSize: '1.6rem' }}>Диагностика скорости и точности</h1>
            <p className="page-subtitle">
              Напечатайте текст в привычном темпе — система проанализирует скорость, ритм, просадки на сочетаниях и определит ваш стартовый модуль.
            </p>
          </div>
          {latestReport && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setIsRetesting(false)}
            >
              Показать прошлый отчёт
            </button>
          )}
        </div>

        <TypingStage
          key={diagnosticLesson.id}
          lesson={diagnosticLesson}
          isDiagnosticMode
          onComplete={handleCompleteTest}
        />
      </div>
    );
  }

  const { analysis } = latestReport;

  return (
    <div className="page-stack">
      <div className="page-header-row">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <span className="step-badge step-badge--drill">
              <Activity size={13} />
              <span>Анализ печатной машинки</span>
            </span>
            <span className="step-badge">
              Уровень: {LEVEL_LABEL[latestReport.assignedLevel]}
            </span>
          </div>
          <h1 style={{ fontSize: '1.65rem' }}>
            Рекомендован Модуль {latestReport.recommendedModuleIndex}
          </h1>
          <p className="page-subtitle" style={{ maxWidth: 680 }}>
            {latestReport.summaryRu}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => setIsRetesting(true)}
          >
            <RotateCcw size={15} />
            <span>Пройти заново</span>
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={handleStartAdaptive}
          >
            <Target size={15} />
            <span>Отработать слабые места</span>
          </button>
          <button
            type="button"
            className="btn-primary"
            onClick={handleStartRecommended}
          >
            <span>Начать с Модуля {latestReport.recommendedModuleIndex}</span>
            <ArrowRight size={15} />
          </button>
        </div>
      </div>

      {/* 4 Headline Metrics */}
      <div className="stats-strip" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
        <div className="stat-tile">
          <span className="stat-tile__label">Скорость</span>
          <span className="stat-tile__value">{analysis.wpm} WPM</span>
          <span className="stat-tile__sub">{analysis.cpm} знаков в минуту</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Точность</span>
          <span className="stat-tile__value">{analysis.accuracy}%</span>
          <span className="stat-tile__sub">ошибок: {analysis.errors}</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Стабильность ритма</span>
          <span className="stat-tile__value">{analysis.rhythmScore}%</span>
          <span className="stat-tile__sub">равномерность пауз</span>
        </div>
        <div className="stat-tile">
          <span className="stat-tile__label">Назначенный уровень</span>
          <span className="stat-tile__value" style={{ fontSize: '1.15rem' }}>
            {LEVEL_LABEL[latestReport.assignedLevel]}
          </span>
          <span className="stat-tile__sub">Модуль {latestReport.recommendedModuleIndex}</span>
        </div>
      </div>

      {/* Keyboard Heatmap */}
      <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: '1.12rem' }}>Тепловая карта клавиш по результатам теста</h2>
            <p style={{ fontSize: '0.82rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              Наведите курсор на любую клавишу для просмотра средней задержки и процента ошибок
            </p>
          </div>
          <div className="segmented-control">
            <button
              type="button"
              className={`segmented-control__btn ${
                heatmapMetric === 'speed' ? 'segmented-control__btn--active' : ''
              }`}
              onClick={() => setHeatmapMetric('speed')}
            >
              Скорость (мс)
            </button>
            <button
              type="button"
              className={`segmented-control__btn ${
                heatmapMetric === 'errors' ? 'segmented-control__btn--active' : ''
              }`}
              onClick={() => setHeatmapMetric('errors')}
            >
              Ошибки (%)
            </button>
          </div>
        </div>

        <VirtualKeyboard
          language={latestReport.language}
          mode="heatmap"
          keyMetrics={analysis.keyStats}
          heatmapMetric={heatmapMetric}
        />
      </div>

      {/* Bigrams & Slow Words */}
      <div className="two-col-grid">
        <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} style={{ color: 'var(--zone-ring)' }} />
            <h3 style={{ fontSize: '1rem' }}>Проблемные сочетания (биграммы)</h3>
          </div>
          {analysis.weakBigrams.length > 0 ? (
            analysis.weakBigrams.map((bg) => (
              <div key={bg.bigram} className="weak-row">
                <span className="weak-row__token">{bg.bigram}</span>
                <span className="tabular" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  {bg.avgMs} мс · {bg.errorRate}% ошибок · {bg.hits}×
                </span>
              </div>
            ))
          ) : (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              Недостаточно данных по биграммам.
            </p>
          )}
        </div>

        <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Target size={16} style={{ color: 'var(--zone-pinky)' }} />
            <h3 style={{ fontSize: '1rem' }}>Просадки в словах</h3>
          </div>
          {analysis.slowWords.length > 0 ? (
            analysis.slowWords.map((sw, idx) => (
              <div key={`${sw.word}-${idx}`} className="weak-row">
                <span className="weak-row__token">{sw.word}</span>
                <span className="tabular" style={{ fontSize: '0.82rem', color: 'var(--ink-muted)' }}>
                  {sw.avgLatencyMs} мс/симв · ошибок: {sw.errors}
                </span>
              </div>
            ))
          ) : (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              Существенных просадок на отдельных словах не обнаружено — ровный ритм!
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
