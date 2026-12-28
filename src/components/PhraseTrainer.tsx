import { Volume2 } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { detectCharScript, emulateCharFromCode } from '../data/keyboardLayouts';
import {
  isExpectedChar,
  MAX_MISTAKES_TO_PASS,
  needsTyping,
  nextTypedIndex,
  type PhraseStep,
} from '../engine/phrases';
import { playCompleteChime, playErrorThud, playKeyClick } from '../engine/soundEngine';
import { analyzeSession, computeActiveTypingMs } from '../engine/typingMetrics';
import { speakEnglish, stopSpeaking } from '../lib/speech';
import { useApp } from '../store/AppContext';
import type { KeystrokeEvent, Lesson } from '../types';
import { VirtualKeyboard } from './VirtualKeyboard';

interface PhraseTrainerProps {
  title: string;
  steps: PhraseStep[];
  disableCapture?: boolean;
  onAgain: () => void;
  /** Set when the phrases are a part of a longer session: replaces "Ещё" */
  onContinue?: () => void;
  onExit: () => void;
}

/** Pause after a finished phrase, so the whole sentence can be seen and heard */
const NEXT_STEP_DELAY_MS = 900;

export const PhraseTrainer: React.FC<PhraseTrainerProps> = ({
  title,
  steps: initialSteps,
  disableCapture = false,
  onAgain,
  onContinue,
  onExit,
}) => {
  const goOn = onContinue ?? onAgain;
  const { settings, recordSession, recordPhrase } = useApp();
  const [steps, setSteps] = useState(initialSteps);
  const [stepIdx, setStepIdx] = useState(0);
  const step: PhraseStep | undefined = steps[stepIdx];
  const text = step?.phrase.en ?? '';
  const mode = step?.mode ?? 'copy';

  const [cursor, setCursor] = useState(() => nextTypedIndex(text, 0, mode));
  const [mistakes, setMistakes] = useState(0);
  const [hintAt, setHintAt] = useState<number | null>(null);
  const [revealed, setRevealed] = useState(false);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const [failed, setFailed] = useState<Set<string>>(() => new Set());
  const [wpm, setWpm] = useState(0);

  const eventsRef = useRef<KeystrokeEvent[]>([]);
  const copyEventsRef = useRef<KeystrokeEvent[]>([]);
  const copyTextRef = useRef('');
  const lastKeyAtRef = useRef<number | null>(null);

  const soundOn = settings.soundProfile !== 'off';
  const stepDone = step !== undefined && cursor >= text.length;
  const finished = step === undefined;

  useEffect(() => stopSpeaking, []);

  // Hear a new phrase before typing it
  useEffect(() => {
    if (soundOn && mode === 'copy' && text) speakEnglish(text);
  }, [mode, soundOn, stepIdx, text]);

  const finishSession = useCallback(() => {
    const events = eventsRef.current;
    if (events.length === 0) return;
    // Speed is measured on visible text only: remembering is not slow typing.
    // A session of reviews has no such text, so all of it is used.
    const measured = copyEventsRef.current.length > 0 ? copyEventsRef.current : events;
    const measuredText =
      copyEventsRef.current.length > 0
        ? copyTextRef.current
        : events.filter((e) => e.correct).map((e) => e.expected).join('');
    const analysis = analyzeSession(measured, measuredText, computeActiveTypingMs(measured));
    setWpm(analysis.wpm);
    const lesson: Lesson = {
      id: `en-phrases-${Date.now()}`,
      moduleId: 'en-phrases',
      moduleIndex: 0,
      title: `Английский: ${title}`,
      stepKind: 'phrases',
      stepLabel: 'Английский',
      language: 'en',
      focusKeys: [],
      targetWpm: 0,
      text: measuredText,
    };
    recordSession(lesson, { ...analysis, elapsedMs: computeActiveTypingMs(events) });
    playCompleteChime(settings.soundProfile);
  }, [recordSession, settings.soundProfile, title]);

  const goToNextStep = useCallback(() => {
    if (!step) return;
    let queue = steps;
    if (step.mode === 'recall') {
      const passed = !revealed && mistakes <= MAX_MISTAKES_TO_PASS;
      if (!step.isRetry) recordPhrase(step.phrase.id, passed);
      if (!passed && !step.isRetry) {
        // One more try at the end, while the phrase is still fresh
        queue = [...steps, { ...step, isRetry: true }];
        setSteps(queue);
        setFailed((prev) => new Set(prev).add(step.phrase.id));
      }
    }
    const next = queue[stepIdx + 1];
    setStepIdx(stepIdx + 1);
    setCursor(next ? nextTypedIndex(next.phrase.en, 0, next.mode) : 0);
    setMistakes(0);
    setHintAt(null);
    setRevealed(false);
    if (!next) finishSession();
  }, [finishSession, mistakes, recordPhrase, revealed, step, stepIdx, steps]);

  useEffect(() => {
    if (!stepDone) return;
    if (soundOn && mode === 'recall') speakEnglish(text);
    const id = window.setTimeout(goToNextStep, NEXT_STEP_DELAY_MS);
    return () => window.clearTimeout(id);
    // Only the moment of completion matters here
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [stepDone, stepIdx]);

  useEffect(() => {
    if (disableCapture) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Escape') {
        e.preventDefault();
        onExit();
        return;
      }
      if (finished) {
        if (e.key === 'Enter' && !e.repeat && !(e.target instanceof HTMLButtonElement)) {
          e.preventDefault();
          goOn();
        }
        return;
      }
      if (e.key === 'Tab') {
        if (mode === 'recall' && !stepDone) {
          e.preventDefault();
          setRevealed(true);
        }
        return;
      }
      if (e.code) setPressedCodes((prev) => new Set(prev).add(e.code));
      if (e.key.length !== 1) return;
      e.preventDefault();
      if (e.repeat || stepDone) return;

      // The Russian layout is not a mistake here: the physical key is what counts
      const actual =
        detectCharScript(e.key) === 'ru' || settings.emulateLayout
          ? (emulateCharFromCode(e.code, e.shiftKey, 'en') ?? e.key)
          : e.key;
      const expected = text[cursor];
      const correct = isExpectedChar(expected, actual, mode);

      const now = performance.now();
      const deltaMs = lastKeyAtRef.current === null ? 0 : now - lastKeyAtRef.current;
      lastKeyAtRef.current = now;
      const event: KeystrokeEvent = {
        index: copyTextRef.current.length,
        expected,
        actual,
        code: e.code,
        correct,
        timestampMs: computeActiveTypingMs(eventsRef.current) + deltaMs,
        deltaMs,
      };
      eventsRef.current.push(event);
      if (mode === 'copy') {
        copyEventsRef.current.push(event);
        if (correct) copyTextRef.current += expected;
      }

      if (correct) {
        playKeyClick(settings.soundProfile);
        setHintAt(null);
        const next = nextTypedIndex(text, cursor + 1, mode);
        if (mode === 'copy' && next >= text.length) copyTextRef.current += ' ';
        setCursor(next);
      } else {
        playErrorThud(settings.soundProfile);
        // Several misses on one letter are one mistake
        if (hintAt !== cursor) setMistakes((n) => n + 1);
        setHintAt(cursor);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [cursor, disableCapture, finished, goOn, hintAt, mode, onExit, settings.emulateLayout, settings.soundProfile, stepDone, text]);

  if (!step) {
    const all = [...new Map(steps.map((s) => [s.phrase.id, s.phrase])).values()];
    const toRepeat = all.filter((p) => failed.has(p.id));
    return (
      <div className="phrase-stage">
        <div className="phrase-result">
          <h1>{toRepeat.length === 0 ? 'Все фразы с первого раза' : 'Готово'}</h1>
          <p className="phrase-result__meta">
            С первого раза: {all.length - toRepeat.length} из {all.length} · {wpm} WPM
          </p>
          {toRepeat.length > 0 && (
            <>
              <p className="phrase-result__label">Эти вернутся завтра</p>
              <ul className="phrase-list">
                {toRepeat.map((p) => (
                  <li key={p.id}>
                    <span lang="en">{p.en}</span>
                    <span>{p.ru}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="phrase-result__actions">
            <button type="button" className="btn-secondary" onClick={onExit}>
              <span>К темам</span>
              <kbd className="btn-kbd">Esc</kbd>
            </button>
            <button type="button" className="btn-primary" onClick={goOn}>
              <span>{onContinue ? 'Дальше' : 'Ещё'}</span>
              <kbd className="btn-kbd">Enter</kbd>
            </button>
          </div>
        </div>
      </div>
    );
  }

  const isRecall = mode === 'recall';
  const words = splitWords(text);

  return (
    <div className="phrase-stage">
      <div className="top-progress-line" aria-hidden="true">
        <div className="top-progress-line__fill" style={{ width: `${(stepIdx / steps.length) * 100}%` }} />
      </div>

      <div className="phrase-stage__top">
        <span>{isRecall ? 'Вспомни' : 'Перепечатай'}</span>
        <span className="tabular">
          {stepIdx + 1} / {steps.length}
        </span>
      </div>

      <p className="phrase-stage__ru">{step.phrase.ru}</p>

      <p className="phrase-stage__en" lang="en" id="phrase-line">
        {words.map(({ word, start }) => (
          <span key={start} className="phrase-word">
            {[...word].map((ch, i) => {
              const idx = start + i;
              const isPast = idx < cursor;
              const isCurrent = idx === cursor;
              // Spaces and punctuation stay visible: they show how many words to recall
              const isVisible =
                !isRecall || isPast || revealed || hintAt === idx || ch === ' ' || !needsTyping(ch, mode);
              const className = [
                'phrase-char',
                isPast ? 'is-done' : '',
                isCurrent ? 'is-current' : '',
                hintAt === idx ? 'is-wrong' : '',
                isVisible ? '' : 'is-hidden',
              ].join(' ');
              return (
                <span key={idx} className={className}>
                  {isVisible ? ch : '_'}
                </span>
              );
            })}
          </span>
        ))}
      </p>

      <div className="phrase-stage__actions">
        <button
          type="button"
          className="btn-ghost"
          // Keeps focus off the button, so Space goes on typing
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => {
            // Hearing the answer is the same as seeing it
            if (isRecall && !stepDone) setRevealed(true);
            speakEnglish(text);
          }}
        >
          <Volume2 size={14} />
          <span>Послушать</span>
        </button>
        {isRecall && !revealed && (
          <button
            type="button"
            className="btn-ghost"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => setRevealed(true)}
          >
            <kbd>Tab</kbd>
            <span>Показать</span>
          </button>
        )}
        <button type="button" className="btn-ghost" onClick={onExit}>
          <kbd>Esc</kbd>
          <span>Выйти</span>
        </button>
      </div>

      {/* The keyboard would give the answer away when recalling, but its place is kept */}
      {settings.guideLevel !== 'blind' && (
        <div
          className="keyboard-stage"
          style={{ visibility: isRecall ? 'hidden' : 'visible' }}
          aria-hidden={isRecall}
        >
          <VirtualKeyboard
            language="en"
            mode="practice"
            guideLevel={settings.guideLevel}
            expectedChar={isRecall ? null : (text[cursor] ?? null)}
            pressedCodes={pressedCodes}
          />
        </div>
      )}
    </div>
  );
};

/** Words keep their trailing space, so lines break between words and never inside them. */
function splitWords(text: string): Array<{ word: string; start: number }> {
  let start = 0;
  return (text.match(/\S+\s*/g) ?? []).map((word) => {
    const item = { word, start };
    start += word.length;
    return item;
  });
}
