import type { User } from '@supabase/supabase-js';
import { mergePhraseProgress } from '../engine/phrases';
import { formatLocalDate } from '../lib/localDate';
import { isCloudConfigured, supabase } from '../lib/supabaseClient';
import type {
  BigramAggregate,
  DailyActivity,
  DiagnosticReport,
  KeyAggregate,
  Language,
  PersistedState,
  Profile,
  SessionLog,
  SkillLevel,
} from '../types';

export type CloudSyncStatus = 'local' | 'unconfigured' | 'syncing' | 'synced' | 'error';

export interface CloudUser {
  id: string;
  email: string;
  emailVerified: boolean;
  provider?: string;
  fullName?: string;
  avatarUrl?: string;
}

function pickNonEmptyString(meta: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = meta[key];
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.length > 0) return trimmed;
    }
  }
  return undefined;
}

function pickSafeAvatarUrl(meta: Record<string, unknown>, keys: string[]): string | undefined {
  for (const key of keys) {
    const val = meta[key];
    if (typeof val === 'string') {
      const trimmed = val.trim();
      if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
        return trimmed;
      }
    }
  }
  return undefined;
}

export function extractCloudUser(user: User): CloudUser {
  const meta = (user.user_metadata ?? {}) as Record<string, unknown>;
  const fullName = pickNonEmptyString(meta, [
    'full_name',
    'name',
    'user_name',
    'preferred_username',
  ]);
  const avatarUrl = pickSafeAvatarUrl(meta, ['avatar_url', 'picture']);

  return {
    id: user.id,
    email: user.email ?? '',
    emailVerified: Boolean(user.email_confirmed_at || meta.email_verified === true),
    provider:
      typeof user.app_metadata?.provider === 'string' ? user.app_metadata.provider : undefined,
    ...(fullName ? { fullName } : {}),
    ...(avatarUrl ? { avatarUrl } : {}),
  };
}

export function resetProfileProgress(
  profile: Profile,
  resetAt: string = new Date().toISOString()
): Profile {
  return {
    id: profile.id,
    name: profile.name,
    language: profile.language,
    level: 'zero',
    accentColor: profile.accentColor,
    dailyGoalMinutes: profile.dailyGoalMinutes,
    ...(profile.englishChoice ? { englishChoice: profile.englishChoice } : {}),
    createdAt: profile.createdAt,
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
    levelByLang: { ru: 'zero', en: 'zero' },
    diagnosticByLang: {},
    sessionLogs: [],
    dailyActivity: {},
    resetAt,
  };
}

function isUntouchedStarter(profile: Profile): boolean {
  return (
    profile.totalChars === 0 &&
    profile.completedLessonIds.length === 0 &&
    profile.sessionLogs.length === 0 &&
    profile.name === 'Мой профиль'
  );
}

function mergeMetricBuckets<T extends KeyAggregate | BigramAggregate>(
  a: Record<string, T> | undefined,
  b: Record<string, T> | undefined
): Record<string, T> {
  const out: Record<string, T> = {};
  const mapA = a ?? {};
  const mapB = b ?? {};
  const keys = new Set([...Object.keys(mapA), ...Object.keys(mapB)]);

  for (const key of keys) {
    const itemA = mapA[key];
    const itemB = mapB[key];
    if (itemA && !itemB) {
      out[key] = { ...itemA };
    } else if (!itemA && itemB) {
      out[key] = { ...itemB };
    } else if (itemA && itemB) {
      const pickA =
        itemA.hits > itemB.hits ||
        (itemA.hits === itemB.hits && itemA.totalTimeMs >= itemB.totalTimeMs);
      out[key] = pickA ? { ...itemA } : { ...itemB };
    }
  }
  return out;
}

function pickNewerDiagnostic(
  a?: DiagnosticReport,
  b?: DiagnosticReport
): DiagnosticReport | undefined {
  if (!a) return b;
  if (!b) return a;
  return new Date(b.createdAt).getTime() > new Date(a.createdAt).getTime() ? b : a;
}

function getLangMapKeys(
  profile: Profile,
  lang: Language
): Record<string, KeyAggregate> {
  const bucket = profile.keyMetricsByLang?.[lang];
  if (bucket && Object.keys(bucket).length > 0) return bucket;
  return profile.language === lang ? (profile.keyMetrics ?? {}) : {};
}

