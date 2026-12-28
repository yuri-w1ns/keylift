import { FINGER_META, findKeyForChar } from '../data/keyboardLayouts';
import type {
  BigramAggregate,
  DiagnosticReport,
  HandFingerBalance,
  KeyAggregate,
  KeystrokeEvent,
  Language,
  Lesson,
  LessonStepKind,
  SessionAnalysis,
  SkillLevel,
  SlowWordStat,
} from '../types';

export const MAX_VALID_KEYSTROKE_MS = 1500;
export const IDLE_GAP_MS = 3000;
export const RESUME_KEYSTROKE_MS = 250;
export const MIN_SAMPLES_FOR_WEAK_RANKING = 8;
export const MIN_PASS_ACCURACY = 94;

export function computeActiveTypingMs(events: KeystrokeEvent[]): number {
  if (events.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < events.length; i++) {
    const delta = events[i].deltaMs;
    if (delta <= 0) continue;
    total += delta <= IDLE_GAP_MS ? delta : RESUME_KEYSTROKE_MS;
  }
  return Math.round(total);
}

export function isCourseStep(stepKind: LessonStepKind): boolean {
  return stepKind === 'drill' || stepKind === 'combos' || stepKind === 'practice';
}

export function calculateWpm(correctChars: number, elapsedMs: number): number {
  if (correctChars <= 0 || elapsedMs <= 0) return 0;
  const minutes = Math.max(elapsedMs, 1000) / 60000;
  return Math.round(correctChars / 5 / minutes);
}

export function calculateCpm(correctChars: number, elapsedMs: number): number {
  if (correctChars <= 0 || elapsedMs <= 0) return 0;
  const minutes = Math.max(elapsedMs, 1000) / 60000;
  return Math.round(correctChars / minutes);
}

export function calculateAccuracy(totalTyped: number, errors: number): number {
  if (totalTyped <= 0) return 100;
  const valid = Math.max(0, totalTyped - errors);
  return Math.max(0, Math.min(100, Math.round((valid / totalTyped) * 100)));
}

export function calculateRhythmConsistency(intervalsMs: number[]): number {
  const filtered = intervalsMs.filter((d) => d > 20 && d < MAX_VALID_KEYSTROKE_MS);
  if (filtered.length < 3) return 100;

  const sorted = [...filtered].sort((a, b) => a - b);
  const trimCount = Math.floor(sorted.length * 0.1);
  const core = sorted.slice(trimCount, sorted.length - trimCount);
  const sample = core.length >= 3 ? core : sorted;

  const mean = sample.reduce((sum, v) => sum + v, 0) / sample.length;
  if (mean <= 0) return 100;

  const variance = sample.reduce((sum, v) => sum + (v - mean) ** 2, 0) / sample.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;

  return Math.max(10, Math.min(100, Math.round((1 - Math.min(cv, 1.1) * 0.78) * 100)));
}

export function getAvgLatencyMs(stat: KeyAggregate | BigramAggregate): number {
  if (stat.timedHits !== undefined) {
    return stat.timedHits > 0 ? Math.round(stat.totalTimeMs / stat.timedHits) : 0;
  }
  return stat.hits > 0 ? Math.round(stat.totalTimeMs / stat.hits) : 0;
}

export function getRankedWeakKeys(
  metrics: Record<string, KeyAggregate>,
  minHits = MIN_SAMPLES_FOR_WEAK_RANKING
): Array<{ key: string; avgMs: number; errorRate: number; hits: number }> {
  return Object.entries(metrics)
    .filter(([k, stat]) => k !== ' ' && stat.hits >= minHits)
    .map(([key, stat]) => ({
      key,
      avgMs: getAvgLatencyMs(stat),
      errorRate: stat.hits > 0 ? Math.round((stat.errors / stat.hits) * 100) : 0,
      hits: stat.hits,
    }))
    .filter((item) => item.avgMs > 0 || item.errorRate > 0)
    .sort((a, b) => b.errorRate * 8 + b.avgMs - (a.errorRate * 8 + a.avgMs))
    .slice(0, 6);
}

