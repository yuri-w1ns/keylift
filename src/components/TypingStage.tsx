import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  ChevronRight,
  Keyboard,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  detectCharScript,
  emulateCharFromCode,
} from '../data/keyboardLayouts';
import { buildAdaptiveDrill } from '../engine/adaptiveDrill';
import { playCompleteChime, playErrorThud, playKeyClick } from '../engine/soundEngine';
import {
  analyzeSession,
  calculateAccuracy,
  calculateCpm,
  calculateWpm,
} from '../engine/typingMetrics';
import { useApp } from '../store/AppContext';
import type { GuideLevel, KeystrokeEvent, Lesson, SessionAnalysis } from '../types';
import { HandGuide } from './HandGuide';
import { VirtualKeyboard } from './VirtualKeyboard';

interface TypingStageProps {
  lesson: Lesson;
  disableCapture?: boolean;
  isDiagnosticMode?: boolean;
  onComplete?: (analysis: SessionAnalysis) => void;
  onNextLesson?: () => void;
  onLaunchAdaptive?: (drill: Lesson) => void;
}

const GUIDE_OPTIONS: Array<{ id: GuideLevel; label: string }> = [
  { id: 'full', label: 'Полный гид' },
  { id: 'zones', label: 'Только зоны' },
  { id: 'blind', label: 'Вслепую' },
];

