import { AnimatePresence, motion } from 'framer-motion';
import { AlertTriangle, ArrowRight, ChevronDown, RotateCcw, Sparkles, Target } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { buildSessionCoachTip, buildShortTip, MIN_PASS_ACCURACY } from '../engine/typingMetrics';
import { useApp } from '../store/AppContext';
import type { Lesson, SessionAnalysis } from '../types';

interface SessionResultProps {
  lesson: Lesson;
  analysis: SessionAnalysis;
  courseStep: boolean;
  passed: boolean;
  onNext: () => void;
  onRetry: () => void;
  onDrill: () => void;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export const SessionResult: React.FC<SessionResultProps> = ({
  lesson,
  analysis,
  courseStep,
  passed,
  onNext,
  onRetry,
  onDrill,
}) => {
  const { settings } = useApp();
  const [detailsOpen, setDetailsOpen] = useState(false);

  // Focus leaves the header or footer button clicked before typing, or Enter would press it again
  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => cardRef.current?.focus({ preventScroll: true }), []);

  const inWpm = settings.speedUnit === 'wpm';
  const slowest = analysis.weakBigrams
    .slice(0, 2)
    .map((b) => `«${b.bigram}»`)
    .join(', ');

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        ref={cardRef}
        tabIndex={-1}
        className="modal-card result-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="session-result-title"
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.25, ease: EASE }}
      >
        <div className="result-card__body">
          <span className={`step-badge ${passed ? 'step-badge--passed' : 'step-badge--retry'}`}>
            {passed ? <Sparkles size={13} /> : <AlertTriangle size={13} />}
            <span>
              {passed ? (courseStep ? 'Урок засчитан' : 'Готово') : 'Почти получилось'}
            </span>
          </span>
          <h2 id="session-result-title" className="result-card__title">
            {lesson.title}
          </h2>

          <div className="result-numbers">
            <div>
              <div className="result-number">{inWpm ? analysis.wpm : analysis.cpm}</div>
              <div className="result-number__label">{inWpm ? 'слов в минуту' : 'знаков в минуту'}</div>
            </div>
            <div>
              <div className={`result-number ${passed ? '' : 'result-number--low'}`}>
                {analysis.accuracy}%
              </div>
              <div className="result-number__label">точность</div>
            </div>
          </div>

          <p className="result-card__tip" id="session-coach-tip">
            {buildShortTip(analysis, passed)}
          </p>

          <button
            type="button"
            id="result-details-btn"
            className="btn-ghost"
            aria-expanded={detailsOpen}
            aria-controls="result-details"
            onClick={() => setDetailsOpen((v) => !v)}
          >
            <span>{detailsOpen ? 'Скрыть подробности' : 'Подробности'}</span>
            <motion.span
              style={{ display: 'inline-flex' }}
              animate={{ rotate: detailsOpen ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronDown size={15} />
            </motion.span>
          </button>

          <AnimatePresence initial={false}>
            {detailsOpen && (
              <motion.div
                id="result-details"
                className="result-details"
                initial={{ height: 0, opacity: 0 }}
                animate={{ height: 'auto', opacity: 1 }}
                exit={{ height: 0, opacity: 0 }}
                transition={{ duration: 0.28, ease: EASE }}
              >
                <div className="result-details__inner">
                  <dl className="result-facts">
                    <Fact label="Ритм" value={`${analysis.rhythmScore}%`} />
                    <Fact label="Время" value={`${Math.round(analysis.elapsedMs / 1000)} с`} />
                    <Fact label="Знаков" value={String(analysis.totalChars)} />
                    <Fact label="Ошибок" value={String(analysis.errors)} />
                  </dl>

                  {analysis.wpmTimeline.length >= 2 && (
                    <div>
                      <div className="result-details__head">
                        <span>Скорость по ходу урока</span>
                        <span className="tabular">
                          {Math.min(...analysis.wpmTimeline)}–{Math.max(...analysis.wpmTimeline)} WPM
                        </span>
                      </div>
                      <Sparkline values={analysis.wpmTimeline} />
                    </div>
                  )}

                  {(analysis.weakKeys.length > 0 || analysis.weakBigrams.length > 0) && (
                    <div className="two-col-grid">
                      <WeakList
                        title="Слабые клавиши"
                        rows={analysis.weakKeys.map((k) => ({ ...k, token: k.key.toUpperCase() }))}
                      />
                      <WeakList
                        title="Медленные сочетания"
                        rows={analysis.weakBigrams.map((b) => ({ ...b, token: b.bigram }))}
                      />
                    </div>
                  )}

                  <div className="coach-tip-bar">
                    {buildSessionCoachTip(analysis, lesson, passed)}
                  </div>

                  <button type="button" id="result-drill-btn" className="btn-secondary" onClick={onDrill}>
                    <Target size={15} />
                    <span>{slowest ? `Отработать ${slowest}` : 'Отработать ошибки'}</span>
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="result-card__actions">
          {passed ? (
            <>
              <button type="button" className="btn-secondary" onClick={onRetry}>
                <RotateCcw size={15} />
                <span>Повторить</span>
              </button>
              <button type="button" id="result-next-btn" className="btn-primary" onClick={onNext}>
                <span>Дальше</span>
                <kbd className="btn-kbd">Enter</kbd>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                className="btn-ghost"
                title={`Урок не засчитан: точность ниже ${MIN_PASS_ACCURACY}%`}
                onClick={onNext}
              >
                <span>Всё равно дальше</span>
                <ArrowRight size={15} />
              </button>
              <button type="button" className="btn-primary" onClick={onRetry}>
                <RotateCcw size={15} />
                <span>Повторить</span>
                <kbd className="btn-kbd">Enter</kbd>
              </button>
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
};

const Fact: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div>
    <dt>{label}</dt>
    <dd className="tabular">{value}</dd>
  </div>
);

const WeakList: React.FC<{
  title: string;
  rows: Array<{ token: string; avgMs: number; errorRate: number }>;
}> = ({ title, rows }) => (
  <div>
    <div className="result-details__head">
      <span>{title}</span>
    </div>
    {rows.slice(0, 3).map((row) => (
      <div key={row.token} className="weak-row">
        <span className="weak-row__token">{row.token}</span>
        <span className="tabular result-weak-meta">
          {row.avgMs} мс{row.errorRate > 0 ? ` · ош. ${row.errorRate}%` : ''}
        </span>
      </div>
    ))}
  </div>
);

const Sparkline: React.FC<{ values: number[] }> = ({ values }) => {
  const width = 520;
  const height = 54;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(4, max - min);

  const points = values
    .map((val, idx) => {
      const x = (idx / Math.max(1, values.length - 1)) * (width - 12) + 6;
      const y = height - 8 - ((val - min) / span) * (height - 16);
      return `${x},${y}`;
    })
    .join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 54, overflow: 'visible' }}>
      <polyline
        fill="none"
        stroke="var(--zone-index)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      {values.map((val, idx) => {
        const x = (idx / Math.max(1, values.length - 1)) * (width - 12) + 6;
        const y = height - 8 - ((val - min) / span) * (height - 16);
        return <circle key={idx} cx={x} cy={y} r="3" fill="var(--ink-primary)" />;
      })}
    </svg>
  );
};