function getLangMapBigrams(
  profile: Profile,
  lang: Language
): Record<string, BigramAggregate> {
  const bucket = profile.bigramMetricsByLang?.[lang];
  if (bucket && Object.keys(bucket).length > 0) return bucket;
  return profile.language === lang ? (profile.bigramMetrics ?? {}) : {};
}

export function mergeProfiles(localInput: Profile, remoteInput: Profile): Profile {
  // A reset on one device must win over older progress stored on the other
  let local = localInput;
  let remote = remoteInput;
  const resetAt =
    [local.resetAt, remote.resetAt].filter((t): t is string => Boolean(t)).sort().pop();
  if (resetAt && local.resetAt !== resetAt) local = resetProfileProgress(local, resetAt);
  if (resetAt && remote.resetAt !== resetAt) remote = resetProfileProgress(remote, resetAt);

  const localUntouched = isUntouchedStarter(local);
  const preferRemoteIdentity =
    localUntouched && (!isUntouchedStarter(remote) || remote.name !== 'Мой профиль');

  // 1. Deduplicate sessionLogs by id, newest-first, capped at 500
  const logsMap = new Map<string, SessionLog>();
  for (const log of remote.sessionLogs ?? []) {
    logsMap.set(log.id, log);
  }
  for (const log of local.sessionLogs ?? []) {
    logsMap.set(log.id, log);
  }
  const mergedLogs = Array.from(logsMap.values())
    .sort((x, y) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime())
    .slice(0, 500);

  // 2. Union completedLessonIds & take max lessonBestWpm
  const completedLessonIds = Array.from(
    new Set([...(remote.completedLessonIds ?? []), ...(local.completedLessonIds ?? [])])
  );

  const lessonBestWpm: Record<string, number> = {};
  const lessonIds = new Set([
    ...Object.keys(remote.lessonBestWpm ?? {}),
    ...Object.keys(local.lessonBestWpm ?? {}),
  ]);
  for (const id of lessonIds) {
    lessonBestWpm[id] = Math.max(
      remote.lessonBestWpm?.[id] ?? 0,
      local.lessonBestWpm?.[id] ?? 0
    );
  }

  // 3. Idempotent dailyActivity merge. Math.max per day prevents double counting;
  //    the merged session logs add up days when both devices were used.
  const logTotals = new Map<string, Omit<DailyActivity, 'date' | 'bestWpm'>>();
  for (const log of mergedLogs) {
    const key = formatLocalDate(new Date(log.timestamp));
    const sum = logTotals.get(key) ?? { chars: 0, errors: 0, durationMs: 0, sessions: 0 };
    logTotals.set(key, {
      chars: sum.chars + log.charsTyped,
      errors: sum.errors + log.errors,
      durationMs: sum.durationMs + log.durationMs,
      sessions: sum.sessions + 1,
    });
  }
  const dailyActivity: Record<string, DailyActivity> = {};
  const dateKeys = new Set([
    ...Object.keys(remote.dailyActivity ?? {}),
    ...Object.keys(local.dailyActivity ?? {}),
  ]);
  for (const date of dateKeys) {
    const r = remote.dailyActivity?.[date];
    const l = local.dailyActivity?.[date];
    if (r && !l) {
      dailyActivity[date] = { ...r };
    } else if (!r && l) {
      dailyActivity[date] = { ...l };
    } else if (r && l) {
      const logged = logTotals.get(date);
      dailyActivity[date] = {
        date,
        chars: Math.max(l.chars, r.chars, logged?.chars ?? 0),
        errors: Math.max(l.errors, r.errors, logged?.errors ?? 0),
        durationMs: Math.max(l.durationMs, r.durationMs, logged?.durationMs ?? 0),
        sessions: Math.max(l.sessions, r.sessions, logged?.sessions ?? 0),
        bestWpm: Math.max(l.bestWpm, r.bestWpm),
      };
    }
  }

  let dailyCharsSum = 0;
  let dailyErrorsSum = 0;
  let dailyTimeSum = 0;
  let dailyBestWpm = 0;
  for (const day of Object.values(dailyActivity)) {
    dailyCharsSum += day.chars;
    dailyErrorsSum += day.errors;
    dailyTimeSum += day.durationMs;
    dailyBestWpm = Math.max(dailyBestWpm, day.bestWpm);
  }

  const totalChars = Math.max(dailyCharsSum, local.totalChars ?? 0, remote.totalChars ?? 0);
  const totalErrors = Math.max(dailyErrorsSum, local.totalErrors ?? 0, remote.totalErrors ?? 0);
  const totalTimeMs = Math.max(dailyTimeSum, local.totalTimeMs ?? 0, remote.totalTimeMs ?? 0);

  const logsMaxWpm = mergedLogs.reduce((acc, s) => Math.max(acc, s.wpm), 0);
  const bestWpm = Math.max(local.bestWpm ?? 0, remote.bestWpm ?? 0, dailyBestWpm, logsMaxWpm);
  const avgWpm =
    mergedLogs.length > 0
      ? Math.round(mergedLogs.reduce((acc, item) => acc + item.wpm, 0) / mergedLogs.length)
      : Math.max(local.avgWpm ?? 0, remote.avgWpm ?? 0);

  // 4. Per-language key & bigram buckets (idempotent)
  const keyMetricsByLang: Record<Language, Record<string, KeyAggregate>> = {
    ru: mergeMetricBuckets(getLangMapKeys(local, 'ru'), getLangMapKeys(remote, 'ru')),
    en: mergeMetricBuckets(getLangMapKeys(local, 'en'), getLangMapKeys(remote, 'en')),
  };

  const bigramMetricsByLang: Record<Language, Record<string, BigramAggregate>> = {
    ru: mergeMetricBuckets(getLangMapBigrams(local, 'ru'), getLangMapBigrams(remote, 'ru')),
    en: mergeMetricBuckets(getLangMapBigrams(local, 'en'), getLangMapBigrams(remote, 'en')),
  };

  // 5. Diagnostics & levels
  const diagRu = pickNewerDiagnostic(
    local.diagnosticByLang?.ru ?? (local.lastDiagnostic?.language === 'ru' ? local.lastDiagnostic : undefined),
    remote.diagnosticByLang?.ru ?? (remote.lastDiagnostic?.language === 'ru' ? remote.lastDiagnostic : undefined)
  );
  const diagEn = pickNewerDiagnostic(
    local.diagnosticByLang?.en ?? (local.lastDiagnostic?.language === 'en' ? local.lastDiagnostic : undefined),
    remote.diagnosticByLang?.en ?? (remote.lastDiagnostic?.language === 'en' ? remote.lastDiagnostic : undefined)
  );
  const diagnosticByLang: Partial<Record<Language, DiagnosticReport>> = {
    ...(diagRu ? { ru: diagRu } : {}),
    ...(diagEn ? { en: diagEn } : {}),
  };

  const activeLang: Language = preferRemoteIdentity ? remote.language : local.language;
  const levelByLang: Record<Language, SkillLevel> = preferRemoteIdentity
    ? {
        ru: remote.levelByLang?.ru ?? (remote.language === 'ru' ? remote.level : 'zero'),
        en: remote.levelByLang?.en ?? (remote.language === 'en' ? remote.level : 'beginner'),
      }
    : {
        ru: local.levelByLang?.ru ?? remote.levelByLang?.ru ?? 'zero',
        en: local.levelByLang?.en ?? remote.levelByLang?.en ?? 'beginner',
      };

  const englishChoice = [local.englishChoice, remote.englishChoice]
    .filter((c) => c !== undefined)
    .sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1))[0];

  const createdAt =
    new Date(remote.createdAt).getTime() < new Date(local.createdAt).getTime()
      ? remote.createdAt
      : local.createdAt;

  return {
    id: local.id,
    name: preferRemoteIdentity ? remote.name : local.name,
    language: activeLang,
    level: levelByLang[activeLang],
    accentColor: preferRemoteIdentity ? remote.accentColor : local.accentColor,
    dailyGoalMinutes: preferRemoteIdentity ? remote.dailyGoalMinutes : local.dailyGoalMinutes,
    createdAt,
    totalTimeMs,
    totalChars,
    totalErrors,
    bestWpm,
    avgWpm,
    completedLessonIds,
    lessonBestWpm,
    keyMetrics: keyMetricsByLang[activeLang],
    bigramMetrics: bigramMetricsByLang[activeLang],
    keyMetricsByLang,
    bigramMetricsByLang,
    levelByLang,
    diagnosticByLang,
    ...(diagnosticByLang[activeLang] ? { lastDiagnostic: diagnosticByLang[activeLang] } : {}),
    sessionLogs: mergedLogs,
    dailyActivity,
    ...(local.phraseProgress || remote.phraseProgress
      ? { phraseProgress: mergePhraseProgress(local.phraseProgress, remote.phraseProgress) }
      : {}),
    ...(englishChoice ? { englishChoice } : {}),
    ...(resetAt ? { resetAt } : {}),
  };
}

