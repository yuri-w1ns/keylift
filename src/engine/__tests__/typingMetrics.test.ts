import { describe, expect, it } from 'vitest';
import {
  CODE_PRACTICE_SNIPPETS,
  DIAGNOSTIC_TEXTS_EN,
  getAllLessonsEn,
} from '../../data/curriculumEn';
import {
  DIAGNOSTIC_TEXTS_RU,
  getAllLessonsRu,
} from '../../data/curriculumRu';
import { emulateCharFromCode, findKeyForChar } from '../../data/keyboardLayouts';
import type { KeystrokeEvent, Lesson, SessionAnalysis } from '../../types';
import { buildAdaptiveDrill } from '../adaptiveDrill';
import {
  analyzeSession,
  buildSessionCoachTip,
  calculateAccuracy,
  calculateCpm,
  calculateRhythmConsistency,
  calculateWpm,
  computeActiveTypingMs,
  computeHandFingerBalance,
  evaluateDiagnostic,
  getAvgLatencyMs,
  getRankedWeakBigrams,
  getRankedWeakKeys,
  IDLE_GAP_MS,
  isCourseStep,
  MIN_PASS_ACCURACY,
  RESUME_KEYSTROKE_MS,
} from '../typingMetrics';

describe('typingMetrics core math', () => {
  it('computes WPM and CPM accurately', () => {
    // 250 chars in 60 seconds = 50 WPM, 250 CPM
    expect(calculateWpm(250, 60000)).toBe(50);
    expect(calculateCpm(250, 60000)).toBe(250);
    expect(calculateWpm(0, 60000)).toBe(0);
    expect(calculateWpm(100, 0)).toBe(0);
  });

  it('computes accuracy bounded 0..100', () => {
    expect(calculateAccuracy(100, 0)).toBe(100);
    expect(calculateAccuracy(100, 10)).toBe(90);
    expect(calculateAccuracy(0, 0)).toBe(100);
  });

  it('scores consistent key intervals higher than erratic intervals', () => {
    const steady = Array.from({ length: 15 }, (_, i) => 140 + (i % 2) * 10);
    const erratic = [80, 650, 90, 820, 110, 740, 95, 900, 120, 690, 85, 760];
    expect(calculateRhythmConsistency(steady)).toBeGreaterThan(
      calculateRhythmConsistency(erratic)
    );
  });
});

describe('analyzeSession and evaluateDiagnostic', () => {
  function makeEventsForText(text: string, baseMs: number, slowWord?: string, errIdx?: number): KeystrokeEvent[] {
    const events: KeystrokeEvent[] = [];
    let t = 0;
    const slowStart = slowWord ? text.indexOf(slowWord) : -1;
    const slowEnd = slowWord && slowStart >= 0 ? slowStart + slowWord.length : -1;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const delta = i >= slowStart && i < slowEnd ? baseMs * 2.4 : baseMs;
      t += i === 0 ? 0 : delta;

      if (errIdx === i) {
        events.push({
          index: i,
          expected: ch,
          actual: '*',
          code: 'KeyX',
          correct: false,
          timestampMs: t,
          deltaMs: delta,
        });
        t += baseMs;
      }

      events.push({
        index: i,
        expected: ch,
        actual: ch,
        code: 'KeyA',
        correct: true,
        timestampMs: t,
        deltaMs: i === 0 ? 0 : delta,
      });
    }
    return events;
  }

  it('detects slow words, bigrams, and classifies diagnostic levels accurately', () => {
    const text = 'просто работа ритм скорость';
    const slowEvents = makeEventsForText(text, 620, 'скорость', 20);
    const slowElapsed = slowEvents[slowEvents.length - 1].timestampMs;
    const slowAnalysis = analyzeSession(slowEvents, text, slowElapsed);
    const slowReport = evaluateDiagnostic(slowAnalysis, 'ru');

    expect(slowReport.assignedLevel).toBe('zero');
    expect(slowReport.recommendedModuleIndex).toBe(1);
    expect(slowAnalysis.slowWords.some((w) => w.word === 'скорость')).toBe(true);
    expect(Object.keys(slowAnalysis.bigramStats).length).toBeGreaterThan(5);

    const fastText = 'calm steady rhythm builds lasting speed and accuracy across every row.';
    const fastEvents = makeEventsForText(fastText, 190);
    const fastElapsed = fastEvents[fastEvents.length - 1].timestampMs;
    const fastAnalysis = analyzeSession(fastEvents, fastText, fastElapsed);
    const fastReport = evaluateDiagnostic(fastAnalysis, 'en');

    expect(fastReport.assignedLevel).toBe('advanced');
    expect(fastReport.recommendedModuleIndex).toBeGreaterThanOrEqual(6);
  });
});

