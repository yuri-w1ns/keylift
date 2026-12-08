import type { BigramAggregate, DailyActivity, KeyAggregate, Language, SessionLog } from '../types';

export interface DemoHistoryBundle {
  totalTimeMs: number;
  totalChars: number;
  totalErrors: number;
  bestWpm: number;
  avgWpm: number;
  completedLessonIds: string[];
  lessonBestWpm: Record<string, number>;
  keyMetrics: Record<string, KeyAggregate>;
  bigramMetrics: Record<string, BigramAggregate>;
  sessionLogs: SessionLog[];
  dailyActivity: Record<string, DailyActivity>;
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function generateDemoHistory(lang: Language): DemoHistoryBundle {
  const today = new Date();
  const dailyActivity: Record<string, DailyActivity> = {};
  const sessionLogs: SessionLog[] = [];

  let totalTimeMs = 0;
  let totalChars = 0;
  let totalErrors = 0;
  let bestWpm = 0;
  let wpmSum = 0;
  let sessionCount = 0;

  // Deterministic pseudo-random helper so previews look natural and consistent
  let seed = lang === 'ru' ? 42 : 97;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let daysAgo = 119; daysAgo >= 0; daysAgo--) {
    const day = new Date(today);
    day.setDate(today.getDate() - daysAgo);
    const key = formatDateKey(day);

    // Recent days more active
    const activityChance = daysAgo < 14 ? 0.85 : daysAgo < 45 ? 0.65 : 0.45;
    if (rand() > activityChance) continue;

    const sessionsInDay = 1 + Math.floor(rand() * 3);
    const progressFactor = (120 - daysAgo) / 120;
    const baseWpm = Math.round((lang === 'ru' ? 28 : 34) + progressFactor * 26 + rand() * 8);
    let dayChars = 0;
    let dayErrors = 0;
    let dayMs = 0;
    let dayBest = 0;

    for (let s = 0; s < sessionsInDay; s++) {
      const chars = 120 + Math.floor(rand() * 210);
      const wpm = Math.max(18, baseWpm + Math.floor((rand() - 0.5) * 6));
      const acc = Math.min(99, Math.max(88, Math.round(92 + progressFactor * 5 + rand() * 3)));
      const errors = Math.max(0, Math.round((chars * (100 - acc)) / 100));
      const durationMs = Math.round(((chars / 5) / wpm) * 60000);

      dayChars += chars;
      dayErrors += errors;
      dayMs += durationMs;
      dayBest = Math.max(dayBest, wpm);
      bestWpm = Math.max(bestWpm, wpm);
      wpmSum += wpm;
      sessionCount++;

      if (daysAgo < 25) {
        const moduleNum = 1 + Math.floor(rand() * 10);
        const kinds = ['drill', 'combos', 'practice'] as const;
        const stepKind = kinds[s % 3];
        const ts = new Date(day);
        ts.setHours(9 + s * 4, Math.floor(rand() * 55), 0, 0);

        sessionLogs.unshift({
          id: `demo-${lang}-${key}-${s}`,
          timestamp: ts.toISOString(),
          language: lang,
          lessonId: `${lang}-m${moduleNum}-${stepKind}`,
          lessonTitle:
            lang === 'ru'
              ? `Модуль ${moduleNum} · ${stepKind === 'drill' ? 'Тренировка' : stepKind === 'combos' ? 'Комбинации' : 'Практика'}`
              : `Module ${moduleNum} · ${stepKind === 'drill' ? 'Drill' : stepKind === 'combos' ? 'Combos' : 'Practice'}`,
          stepKind,
          durationMs,
          charsTyped: chars,
          errors,
          wpm,
          cpm: wpm * 5,
          accuracy: acc,
          rhythmScore: Math.round(78 + rand() * 18),
        });
      }
    }

    totalTimeMs += dayMs;
    totalChars += dayChars;
    totalErrors += dayErrors;

    dailyActivity[key] = {
      date: key,
      chars: dayChars,
      errors: dayErrors,
      durationMs: dayMs,
      sessions: sessionsInDay,
      bestWpm: dayBest,
    };
  }

  const keyPool =
    lang === 'ru'
      ? ['а', 'о', 'е', 'и', 'н', 'т', 'с', 'р', 'в', 'л', 'к', 'м', 'д', 'п', 'у', 'я', 'ы', 'з', 'ж', 'х', 'ю', 'ш', 'щ', 'ч']
      : ['e', 't', 'a', 'o', 'i', 'n', 's', 'r', 'h', 'l', 'd', 'c', 'u', 'm', 'f', 'p', 'w', 'y', 'b', 'g', 'v', 'k', 'q', 'z'];

  const keyMetrics: Record<string, KeyAggregate> = {};
  keyPool.forEach((ch, idx) => {
    const hits = 140 + Math.floor(rand() * 380);
    const isHard = idx > keyPool.length - 6;
    const errors = Math.round(hits * (isHard ? 0.08 + rand() * 0.06 : 0.01 + rand() * 0.025));
    const avgMs = Math.round(isHard ? 245 + rand() * 85 : 130 + rand() * 65);
    keyMetrics[ch] = {
      hits,
      errors,
      totalTimeMs: hits * avgMs,
    };
  });

  const bigramPool =
    lang === 'ru'
      ? ['ст', 'но', 'то', 'на', 'ен', 'ов', 'ра', 'ко', 'пр', 'чт', 'жн', 'щн']
      : ['th', 'he', 'in', 'er', 'an', 're', 'on', 'st', 'qu', 'wh', 'ex', 'kn'];

  const bigramMetrics: Record<string, BigramAggregate> = {};
  bigramPool.forEach((bg, idx) => {
    const hits = 55 + Math.floor(rand() * 140);
    const isSlow = idx >= bigramPool.length - 4;
    const errors = Math.round(hits * (isSlow ? 0.09 + rand() * 0.05 : 0.015 + rand() * 0.02));
    const avgMs = Math.round(isSlow ? 280 + rand() * 90 : 145 + rand() * 65);
    bigramMetrics[bg] = {
      hits,
      errors,
      totalTimeMs: hits * avgMs,
    };
  });

  const completedLessonIds = [
    `${lang}-m1-drill`,
    `${lang}-m1-combos`,
    `${lang}-m1-practice`,
    `${lang}-m2-drill`,
    `${lang}-m2-combos`,
    `${lang}-m2-practice`,
    `${lang}-m3-drill`,
    `${lang}-m3-combos`,
    `${lang}-m3-practice`,
    `${lang}-m4-drill`,
    `${lang}-m4-combos`,
    `${lang}-m4-practice`,
    `${lang}-m5-drill`,
  ];

  const lessonBestWpm: Record<string, number> = {};
  completedLessonIds.forEach((id, i) => {
    lessonBestWpm[id] = Math.round(bestWpm - 18 + i);
  });

  return {
    totalTimeMs,
    totalChars,
    totalErrors,
    bestWpm,
    avgWpm: sessionCount > 0 ? Math.round(wpmSum / sessionCount) : 0,
    completedLessonIds,
    lessonBestWpm,
    keyMetrics,
    bigramMetrics,
    sessionLogs: sessionLogs.slice(0, 40),
    dailyActivity,
  };
}
