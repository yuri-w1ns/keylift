import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Target,
} from 'lucide-react';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {
  detectCharScript,
  emulateCharFromCode,
} from '../data/keyboardLayouts';
import { getLearnedLetters } from '../data/course';
import { buildAdaptiveDrill } from '../engine/adaptiveDrill';
import { playCompleteChime, playErrorThud, playKeyClick } from '../engine/soundEngine';
import {
  analyzeSession,
  buildSessionCoachTip,
  calculateAccuracy,
  calculateCpm,
  calculateWpm,
  IDLE_GAP_MS,
  isCourseStep,
  MIN_PASS_ACCURACY,
  RESUME_KEYSTROKE_MS,
} from '../engine/typingMetrics';
import { useApp } from '../store/AppContext';
import type { GuideLevel, KeystrokeEvent, Lesson, SessionAnalysis } from '../types';
import { QuickPauseModal } from './QuickPauseModal';
import { VirtualKeyboard } from './VirtualKeyboard';

interface TypingStageProps {
  lesson: Lesson;
  disableCapture?: boolean;
  isDiagnosticMode?: boolean;
  /** Ends the run after this much active typing time, even if the text is not finished */
  timeLimitMs?: number;
  onComplete?: (analysis: SessionAnalysis) => void;
  onNextLesson?: () => void;
  onLaunchAdaptive?: (drill: Lesson) => void;
}

const GUIDE_OPTIONS: Array<{ id: GuideLevel; label: string }> = [
  { id: 'full', label: 'Гид' },
  { id: 'zones', label: 'Зоны' },
  { id: 'blind', label: 'Вслепую' },
];

const GUIDE_WHISPER: Record<GuideLevel, string> = {
  full: 'Режим: Гид (подсветка + руки)',
  zones: 'Режим: Цветовые зоны',
  blind: 'Режим: Вслепую (без клавиатуры)',
};