export const TypingStage: React.FC<TypingStageProps> = ({
  lesson,
  disableCapture = false,
  isDiagnosticMode = false,
  onComplete,
  onNextLesson,
  onLaunchAdaptive,
}) => {
  const {
    settings,
    setGuideLevel,
    toggleEmulateLayout,
    recordSession,
    startAdaptivePractice,
    goToNextLesson,
    startLesson,
    activeProfile,
  } = useApp();

  const [cursorIndex, setCursorIndex] = useState(0);
  const [errorIndices, setErrorIndices] = useState<Set<number>>(() => new Set());
  const [currentErrorFlash, setCurrentErrorFlash] = useState(false);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const [errorKeyCode, setErrorKeyCode] = useState<string | null>(null);
  const [layoutMismatchAlert, setLayoutMismatchAlert] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [hasStarted, setHasStarted] = useState(false);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [totalErrors, setTotalErrors] = useState(0);
  const [completedAnalysis, setCompletedAnalysis] = useState<SessionAnalysis | null>(null);

  const startTimeRef = useRef<number | null>(null);
  const lastEventTimeRef = useRef<number | null>(null);
  const eventsRef = useRef<KeystrokeEvent[]>([]);
  const currentCharRef = useRef<HTMLSpanElement | null>(null);
  const streamRef = useRef<HTMLDivElement | null>(null);

  const resetSession = useCallback(() => {
    setCursorIndex(0);
    setErrorIndices(new Set());
    setCurrentErrorFlash(false);
    setPressedCodes(new Set());
    setErrorKeyCode(null);
    setLayoutMismatchAlert(false);
    setCompletedAnalysis(null);
    setNowMs(0);
    setHasStarted(false);
    setTotalAttempts(0);
    setTotalErrors(0);
    startTimeRef.current = null;
    lastEventTimeRef.current = null;
    eventsRef.current = [];
    if (streamRef.current) {
      streamRef.current.scrollTop = 0;
    }
  }, []);

  // Smooth live timer
  useEffect(() => {
    if (startTimeRef.current === null || completedAnalysis !== null) return;
    const id = window.setInterval(() => {
      if (startTimeRef.current !== null) {
        setNowMs(performance.now() - startTimeRef.current);
      }
    }, 180);
    return () => clearInterval(id);
  }, [cursorIndex, completedAnalysis]);

  // Auto-scroll active line inside prompt stream
  useEffect(() => {
    const el = currentCharRef.current;
    const container = streamRef.current;
    if (!el || !container) return;
    const offsetTop = el.offsetTop;
    const targetScroll = Math.max(0, offsetTop - 44);
    container.scrollTo({ top: targetScroll, behavior: 'smooth' });
  }, [cursorIndex]);

  const finishRun = useCallback(
    (elapsedMs: number) => {
      const analysis = analyzeSession(eventsRef.current, lesson.text, elapsedMs);
      setCompletedAnalysis(analysis);
      playCompleteChime(settings.soundEnabled);
      if (onComplete) {
        onComplete(analysis);
      } else {
        recordSession(lesson, analysis);
      }
    },
    [lesson, onComplete, recordSession, settings.soundEnabled]
  );

  useEffect(() => {
    if (disableCapture || completedAnalysis !== null) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Do not intercept shortcuts or form fields
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT')
      ) {
        return;
      }

      if (e.ctrlKey || e.metaKey || e.altKey) return;

      setCapsLockOn(e.getModifierState('CapsLock'));

      if (e.key === 'Tab') {
        e.preventDefault();
        resetSession();
        return;
      }

      // Track pressed key visual depression
      if (e.code) {
        setPressedCodes((prev) => {
          const next = new Set(prev);
          next.add(e.code);
          return next;
        });
      }

      if (
        e.key === 'Shift' ||
        e.key === 'CapsLock' ||
        e.key === 'Control' ||
        e.key === 'Alt' ||
        e.key === 'Meta' ||
        e.key === 'Escape' ||
        e.key.startsWith('Arrow')
      ) {
        return;
      }

      if (e.key === 'Backspace') {
        e.preventDefault();
        return;
      }

      // Only single printable characters (or Space)
      if (e.key.length !== 1) return;
      e.preventDefault();

      const expectedChar = lesson.text[cursorIndex];
      if (expectedChar === undefined) return;

      let actualChar = e.key;
      const emulated = emulateCharFromCode(e.code, e.shiftKey, lesson.language);

      if (settings.emulateLayout && emulated) {
        actualChar = emulated;
      } else {
        const keyScript = detectCharScript(e.key);
        if (keyScript && keyScript !== lesson.language && emulated) {
          setLayoutMismatchAlert(true);
        } else if (keyScript === lesson.language) {
          setLayoutMismatchAlert(false);
        }
      }

      const now = performance.now();
      if (startTimeRef.current === null) {
        startTimeRef.current = now;
        setHasStarted(true);
      }
      const timestampMs = now - startTimeRef.current;
      const deltaMs =
        lastEventTimeRef.current !== null ? now - lastEventTimeRef.current : 0;
      lastEventTimeRef.current = now;

      const isCorrect = actualChar === expectedChar;
      setTotalAttempts((n) => n + 1);

      eventsRef.current.push({
        index: cursorIndex,
        expected: expectedChar,
        actual: actualChar,
        code: e.code,
        correct: isCorrect,
        timestampMs,
        deltaMs,
      });

      if (isCorrect) {
        playKeyClick(settings.soundEnabled);
        setCurrentErrorFlash(false);
        setErrorKeyCode(null);

        const nextIdx = cursorIndex + 1;
        setCursorIndex(nextIdx);
        if (nextIdx >= lesson.text.length) {
          finishRun(timestampMs);
        }
      } else {
        setTotalErrors((n) => n + 1);
        playErrorThud(settings.soundEnabled);
        setCurrentErrorFlash(true);
        setErrorIndices((prev) => {
          const next = new Set(prev);
          next.add(cursorIndex);
          return next;
        });
        setErrorKeyCode(e.code);
        window.setTimeout(() => {
          setErrorKeyCode((prev) => (prev === e.code ? null : prev));
          setCurrentErrorFlash(false);
        }, 260);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (e.code) {
        setPressedCodes((prev) => {
          if (!prev.has(e.code)) return prev;
          const next = new Set(prev);
          next.delete(e.code);
          return next;
        });
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [
    completedAnalysis,
    cursorIndex,
    disableCapture,
    finishRun,
    lesson.language,
    lesson.text,
    resetSession,
    settings.emulateLayout,
    settings.soundEnabled,
  ]);

  const expectedChar = lesson.text[cursorIndex] ?? null;
  const progressPct = Math.round((cursorIndex / Math.max(1, lesson.text.length)) * 100);
  const liveWpm = useMemo(() => calculateWpm(cursorIndex, nowMs), [cursorIndex, nowMs]);
  const liveCpm = useMemo(() => calculateCpm(cursorIndex, nowMs), [cursorIndex, nowMs]);
  const liveAccuracy = useMemo(
    () => calculateAccuracy(totalAttempts, totalErrors),
    [totalAttempts, totalErrors]
  );

  const hasProfileHistory = Object.keys(activeProfile.keyMetrics).length > 0;

  const badgeClass =
    lesson.stepKind === 'drill'
      ? 'step-badge step-badge--drill'
      : lesson.stepKind === 'combos'
        ? 'step-badge step-badge--combos'
        : lesson.stepKind === 'adaptive'
          ? 'step-badge step-badge--adaptive'
          : 'step-badge step-badge--practice';

  const handleAdaptiveAfterRun = () => {
    if (!completedAnalysis) return;
    const drill = buildAdaptiveDrill(
      lesson.language,
      completedAnalysis.weakKeys.map((k) => k.key),
      completedAnalysis.weakBigrams.map((b) => b.bigram)
    );
    if (onLaunchAdaptive) {
      onLaunchAdaptive(drill);
    } else {
      startLesson(drill);
    }
  };

  return (
    <div className="typing-workspace">
      {/* Top Stage Telemetry Bar */}
      <div className="stage-top-bar">
        <div className="stage-lesson-meta">
          <span className={badgeClass}>{lesson.stepLabel}</span>
          <span className="stage-lesson-title">{lesson.title}</span>
        </div>

        <div className="stage-telemetry">
          <div className="telemetry-stat">
            <span className="telemetry-stat__value tabular" id="live-wpm">
              {liveWpm}
            </span>
            <span className="telemetry-stat__label">WPM</span>
          </div>
          <div className="telemetry-stat">
            <span className="telemetry-stat__value tabular">{liveCpm}</span>
            <span className="telemetry-stat__label">зн/мин</span>
          </div>
          <div className="telemetry-stat">
            <span className="telemetry-stat__value tabular" id="live-accuracy">
              {liveAccuracy}%
            </span>
            <span className="telemetry-stat__label">точность</span>
          </div>
          <button
            type="button"
            className="btn-ghost"
            onClick={resetSession}
            title="Начать заново (Tab)"
          >
            <RotateCcw size={14} />
            <span>Tab</span>
          </button>
        </div>
      </div>

      <div className="progress-hairline" aria-hidden="true">
        <div className="progress-hairline__fill" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Layout / CapsLock subtle alerts */}
      <AnimatePresence>
        {(layoutMismatchAlert || capsLockOn) && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}
          >
            {layoutMismatchAlert && !settings.emulateLayout && (
              <div className="layout-alert-pill">
                <AlertTriangle size={14} />
                <span>
                  Похоже, активна другая раскладка ОС (нужен{' '}
                  {lesson.language === 'ru' ? 'RU' : 'EN'}).
                </span>
                <button
                  type="button"
                  className="layout-alert-pill__btn"
                  onClick={() => {
                    toggleEmulateLayout();
                    setLayoutMismatchAlert(false);
                  }}
                >
                  Включить авто-раскладку
                </button>
              </div>
            )}
            {capsLockOn && (
              <div className="layout-alert-pill">
                <AlertTriangle size={14} />
                <span>Включён CapsLock — регистр букв может не совпадать</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Large Typing Prompt Card */}
      <motion.div
        className={`prompt-card ${hasStarted ? 'prompt-card--focused' : ''}`}
        animate={currentErrorFlash ? { x: [-3, 3, -2, 2, 0] } : { x: 0 }}
        transition={{ duration: 0.22 }}
      >
        <div className="prompt-stream" ref={streamRef} id="typing-prompt-stream">
          {lesson.text.split('').map((ch, idx) => {
            const isDone = idx < cursorIndex;
            const isCurrent = idx === cursorIndex;
            const hadError = errorIndices.has(idx);

            let charClass = 'prompt-char prompt-char--upcoming';
            if (isDone) {
              charClass = hadError
                ? 'prompt-char prompt-char--corrected'
                : 'prompt-char prompt-char--done';
            } else if (isCurrent) {
              charClass = currentErrorFlash
                ? 'prompt-char prompt-char--current prompt-char--error'
                : 'prompt-char prompt-char--current';
            }

            return (
              <span
                key={idx}
                ref={isCurrent ? currentCharRef : undefined}
                className={charClass}
              >
                {ch}
              </span>
            );
          })}
        </div>

        {cursorIndex === 0 && (
          <div className="prompt-overlay-notice">
            <span>Начните печатать — таймер запустится автоматически</span>
          </div>
        )}
      </motion.div>

      {/* Centered Google-Colored Virtual Keyboard + Dual Hand Guide */}
      <div className="keyboard-stage">
        <VirtualKeyboard
          language={lesson.language}
          mode="practice"
          guideLevel={isDiagnosticMode ? 'blind' : settings.guideLevel}
          expectedChar={expectedChar}
          pressedCodes={pressedCodes}
          errorCode={errorKeyCode}
        />

        <AnimatePresence>
          {!isDiagnosticMode && settings.guideLevel === 'full' && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              style={{ width: '100%', display: 'flex', justifyContent: 'center', overflow: 'hidden' }}
            >
              <HandGuide language={lesson.language} expectedChar={expectedChar} />
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Bottom Minimal Controls */}
      {!isDiagnosticMode && (
        <div className="stage-controls">
          <div className="segmented-control" role="group" aria-label="Режим подсказок">
            {GUIDE_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                className={`segmented-control__btn ${
                  settings.guideLevel === opt.id ? 'segmented-control__btn--active' : ''
                }`}
                onClick={() => setGuideLevel(opt.id)}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              id="emulate-layout-btn"
              className={`toggle-chip ${settings.emulateLayout ? 'toggle-chip--on' : ''}`}
              onClick={toggleEmulateLayout}
              title="Автоматически преобразовывать физические нажатия в язык активного профиля"
            >
              <Keyboard size={14} />
              <span>Авто-раскладка: {settings.emulateLayout ? 'Вкл' : 'Выкл'}</span>
            </button>

            {hasProfileHistory && lesson.stepKind !== 'adaptive' && (
              <button
                type="button"
                className="toggle-chip"
                onClick={startAdaptivePractice}
              >
                <Target size={14} />
                <span>Слабые места</span>
              </button>
            )}
          </div>
        </div>
      )}

      {/* Session Completion Modal Overlay (Normal training mode) */}
      <AnimatePresence>
        {completedAnalysis && !isDiagnosticMode && (
          <motion.div
            className="modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="modal-card"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
                <div>
                  <span className="step-badge step-badge--practice" style={{ marginBottom: 10 }}>
                    <Sparkles size={13} />
                    <span>Сессия завершена</span>
                  </span>
                  <h2 style={{ fontSize: '1.5rem' }}>{lesson.title}</h2>
                </div>

                <div className="stats-strip" style={{ gridTemplateColumns: 'repeat(4, minmax(0, 1fr))' }}>
                  <div className="stat-tile">
                    <span className="stat-tile__label">Скорость</span>
                    <span className="stat-tile__value">{completedAnalysis.wpm}</span>
                    <span className="stat-tile__sub">WPM ({completedAnalysis.cpm} зн/м)</span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile__label">Точность</span>
                    <span className="stat-tile__value">{completedAnalysis.accuracy}%</span>
                    <span className="stat-tile__sub">ошибок: {completedAnalysis.errors}</span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile__label">Ритм</span>
                    <span className="stat-tile__value">{completedAnalysis.rhythmScore}%</span>
                    <span className="stat-tile__sub">ровность темпа</span>
                  </div>
                  <div className="stat-tile">
                    <span className="stat-tile__label">Время</span>
                    <span className="stat-tile__value">
                      {(completedAnalysis.elapsedMs / 1000).toFixed(1)}с
                    </span>
                    <span className="stat-tile__sub">{completedAnalysis.totalChars} знаков</span>
                  </div>
                </div>

                {/* Speed Timeline Sparkline */}
                {completedAnalysis.wpmTimeline.length >= 2 && (
                  <div className="surface-card" style={{ padding: '14px 16px' }}>
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: '0.78rem',
                        color: 'var(--ink-muted)',
                        marginBottom: 8,
                      }}
                    >
                      <span>Динамика скорости внутри урока</span>
                      <span className="tabular">
                        {Math.min(...completedAnalysis.wpmTimeline)}–
                        {Math.max(...completedAnalysis.wpmTimeline)} WPM
                      </span>
                    </div>
                    <Sparkline values={completedAnalysis.wpmTimeline} />
                  </div>
                )}

                {/* Weak spots detected during run */}
                {(completedAnalysis.weakBigrams.length > 0 || completedAnalysis.weakKeys.length > 0) && (
                  <div className="two-col-grid">
                    <div className="surface-card" style={{ padding: '14px 16px' }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 560, marginBottom: 8, color: 'var(--ink-primary)' }}>
                        Проблемные клавиши
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {completedAnalysis.weakKeys.slice(0, 3).map((item) => (
                          <div key={item.key} className="weak-row">
                            <span className="weak-row__token">{item.key.toUpperCase()}</span>
                            <span className="tabular" style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>
                              {item.avgMs} мс · ош. {item.errorRate}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="surface-card" style={{ padding: '14px 16px' }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 560, marginBottom: 8, color: 'var(--ink-primary)' }}>
                        Замедления в связках
                      </div>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {completedAnalysis.weakBigrams.slice(0, 3).map((item) => (
                          <div key={item.bigram} className="weak-row">
                            <span className="weak-row__token">{item.bigram}</span>
                            <span className="tabular" style={{ color: 'var(--ink-muted)', fontSize: '0.78rem' }}>
                              {item.avgMs} мс · ош. {item.errorRate}%
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button type="button" className="btn-secondary" onClick={resetSession}>
                      <RotateCcw size={15} />
                      <span>Повторить</span>
                    </button>
                    <button type="button" className="btn-secondary" onClick={handleAdaptiveAfterRun}>
                      <Target size={15} />
                      <span>Отработать ошибки</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn-primary"
                    onClick={() => {
                      if (onNextLesson) {
                        onNextLesson();
                      } else {
                        goToNextLesson();
                      }
                    }}
                  >
                    <span>Следующий шаг</span>
                    <ArrowRight size={15} />
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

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
        stroke="#4285F4"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      {values.map((val, idx) => {
        const x = (idx / Math.max(1, values.length - 1)) * (width - 12) + 6;
        const y = height - 8 - ((val - min) / span) * (height - 16);
        return <circle key={idx} cx={x} cy={y} r="3" fill="#121317" />;
      })}
    </svg>
  );
};

// Re-export ChevronRight safely if used later
export { ChevronRight };
