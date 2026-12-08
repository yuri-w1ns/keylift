import { describe, expect, it } from 'vitest';
import type { PersistedState, Profile } from '../../types';
import { mergePersistedStates, mergeProfiles } from '../cloudSync';

function makeBaseProfile(overrides: Partial<Profile> = {}): Profile {
  return {
    id: 'profile-main',
    name: 'Мой профиль',
    language: 'ru',
    level: 'zero',
    accentColor: '#4285F4',
    dailyGoalMinutes: 15,
    createdAt: '2026-12-01T10:00:00.000Z',
    totalTimeMs: 0,
    totalChars: 0,
    totalErrors: 0,
    bestWpm: 0,
    avgWpm: 0,
    completedLessonIds: [],
    lessonBestWpm: {},
    keyMetrics: {},
    bigramMetrics: {},
    keyMetricsByLang: { ru: {}, en: {} },
    bigramMetricsByLang: { ru: {}, en: {} },
    levelByLang: { ru: 'zero', en: 'beginner' },
    diagnosticByLang: {},
    sessionLogs: [],
    dailyActivity: {},
    ...overrides,
  };
}

function makeState(profiles: Profile[], onboardingCompleted = true): PersistedState {
  return {
    version: 1,
    activeProfileId: profiles[0].id,
    profiles,
    settings: {
      guideLevel: 'full',
      soundEnabled: true,
      soundProfile: 'thock',
      errorMode: 'stop',
      emulateLayout: false,
      onboardingCompleted,
      theme: 'light',
      speedUnit: 'wpm',
    },
  };
}

describe('cloudSync idempotent merge engine', () => {
  it('is strictly idempotent when merging identical state twice (no double counting)', () => {
    const ruKeys = { а: { hits: 40, errors: 1, totalTimeMs: 6000, timedHits: 40 } };
    const ruBigrams = { ао: { hits: 20, errors: 1, totalTimeMs: 3600, timedHits: 20 } };
    const profile = makeBaseProfile({
      totalTimeMs: 180000,
      totalChars: 650,
      totalErrors: 14,
      bestWpm: 48,
      avgWpm: 48,
      completedLessonIds: ['ru-m1-drill', 'ru-m1-combos'],
      lessonBestWpm: { 'ru-m1-drill': 48, 'ru-m1-combos': 41 },
      sessionLogs: [
        {
          id: 'sess-1',
          timestamp: '2026-12-08T08:00:00.000Z',
          language: 'ru',
          lessonId: 'ru-m1-drill',
          lessonTitle: 'Опора указательных: А и О',
          stepKind: 'drill',
          durationMs: 90000,
          charsTyped: 325,
          errors: 6,
          wpm: 48,
          cpm: 240,
          accuracy: 98,
          rhythmScore: 86,
        },
      ],
      dailyActivity: {
        '2026-12-08': {
          date: '2026-12-08',
          chars: 650,
          errors: 14,
          durationMs: 180000,
          sessions: 2,
          bestWpm: 48,
        },
      },
      keyMetrics: ruKeys,
      bigramMetrics: ruBigrams,
      keyMetricsByLang: {
        ru: ruKeys,
        en: {},
      },
      bigramMetricsByLang: {
        ru: ruBigrams,
        en: {},
      },
    });

    const state = makeState([profile]);
    const once = mergePersistedStates(state, state);
    const twice = mergePersistedStates(once, state);

    expect(once).toEqual(state);
    expect(twice).toEqual(once);
    expect(twice.profiles[0].totalChars).toBe(650);
    expect(twice.profiles[0].dailyActivity['2026-12-08'].sessions).toBe(2);
    expect(twice.profiles[0].sessionLogs).toHaveLength(1);
  });

  it('merges guest progress and remote cloud history without dropping either side', () => {
    const guest = makeBaseProfile({
      name: 'Юра',
      totalTimeMs: 60000,
      totalChars: 140,
      totalErrors: 3,
      bestWpm: 35,
      completedLessonIds: ['ru-m1-drill'],
      lessonBestWpm: { 'ru-m1-drill': 35 },
      dailyActivity: {
        '2026-12-08': {
          date: '2026-12-08',
          chars: 140,
          errors: 3,
          durationMs: 60000,
          sessions: 1,
          bestWpm: 35,
        },
      },
      sessionLogs: [
        {
          id: 'guest-sess',
          timestamp: '2026-12-08T10:00:00.000Z',
          language: 'ru',
          lessonId: 'ru-m1-drill',
          lessonTitle: 'Опора указательных: А и О',
          stepKind: 'drill',
          durationMs: 60000,
          charsTyped: 140,
          errors: 3,
          wpm: 35,
          cpm: 175,
          accuracy: 98,
          rhythmScore: 84,
        },
      ],
    });

    const remote = makeBaseProfile({
      name: 'Юра (ПК)',
      totalTimeMs: 120000,
      totalChars: 420,
      totalErrors: 9,
      bestWpm: 54,
      completedLessonIds: ['ru-m1-drill', 'en-m1-drill'],
      lessonBestWpm: { 'ru-m1-drill': 54, 'en-m1-drill': 50 },
      dailyActivity: {
        '2026-12-07': {
          date: '2026-12-07',
          chars: 420,
          errors: 9,
          durationMs: 120000,
          sessions: 2,
          bestWpm: 54,
        },
      },
      sessionLogs: [
        {
          id: 'remote-sess',
          timestamp: '2026-12-07T14:00:00.000Z',
          language: 'en',
          lessonId: 'en-m1-drill',
          lessonTitle: 'Index bumps F and J',
          stepKind: 'drill',
          durationMs: 120000,
          charsTyped: 420,
          errors: 9,
          wpm: 54,
          cpm: 270,
          accuracy: 98,
          rhythmScore: 90,
        },
      ],
    });

    const merged = mergeProfiles(guest, remote);
    expect(merged.name).toBe('Юра');
    expect(merged.totalChars).toBe(560);
    expect(merged.totalTimeMs).toBe(180000);
    expect(merged.bestWpm).toBe(54);
    expect(merged.lessonBestWpm['ru-m1-drill']).toBe(54);
    expect(merged.lessonBestWpm['en-m1-drill']).toBe(50);
    expect(merged.completedLessonIds).toEqual(['ru-m1-drill', 'en-m1-drill']);
    expect(merged.sessionLogs.map((s) => s.id)).toEqual(['guest-sess', 'remote-sess']);
    expect(Object.keys(merged.dailyActivity).sort()).toEqual(['2026-12-07', '2026-12-08']);
  });

  it('replaces untouched starter profile cleanly when signing in with remote custom profile', () => {
    const untouchedGuest = makeBaseProfile();
    const remoteCustom = makeBaseProfile({
      id: 'profile-custom-1',
      name: 'Рабочий',
      totalChars: 500,
      bestWpm: 62,
      completedLessonIds: ['ru-m1-drill'],
    });

    const merged = mergePersistedStates(
      makeState([untouchedGuest], false),
      makeState([remoteCustom], true)
    );

    expect(merged.profiles).toHaveLength(1);
    expect(merged.profiles[0].id).toBe('profile-custom-1');
    expect(merged.profiles[0].name).toBe('Рабочий');
    expect(merged.activeProfileId).toBe('profile-custom-1');
    expect(merged.settings.onboardingCompleted).toBe(true);
  });
});