export function getRankedWeakBigrams(
  metrics: Record<string, BigramAggregate>,
  minHits = MIN_SAMPLES_FOR_WEAK_RANKING
): Array<{ bigram: string; avgMs: number; errorRate: number; hits: number }> {
  return Object.entries(metrics)
    .filter(([, stat]) => stat.hits >= minHits)
    .map(([bigram, stat]) => ({
      bigram,
      avgMs: getAvgLatencyMs(stat),
      errorRate: stat.hits > 0 ? Math.round((stat.errors / stat.hits) * 100) : 0,
      hits: stat.hits,
    }))
    .filter((item) => item.avgMs > 0 || item.errorRate > 0)
    .sort((a, b) => b.errorRate * 8 + b.avgMs - (a.errorRate * 8 + a.avgMs))
    .slice(0, 6);
}

export function computeHandFingerBalance(
  keyMetrics: Record<string, KeyAggregate>,
  lang: Language
): HandFingerBalance {
  const handBuckets = {
    left: { hits: 0, errors: 0, totalTimeMs: 0, timedHits: 0 },
    right: { hits: 0, errors: 0, totalTimeMs: 0, timedHits: 0 },
  };

  const zoneMeta: Array<{
    zone: 'index' | 'middle' | 'ring' | 'pinky';
    labelRu: string;
    hex: string;
  }> = [
    { zone: 'index', labelRu: 'Указательные', hex: '#4285F4' },
    { zone: 'middle', labelRu: 'Средние', hex: '#34A853' },
    { zone: 'ring', labelRu: 'Безымянные', hex: '#F9AB00' },
    { zone: 'pinky', labelRu: 'Мизинцы', hex: '#EA4335' },
  ];

  const zoneBuckets: Record<
    'index' | 'middle' | 'ring' | 'pinky',
    { hits: number; errors: number; totalTimeMs: number; timedHits: number }
  > = {
    index: { hits: 0, errors: 0, totalTimeMs: 0, timedHits: 0 },
    middle: { hits: 0, errors: 0, totalTimeMs: 0, timedHits: 0 },
    ring: { hits: 0, errors: 0, totalTimeMs: 0, timedHits: 0 },
    pinky: { hits: 0, errors: 0, totalTimeMs: 0, timedHits: 0 },
  };

  for (const [char, stat] of Object.entries(keyMetrics)) {
    if (char === ' ' || stat.hits <= 0) continue;
    const lookup = findKeyForChar(char, lang);
    if (!lookup) continue;

    const fingerMeta = FINGER_META[lookup.key.finger];
    const hand = fingerMeta.hand;
    const timed = stat.timedHits ?? stat.hits;

    handBuckets[hand].hits += stat.hits;
    handBuckets[hand].errors += stat.errors;
    handBuckets[hand].totalTimeMs += stat.totalTimeMs;
    handBuckets[hand].timedHits += timed;

    if (
      fingerMeta.zone === 'index' ||
      fingerMeta.zone === 'middle' ||
      fingerMeta.zone === 'ring' ||
      fingerMeta.zone === 'pinky'
    ) {
      zoneBuckets[fingerMeta.zone].hits += stat.hits;
      zoneBuckets[fingerMeta.zone].errors += stat.errors;
      zoneBuckets[fingerMeta.zone].totalTimeMs += stat.totalTimeMs;
      zoneBuckets[fingerMeta.zone].timedHits += timed;
    }
  }

  const summarize = (b: {
    hits: number;
    errors: number;
    totalTimeMs: number;
    timedHits: number;
  }) => ({
    hits: b.hits,
    avgMs: b.timedHits > 0 ? Math.round(b.totalTimeMs / b.timedHits) : 0,
    accuracy: b.hits > 0 ? Math.max(0, Math.round(((b.hits - b.errors) / b.hits) * 100)) : 100,
  });

  return {
    leftHand: summarize(handBuckets.left),
    rightHand: summarize(handBuckets.right),
    zones: zoneMeta.map((zm) => ({
      zone: zm.zone,
      labelRu: zm.labelRu,
      hex: zm.hex,
      ...summarize(zoneBuckets[zm.zone]),
    })),
  };
}

function normalizeCharKey(ch: string): string {
  return ch.toLowerCase();
}