function lastActivityAt(profile: Profile): number {
  return Math.max(
    new Date(profile.createdAt).getTime(),
    ...(profile.sessionLogs ?? []).map((log) => new Date(log.timestamp).getTime())
  );
}

/** A profile stays deleted unless someone kept training in it after the deletion. */
function isDeleted(profile: Profile, deleted: Record<string, string>): boolean {
  const deletedAt = deleted[profile.id];
  return Boolean(deletedAt) && new Date(deletedAt).getTime() >= lastActivityAt(profile);
}

function mergeDeletedProfiles(
  a: Record<string, string> = {},
  b: Record<string, string> = {}
): Record<string, string> {
  const out = { ...a };
  for (const [id, at] of Object.entries(b)) {
    if (!out[id] || at > out[id]) out[id] = at;
  }
  return out;
}

/** Drops deleted profiles from a state, but never leaves it without any profile. */
function withoutDeleted(state: PersistedState, deleted: Record<string, string>): PersistedState {
  const profiles = state.profiles.filter((p) => !isDeleted(p, deleted));
  return profiles.length === state.profiles.length ? state : { ...state, profiles };
}

/**
 * Guest progress joins an account on first sign-in. Resets and deletions made in
 * that account earlier were not about this guest, so they must not erase it.
 */
export function adoptGuestState(guest: PersistedState, remote: PersistedState): PersistedState {
  const rename = new Map<string, string>();
  const profiles = guest.profiles.map((p) => {
    if (isUntouchedStarter(p)) return p;
    if (remote.deletedProfiles?.[p.id]) {
      const id = `${p.id}-${Date.now().toString(36)}`;
      rename.set(p.id, id);
      return { ...p, id };
    }
    const match = remote.profiles.find((r) => r.id === p.id);
    return match?.resetAt && (p.resetAt ?? '') < match.resetAt
      ? { ...p, resetAt: match.resetAt }
      : p;
  });
  return {
    ...guest,
    profiles,
    activeProfileId: rename.get(guest.activeProfileId) ?? guest.activeProfileId,
  };
}