export const TypingStage: React.FC<TypingStageProps> = ({
  lesson,
  disableCapture = false,
  isDiagnosticMode = false,
  timeLimitMs,
  onComplete,
  onNextLesson,
  onLaunchAdaptive,
}) => {
  const {
    activeProfile,
    settings,
    isZenMode,
    setIsZenMode,
    setGuideLevel,
    cycleGuideLevel,
    toggleEmulateLayout,
    toggleSpeedUnit,
    recordSession,
    startAdaptivePractice,
    goToNextLesson,
    startLesson,
    setActiveView,
  } = useApp();

  const [cursorIndex, setCursorIndex] = useState(0);
  const [errorIndices, setErrorIndices] = useState<Set<number>>(() => new Set());
  const [unresolvedErrors, setUnresolvedErrors] = useState<Set<number>>(() => new Set());
  const [currentErrorFlash, setCurrentErrorFlash] = useState(false);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const [errorKeyCode, setErrorKeyCode] = useState<string | null>(null);
  const [layoutMismatchAlert, setLayoutMismatchAlert] = useState(false);
  const [capsLockOn, setCapsLockOn] = useState(false);
  const [nowMs, setNowMs] = useState(0);
  const [totalAttempts, setTotalAttempts] = useState(0);
  const [totalErrors, setTotalErrors] = useState(0);
  const [completedAnalysis, setCompletedAnalysis] = useState<SessionAnalysis | null>(null);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [guideToast, setGuideToast] = useState<string | null>(null);
  const [isIdleFrozen, setIsIdleFrozen] = useState(false);
  const [caretPos, setCaretPos] = useState({ x: 0, y: 4, h: 32 });
  const [lineOffsetY, setLineOffsetY] = useState(0);

  const activeMsRef = useRef<number>(0);
  const lastKeystrokeAtRef = useRef<number | null>(null);
  const pausedOrAwayRef = useRef<boolean>(false);
  const eventsRef = useRef<KeystrokeEvent[]>([]);
  const currentCharRef = useRef<HTMLSpanElement | null>(null);
  const flowRef = useRef<HTMLDivElement | null>(null);
  const lastMouseRef = useRef<{ x: number; y: number } | null>(null);

  const advanceActiveClock = useCallback((now: number): { activeTimestampMs: number; rawDeltaMs: number } => {
    if (lastKeystrokeAtRef.current === null) {
      lastKeystrokeAtRef.current = now;
      pausedOrAwayRef.current = false;
      activeMsRef.current = 0;
      return { activeTimestampMs: 0, rawDeltaMs: 0 };
    }

    const wallDelta = Math.max(0, now - lastKeystrokeAtRef.current);
    const wasIdleOrAway = pausedOrAwayRef.current || wallDelta > IDLE_GAP_MS;
    activeMsRef.current += wasIdleOrAway ? RESUME_KEYSTROKE_MS : wallDelta;
    lastKeystrokeAtRef.current = now;
    pausedOrAwayRef.current = false;

    return {
      activeTimestampMs: activeMsRef.current,
      rawDeltaMs: wasIdleOrAway ? Math.max(wallDelta, IDLE_GAP_MS + 1) : wallDelta,
    };
  }, []);

  const resetSession = useCallback(() => {
    setCursorIndex(0);
    setErrorIndices(new Set());
    setUnresolvedErrors(new Set());
    setCurrentErrorFlash(false);
    setPressedCodes(new Set());
    setErrorKeyCode(null);
    setLayoutMismatchAlert(false);
    setCompletedAnalysis(null);
    setNowMs(0);
    setTotalAttempts(0);
    setTotalErrors(0);
    setIsIdleFrozen(false);
    setLineOffsetY(0);
    setIsZenMode(false);
    activeMsRef.current = 0;
    lastKeystrokeAtRef.current = null;
    pausedOrAwayRef.current = false;
    eventsRef.current = [];
  }, [setIsZenMode]);

  // Ensure Zen mode resets on unmount
  useEffect(() => {
    return () => {
      setIsZenMode(false);
    };
  }, [setIsZenMode]);

  // Mark paused state when pause modal opens & auto-freeze on tab switch / blur
  useEffect(() => {
    if (pauseOpen && lastKeystrokeAtRef.current !== null) {
      pausedOrAwayRef.current = true;
    }

    const freezeFromAway = () => {
      if (lastKeystrokeAtRef.current === null || completedAnalysis !== null) return;
      pausedOrAwayRef.current = true;
      setNowMs(activeMsRef.current);
      setIsIdleFrozen(true);
      setIsZenMode(false);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        freezeFromAway();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', freezeFromAway);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', freezeFromAway);
    };
  }, [pauseOpen, completedAnalysis, setIsZenMode]);

  // Live active-time ticker: automatically freezes when idle > 3s
  useEffect(() => {
    if (totalAttempts === 0 || completedAnalysis !== null || pauseOpen) return;
    const id = window.setInterval(() => {
      if (lastKeystrokeAtRef.current === null) return;
      const sinceLast = performance.now() - lastKeystrokeAtRef.current;
      if (pausedOrAwayRef.current || sinceLast > IDLE_GAP_MS) {
        setNowMs(activeMsRef.current);
        setIsIdleFrozen(true);
        setIsZenMode(false);
      } else {
        setNowMs(activeMsRef.current + sinceLast);
        setIsIdleFrozen(false);
      }
    }, 180);
    return () => clearInterval(id);
  }, [totalAttempts, completedAnalysis, pauseOpen, setIsZenMode]);

  // Wake from Auto-Zen when user intentionally moves mouse (>= 8px)
  useEffect(() => {
    if (isDiagnosticMode) return;
    const handleMouseMove = (e: MouseEvent) => {
      const prev = lastMouseRef.current;
      lastMouseRef.current = { x: e.clientX, y: e.clientY };
      if (!prev) return;
      const dist = Math.hypot(e.clientX - prev.x, e.clientY - prev.y);
      if (dist >= 8) {
        setIsZenMode(false);
      }
    };
    window.addEventListener('mousemove', handleMouseMove, { passive: true });
    return () => window.removeEventListener('mousemove', handleMouseMove);
  }, [isDiagnosticMode, setIsZenMode]);

  // Measure active char position for 75ms gliding caret & smooth line scroll
  useLayoutEffect(() => {
    const el = currentCharRef.current;
    if (!el) return;
    const lineH = el.offsetHeight || 40;
    setCaretPos({
      x: el.offsetLeft,
      y: el.offsetTop + 4,
      h: Math.max(26, lineH - 8),
    });
    // Keep active line on row 1/2 smoothly inside the 2-line viewport
    const lineThreshold = lineH * 1.15;
    if (el.offsetTop > lineThreshold) {
      setLineOffsetY(el.offsetTop - 4);
    } else {
      setLineOffsetY(0);
    }
  }, [cursorIndex, lesson.text, settings.guideLevel]);

  const finishRun = useCallback(
    (elapsedMs: number, typedLength: number) => {
      const typedText = lesson.text.slice(0, typedLength);
      const analysis = analyzeSession(eventsRef.current, typedText, elapsedMs);
      setIsZenMode(false);
      setCompletedAnalysis(analysis);
      playCompleteChime(settings.soundProfile);
      if (onComplete) {
        onComplete(analysis);
      } else {
        recordSession(lesson, analysis);
      }
    },
    [lesson, onComplete, recordSession, setIsZenMode, settings.soundProfile]
  );

  const isRunOver = useCallback(
    (typedLength: number, activeMs: number) =>
      typedLength >= lesson.text.length || (timeLimitMs !== undefined && activeMs >= timeLimitMs),
    [lesson.text.length, timeLimitMs]
  );

  const effectivelyDisabled = disableCapture || completedAnalysis !== null;

  useEffect(() => {
    if (effectivelyDisabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Esc toggles pause modal cleanly (even while paused)
      if (e.key === 'Escape' && !isDiagnosticMode) {
        e.preventDefault();
        setIsZenMode(false);
        if (!pauseOpen && lastKeystrokeAtRef.current !== null) {
          pausedOrAwayRef.current = true;
          setNowMs(activeMsRef.current);
        }
        setPauseOpen((v) => !v);
        return;
      }

      if (pauseOpen) {
        if (e.key === 'Tab') {
          e.preventDefault();
          resetSession();
          setPauseOpen(false);
        } else if (e.key === 'Enter') {
          e.preventDefault();
          setPauseOpen(false);
        }
        return;
      }

      // Ctrl + Shift + G -> cycle guide level without moving hands
      if (e.ctrlKey && e.shiftKey && e.code === 'KeyG' && !isDiagnosticMode) {
        e.preventDefault();
        const nextLevel = cycleGuideLevel();
        setGuideToast(GUIDE_WHISPER[nextLevel]);
        window.setTimeout(() => {
          setGuideToast((cur) => (cur === GUIDE_WHISPER[nextLevel] ? null : cur));
        }, 1400);
        return;
      }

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
        if (settings.errorMode === 'flow' && cursorIndex > 0) {
          if (lastKeystrokeAtRef.current !== null && !pausedOrAwayRef.current) {
            const now = performance.now();
            const wallDelta = now - lastKeystrokeAtRef.current;
            if (wallDelta <= IDLE_GAP_MS) {
              activeMsRef.current += Math.max(0, wallDelta);
              lastKeystrokeAtRef.current = now;
              setNowMs(activeMsRef.current);
              setIsIdleFrozen(false);
            }
          }
          const prevIdx = cursorIndex - 1;
          setCursorIndex(prevIdx);
          setUnresolvedErrors((prev) => {
            if (!prev.has(prevIdx)) return prev;
            const next = new Set(prev);
            next.delete(prevIdx);
            return next;
          });
        }
        return;
      }

      if (e.key.length !== 1) return;
      e.preventDefault();
      // A held key repeats by itself: that is not typing and must not count as errors
      if (e.repeat) return;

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

      // Activate Auto-Zen once user begins typing
      if (!isDiagnosticMode) {
        setIsZenMode(true);
      }

      const { activeTimestampMs, rawDeltaMs } = advanceActiveClock(performance.now());
      setIsIdleFrozen(false);

      const isCorrect = actualChar === expectedChar;
      setTotalAttempts((n) => n + 1);

      eventsRef.current.push({
        index: cursorIndex,
        expected: expectedChar,
        actual: actualChar,
        code: e.code,
        correct: isCorrect,
        timestampMs: activeTimestampMs,
        deltaMs: rawDeltaMs,
      });

      if (isCorrect) {
        playKeyClick(settings.soundProfile);
        setCurrentErrorFlash(false);
        setErrorKeyCode(null);
        setUnresolvedErrors((prev) => {
          if (!prev.has(cursorIndex)) return prev;
          const next = new Set(prev);
          next.delete(cursorIndex);
          return next;
        });

        const nextIdx = cursorIndex + 1;
        setCursorIndex(nextIdx);
        if (isRunOver(nextIdx, activeTimestampMs)) {
          finishRun(activeTimestampMs, nextIdx);
        }
      } else {
        setTotalErrors((n) => n + 1);
        playErrorThud(settings.soundProfile);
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
        }, 240);

        if (settings.errorMode === 'flow') {
          setUnresolvedErrors((prev) => {
            const next = new Set(prev);
            next.add(cursorIndex);
            return next;
          });
          const nextIdx = cursorIndex + 1;
          setCursorIndex(nextIdx);
          if (isRunOver(nextIdx, activeTimestampMs)) {
            finishRun(activeTimestampMs, nextIdx);
          }
        }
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
    advanceActiveClock,
    cursorIndex,
    cycleGuideLevel,
    effectivelyDisabled,
    finishRun,
    isDiagnosticMode,
    lesson.language,
    isRunOver,
    lesson.text,
    pauseOpen,
    resetSession,
    setIsZenMode,
    settings.emulateLayout,
    settings.errorMode,
    settings.soundProfile,
  ]);

  const expectedChar = lesson.text[cursorIndex] ?? null;
  const textPct = (cursorIndex / Math.max(1, lesson.text.length)) * 100;
  const timePct = timeLimitMs ? Math.min(100, (nowMs / timeLimitMs) * 100) : 0;
  const progressPct = Math.round(Math.max(textPct, timePct));
  const secondsLeft = timeLimitMs ? Math.max(0, Math.ceil((timeLimitMs - nowMs) / 1000)) : null;
  const liveWpm = useMemo(() => calculateWpm(cursorIndex, nowMs), [cursorIndex, nowMs]);
  const liveCpm = useMemo(() => calculateCpm(cursorIndex, nowMs), [cursorIndex, nowMs]);
  const liveAccuracy = useMemo(
    () => calculateAccuracy(totalAttempts, totalErrors),
    [totalAttempts, totalErrors]
  );

  const zenHidden = isZenMode && !isDiagnosticMode;

  const handleAdaptiveAfterRun = () => {
    if (!completedAnalysis) return;
    const drill = buildAdaptiveDrill(
      lesson.language,
      completedAnalysis.weakKeys.map((k) => k.key),
      completedAnalysis.weakBigrams.map((b) => b.bigram),
      { allowed: getLearnedLetters(activeProfile, lesson.language, lesson) }
    );
    if (onLaunchAdaptive) {
      onLaunchAdaptive(drill);
    } else {
      startLesson(drill);
    }
  };

  const showKeyboard = isDiagnosticMode || settings.guideLevel !== 'blind';
  const slowestBigramsText = completedAnalysis?.weakBigrams
    .slice(0, 2)
    .map((b) => `«${b.bigram}»`)
    .join(', ');
  const courseStep = isCourseStep(lesson.stepKind);
  const passedGate = completedAnalysis
    ? !courseStep || completedAnalysis.accuracy >= MIN_PASS_ACCURACY
    : true;
  const goNext = onNextLesson ?? goToNextLesson;

  // Result screen without the mouse: Enter does the main action, Esc opens the course
  useEffect(() => {
    if (!completedAnalysis || isDiagnosticMode || disableCapture) return;
    const handleResultKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        setActiveView('levels');
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        // A focused button handles Enter itself
        e.preventDefault();
        if (passedGate) goNext();
        else resetSession();
      }
    };
    window.addEventListener('keydown', handleResultKey);
    return () => window.removeEventListener('keydown', handleResultKey);
  }, [completedAnalysis, disableCapture, goNext, isDiagnosticMode, passedGate, resetSession, setActiveView]);

  const coachTip = completedAnalysis
    ? buildSessionCoachTip(completedAnalysis, lesson, passedGate)
    : '';

  return (
    <div className="typing-workspace">
      {/* Top 2px Viewport Progress Line */}
      <div className="top-progress-line" aria-hidden="true">
        <div className="top-progress-line__fill" style={{ width: `${progressPct}%` }} />
      </div>

      {/* Minimal Context Line above prompt */}
      <div className={`stage-context-row ${zenHidden ? 'stage-fade--zen' : ''}`}>
        <span className="stage-lesson-title">{lesson.title}</span>

        <div className="stage-telemetry">
          {isIdleFrozen && !pauseOpen && totalAttempts > 0 && (
            <span
              id="idle-freeze-pill"
              className="idle-freeze-pill"
              title="Таймер остановлен: паузы > 3 сек и уход со вкладки не засчитываются в время печати"
            >
              пауза
            </span>
          )}
          {secondsLeft !== null && (
            <div className="telemetry-stat">
              <span className="telemetry-stat__value tabular">{secondsLeft}</span>
              <span className="telemetry-stat__label">сек</span>
            </div>
          )}
          <button
            type="button"
            id="speed-metric-btn"
            className="speed-toggle-stat tabular"
            onClick={toggleSpeedUnit}
            title="Нажмите, чтобы переключить WPM / зн/мин"
          >
            {settings.speedUnit === 'wpm' ? (
              <>
                <span className="telemetry-stat__value">{liveWpm}</span>
                <span className="telemetry-stat__label">WPM</span>
              </>
            ) : (
              <>
                <span className="telemetry-stat__value">{liveCpm}</span>
                <span className="telemetry-stat__label">зн/мин</span>
              </>
            )}
          </button>

          <div className="telemetry-stat">
            <span className="telemetry-stat__value tabular" id="live-accuracy">
              {liveAccuracy}%
            </span>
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

      {/* Subtle Alerts (CapsLock / Layout mismatch / Guide shortcut toast) */}
      <AnimatePresence>
        {(layoutMismatchAlert || capsLockOn || guideToast) && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}
          >
            {layoutMismatchAlert && !settings.emulateLayout && (
              <div className="layout-alert-pill">
                <AlertTriangle size={14} />
                <span>
                  Раскладка ОС отличается от {lesson.language === 'ru' ? 'RU' : 'EN'}.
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
                <span>Включён CapsLock</span>
              </div>
            )}
            {guideToast && (
              <div className="whisper-toast">{guideToast}</div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Boxless Pure Canvas Typing Stream + Smooth Gliding Caret */}
      <motion.div
        className="prompt-canvas"
        animate={currentErrorFlash ? { x: [-3, 3, -2, 2, 0] } : { x: 0 }}
        transition={{ duration: 0.2 }}
      >
        <div className="prompt-viewport" id="typing-prompt-stream">
          <div
            className="prompt-flow"
            ref={flowRef}
            style={{ transform: `translate3d(0, -${lineOffsetY}px, 0)` }}
          >
            {cursorIndex < lesson.text.length && (
              <span
                className="smooth-caret"
                aria-hidden="true"
                style={{
                  transform: `translate3d(${caretPos.x}px, ${caretPos.y}px, 0)`,
                  height: `${caretPos.h}px`,
                }}
              />
            )}

            {lesson.text.split('').map((ch, idx) => {
              const isDone = idx < cursorIndex;
              const isCurrent = idx === cursorIndex;
              const hadError = errorIndices.has(idx);

              let charClass = 'prompt-char prompt-char--upcoming';
              if (isDone) {
                charClass = unresolvedErrors.has(idx)
                  ? 'prompt-char prompt-char--wrong'
                  : hadError
                    ? 'prompt-char prompt-char--corrected'
                    : 'prompt-char prompt-char--done';
              } else if (isCurrent) {
                charClass = currentErrorFlash
                  ? 'prompt-char prompt-char--current-err'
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
        </div>
      </motion.div>

      {/* Flat Monochrome Keyboard + Translucent Hand Overlay (hidden cleanly in Blind mode) */}
      <AnimatePresence>
        {showKeyboard && (
          <motion.div
            className="keyboard-stage"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          >
            <VirtualKeyboard
              language={lesson.language}
              mode="practice"
              guideLevel={isDiagnosticMode ? 'blind' : settings.guideLevel}
              expectedChar={isDiagnosticMode ? null : expectedChar}
              pressedCodes={pressedCodes}
              errorCode={errorKeyCode}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Minimal Text Footer Controls (fades out cleanly in Auto-Zen) */}
      {!isDiagnosticMode && (
        <div className={`stage-text-footer ${zenHidden ? 'stage-fade--zen' : ''}`}>
          <div className="text-footer-group" role="group" aria-label="Режим подсказок">
            {GUIDE_OPTIONS.map((opt, idx) => (
              <React.Fragment key={opt.id}>
                {idx > 0 && <span className="text-footer-dot">·</span>}
                <button
                  type="button"
                  id={`guide-mode-${opt.id}`}
                  className={`text-footer-btn ${
                    settings.guideLevel === opt.id ? 'text-footer-btn--active' : ''
                  }`}
                  onClick={() => setGuideLevel(opt.id)}
                >
                  {opt.label}
                </button>
              </React.Fragment>
            ))}
          </div>

          <span className="text-footer-sep">|</span>

          <button
            type="button"
            id="weak-spots-btn"
            className="text-footer-btn"
            onClick={startAdaptivePractice}
          >
            Слабые места
          </button>

          <button
            type="button"
            className="text-footer-btn text-footer-hint"
            onClick={() => setPauseOpen(true)}
          >
            <kbd>Esc</kbd> настройки
          </button>
        </div>
      )}

      {/* Esc Compact Pause Modal */}
      <AnimatePresence>
        {pauseOpen && !isDiagnosticMode && (
          <QuickPauseModal
            liveWpm={liveWpm}
            liveCpm={liveCpm}
            liveAccuracy={liveAccuracy}
            onResume={() => setPauseOpen(false)}
            onRestart={resetSession}
          />
        )}
      </AnimatePresence>

      {/* Session Completion Modal Overlay */}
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
              role="dialog"
              aria-modal="true"
              aria-labelledby="session-result-title"
              initial={{ opacity: 0, scale: 0.96, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
            >
              <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
                <div>
                  <span
                    className={`step-badge ${passedGate ? 'step-badge--passed' : 'step-badge--retry'}`}
                    style={{ marginBottom: 10 }}
                  >
                    {passedGate ? <Sparkles size={13} /> : <AlertTriangle size={13} />}
                    <span>
                      {passedGate
                        ? courseStep
                          ? 'Урок засчитан'
                          : 'Сессия завершена'
                        : `Нужно ≥ ${MIN_PASS_ACCURACY}% точности для зачёта`}
                    </span>
                  </span>
                  <h2 id="session-result-title" style={{ fontSize: '1.45rem' }}>{lesson.title}</h2>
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

                {(completedAnalysis.weakBigrams.length > 0 || completedAnalysis.weakKeys.length > 0) && (
                  <div className="two-col-grid">
                    <div className="surface-card" style={{ padding: '14px 16px' }}>
                      <div style={{ fontSize: '0.82rem', fontWeight: 560, marginBottom: 8, color: 'var(--ink-primary)' }}>
                        Слабые клавиши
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
                        Медленные сочетания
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

                <div className="coach-tip-bar" id="session-coach-tip">
                  {coachTip}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    {!passedGate ? (
                      <button type="button" className="btn-primary" onClick={resetSession}>
                        <RotateCcw size={15} />
                        <span>Повторить урок</span>
                        <kbd className="btn-kbd">Enter</kbd>
                      </button>
                    ) : (
                      <button type="button" className="btn-secondary" onClick={resetSession}>
                        <RotateCcw size={15} />
                        <span>Повторить</span>
                      </button>
                    )}
                    <button type="button" className="btn-secondary" onClick={handleAdaptiveAfterRun}>
                      <Target size={15} />
                      <span>
                        {slowestBigramsText ? `Отработать ${slowestBigramsText}` : 'Отработать ошибки'}
                      </span>
                    </button>
                  </div>

                  {!passedGate ? (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={goNext}
                    >
                      <span>Всё равно дальше</span>
                      <ArrowRight size={15} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary"
                      onClick={goNext}
                    >
                      <span>Следующий шаг</span>
                      <kbd className="btn-kbd">Enter</kbd>
                    </button>
                  )}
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
