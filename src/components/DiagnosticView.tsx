import { Activity, ArrowRight, RotateCcw, Sparkles, Target } from 'lucide-react';
import React, { useMemo, useState } from 'react';
import { getAllLessons, getLearnedLetters } from '../data/course';
import { DIAGNOSTIC_TEXTS_EN } from '../data/curriculumEn';
import { DIAGNOSTIC_TEXTS_RU } from '../data/curriculumRu';
import { buildAdaptiveDrill } from '../engine/adaptiveDrill';
import {
  computeHandFingerBalance,
  evaluateDiagnostic,
  getRankedWeakBigrams,
  getRankedWeakKeys,
  MIN_SAMPLES_FOR_WEAK_RANKING,
} from '../engine/typingMetrics';
import { useApp } from '../store/AppContext';
import type { DiagnosticReport, Lesson, SessionAnalysis, SkillLevel } from '../types';
import { TypingStage } from './TypingStage';
import { VirtualKeyboard } from './VirtualKeyboard';

/** One minute of typing is enough to see speed, accuracy and weak keys */
const DIAGNOSTIC_TIME_MS = 60_000;

const LEVEL_LABEL: Record<SkillLevel, string> = {
  zero: 'Базовый',
  beginner: 'Новичок',
  advanced: 'Продвинутый',
};

