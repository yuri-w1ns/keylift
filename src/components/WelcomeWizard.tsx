import { AnimatePresence, motion, MotionConfig } from 'framer-motion';
import { ArrowLeft, ArrowRight, Eye, EyeOff, Glasses, Timer } from 'lucide-react';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { emulateCharFromCode } from '../data/keyboardLayouts';
import { playCompleteChime, playErrorThud, playKeyClick } from '../engine/soundEngine';
import { useApp } from '../store/AppContext';
import type { Language, SkillLevel } from '../types';
import { KeyWord } from './KeyWord';
import { VirtualKeyboard } from './VirtualKeyboard';

type Step = 'hello' | 'language' | 'level' | 'english' | 'try';
type LevelAnswer = SkillLevel | 'test';

interface Choice {
  id: string;
  title: string;
  hint: string;
  mark: React.ReactNode;
}

const STEPS: Step[] = ['hello', 'language', 'level', 'english', 'try'];

/** Home row only: the fingers don't have to move */
const FIRST_WORD: Record<Language, string> = { ru: 'вода', en: 'salad' };

/** Time to see the pressed key before the next question appears */
const ANSWER_PAUSE_MS = 280;

const TITLES: Record<Step, { title: string; text: string }> = {
  hello: {
    title: 'Это Keylift',
    text: 'Научим печатать быстро и не глядя на клавиши. Сначала три коротких вопроса.',
  },
  language: { title: 'На каком языке печатаем?', text: 'Второй язык можно включить в любой момент.' },
  level: { title: 'Как вы печатаете сейчас?', text: 'Подберём урок, с которого лучше начать.' },
  english: {
    title: 'Подтянем английский заодно?',
    text: 'Печатаете короткие фразы для работы и жизни, и они запоминаются.',
  },
  try: {
    title: 'Напечатайте первое слово',
    text: 'Нажимайте клавишу, которая подсвечена.',
  },
};

const LANGUAGE_CHOICES: Choice[] = [
  { id: 'ru', title: 'Русский', hint: 'ЙЦУКЕН', mark: 'Я' },
  { id: 'en', title: 'English', hint: 'QWERTY', mark: 'E' },
];

const LEVEL_CHOICES: Choice[] = [
  { id: 'zero', title: 'Смотрю на клавиши', hint: 'Начнём с самого простого', mark: <Eye size={20} /> },
  { id: 'beginner', title: 'Иногда подглядываю', hint: 'Уберём эту привычку', mark: <Glasses size={20} /> },
  { id: 'advanced', title: 'Печатаю вслепую', hint: 'Добавим скорость', mark: <EyeOff size={20} /> },
  { id: 'test', title: 'Не знаю', hint: 'Проверим за минуту', mark: <Timer size={20} /> },
];

const ENGLISH_CHOICES: Choice[] = [
  { id: 'yes', title: 'Да, давайте', hint: 'Добавим вкладку с фразами', mark: 'Yes' },
  { id: 'no', title: 'Пока не нужно', hint: 'Включите позже в настройках', mark: 'No' },
];

function wordFor(step: Step, lang: Language): string {
  if (step === 'hello') return 'ПРИВЕТ';
  if (step === 'language') return 'АБВABC';
  if (step === 'level') return lang === 'ru' ? 'ФЫВАОЛ' : 'ASDFJK';
  if (step === 'english') return 'HELLO';
  return FIRST_WORD[lang].toUpperCase();
}