describe('adaptiveDrill and keyboard layouts', () => {
  it('builds targeted drills prioritizing slow bigrams and weak keys', () => {
    const ruDrill = buildAdaptiveDrill('ru', ['ж', 'х'], ['пр', 'ст']);
    expect(ruDrill.language).toBe('ru');
    expect(ruDrill.stepKind).toBe('adaptive');
    expect(ruDrill.title).toContain('пр');
    expect(ruDrill.text).toContain('пр');
    expect(ruDrill.text).toContain('ст');

    const enDrill = buildAdaptiveDrill('en', ['q', 'z'], ['th', 'qu']);
    expect(enDrill.language).toBe('en');
    expect(enDrill.title).toContain('th');
    expect(enDrill.text).toContain('th');
    expect(enDrill.text).toContain('qu');
  });

  it('uses opposite-hand Shift and maps physical keys cleanly for RU and EN', () => {
    const upperA = findKeyForChar('А', 'ru');
    expect(upperA?.key.code).toBe('KeyF');
    expect(upperA?.requiresShift).toBe(true);
    expect(upperA?.shiftKeyCode).toBe('ShiftRight');

    const upperJ = findKeyForChar('J', 'en');
    expect(upperJ?.key.code).toBe('KeyJ');
    expect(upperJ?.requiresShift).toBe(true);
    expect(upperJ?.shiftKeyCode).toBe('ShiftLeft');

    expect(emulateCharFromCode('KeyF', false, 'ru')).toBe('а');
    expect(emulateCharFromCode('KeyF', true, 'ru')).toBe('А');
    expect(emulateCharFromCode('Slash', true, 'ru')).toBe(',');
    expect(emulateCharFromCode('KeyF', false, 'en')).toBe('f');
  });

  it('ensures every character in RU and EN curricula and diagnostics maps to a physical key', () => {
    const ruLessons = getAllLessonsRu();
    expect(ruLessons).toHaveLength(45);
    for (const lesson of ruLessons) {
      for (const ch of lesson.text) {
        expect(findKeyForChar(ch, 'ru'), `RU lesson ${lesson.id} char '${ch}'`).not.toBeNull();
      }
    }
    for (const ch of DIAGNOSTIC_TEXTS_RU.join('')) {
      expect(findKeyForChar(ch, 'ru'), `RU diagnostic char '${ch}'`).not.toBeNull();
    }

    const enLessons = getAllLessonsEn();
    expect(enLessons).toHaveLength(45);
    for (const lesson of enLessons) {
      for (const ch of lesson.text) {
        expect(findKeyForChar(ch, 'en'), `EN lesson ${lesson.id} char '${ch}'`).not.toBeNull();
      }
    }
    for (const ch of DIAGNOSTIC_TEXTS_EN.join('')) {
      expect(findKeyForChar(ch, 'en'), `EN diagnostic char '${ch}'`).not.toBeNull();
    }
    for (const snippet of CODE_PRACTICE_SNIPPETS) {
      for (const ch of snippet) {
        expect(findKeyForChar(ch, 'en'), `Code snippet char '${ch}'`).not.toBeNull();
      }
    }
  });
});

describe('outlier filtering, sample threshold, and hand/finger balance', () => {
  it('ignores >1500ms micro-pauses from key latency averages and enforces 8-sample weak ranking threshold', () => {
    const events: KeystrokeEvent[] = [
      { index: 0, expected: 'а', actual: 'а', code: 'KeyF', correct: true, timestampMs: 0, deltaMs: 0 },
      // 1650ms pause while thinking should NOT inflate key 'о' latency
      { index: 1, expected: 'о', actual: 'о', code: 'KeyJ', correct: true, timestampMs: 1650, deltaMs: 1650 },
      { index: 2, expected: 'о', actual: 'о', code: 'KeyJ', correct: true, timestampMs: 1850, deltaMs: 200 },
    ];
    const analysis = analyzeSession(events, 'аоо', 1850);
    expect(analysis.keyStats['о'].hits).toBe(2);
    expect(analysis.keyStats['о'].timedHits).toBe(1);
    expect(getAvgLatencyMs(analysis.keyStats['о'])).toBe(200);

    // 2 samples should not pass the >= 8 sample filter
    expect(getRankedWeakKeys(analysis.keyStats, 8)).toHaveLength(0);
    expect(getRankedWeakBigrams(analysis.bigramStats, 8)).toHaveLength(0);

    // Once >= 8 samples accumulate, key appears in ranked output
    const richMetrics = {
      а: { hits: 10, errors: 1, totalTimeMs: 1800, timedHits: 10 },
      ж: { hits: 9, errors: 2, totalTimeMs: 2250, timedHits: 9 },
    };
    const ranked = getRankedWeakKeys(richMetrics, 8);
    expect(ranked[0].key).toBe('ж');
    expect(ranked[0].avgMs).toBe(250);
  });

  it('computes left/right hand and finger-zone balance accurately', () => {
    const balance = computeHandFingerBalance(
      {
        а: { hits: 10, errors: 0, totalTimeMs: 1500, timedHits: 10 }, // l-index: 150ms, 100%
        о: { hits: 10, errors: 1, totalTimeMs: 2000, timedHits: 10 }, // r-index: 200ms, 90%
        ж: { hits: 10, errors: 2, totalTimeMs: 3000, timedHits: 10 }, // r-pinky: 300ms, 80%
      },
      'ru'
    );

    expect(balance.leftHand.avgMs).toBe(150);
    expect(balance.leftHand.accuracy).toBe(100);
    expect(balance.rightHand.avgMs).toBe(250);
    expect(balance.rightHand.accuracy).toBe(85);
    const pinky = balance.zones.find((z) => z.zone === 'pinky');
    expect(pinky?.avgMs).toBe(300);
    expect(pinky?.accuracy).toBe(80);
  });
});