export const DiagnosticView: React.FC = () => {
  const { activeProfile, recordDiagnostic, startLesson, startAdaptivePractice } = useApp();
  const [isTesting, setIsTesting] = useState<boolean>(false);
  const [heatmapMetric, setHeatmapMetric] = useState<'errors' | 'speed'>('errors');

  const latestReport: DiagnosticReport | null = activeProfile.lastDiagnostic ?? null;
  const hasKeyData = Object.keys(activeProfile.keyMetrics).length > 0;

  // A repeated test gets another text, so it measures typing and not memory
  const [attempt, setAttempt] = useState(0);

  const diagnosticLesson: Lesson = useMemo(() => {
    const texts = activeProfile.language === 'ru' ? DIAGNOSTIC_TEXTS_RU : DIAGNOSTIC_TEXTS_EN;
    return {
      id: `diag-${activeProfile.language}-${attempt}`,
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
      text: texts[attempt % texts.length],
    };
  }, [activeProfile.language, attempt]);

  const handBalance = useMemo(
    () => computeHandFingerBalance(activeProfile.keyMetrics, activeProfile.language),
    [activeProfile.keyMetrics, activeProfile.language]
  );

  const rankedWeakBigrams = useMemo(
    () => getRankedWeakBigrams(activeProfile.bigramMetrics, MIN_SAMPLES_FOR_WEAK_RANKING),
    [activeProfile.bigramMetrics]
  );

  const rankedWeakKeys = useMemo(
    () => getRankedWeakKeys(activeProfile.keyMetrics, MIN_SAMPLES_FOR_WEAK_RANKING),
    [activeProfile.keyMetrics]
  );

  const handleCompleteTest = (analysis: SessionAnalysis) => {
    const report = evaluateDiagnostic(analysis, activeProfile.language);
    recordDiagnostic(report);
    setIsTesting(false);
  };

  const handleStartRecommended = () => {
    if (!latestReport) return;
    const all = getAllLessons(latestReport.language);
    const target =
      all.find((l) => l.id === latestReport.recommendedLessonId) ?? all[0];
    startLesson(target);
  };

  const handleTrainWeakSpots = () => {
    if (rankedWeakBigrams.length > 0 || rankedWeakKeys.length > 0) {
      startAdaptivePractice();
      return;
    }
    if (latestReport) {
      const drill = buildAdaptiveDrill(
        latestReport.language,
        latestReport.analysis.weakKeys.map((k) => k.key),
        latestReport.analysis.weakBigrams.map((b) => b.bigram),
        { allowed: getLearnedLetters(activeProfile, latestReport.language) }
      );
      startLesson(drill);
      return;
    }
    startAdaptivePractice();
  };

  // Show calibration test when explicitly requested OR when zero telemetry exists yet
  if (isTesting || (!hasKeyData && !latestReport)) {
    return (
      <div className="page-stack">
        <div className="page-header-row">
          <div>
            <h1 style={{ fontSize: '1.55rem' }}>Диагностика техники печати</h1>
            <p className="page-subtitle">
              Печатайте одну минуту в привычном темпе. Дописывать текст до конца не нужно.
            </p>
          </div>
          {(hasKeyData || latestReport) && (
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setIsTesting(false)}
            >
              Вернуться к разбору
            </button>
          )}
        </div>

        <TypingStage
          key={diagnosticLesson.id}
          lesson={diagnosticLesson}
          isDiagnosticMode
          timeLimitMs={DIAGNOSTIC_TIME_MS}
          onComplete={handleCompleteTest}
        />
      </div>
    );
  }

  return (
    <div className="diagnostic-container">
      {/* 1. Clean Diagnostic Header */}
      <div className="page-header-row">
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <h1 style={{ fontSize: '1.55rem' }}>Диагностика техники</h1>
            <span className="curriculum-lang-tag">
              {activeProfile.language === 'ru' ? 'RU · ЙЦУКЕН' : 'EN · QWERTY'}
            </span>
            <span className="step-badge">
              {LEVEL_LABEL[latestReport?.assignedLevel ?? activeProfile.level]}
            </span>
          </div>
          <p className="page-subtitle">
            {latestReport
              ? latestReport.summaryRu
              : 'Накопленная карта клавиатуры, баланс рук и замедления в сочетаниях без учёта случайных пауз > 1.5с.'}
          </p>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            id="diagnostic-retest-btn"
            className="btn-secondary"
            onClick={() => {
              if (latestReport) setAttempt((n) => n + 1);
              setIsTesting(true);
            }}
          >
            <RotateCcw size={14} />
            <span>{latestReport ? 'Пройти тест заново' : 'Пройти тест'}</span>
          </button>

          {latestReport && (
            <button
              type="button"
              className="btn-secondary"
              onClick={handleStartRecommended}
            >
              <span>К Модулю {latestReport.recommendedModuleIndex}</span>
              <ArrowRight size={14} />
            </button>
          )}
        </div>
      </div>

      {/* Latest Calibration Test Summary Strip (only when test has been completed) */}
      {latestReport && (
        <div className="stats-strip" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
          <div className="stat-tile">
            <span className="stat-tile__label">Тест скорости</span>
            <span className="stat-tile__value">{latestReport.analysis.wpm} WPM</span>
            <span className="stat-tile__sub">{latestReport.analysis.cpm} зн/мин</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__label">Точность</span>
            <span className="stat-tile__value">{latestReport.analysis.accuracy}%</span>
            <span className="stat-tile__sub">ошибок: {latestReport.analysis.errors}</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__label">Стабильность ритма</span>
            <span className="stat-tile__value">{latestReport.analysis.rhythmScore}%</span>
            <span className="stat-tile__sub">ровность интервалов</span>
          </div>
          <div className="stat-tile">
            <span className="stat-tile__label">Рекомендация</span>
            <span className="stat-tile__value" style={{ fontSize: '1.15rem' }}>
              Модуль {latestReport.recommendedModuleIndex}
            </span>
            <span className="stat-tile__sub">
              уровень: {LEVEL_LABEL[latestReport.assignedLevel]}
            </span>
          </div>
        </div>
      )}

      {/* 2. Keyboard Heatmap Card */}
      <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: '1.08rem' }}>Тепловая карта клавиатуры</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              Наведите курсор на любую клавишу для просмотра средней задержки и процента ошибок
            </p>
          </div>

          <div className="segmented-control">
            <button
              type="button"
              id="diag-metric-errors"
              className={`segmented-control__btn ${
                heatmapMetric === 'errors' ? 'segmented-control__btn--active' : ''
              }`}
              onClick={() => setHeatmapMetric('errors')}
            >
              Ошибки (%)
            </button>
            <button
              type="button"
              id="diag-metric-speed"
              className={`segmented-control__btn ${
                heatmapMetric === 'speed' ? 'segmented-control__btn--active' : ''
              }`}
              onClick={() => setHeatmapMetric('speed')}
            >
              Скорость (мс)
            </button>
          </div>
        </div>

        <VirtualKeyboard
          language={activeProfile.language}
          mode="heatmap"
          keyMetrics={activeProfile.keyMetrics}
          heatmapMetric={heatmapMetric}
        />

        <div className="heatmap-legend-row">
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--zone-middle-bg)', borderColor: 'var(--zone-middle-border)' }} />
            <span>Освоено</span>
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--zone-ring-bg)', borderColor: 'var(--zone-ring-border)' }} />
            <span>Замедление</span>
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'var(--zone-pinky-bg)', borderColor: 'var(--zone-pinky-border)' }} />
            <span>Ошибки</span>
          </span>
          <span className="legend-item">
            <span className="legend-swatch" style={{ background: 'transparent', borderColor: 'var(--border-strong)', borderStyle: 'dashed' }} />
            <span>Не изучено</span>
          </span>
        </div>
      </div>

      {/* 3. Hand & Finger Balance + Filtered Slow Bigrams */}
      <div className="two-col-grid">
        <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Activity size={16} style={{ color: 'var(--zone-index)' }} />
            <h3 style={{ fontSize: '1rem' }}>Баланс рук и пальцев</h3>
          </div>

          <div className="hand-split-row">
            <div className="hand-split-tile">
              <span className="hand-split-tile__label">Левая рука</span>
              <span className="hand-split-tile__val tabular">
                {handBalance.leftHand.hits > 0
                  ? `${handBalance.leftHand.avgMs} мс · ${handBalance.leftHand.accuracy}%`
                  : 'нет данных'}
              </span>
            </div>
            <div className="hand-split-tile">
              <span className="hand-split-tile__label">Правая рука</span>
              <span className="hand-split-tile__val tabular">
                {handBalance.rightHand.hits > 0
                  ? `${handBalance.rightHand.avgMs} мс · ${handBalance.rightHand.accuracy}%`
                  : 'нет данных'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {handBalance.zones.map((z) => {
              const barPct =
                z.hits > 0 ? Math.min(100, Math.max(18, Math.round((z.avgMs / 350) * 100))) : 0;
              return (
                <div key={z.zone} className="zone-balance-row">
                  <div className="zone-balance-row__head">
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, fontSize: '0.84rem', color: 'var(--ink-primary)' }}>
                      <span
                        style={{
                          width: 8,
                          height: 8,
                          borderRadius: '50%',
                          backgroundColor: z.hex,
                        }}
                      />
                      <span>{z.labelRu}</span>
                    </span>
                    <span className="tabular" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                      {z.hits > 0 ? `${z.avgMs} мс · ${z.accuracy}%` : '—'}
                    </span>
                  </div>
                  <div className="zone-balance-track">
                    <div
                      className="zone-balance-fill"
                      style={{ width: `${barPct}%`, backgroundColor: z.hex }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <Sparkles size={16} style={{ color: 'var(--zone-ring)' }} />
            <h3 style={{ fontSize: '1rem' }}>Медленные биграммы и клавиши</h3>
          </div>

          {rankedWeakBigrams.length === 0 && rankedWeakKeys.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)', lineHeight: 1.5 }}>
              Собираем статистику: для честного рейтинга без случайных промахов нужно от{' '}
              {MIN_SAMPLES_FOR_WEAK_RANKING} нажатий на букву или связку (паузы &gt; 1.5с автоматически исключаются).
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {rankedWeakBigrams.slice(0, 4).map((bg) => (
                <div key={bg.bigram} className="weak-row">
                  <span className="weak-row__token">Связка «{bg.bigram}»</span>
                  <span className="tabular" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                    {bg.avgMs} мс · {bg.errorRate}% ош. · {bg.hits}×
                  </span>
                </div>
              ))}
              {rankedWeakKeys.slice(0, 3).map((item) => (
                <div key={item.key} className="weak-row">
                  <span className="weak-row__token">Клавиша {item.key.toUpperCase()}</span>
                  <span className="tabular" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                    {item.avgMs} мс · {item.errorRate}% ош. · {item.hits}×
                  </span>
                </div>
              ))}
            </div>
          )}

          {latestReport && latestReport.analysis.slowWords.length > 0 && (
            <div style={{ marginTop: 6, paddingTop: 10, borderTop: '1px solid var(--border-hairline)' }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 560, color: 'var(--ink-muted)', marginBottom: 6 }}>
                Просадки по словам (из теста)
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {latestReport.analysis.slowWords.slice(0, 4).map((sw, idx) => (
                  <span key={`${sw.word}-${idx}`} className="mono-key-chip">
                    {sw.word} · {sw.avgLatencyMs} мс
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 4. Prominent Primary Action CTA */}
      <button
        type="button"
        id="diag-train-weak-btn"
        className="btn-primary diag-full-cta"
        onClick={handleTrainWeakSpots}
      >
        <Target size={16} />
        <span>Запустить тренировку слабых мест</span>
        <ArrowRight size={16} />
      </button>
    </div>
  );
};
