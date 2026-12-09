import type { User } from '@supabase/supabase-js';
import { describe, expect, it } from 'vitest';
import { generateGoogleNoncePair } from '../../lib/googleIdentity';
import type { PersistedState, Profile } from '../../types';
import {
  extractCloudUser,
  mergePersistedStates,
  mergeProfiles,
  resetProfileProgress,
} from '../cloudSync';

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

describe('extractCloudUser identity & avatar parsing', () => {
  const baseUser = {
    id: 'user-1',
    aud: 'authenticated',
    role: 'authenticated',
    email: 'yuriywins@gmail.com',
    app_metadata: {},
    user_metadata: {},
    created_at: '2026-12-08T10:00:00.000Z',
  } as unknown as User;

  it('extracts full name, picture avatar, emailVerified, and provider for Google users', () => {
    const mapped = extractCloudUser({
      ...baseUser,
      app_metadata: { provider: 'google' },
      user_metadata: {
        full_name: 'Юрий Винс',
        picture: 'https://lh3.googleusercontent.com/a/avatar-123',
        email_verified: true,
      },
    });

    expect(mapped).toEqual({
      id: 'user-1',
      email: 'yuriywins@gmail.com',
      emailVerified: true,
      provider: 'google',
      fullName: 'Юрий Винс',
      avatarUrl: 'https://lh3.googleusercontent.com/a/avatar-123',
    });
  });

  it('falls back to user_name and avatar_url for GitHub users and rejects unsafe avatar URLs', () => {
    const githubUser = extractCloudUser({
      ...baseUser,
      app_metadata: { provider: 'github' },
      email_confirmed_at: '2026-12-08T10:05:00.000Z',
      user_metadata: {
        user_name: 'yuri-w1ns',
        avatar_url: 'https://avatars.githubusercontent.com/u/123',
      },
    });

    expect(githubUser.fullName).toBe('yuri-w1ns');
    expect(githubUser.avatarUrl).toBe('https://avatars.githubusercontent.com/u/123');
    expect(githubUser.emailVerified).toBe(true);

    const unsafeUser = extractCloudUser({
      ...baseUser,
      user_metadata: {
        avatar_url: 'javascript:alert(1)',
      },
    });
    expect(unsafeUser.avatarUrl).toBeUndefined();
    expect(unsafeUser.fullName).toBeUndefined();
  });
});

describe('resetProfileProgress & Google GIS nonce', () => {
  it('resets all typing stats and levels while keeping profile identity intact', () => {
    const populated = makeBaseProfile({
      id: 'profile-yuri',
      name: 'Юра',
      language: 'en',
      level: 'advanced',
      levelByLang: { ru: 'advanced', en: 'advanced' },
      accentColor: '#34A853',
      dailyGoalMinutes: 25,
      totalTimeMs: 240000,
      totalChars: 980,
      totalErrors: 19,
      bestWpm: 68,
      avgWpm: 56,
      completedLessonIds: ['ru-m1-drill', 'en-m2-combos'],
      lessonBestWpm: { 'ru-m1-drill': 60 },
      keyMetrics: { a: { hits: 50, errors: 1, totalTimeMs: 4000 } },
      bigramMetrics: { ab: { hits: 20, errors: 0, totalTimeMs: 2000 } },
      keyMetricsByLang: { ru: {}, en: { a: { hits: 50, errors: 1, totalTimeMs: 4000 } } },
      bigramMetricsByLang: { ru: {}, en: { ab: { hits: 20, errors: 0, totalTimeMs: 2000 } } },
      sessionLogs: [
        {
          id: 's1',
          timestamp: '2026-12-08T08:00:00.000Z',
          language: 'en',
          lessonId: 'en-m2-combos',
          lessonTitle: 'Test',
          stepKind: 'combos',
          durationMs: 60000,
          charsTyped: 200,
          errors: 4,
          wpm: 56,
          cpm: 280,
          accuracy: 98,
          rhythmScore: 88,
        },
      ],
      dailyActivity: {
        '2026-12-08': {
          date: '2026-12-08',
          chars: 200,
          errors: 4,
          durationMs: 60000,
          sessions: 1,
          bestWpm: 56,
        },
      },
      lastDiagnostic: {
        id: 'diag-1',
        createdAt: '2026-12-08T07:00:00.000Z',
        language: 'en',
        assignedLevel: 'advanced',
        recommendedModuleIndex: 14,
        recommendedLessonId: 'en-m14-drill',
        summaryRu: 'Отлично',
        analysis: {
          wpm: 68,
          cpm: 340,
          accuracy: 98,
          rhythmScore: 90,
          elapsedMs: 30000,
          totalChars: 170,
          correctChars: 167,
          errors: 3,
          keyStats: {},
          bigramStats: {},
          slowWords: [],
          weakKeys: [],
          weakBigrams: [],
          wpmTimeline: [65, 68],
        },
      },
    });

    const reset = resetProfileProgress(populated);
    expect(reset.id).toBe('profile-yuri');
    expect(reset.name).toBe('Юра');
    expect(reset.language).toBe('en');
    expect(reset.accentColor).toBe('#34A853');
    expect(reset.dailyGoalMinutes).toBe(25);
    expect(reset.createdAt).toBe(populated.createdAt);

    expect(reset.level).toBe('zero');
    expect(reset.levelByLang).toEqual({ ru: 'zero', en: 'zero' });
    expect(reset.totalTimeMs).toBe(0);
    expect(reset.totalChars).toBe(0);
    expect(reset.totalErrors).toBe(0);
    expect(reset.bestWpm).toBe(0);
    expect(reset.avgWpm).toBe(0);
    expect(reset.completedLessonIds).toEqual([]);
    expect(reset.lessonBestWpm).toEqual({});
    expect(reset.keyMetrics).toEqual({});
    expect(reset.bigramMetrics).toEqual({});
    expect(reset.keyMetricsByLang).toEqual({ ru: {}, en: {} });
    expect(reset.bigramMetricsByLang).toEqual({ ru: {}, en: {} });
    expect(reset.diagnosticByLang).toEqual({});
    expect(reset.sessionLogs).toEqual([]);
    expect(reset.dailyActivity).toEqual({});
    expect('lastDiagnostic' in reset).toBe(false);
  });

  it('generates distinct 64-char hex nonces whose SHA-256 hex digest matches hashedNonce', async () => {
    const first = await generateGoogleNoncePair();
    const second = await generateGoogleNoncePair();

    expect(first.rawNonce).toMatch(/^[0-9a-f]{64}$/);
    expect(first.hashedNonce).toMatch(/^[0-9a-f]{64}$/);
    expect(first.rawNonce).not.toBe(second.rawNonce);
    expect(first.hashedNonce).not.toBe(first.rawNonce);

    const digestBuf = await crypto.subtle.digest(
      'SHA-256',
      new TextEncoder().encode(first.rawNonce)
    );
    const expectedSha256 = Array.from(new Uint8Array(digestBuf), (b) =>
      b.toString(16).padStart(2, '0')
    ).join('');
    expect(first.hashedNonce).toBe(expectedSha256);
  });
});