describe('mastery gate & session coach tips', () => {
  const sampleLesson: Lesson = {
    id: 'ru-m1-drill',
    moduleId: 'ru-m1',
    moduleIndex: 1,
    title: 'Опора указательных',
    stepKind: 'drill',
    stepLabel: 'Тренировка',
    language: 'ru',
    focusKeys: ['а', 'о'],
    targetWpm: 14,
    text: 'аа оо ао',
  };

  const baseAnalysis: SessionAnalysis = {
    wpm: 34,
    cpm: 170,
    accuracy: 98,
    rhythmScore: 88,
    elapsedMs: 12000,
    totalChars: 120,
    correctChars: 118,
    errors: 2,
    keyStats: {},
    bigramStats: {},
    slowWords: [],
    weakKeys: [],
    weakBigrams: [],
    wpmTimeline: [32, 34, 36],
  };

  it('distinguishes course steps from warmup/adaptive/sprint/code steps', () => {
    expect(MIN_PASS_ACCURACY).toBe(94);
    expect(isCourseStep('drill')).toBe(true);
    expect(isCourseStep('combos')).toBe(true);
    expect(isCourseStep('practice')).toBe(true);
    expect(isCourseStep('adaptive')).toBe(false);
    expect(isCourseStep('sprint')).toBe(false);
    expect(isCourseStep('warmup')).toBe(false);
    expect(isCourseStep('code')).toBe(false);
  });

  it('returns targeted coach tips for failed gate, slow bigram, and clean rhythm', () => {
    const failedTip = buildSessionCoachTip(
      {
        ...baseAnalysis,
        accuracy: 89,
        weakKeys: [{ key: 'о', hits: 10, errorRate: 20, avgMs: 240 }],
      },
      sampleLesson,
      false
    );
    expect(failedTip).toContain('89%');
    expect(failedTip).toContain('94%');
    expect(failedTip).toContain('«О»');

    const slowBigramTip = buildSessionCoachTip(
      {
        ...baseAnalysis,
        weakBigrams: [{ bigram: 'ст', hits: 8, errorRate: 15, avgMs: 320 }],
      },
      sampleLesson,
      true
    );
    expect(slowBigramTip).toContain('«ст»');
    expect(slowBigramTip).toContain('320');

    const cleanTip = buildSessionCoachTip(baseAnalysis, sampleLesson, true);
    expect(cleanTip).toContain('88%');
    expect(cleanTip).toContain('98%');
  });
});

describe('smart active typing time (idle & AFK exclusion)', () => {
  it('sums active typing intervals <= IDLE_GAP_MS accurately including beginner hesitations', () => {
    expect(IDLE_GAP_MS).toBe(3000);
    expect(RESUME_KEYSTROKE_MS).toBe(250);

    const events: KeystrokeEvent[] = [
      { index: 0, expected: 'а', actual: 'а', code: 'KeyF', correct: true, timestampMs: 0, deltaMs: 0 },
      { index: 1, expected: 'о', actual: 'о', code: 'KeyJ', correct: true, timestampMs: 2200, deltaMs: 2200 },
      { index: 2, expected: 'в', actual: 'в', code: 'KeyD', correct: true, timestampMs: 2500, deltaMs: 300 },
      { index: 3, expected: 'л', actual: 'л', code: 'KeyK', correct: true, timestampMs: 2800, deltaMs: 300 },
    ];
    expect(computeActiveTypingMs(events)).toBe(2800);
  });

  it('excludes a 90s AFK idle gap from elapsedMs and calculates realistic WPM', () => {
    // 15 chars typed cleanly at 200ms/char (~60 WPM), with one 90,000ms AFK pause in the middle
    const text = 'ааааа ооооо ааа';
    const events: KeystrokeEvent[] = [];
    let activeMs = 0;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const deltaMs = i === 0 ? 0 : i === 6 ? 90000 : 200;
      if (i > 0) {
        activeMs += deltaMs <= IDLE_GAP_MS ? deltaMs : RESUME_KEYSTROKE_MS;
      }
      events.push({
        index: i,
        expected: ch,
        actual: ch,
        code: ch === ' ' ? 'Space' : 'KeyF',
        correct: true,
        timestampMs: activeMs,
        deltaMs,
      });
    }

    // Active time should be 13 * 200ms + 250ms = 2850ms (~3s), NOT ~92.6s
    expect(computeActiveTypingMs(events)).toBe(2850);

    const rawWallClockMs = 92600;
    const analysis = analyzeSession(events, text, rawWallClockMs);
    expect(analysis.elapsedMs).toBe(2850);
    // 15 chars in 2.85s -> ~63 WPM (never dragged down to ~2 WPM by AFK idle time)
    expect(analysis.wpm).toBeGreaterThanOrEqual(55);
  });
});