export const WelcomeWizard: React.FC = () => {
  const {
    activeProfile,
    settings,
    englishEnabled,
    completeOnboardingWithLevel,
    dismissOnboarding,
    setActiveView,
    setEnglishEnabled,
    switchLanguage,
  } = useApp();

  const [stepIndex, setStepIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [lang, setLang] = useState<Language>(activeProfile.language);
  const [level, setLevel] = useState<LevelAnswer | null>(null);
  const [english, setEnglish] = useState<boolean | null>(
    activeProfile.englishChoice ? englishEnabled : null
  );

  // Phones have no keys to press, so the word is already typed there
  const [noKeyboard] = useState(
    () => window.matchMedia('(hover: none) and (pointer: coarse)').matches
  );
  const [typed, setTyped] = useState(0);
  const [wrongCode, setWrongCode] = useState<string | null>(null);
  const [pressedCodes, setPressedCodes] = useState<Set<string>>(() => new Set());
  const firstWord = FIRST_WORD[lang];
  const wordDone = noKeyboard || typed >= firstWord.length;

  const rootRef = useRef<HTMLDivElement>(null);
  const timerRef = useRef<number | null>(null);
  const step = STEPS[stepIndex];

  const goTo = useCallback((next: number, dir: number) => {
    setDirection(dir);
    setTyped(0);
    setWrongCode(null);
    setPressedCodes(new Set());
    setStepIndex(Math.max(0, Math.min(STEPS.length - 1, next)));
  }, []);

  useEffect(
    () => () => {
      if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    },
    []
  );

  const goBack = useCallback(() => {
    if (timerRef.current !== null) return;
    goTo(stepIndex - 1, -1);
  }, [goTo, stepIndex]);

  const answer = useCallback(
    (id: string) => {
      // One answer per question, even on a double click
      if (timerRef.current !== null) return;
      playKeyClick(settings.soundProfile);
      if (step === 'language') setLang(id as Language);
      if (step === 'level') setLevel(id as LevelAnswer);
      if (step === 'english') setEnglish(id === 'yes');
      timerRef.current = window.setTimeout(() => {
        timerRef.current = null;
        goTo(stepIndex + 1, 1);
      }, ANSWER_PAUSE_MS);
    },
    [goTo, settings.soundProfile, step, stepIndex]
  );

  const finish = useCallback(() => {
    playKeyClick(settings.soundProfile);
    setEnglishEnabled(english ?? true);
    if (level === 'test') {
      switchLanguage(lang);
      dismissOnboarding();
      setActiveView('diagnostic');
    } else {
      completeOnboardingWithLevel(lang, level ?? activeProfile.level);
    }
  }, [
    activeProfile.level,
    completeOnboardingWithLevel,
    dismissOnboarding,
    english,
    lang,
    level,
    setActiveView,
    setEnglishEnabled,
    settings.soundProfile,
    switchLanguage,
  ]);

  const start = useCallback(() => {
    playKeyClick(settings.soundProfile);
    goTo(1, 1);
  }, [goTo, settings.soundProfile]);

  const choices =
    step === 'language'
      ? LANGUAGE_CHOICES
      : step === 'level'
        ? LEVEL_CHOICES
        : step === 'english'
          ? ENGLISH_CHOICES
          : null;
  const selectedId =
    step === 'language'
      ? lang
      : step === 'level'
        ? level
        : english === null
          ? null
          : english
            ? 'yes'
            : 'no';

  // Whole wizard works from the keyboard: 1–4 answer, Enter continues, Esc goes back
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      const picked = choices?.[Number(e.key) - 1];
      if (picked) {
        e.preventDefault();
        answer(picked.id);
      } else if (e.key === 'Escape' && stepIndex > 0) {
        e.preventDefault();
        goBack();
      } else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) {
        if (step === 'hello') start();
        if (step === 'try' && wordDone) finish();
      } else if (step === 'try' && !wordDone && e.key.length === 1) {
        // The physical key counts, so the system layout does not matter here
        const letter = emulateCharFromCode(e.code, false, lang);
        if (!letter) return;
        e.preventDefault();
        setPressedCodes((prev) => new Set(prev).add(e.code));
        if (letter === firstWord[typed]) {
          setWrongCode(null);
          setTyped(typed + 1);
          if (typed + 1 === firstWord.length) playCompleteChime(settings.soundProfile);
          else playKeyClick(settings.soundProfile);
        } else {
          playErrorThud(settings.soundProfile);
          setWrongCode(e.code);
        }
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      setPressedCodes((prev) => {
        const next = new Set(prev);
        next.delete(e.code);
        return next;
      });
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    answer,
    choices,
    finish,
    firstWord,
    goBack,
    lang,
    settings.soundProfile,
    start,
    step,
    stepIndex,
    typed,
    wordDone,
  ]);

  // Tab walks in a circle inside the wizard instead of going to the page behind it
  const keepFocusInside = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !rootRef.current) return;
    const buttons = rootRef.current.querySelectorAll('button');
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === rootRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  };

  useEffect(() => rootRef.current?.focus({ preventScroll: true }), [stepIndex]);

  const ready = step === 'try' && wordDone;
  const title = ready ? (noKeyboard ? 'Всё готово' : 'Получилось!') : TITLES[step].title;
  const text = !ready
    ? TITLES[step].text
    : level === 'test' ? 'Теперь минута печати, и мы подберём вам урок.'
      : 'Первый урок уже ждёт. Он совсем короткий.';

  return (
    <MotionConfig reducedMotion="user">
      <motion.div
        ref={rootRef}
        className="wizard"
        role="dialog"
        aria-modal="true"
        aria-labelledby="wizard-title"
        tabIndex={-1}
        onKeyDown={keepFocusInside}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0, scale: 1.03 }}
        transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="wizard__top">
          <div className="wizard__side">
            {stepIndex > 0 && (
              <button type="button" className="btn-ghost" onClick={goBack}>
                <ArrowLeft size={16} />
                <span>Назад</span>
              </button>
            )}
          </div>
          <div
            className="wizard__progress"
            role="img"
            aria-label={`Шаг ${stepIndex + 1} из ${STEPS.length}`}
          >
            {STEPS.map((id, idx) => (
              <span key={id} className={idx <= stepIndex ? 'is-done' : undefined} />
            ))}
          </div>
          <div className="wizard__side wizard__side--right">
            {step !== 'try' && (
              <button type="button" id="wizard-skip" className="btn-ghost" onClick={dismissOnboarding}>
                Пропустить
              </button>
            )}
          </div>
        </div>

        <div className="wizard__stage">
          <KeyWord
            word={wordFor(step, lang)}
            typed={step === 'try' && !noKeyboard ? typed : undefined}
            wrong={wrongCode !== null}
          />

          <AnimatePresence mode="wait" custom={direction} initial={false}>
            <motion.div
              key={step}
              className="wizard__step"
              custom={direction}
              variants={{
                enter: (dir: number) => ({ opacity: 0, x: dir * 48 }),
                center: { opacity: 1, x: 0 },
                exit: (dir: number) => ({ opacity: 0, x: dir * -48 }),
              }}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            >
              <h1 id="wizard-title">{title}</h1>
              <p>{text}</p>

              {choices ? (
                <div className={`wizard__choices wizard__choices--${choices.length}`}>
                  {choices.map((choice, idx) => (
                    <motion.button
                      key={choice.id}
                      type="button"
                      id={`wizard-${step}-${choice.id}`}
                      className={`wizard-choice ${selectedId === choice.id ? 'is-selected' : ''}`}
                      aria-pressed={selectedId === choice.id}
                      onClick={() => answer(choice.id)}
                      initial={{ opacity: 0, y: 18 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.08 + idx * 0.05, type: 'spring', stiffness: 380, damping: 28 }}
                    >
                      <span className="wizard-choice__key">{choice.mark}</span>
                      <span className="wizard-choice__text">
                        <span className="wizard-choice__title">{choice.title}</span>
                        <span className="wizard-choice__hint">{choice.hint}</span>
                      </span>
                      <kbd className="wizard-choice__num">{idx + 1}</kbd>
                    </motion.button>
                  ))}
                </div>
              ) : step === 'try' && !wordDone ? (
                <>
                  <div className="wizard__keyboard">
                    <VirtualKeyboard
                      language={lang}
                      mode="practice"
                      guideLevel="full"
                      expectedChar={firstWord[typed]}
                      pressedCodes={pressedCodes}
                      errorCode={wrongCode}
                    />
                  </div>
                  <button type="button" id="wizard-skip-word" className="btn-ghost" onClick={finish}>
                    Сразу к уроку
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  id={step === 'hello' ? 'wizard-start' : 'wizard-finish'}
                  className="btn-primary wizard__cta"
                  onClick={step === 'hello' ? start : finish}
                >
                  <span>
                    {step === 'hello' ? 'Начать' : level === 'test' ? 'Пройти проверку' : 'К первому уроку'}
                  </span>
                  <ArrowRight size={17} />
                </button>
              )}
            </motion.div>
          </AnimatePresence>
        </div>
      </motion.div>
    </MotionConfig>
  );
};