export function mergePersistedStates(
  localInput: PersistedState,
  remoteInput: PersistedState
): PersistedState {
  const deletedProfiles = mergeDeletedProfiles(
    localInput.deletedProfiles,
    remoteInput.deletedProfiles
  );
  let local = withoutDeleted(localInput, deletedProfiles);
  let remote = withoutDeleted(remoteInput, deletedProfiles);

  if (local.profiles.length === 0 && remote.profiles.length === 0) {
    // Two devices deleted each other's last profile: bring back the one deleted last
    const newestId = [...localInput.profiles, ...remoteInput.profiles]
      .map((p) => p.id)
      .sort((a, b) => (deletedProfiles[a] > deletedProfiles[b] ? -1 : 1))[0];
    delete deletedProfiles[newestId];
    local = withoutDeleted(localInput, deletedProfiles);
    remote = withoutDeleted(remoteInput, deletedProfiles);
  }

  const localOnlyUntouchedStarter =
    local.profiles.length === 0 ||
    (local.profiles.length === 1 &&
      local.profiles[0].id === 'profile-main' &&
      isUntouchedStarter(local.profiles[0]));

  const remoteHasProfileMain = remote.profiles.some((p) => p.id === 'profile-main');

  let mergedProfiles: Profile[];
  let activeProfileId: string;

  if (localOnlyUntouchedStarter && !remoteHasProfileMain && remote.profiles.length > 0) {
    // Adopt remote profiles cleanly without creating a duplicate empty starter profile
    mergedProfiles = remote.profiles.map((p) => ({ ...p }));
    activeProfileId = remote.profiles.some((p) => p.id === remote.activeProfileId)
      ? remote.activeProfileId
      : remote.profiles[0].id;
  } else {
    const remoteById = new Map(remote.profiles.map((p) => [p.id, p]));
    const localIds = new Set(local.profiles.map((p) => p.id));

    mergedProfiles = local.profiles.map((localProf) => {
      const match = remoteById.get(localProf.id);
      return match ? mergeProfiles(localProf, match) : localProf;
    });

    for (const remoteProf of remote.profiles) {
      if (!localIds.has(remoteProf.id)) {
        mergedProfiles.push({ ...remoteProf });
      }
    }

    if (localOnlyUntouchedStarter && remote.profiles.some((p) => p.id === remote.activeProfileId)) {
      activeProfileId = remote.activeProfileId;
    } else if (mergedProfiles.some((p) => p.id === local.activeProfileId)) {
      activeProfileId = local.activeProfileId;
    } else {
      activeProfileId = mergedProfiles[0]?.id ?? 'profile-main';
    }
  }

  return {
    version: 1,
    activeProfileId,
    profiles: mergedProfiles,
    settings: {
      ...local.settings,
      onboardingCompleted:
        local.settings.onboardingCompleted || Boolean(remote.settings?.onboardingCompleted),
    },
    ...(Object.keys(deletedProfiles).length > 0 ? { deletedProfiles } : {}),
  };
}

