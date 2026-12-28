import { describe, expect, it } from 'vitest';
import type { PersistedState, Profile, SessionLog } from '../../types';
import {
  type CloudRow,
  type CloudStore,
  mergePersistedStates,
  resetProfileProgress,
  syncState,
} from '../cloudSync';

function makeProfile(overrides: Partial<Profile> = {}): Profile {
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
    sessionLogs: [],
    dailyActivity: {},
    ...overrides,
  };
}

function makeState(profiles: Profile[], extra: Partial<PersistedState> = {}): PersistedState {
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
      onboardingCompleted: true,
      theme: 'light',
      speedUnit: 'wpm',
    },
    ...extra,
  };
}

const withLessons = (...lessons: string[]) =>
  makeState([makeProfile({ completedLessonIds: lessons, totalChars: 100 })]);

/** In-memory cloud that checks versions the way the real table does. */
class FakeCloud implements CloudStore {
  row: CloudRow | null = null;
  reads = 0;
  private counter = 0;

  async read() {
    this.reads += 1;
    return this.row;
  }

  async write(_userId: string, state: PersistedState, expected: string | null) {
    if ((this.row?.version ?? null) !== expected) return 'conflict' as const;
    this.counter += 1;
    this.row = { state, version: `v${this.counter}` };
    return this.row.version;
  }
}

describe('syncState', () => {
  it('creates the row on the first save and then writes without reading again', async () => {
    const cloud = new FakeCloud();
    const first = await syncState(cloud, 'u', withLessons('a'));
    await syncState(cloud, 'u', withLessons('a', 'b'), { knownVersion: first.version });
    expect(cloud.reads).toBe(1);
    expect(cloud.row?.state?.profiles[0].completedLessonIds).toEqual(['a', 'b']);
  });

  it('keeps lessons from both devices when they save over each other', async () => {
    const cloud = new FakeCloud();
    const { version } = await syncState(cloud, 'u', withLessons('start'));
    // Both devices know the same version, the phone saves first
    await syncState(cloud, 'u', withLessons('start', 'phone'), { knownVersion: version });
    const laptop = await syncState(cloud, 'u', withLessons('start', 'laptop'), {
      knownVersion: version,
    });

    expect(laptop.merged).toBe(true);
    expect(new Set(cloud.row?.state?.profiles[0].completedLessonIds)).toEqual(
      new Set(['start', 'phone', 'laptop'])
    );
  });

  it('gives up with an error instead of overwriting when conflicts never end', async () => {
    const cloud = new FakeCloud();
    cloud.write = async () => 'conflict' as const;
    await expect(syncState(cloud, 'u', withLessons('a'))).rejects.toThrow();
  });

  it('does not erase guest progress because of an old reset or deletion in the account', async () => {
    const cloud = new FakeCloud();
    const later = '2026-12-20T10:00:00.000Z';
    cloud.row = {
      version: 'v0',
      state: makeState([makeProfile({ id: 'work' })], {
        deletedProfiles: { 'profile-main': later },
      }),
    };
    await syncState(cloud, 'u', withLessons('guest'), { isGuestState: true });
    expect(cloud.row.state?.profiles.flatMap((p) => p.completedLessonIds)).toEqual(['guest']);

    cloud.row = {
      version: 'v0',
      state: makeState([resetProfileProgress(makeProfile(), later)]),
    };
    await syncState(cloud, 'u', withLessons('guest'), {
      isGuestState: true,
      knownVersion: null,
    }).catch(() => undefined);
    expect(cloud.row.state?.profiles[0].completedLessonIds).toEqual(['guest']);
  });
});

describe('deletions, resets and two devices', () => {
  const second = makeProfile({ id: 'second', completedLessonIds: ['x'], totalChars: 50 });

  it('a deleted profile does not come back from another device', () => {
    const deleted = makeState([makeProfile()], {
      deletedProfiles: { second: '2026-12-10T00:00:00.000Z' },
    });
    const stale = makeState([makeProfile(), second]);
    expect(mergePersistedStates(deleted, stale).profiles.map((p) => p.id)).toEqual(['profile-main']);
    expect(mergePersistedStates(stale, deleted).profiles.map((p) => p.id)).toEqual(['profile-main']);
  });

  it('never ends up without profiles, and both devices agree on the survivor', () => {
    const a = makeState([makeProfile({ id: 'p2' })], { deletedProfiles: { p1: '2026-12-10T00:00:00.000Z' } });
    const b = makeState([makeProfile({ id: 'p1' })], { deletedProfiles: { p2: '2026-12-11T00:00:00.000Z' } });
    expect(mergePersistedStates(a, b).profiles.map((p) => p.id)).toEqual(['p2']);
    expect(mergePersistedStates(b, a).profiles.map((p) => p.id)).toEqual(['p2']);
  });

  it('reset progress does not come back from another device', () => {
    const old = makeProfile({ completedLessonIds: ['a', 'b'], totalChars: 900, bestWpm: 40 });
    const fresh = makeState([resetProfileProgress(old, '2026-12-10T00:00:00.000Z')]);
    for (const merged of [
      mergePersistedStates(fresh, makeState([old])),
      mergePersistedStates(makeState([old]), fresh),
    ]) {
      expect(merged.profiles[0].completedLessonIds).toEqual([]);
      expect(merged.profiles[0].totalChars).toBe(0);
      expect(merged.profiles[0].bestWpm).toBe(0);
    }
  });

  it('adds up one day trained on two devices, and only once', () => {
    const day = new Date(2026, 11, 20, 12);
    const session = (id: string): SessionLog => ({
      id,
      timestamp: day.toISOString(),
      language: 'ru',
      lessonId: 'l',
      lessonTitle: 'l',
      stepKind: 'drill',
      durationMs: 60_000,
      charsTyped: 100,
      errors: 1,
      wpm: 20,
      cpm: 100,
      accuracy: 99,
      rhythmScore: 80,
    });
    const device = (id: string) =>
      makeState([
        makeProfile({
          sessionLogs: [session(id)],
          totalChars: 100,
          dailyActivity: {
            '2026-12-20': { date: '2026-12-20', chars: 100, errors: 1, durationMs: 60_000, sessions: 1, bestWpm: 20 },
          },
        }),
      ]);
    const once = mergePersistedStates(device('phone'), device('laptop'));
    const twice = mergePersistedStates(once, device('phone'));
    expect(twice.profiles[0].dailyActivity['2026-12-20'].chars).toBe(200);
    expect(twice.profiles[0].dailyActivity['2026-12-20'].sessions).toBe(2);
  });
});

describe('English tab choice', () => {
  const choice = (enabled: boolean, updatedAt: string) => ({ englishChoice: { enabled, updatedAt } });

  it('keeps the latest choice whichever device made it', () => {
    const off = makeState([makeProfile(choice(false, '2026-12-28T12:00:00.000Z'))]);
    const on = makeState([makeProfile(choice(true, '2026-12-28T10:00:00.000Z'))]);
    expect(mergePersistedStates(on, off).profiles[0].englishChoice?.enabled).toBe(false);
    expect(mergePersistedStates(off, on).profiles[0].englishChoice?.enabled).toBe(false);
  });

  it('survives a progress reset', () => {
    const profile = makeProfile(choice(false, '2026-12-28T12:00:00.000Z'));
    expect(resetProfileProgress(profile).englishChoice?.enabled).toBe(false);
  });
});