export function analyzeSession(
  events: KeystrokeEvent[],
  targetText: string,
  elapsedMs: number
): SessionAnalysis {
  const totalTyped = events.length;
  const errors = events.filter((e) => !e.correct).length;
  const correctEvents = events.filter((e) => e.correct);
  const correctChars = Math.max(correctEvents.length, targetText.length);
  const activeFromEvents = computeActiveTypingMs(events);
  const effectiveMs =
    activeFromEvents > 0
      ? elapsedMs > 0
        ? Math.min(elapsedMs, activeFromEvents)
        : activeFromEvents
      : Math.max(elapsedMs, 1000);

  const keyStats: Record<string, KeyAggregate> = {};
  const bigramStats: Record<string, BigramAggregate> = {};
  const intervals: number[] = [];

  let prevCorrectChar: string | null = null;

  for (const ev of events) {
    const keyChar = normalizeCharKey(ev.expected);
    if (!keyStats[keyChar]) {
      keyStats[keyChar] = { hits: 0, errors: 0, totalTimeMs: 0, timedHits: 0 };
    }
    keyStats[keyChar].hits += 1;
    if (!ev.correct) {
      keyStats[keyChar].errors += 1;
    }

    // Filter out micro-pauses >= MAX_VALID_KEYSTROKE_MS so thinking pauses don't skew finger speed
    const isValidSpeedSample = ev.deltaMs > 0 && ev.deltaMs < MAX_VALID_KEYSTROKE_MS;
    if (isValidSpeedSample) {
      keyStats[keyChar].totalTimeMs += ev.deltaMs;
      keyStats[keyChar].timedHits = (keyStats[keyChar].timedHits ?? 0) + 1;
      intervals.push(ev.deltaMs);
    }

    if (prevCorrectChar && prevCorrectChar !== ' ' && keyChar !== ' ') {
      const bg = `${prevCorrectChar}${keyChar}`;
      if (!bigramStats[bg]) {
        bigramStats[bg] = { hits: 0, errors: 0, totalTimeMs: 0, timedHits: 0 };
      }
      bigramStats[bg].hits += 1;
      if (!ev.correct) bigramStats[bg].errors += 1;
      if (isValidSpeedSample) {
        bigramStats[bg].totalTimeMs += ev.deltaMs;
        bigramStats[bg].timedHits = (bigramStats[bg].timedHits ?? 0) + 1;
      }
    }

    if (ev.correct) {
      prevCorrectChar = keyChar;
    } else if (ev.expected === ' ') {
      prevCorrectChar = null;
    }
  }

  // Word-level latency and error analysis
  const wordBuckets: Array<{ word: string; totalMs: number; count: number; errors: number }> = [];
  let cursor = 0;
  const words = targetText.split(' ');
  const eventsByIndex = new Map<number, KeystrokeEvent[]>();
  for (const ev of events) {
    const list = eventsByIndex.get(ev.index) ?? [];
    list.push(ev);
    eventsByIndex.set(ev.index, list);
  }

  for (const rawWord of words) {
    const cleanWord = rawWord.replace(/[.,!?;:"()«»-]/g, '').toLowerCase();
    const startIdx = cursor;
    const endIdx = cursor + rawWord.length;
    cursor = endIdx + 1;

    if (cleanWord.length < 2) continue;

    let totalMs = 0;
    let count = 0;
    let wordErrors = 0;

    for (let i = startIdx; i < endIdx; i++) {
      const charEvents = eventsByIndex.get(i) ?? [];
      for (const ce of charEvents) {
        if (!ce.correct) wordErrors++;
        if (ce.deltaMs > 0 && ce.deltaMs < MAX_VALID_KEYSTROKE_MS) {
          totalMs += ce.deltaMs;
          count++;
        }
      }
    }

    if (count > 0) {
      wordBuckets.push({ word: cleanWord, totalMs, count, errors: wordErrors });
    }
  }

  const allAvgMs = wordBuckets.map((w) => w.totalMs / w.count).sort((a, b) => a - b);
  const medianWordMs = allAvgMs.length > 0 ? allAvgMs[Math.floor(allAvgMs.length / 2)] : 220;

  const slowWords: SlowWordStat[] = wordBuckets
    .map((w) => ({
      word: w.word,
      avgLatencyMs: Math.round(w.totalMs / w.count),
      errors: w.errors,
    }))
    .filter((w) => w.errors > 0 || w.avgLatencyMs > medianWordMs * 1.25)
    .sort((a, b) => b.errors * 200 + b.avgLatencyMs - (a.errors * 200 + a.avgLatencyMs))
    .slice(0, 6);

  // Within a single short session, rank with minHits = 2 while still ignoring >1.5s pauses
  const weakKeys = getRankedWeakKeys(keyStats, 2);
  const weakBigrams = getRankedWeakBigrams(bigramStats, 1);

  const wpmTimeline: number[] = [];
  if (correctEvents.length >= 5) {
    const bucketCount = Math.min(10, Math.max(3, Math.floor(correctEvents.length / 6)));
    const chunkSize = Math.ceil(correctEvents.length / bucketCount);
    for (let i = 0; i < correctEvents.length; i += chunkSize) {
      const slice = correctEvents.slice(i, i + chunkSize);
      const startMs = i === 0 ? 0 : correctEvents[i - 1].timestampMs;
      const endMs = slice[slice.length - 1].timestampMs;
      const span = Math.max(800, endMs - startMs);
      wpmTimeline.push(calculateWpm(slice.length, span));
    }
  }

  return {
    wpm: calculateWpm(targetText.length, effectiveMs),
    cpm: calculateCpm(targetText.length, effectiveMs),
    accuracy: calculateAccuracy(totalTyped, errors),
    rhythmScore: calculateRhythmConsistency(intervals),
    elapsedMs: effectiveMs,
    totalChars: targetText.length,
    correctChars,
    errors,
    keyStats,
    bigramStats,
    slowWords,
    weakKeys,
    weakBigrams,
    wpmTimeline,
  };
}

const TOP_ROW_RU = new Set(['й', 'ц', 'у', 'к', 'е', 'н', 'г', 'ш', 'щ', 'з', 'х', 'ъ', 'ё']);
const BOTTOM_ROW_RU = new Set(['я', 'ч', 'с', 'м', 'и', 'т', 'ь', 'б', 'ю', '.']);
const TOP_ROW_EN = new Set(['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p']);
const BOTTOM_ROW_EN = new Set(['z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.']);

export function evaluateDiagnostic(analysis: SessionAnalysis, lang: Language): DiagnosticReport {
  let assignedLevel: SkillLevel;
  let recommendedModuleIndex = 1;

  if (analysis.wpm < 18 || analysis.accuracy < 84) {
    assignedLevel = 'zero';
    recommendedModuleIndex = 1;
  } else if (analysis.wpm < 42 || analysis.accuracy < 93) {
    assignedLevel = 'beginner';
    const topSet = lang === 'ru' ? TOP_ROW_RU : TOP_ROW_EN;
    const bottomSet = lang === 'ru' ? BOTTOM_ROW_RU : BOTTOM_ROW_EN;
    let topErrors = 0;
    let bottomErrors = 0;

    for (const [k, stat] of Object.entries(analysis.keyStats)) {
      if (topSet.has(k)) topErrors += stat.errors;
      if (bottomSet.has(k)) bottomErrors += stat.errors;
    }

    recommendedModuleIndex = bottomErrors > topErrors ? 11 : 6;
  } else {
    assignedLevel = 'advanced';
    recommendedModuleIndex = analysis.accuracy >= 96 && analysis.wpm >= 52 ? 15 : 14;
  }

  const recommendedLessonId = `${lang}-m${recommendedModuleIndex}-drill`;
  const topWeakKeys = analysis.weakKeys
    .slice(0, 3)
    .map((k) => `"${k.key.toUpperCase()}"`)
    .join(', ');
  const topWeakBigram = analysis.weakBigrams[0]?.bigram;

  let summaryRu = '';
  if (assignedLevel === 'zero') {
    summaryRu = `Скорость ${analysis.wpm} WPM при точности ${analysis.accuracy}%. Рекомендуем старт с базового модуля 1 — это быстро выстроит опору пальцев без взгляда на клавиатуру.`;
  } else if (assignedLevel === 'beginner') {
    summaryRu = `Уверенная база (${analysis.wpm} WPM, точность ${analysis.accuracy}%). Заметны просадки на клавишах ${topWeakKeys || 'верхнего/нижнего ряда'}${topWeakBigram ? ` и сочетании "${topWeakBigram}"` : ''}. Рекомендуем начать с модуля ${recommendedModuleIndex}.`;
  } else {
    summaryRu = `Продвинутый уровень (${analysis.wpm} WPM, ритм ${analysis.rhythmScore}%). Отличная база! Для дальнейшего ускорения сфокусируйтесь на модуле ${recommendedModuleIndex} и точечной отработке сочетаний${topWeakBigram ? ` вроде "${topWeakBigram}"` : ''}.`;
  }

  return {
    id: `diag-${Date.now()}`,
    createdAt: new Date().toISOString(),
    language: lang,
    assignedLevel,
    recommendedModuleIndex,
    recommendedLessonId,
    summaryRu,
    analysis,
  };
}

/** One short line for the result screen. The full advice is in the details. */
export function buildShortTip(analysis: SessionAnalysis, passed: boolean): string {
  const key = analysis.weakKeys.find((k) => k.errorRate > 0)?.key.toUpperCase();
  if (!passed) {
    return key
      ? `Нужно ${MIN_PASS_ACCURACY}% точности. Попробуйте медленнее, особенно на «${key}».`
      : `Нужно ${MIN_PASS_ACCURACY}% точности. Попробуйте чуть медленнее.`;
  }
  if (analysis.errors === 0) return 'Ни одной ошибки. Отличная работа!';
  return key ? `Хорошо! Чаще всего мешала «${key}».` : 'Хорошо! Можно идти дальше.';
}

export function buildSessionCoachTip(
  analysis: SessionAnalysis,
  _lesson: Lesson,
  passed: boolean
): string {
  const weakKey = analysis.weakKeys[0];
  const weakBigram = analysis.weakBigrams[0];

  if (!passed) {
    if (weakKey && weakKey.errorRate > 0) {
      return `Точность ${analysis.accuracy}% (нужно ≥ ${MIN_PASS_ACCURACY}%). Сбавьте темп на клавише «${weakKey.key.toUpperCase()}» (${weakKey.errorRate}% ошибок) и повторите шаг без спешки.`;
    }
    return `Точность ${analysis.accuracy}% — чуть ниже порога ${MIN_PASS_ACCURACY}%. Повторите шаг на спокойной скорости: ровность важнее спешки.`;
  }

  if (weakBigram && (weakBigram.avgMs >= 260 || weakBigram.errorRate >= 12)) {
    return `Потеря ритма на связке «${weakBigram.bigram}» (${weakBigram.avgMs} мс). Следующий проход начните мягче и держите пальцы ближе к А/О или F/J.`;
  }

  if (weakKey && (weakKey.avgMs >= 260 || weakKey.errorRate >= 10)) {
    return `Клавиша «${weakKey.key.toUpperCase()}» требует внимания (${weakKey.avgMs} мс). Возвращайте палец на базовый ряд сразу после нажатия.`;
  }

  if (analysis.rhythmScore >= 85 && analysis.accuracy >= 98) {
    return `Отличный контроль: ритм ${analysis.rhythmScore}% и точность ${analysis.accuracy}%. Можно смело переходить к следующему шагу.`;
  }

  return `Уверенный проход (${analysis.wpm} WPM · ${analysis.accuracy}%). Сохраняйте спокойный темп на следующем шаге.`;
}

export function mergeKeyMetrics(
  existing: Record<string, KeyAggregate>,
  incoming: Record<string, KeyAggregate>
): Record<string, KeyAggregate> {
  const next: Record<string, KeyAggregate> = { ...existing };
  for (const [key, stat] of Object.entries(incoming)) {
    const prev = next[key];
    const incomingTimed = stat.timedHits ?? stat.hits;
    if (prev) {
      const prevTimed = prev.timedHits ?? prev.hits;
      next[key] = {
        hits: prev.hits + stat.hits,
        errors: prev.errors + stat.errors,
        totalTimeMs: prev.totalTimeMs + stat.totalTimeMs,
        timedHits: prevTimed + incomingTimed,
      };
    } else {
      next[key] = { ...stat, timedHits: incomingTimed };
    }
  }
  return next;
}

export function mergeBigramMetrics(
  existing: Record<string, BigramAggregate>,
  incoming: Record<string, BigramAggregate>
): Record<string, BigramAggregate> {
  const next: Record<string, BigramAggregate> = { ...existing };
  for (const [bg, stat] of Object.entries(incoming)) {
    const prev = next[bg];
    const incomingTimed = stat.timedHits ?? stat.hits;
    if (prev) {
      const prevTimed = prev.timedHits ?? prev.hits;
      next[bg] = {
        hits: prev.hits + stat.hits,
        errors: prev.errors + stat.errors,
        totalTimeMs: prev.totalTimeMs + stat.totalTimeMs,
        timedHits: prevTimed + incomingTimed,
      };
    } else {
      next[bg] = { ...stat, timedHits: incomingTimed };
    }
  }
  return next;
}