/** One row in the cloud. `version` changes on every write and guards against overwrites. */
export interface CloudRow {
  state: PersistedState | null;
  version: string;
}

export interface CloudStore {
  read(userId: string): Promise<CloudRow | null>;
  /**
   * Saves only if the row still has `expectedVersion` (null = no row yet).
   * Returns the new version, or 'conflict' when another device saved first.
   */
  write(
    userId: string,
    state: PersistedState,
    expectedVersion: string | null
  ): Promise<string | 'conflict'>;
}

const MAX_SYNC_ATTEMPTS = 4;

export interface SyncResult {
  state: PersistedState;
  version: string;
  /** Cloud data was mixed in, so the local state has to be updated */
  merged: boolean;
}

/**
 * Saves the local state without losing what other devices saved.
 * With a known version it writes straight away; if another device was faster,
 * it reads the fresh copy, merges and tries again.
 */
export async function syncState(
  store: CloudStore,
  userId: string,
  local: PersistedState,
  options: { knownVersion?: string | null; isGuestState?: boolean } = {}
): Promise<SyncResult> {
  let state = local;
  let version = options.knownVersion ?? null;
  let merged = false;
  let needsRead = !options.knownVersion;

  for (let attempt = 0; attempt < MAX_SYNC_ATTEMPTS; attempt += 1) {
    if (needsRead) {
      const row = await store.read(userId);
      version = row?.version ?? null;
      if (row?.state) {
        const base = options.isGuestState ? adoptGuestState(local, row.state) : local;
        state = mergePersistedStates(base, row.state);
        merged = true;
      }
    }

    const result = await store.write(userId, state, version);
    if (result !== 'conflict') return { state, version: result, merged };
    needsRead = true;
  }

  throw new Error('Прогресс сейчас сохраняется с другого устройства. Попробуй ещё раз чуть позже.');
}

function isValidState(candidate: PersistedState | null): candidate is PersistedState {
  return (
    candidate !== null &&
    candidate.version === 1 &&
    Array.isArray(candidate.profiles) &&
    candidate.profiles.length > 0
  );
}

const TABLE = 'keylift_user_state';
const UNIQUE_VIOLATION = '23505';

export const supabaseStore: CloudStore = {
  async read(userId) {
    if (!isCloudConfigured || !supabase) return null;
    const { data, error } = await supabase
      .from(TABLE)
      .select('state, updated_at')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!data) return null;

    const candidate = (data.state ?? null) as PersistedState | null;
    return {
      state: isValidState(candidate) ? candidate : null,
      version: data.updated_at as string,
    };
  },

  async write(userId, state, expectedVersion) {
    if (!isCloudConfigured || !supabase) throw new Error('Облако Supabase не настроено.');
    const row = { state, schema_version: 1, updated_at: new Date().toISOString() };

    if (expectedVersion === null) {
      const { data, error } = await supabase
        .from(TABLE)
        .insert({ user_id: userId, ...row })
        .select('updated_at')
        .single();
      if (error?.code === UNIQUE_VIOLATION) return 'conflict';
      if (error) throw new Error(error.message);
      return data.updated_at as string;
    }

    const { data, error } = await supabase
      .from(TABLE)
      .update(row)
      .eq('user_id', userId)
      .eq('updated_at', expectedVersion)
      .select('updated_at');
    if (error) throw new Error(error.message);
    return data.length > 0 ? (data[0].updated_at as string) : 'conflict';
  },
};
