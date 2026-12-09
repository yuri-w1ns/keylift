import type { User } from '@supabase/supabase-js';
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

export function resetProfileProgress(profile: Profile): Profile {
  return {
    id: profile.id,
    name: profile.name,
    language: profile.language,
    level: 'zero',
    accentColor: profile.accentColor,
    dailyGoalMinutes: profile.dailyGoalMinutes,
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

export function mergeProfiles(local: Profile, remote: Profile): Profile {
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

  // 3. Idempotent dailyActivity merge (Math.max per day prevents double counting)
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
      dailyActivity[date] = {
        date,
        chars: Math.max(l.chars, r.chars),
        errors: Math.max(l.errors, r.errors),
        durationMs: Math.max(l.durationMs, r.durationMs),
        sessions: Math.max(l.sessions, r.sessions),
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
  };
}

export function mergePersistedStates(
  local: PersistedState,
  remote: PersistedState
): PersistedState {
  const localOnlyUntouchedStarter =
    local.profiles.length === 1 &&
    local.profiles[0].id === 'profile-main' &&
    isUntouchedStarter(local.profiles[0]);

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
  };
}

export async function fetchCloudState(userId: string): Promise<PersistedState | null> {
  if (!isCloudConfigured || !supabase) return null;

  const { data, error } = await supabase
    .from('keylift_user_state')
    .select('state')
    .eq('user_id', userId)
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  const candidate = (data?.state ?? null) as PersistedState | null;
  if (
    !candidate ||
    candidate.version !== 1 ||
    !Array.isArray(candidate.profiles) ||
    candidate.profiles.length === 0
  ) {
    return null;
  }

  return candidate;
}

export async function pushCloudState(
  userId: string,
  state: PersistedState
): Promise<{ ok: boolean; error?: string }> {
  if (!isCloudConfigured || !supabase) {
    return { ok: false, error: 'Облако Supabase не настроено.' };
  }

  const { error } = await supabase
    .from('keylift_user_state')
    .upsert(
      {
        user_id: userId,
        state,
        schema_version: 1,
      },
      { onConflict: 'user_id' }
    );

  if (error) {
    return { ok: false, error: error.message };
  }
  return { ok: true };
}
