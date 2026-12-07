import type {
  BigramAggregate,
  DiagnosticReport,
  KeyAggregate,
  KeystrokeEvent,
  Language,
  SessionAnalysis,
  SkillLevel,
  SlowWordStat,
} from '../types';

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
  const filtered = intervalsMs.filter((d) => d > 20 && d < 2500);
  if (filtered.length < 3) return 100;

  const sorted = [...filtered].sort((a, b) => a - b);
  // Trim top/bottom 10% to ignore intentional reading pauses
  const trimCount = Math.floor(sorted.length * 0.1);
  const core = sorted.slice(trimCount, sorted.length - trimCount);
  const sample = core.length >= 3 ? core : sorted;

  const mean = sample.reduce((sum, v) => sum + v, 0) / sample.length;
  if (mean <= 0) return 100;

  const variance = sample.reduce((sum, v) => sum + (v - mean) ** 2, 0) / sample.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;

  // Map CV ~0.12 -> ~95%, CV ~0.85 -> ~25%
  return Math.max(10, Math.min(100, Math.round((1 - Math.min(cv, 1.1) * 0.78) * 100)));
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
  const effectiveMs = Math.max(elapsedMs, events[events.length - 1]?.timestampMs ?? 1000);

  const keyStats: Record<string, KeyAggregate> = {};
  const bigramStats: Record<string, BigramAggregate> = {};
  const intervals: number[] = [];

  let prevCorrectChar: string | null = null;

  for (const ev of events) {
    const keyChar = normalizeCharKey(ev.expected);
    if (!keyStats[keyChar]) {
      keyStats[keyChar] = { hits: 0, errors: 0, totalTimeMs: 0 };
    }
    keyStats[keyChar].hits += 1;
    if (!ev.correct) {
      keyStats[keyChar].errors += 1;
    }

    const boundedDelta = ev.deltaMs > 0 && ev.deltaMs < 3000 ? ev.deltaMs : 0;
    if (boundedDelta > 0) {
      keyStats[keyChar].totalTimeMs += boundedDelta;
      intervals.push(boundedDelta);
    }

    // Track bigram on non-space sequential characters
    if (prevCorrectChar && prevCorrectChar !== ' ' && keyChar !== ' ') {
      const bg = `${prevCorrectChar}${keyChar}`;
      if (!bigramStats[bg]) {
        bigramStats[bg] = { hits: 0, errors: 0, totalTimeMs: 0 };
      }
      bigramStats[bg].hits += 1;
      if (!ev.correct) bigramStats[bg].errors += 1;
      if (boundedDelta > 0) bigramStats[bg].totalTimeMs += boundedDelta;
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
        if (ce.deltaMs > 0 && ce.deltaMs < 3000) {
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

  const weakKeys = Object.entries(keyStats)
    .filter(([k]) => k !== ' ')
    .map(([key, stat]) => ({
      key,
      avgMs: stat.hits > 0 ? Math.round(stat.totalTimeMs / stat.hits) : 0,
      errorRate: stat.hits > 0 ? Math.round((stat.errors / stat.hits) * 100) : 0,
      hits: stat.hits,
    }))
    .sort((a, b) => b.errorRate * 8 + b.avgMs - (a.errorRate * 8 + a.avgMs))
    .slice(0, 6);

  const weakBigrams = Object.entries(bigramStats)
    .map(([bigram, stat]) => ({
      bigram,
      avgMs: stat.hits > 0 ? Math.round(stat.totalTimeMs / stat.hits) : 0,
      errorRate: stat.hits > 0 ? Math.round((stat.errors / stat.hits) * 100) : 0,
      hits: stat.hits,
    }))
    .sort((a, b) => b.errorRate * 8 + b.avgMs - (a.errorRate * 8 + a.avgMs))
    .slice(0, 6);

  // Rolling WPM timeline in up to 10 segments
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

    recommendedModuleIndex = bottomErrors > topErrors ? 5 : 3;
  } else {
    assignedLevel = 'advanced';
    recommendedModuleIndex = analysis.accuracy >= 96 && analysis.wpm >= 52 ? 8 : 6;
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

export function mergeKeyMetrics(
  existing: Record<string, KeyAggregate>,
  incoming: Record<string, KeyAggregate>
): Record<string, KeyAggregate> {
  const next: Record<string, KeyAggregate> = { ...existing };
  for (const [key, stat] of Object.entries(incoming)) {
    const prev = next[key];
    next[key] = prev
      ? {
          hits: prev.hits + stat.hits,
          errors: prev.errors + stat.errors,
          totalTimeMs: prev.totalTimeMs + stat.totalTimeMs,
        }
      : { ...stat };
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
    next[bg] = prev
      ? {
          hits: prev.hits + stat.hits,
          errors: prev.errors + stat.errors,
          totalTimeMs: prev.totalTimeMs + stat.totalTimeMs,
        }
      : { ...stat };
  }
  return next;
}
