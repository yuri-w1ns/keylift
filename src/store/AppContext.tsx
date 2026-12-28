import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { getAllLessons, getLearnedLetters, getNextCourseLesson } from '../data/course';
import { CODE_PRACTICE_SNIPPETS, FREE_SPRINT_TEXTS_EN } from '../data/curriculumEn';
import { FREE_SPRINT_TEXTS_RU } from '../data/curriculumRu';
import { generateDemoHistory } from '../data/demoHistory';
import { ALL_PHRASES } from '../data/phrases';
import { buildAdaptiveDrill } from '../engine/adaptiveDrill';
import {
  addDailyStep,
  type DailySession,
  dailyStepOf,
  NEW_DAILY_SESSION,
  nextDailyStep,
} from '../engine/dailySession';
import { buildPhraseSteps, reviewPhrase } from '../engine/phrases';
import { playKeyClick } from '../engine/soundEngine';
import {
  getRankedWeakBigrams,
  getRankedWeakKeys,
  isCourseStep,
  mergeBigramMetrics,
  mergeKeyMetrics,
  MIN_PASS_ACCURACY,
} from '../engine/typingMetrics';
import { formatLocalDate } from '../lib/localDate';
import { isCloudConfigured, supabase } from '../lib/supabaseClient';
import type {
  AppSettings,
  AppView,
  BigramAggregate,
  DailyActivity,
  DiagnosticReport,
  EnglishChoice,
  ErrorMode,
  GuideLevel,
  KeyAggregate,
  Language,
  Lesson,
  PersistedState,
  Profile,
  SessionAnalysis,
  SessionLog,
  SkillLevel,
  SoundProfile,
} from '../types';
import {
  type CloudSyncStatus,
  type CloudUser,
  extractCloudUser,
  adoptGuestState,
  mergePersistedStates,
  resetProfileProgress,
  supabaseStore,
  syncState,
} from './cloudSync';
import { dropStash, loadOwner, readStash, saveOwner, stashState } from './localAccount';
import { storageAdapter } from './storageAdapter';

/** Lesson to open for a profile: where the course was left, or the last one if it is finished. */
function getResumeLesson(profile: Profile): Lesson {
  const all = getAllLessons(profile.language);
  return getNextCourseLesson(profile, profile.language) ?? all[all.length - 1];
}

function makeStarterProfile(params: {
  id: string;
  name: string;
  language?: Language;
  level?: SkillLevel;
  accentColor?: string;
  dailyGoalMinutes?: number;
}): Profile {
  const lang = params.language ?? 'ru';
  const lvl = params.level ?? 'zero';
  return {
    id: params.id,
    name: params.name,
    language: lang,
    level: lvl,
    accentColor: params.accentColor ?? '#4285F4',
    dailyGoalMinutes: params.dailyGoalMinutes ?? 15,
    createdAt: new Date().toISOString(),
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
    levelByLang: { ru: lvl, en: 'beginner' },
    diagnosticByLang: {},
    sessionLogs: [],
    dailyActivity: {},
  };
}

function normalizeProfile(p: Profile): Profile {
  const keyMetricsByLang: Record<Language, Record<string, KeyAggregate>> = {
    ru: { ...(p.keyMetricsByLang?.ru ?? {}) },
    en: { ...(p.keyMetricsByLang?.en ?? {}) },
  };
  if (Object.keys(keyMetricsByLang[p.language]).length === 0 && Object.keys(p.keyMetrics ?? {}).length > 0) {
    keyMetricsByLang[p.language] = { ...p.keyMetrics };
  }

  const bigramMetricsByLang: Record<Language, Record<string, BigramAggregate>> = {
    ru: { ...(p.bigramMetricsByLang?.ru ?? {}) },
    en: { ...(p.bigramMetricsByLang?.en ?? {}) },
  };
  if (Object.keys(bigramMetricsByLang[p.language]).length === 0 && Object.keys(p.bigramMetrics ?? {}).length > 0) {
    bigramMetricsByLang[p.language] = { ...p.bigramMetrics };
  }

  const levelByLang: Record<Language, SkillLevel> = {
    ru: p.levelByLang?.ru ?? (p.language === 'ru' ? p.level : 'zero'),
    en: p.levelByLang?.en ?? (p.language === 'en' ? p.level : 'beginner'),
  };

  const diagnosticByLang: Partial<Record<Language, DiagnosticReport>> = {
    ...(p.diagnosticByLang ?? {}),
  };
  if (p.lastDiagnostic && !diagnosticByLang[p.lastDiagnostic.language]) {
    diagnosticByLang[p.lastDiagnostic.language] = p.lastDiagnostic;
  }

  return {
    ...p,
    keyMetrics: keyMetricsByLang[p.language],
    bigramMetrics: bigramMetricsByLang[p.language],
    level: levelByLang[p.language],
    lastDiagnostic: diagnosticByLang[p.language],
    keyMetricsByLang,
    bigramMetricsByLang,
    levelByLang,
    diagnosticByLang,
  };
}

function isEnglishEnabled(profile: Profile): boolean {
  return profile.englishChoice?.enabled ?? true;
}

function makeEnglishChoice(enabled: boolean): EnglishChoice {
  return { enabled, updatedAt: new Date().toISOString() };
}

function normalizeState(state: PersistedState): PersistedState {
  return { ...state, profiles: state.profiles.map(normalizeProfile) };
}

function mergeDailyActivities(
  a: Record<string, DailyActivity>,
  b: Record<string, DailyActivity>
): Record<string, DailyActivity> {
  const out: Record<string, DailyActivity> = { ...a };
  for (const [date, item] of Object.entries(b)) {
    const prev = out[date];
    out[date] = prev
      ? {
          date,
          chars: prev.chars + item.chars,
          errors: prev.errors + item.errors,
          durationMs: prev.durationMs + item.durationMs,
          sessions: prev.sessions + item.sessions,
          bestWpm: Math.max(prev.bestWpm, item.bestWpm),
        }
      : { ...item };
  }
  return out;
}

function createInitialPersistedState(): PersistedState {
  const mainProfile = makeStarterProfile({
    id: 'profile-main',
    name: 'Мой профиль',
    language: 'ru',
    level: 'zero',
    accentColor: '#4285F4',
    dailyGoalMinutes: 15,
  });

  return {
    version: 1,
    activeProfileId: mainProfile.id,
    profiles: [mainProfile],
    settings: {
      guideLevel: 'full',
      soundEnabled: true,
      soundProfile: 'thock',
      errorMode: 'stop',
      emulateLayout: false,
      onboardingCompleted: false,
      theme: 'light',
      speedUnit: 'wpm',
    },
  };
}

function loadNormalizedState(): PersistedState {
  const fallback = createInitialPersistedState();
  const loaded = storageAdapter.loadState();
  if (!loaded) return fallback;

  let profiles = loaded.profiles.map(normalizeProfile);
  let activeProfileId = loaded.activeProfileId;

  // Migrate legacy 2-starter-profile layout ('profile-ru-default' + 'profile-en-default')
  // into a single unified personal profile so streaks & activity calendar never split
  const legacyRu = profiles.find((p) => p.id === 'profile-ru-default');
  const legacyEn = profiles.find((p) => p.id === 'profile-en-default');
  if (legacyRu && legacyEn && profiles.length === 2) {
    const activeLang: Language = activeProfileId === legacyEn.id ? 'en' : 'ru';
    const mergedLogs = [...legacyRu.sessionLogs, ...legacyEn.sessionLogs]
      .sort((x, y) => new Date(y.timestamp).getTime() - new Date(x.timestamp).getTime())
      .slice(0, 500);
    const totalChars = legacyRu.totalChars + legacyEn.totalChars;
    const totalErrors = legacyRu.totalErrors + legacyEn.totalErrors;
    const totalTimeMs = legacyRu.totalTimeMs + legacyEn.totalTimeMs;
    const bestWpm = Math.max(legacyRu.bestWpm, legacyEn.bestWpm);
    const avgWpm =
      mergedLogs.length > 0
        ? Math.round(mergedLogs.reduce((s, l) => s + l.wpm, 0) / mergedLogs.length)
        : 0;

    const unified = normalizeProfile({
      ...legacyRu,
      id: 'profile-main',
      name: 'Мой профиль',
      language: activeLang,
      level: activeLang === 'ru' ? legacyRu.level : legacyEn.level,
      totalTimeMs,
      totalChars,
      totalErrors,
      bestWpm,
      avgWpm,
      completedLessonIds: Array.from(
        new Set([...legacyRu.completedLessonIds, ...legacyEn.completedLessonIds])
      ),
      lessonBestWpm: { ...legacyRu.lessonBestWpm, ...legacyEn.lessonBestWpm },
      keyMetricsByLang: {
        ru: legacyRu.keyMetricsByLang?.ru ?? legacyRu.keyMetrics,
        en: legacyEn.keyMetricsByLang?.en ?? legacyEn.keyMetrics,
      },
      bigramMetricsByLang: {
        ru: legacyRu.bigramMetricsByLang?.ru ?? legacyRu.bigramMetrics,
        en: legacyEn.bigramMetricsByLang?.en ?? legacyEn.bigramMetrics,
      },
      levelByLang: {
        ru: legacyRu.level,
        en: legacyEn.level,
      },
      diagnosticByLang: {
        ...(legacyRu.lastDiagnostic ? { ru: legacyRu.lastDiagnostic } : {}),
        ...(legacyEn.lastDiagnostic ? { en: legacyEn.lastDiagnostic } : {}),
      },
      sessionLogs: mergedLogs,
      dailyActivity: mergeDailyActivities(legacyRu.dailyActivity, legacyEn.dailyActivity),
    });

    profiles = [unified];
    activeProfileId = unified.id;
  }

  const migratedSoundProfile: SoundProfile =
    loaded.settings?.soundProfile ??
    (loaded.settings?.soundEnabled === false ? 'off' : 'thock');

  return {
    ...loaded,
    activeProfileId,
    profiles,
    settings: {
      ...fallback.settings,
      ...loaded.settings,
      soundProfile: migratedSoundProfile,
      soundEnabled: migratedSoundProfile !== 'off',
      errorMode: loaded.settings?.errorMode ?? 'stop',
      theme: loaded.settings?.theme ?? 'light',
      speedUnit: loaded.settings?.speedUnit ?? 'wpm',
    },
  };
}

export interface CreateProfileInput {
  name: string;
  language: Language;
  level: SkillLevel;
  accentColor: string;
  dailyGoalMinutes: number;
  englishEnabled: boolean;
}

interface AppContextValue {
  daily: DailySession | null;
  startDaily: () => void;
  continueDaily: () => void;
  stopDaily: () => void;
  englishEnabled: boolean;
  profiles: Profile[];
  activeProfile: Profile;
  settings: AppSettings;
  activeView: AppView;
  activeLesson: Lesson;
  showBootLoader: boolean;
  showOnboarding: boolean;
  isZenMode: boolean;
  streakDays: number;
  todayMinutes: number;
  setActiveView: (view: AppView) => void;
  setIsZenMode: (zen: boolean) => void;
  finishBootLoader: () => void;
  replayBootLoader: () => void;
  openOnboarding: () => void;
  dismissOnboarding: () => void;
  completeOnboardingWithLevel: (lang: Language, level: SkillLevel) => void;
  startLesson: (lesson: Lesson) => void;
  startAdaptivePractice: () => void;
  startQuickWarmup: () => void;
  startCodePractice: () => void;
  startFreeSprint: () => void;
  goToNextLesson: () => void;
  switchLanguage: (lang: Language) => void;
  switchProfile: (profileId: string) => void;
  setEnglishEnabled: (enabled: boolean) => void;
  createProfile: (input: CreateProfileInput) => Profile;
  updateProfile: (profileId: string, patch: Partial<CreateProfileInput>) => void;
  deleteProfile: (profileId: string) => void;
  setGuideLevel: (level: GuideLevel) => void;
  cycleGuideLevel: () => GuideLevel;
  setSoundProfile: (profile: SoundProfile) => void;
  toggleSound: () => void;
  setErrorMode: (mode: ErrorMode) => void;
  toggleErrorMode: () => void;
  toggleEmulateLayout: () => void;
  toggleTheme: () => void;
  toggleSpeedUnit: () => void;
  recordSession: (lesson: Lesson, analysis: SessionAnalysis) => void;
  recordPhrase: (phraseId: string, passed: boolean) => void;
  recordDiagnostic: (report: DiagnosticReport) => void;
  loadDemoHistoryForActiveProfile: () => void;
  clearActiveProfileHistory: () => Promise<{ ok: boolean; error?: string }>;
  exportActiveProfileJson: () => string;
  importProfileJson: (raw: string) => { ok: boolean; error?: string };
  cloudConfigured: boolean;
  cloudUser: CloudUser | null;
  cloudSyncStatus: CloudSyncStatus;
  lastSyncedAt: string | null;
  cloudSyncError: string | null;
  sendEmailOtp: (email: string) => Promise<{ ok: boolean; error?: string }>;
  verifyEmailOtp: (email: string, token: string) => Promise<{ ok: boolean; error?: string }>;
  signInWithOAuth: (provider: 'google' | 'github') => Promise<{ ok: boolean; error?: string }>;
  signInWithGoogleIdToken: (
    idToken: string,
    nonce: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOutCloud: () => Promise<void>;
  syncCloudNow: () => Promise<void>;
}


const APP_BASE = '/app';
const VIEW_PATHS: Record<AppView, string> = {
  train: APP_BASE,
  levels: `${APP_BASE}/levels`,
  english: `${APP_BASE}/english`,
  diagnostic: `${APP_BASE}/diagnostic`,
  profile: `${APP_BASE}/profile`,
};

function pathForView(view: AppView): string {
  return VIEW_PATHS[view];
}

function viewFromPath(): AppView {
  if (typeof window === 'undefined') return 'train';
  const path = window.location.pathname.replace(/\/+$/, '');
  const match = (Object.keys(VIEW_PATHS) as AppView[]).find((v) => VIEW_PATHS[v] === path);
  return match ?? 'train';
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadNormalizedState());

  const activeProfile = useMemo(() => {
    return (
      persisted.profiles.find((p) => p.id === persisted.activeProfileId) ?? persisted.profiles[0]
    );
  }, [persisted.profiles, persisted.activeProfileId]);

  const [activeView, setActiveViewState] = useState<AppView>(() => viewFromPath());
  const [showBootLoader, setShowBootLoader] = useState<boolean>(true);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !persisted.settings.onboardingCompleted
  );
  const [daily, setDaily] = useState<DailySession | null>(null);
  const dailyStepStartedAtRef = useRef(0);
  const [isZenMode, setIsZenMode] = useState<boolean>(false);
  const [activeLesson, setActiveLesson] = useState<Lesson>(() =>
    getResumeLesson(activeProfile)
  );

  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>(() =>
    isCloudConfigured ? 'local' : 'unconfigured'
  );
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const persistedRef = useRef<PersistedState>(persisted);
  const hydratedUserIdRef = useRef<string | null>(null);
  const hydratingUserIdRef = useRef<string | null>(null);
  const skipNextPushRef = useRef<boolean>(false);
  const currentUserIdRef = useRef<string | null>(null);
  const cloudVersionRef = useRef<string | null>(null);
  const syncQueueRef = useRef<Promise<unknown>>(Promise.resolve());
  // Does the progress in this tab belong to an account (and not to a guest)?
  const ownedRef = useRef<boolean>(loadOwner() !== null);
  const isTypingRef = useRef<boolean>(false);
  const activeLessonIdRef = useRef<string>(activeLesson.id);
  const autoLessonIdRef = useRef<string>(activeLesson.id);

  useEffect(() => {
    persistedRef.current = persisted;
    storageAdapter.saveState(persisted);
  }, [persisted]);

  useEffect(() => {
    isTypingRef.current = isZenMode;
    activeLessonIdRef.current = activeLesson.id;
  }, [isZenMode, activeLesson.id]);

  const replaceState = useCallback((next: PersistedState) => {
    persistedRef.current = next;
    setPersisted(next);
  }, []);

  const openResumeLesson = useCallback((state: PersistedState) => {
    const active =
      state.profiles.find((p) => p.id === state.activeProfileId) ?? state.profiles[0];
    if (!active) return;
    const lesson = getResumeLesson(active);
    autoLessonIdRef.current = lesson.id;
    setActiveLesson(lesson);
  }, []);

  /** Empties the device after sign-out, so the next person starts clean. Settings stay. */
  const resetToGuest = useCallback(() => {
    ownedRef.current = false;
    const next = { ...createInitialPersistedState(), settings: persistedRef.current.settings };
    replaceState(next);
    openResumeLesson(next);
  }, [openResumeLesson, replaceState]);

  /** Saves to the cloud one request at a time, mixing in what other devices saved. */
  const runSync = useCallback(
    (userId: string, isGuestState = false): Promise<{ ok: boolean; error?: string }> => {
      const job = syncQueueRef.current.then(async () => {
        if (currentUserIdRef.current !== userId) return { ok: false };
        setCloudSyncStatus('syncing');
        setCloudSyncError(null);
        try {
          const sent = persistedRef.current;
          const result = await syncState(supabaseStore, userId, sent, {
            knownVersion: cloudVersionRef.current,
            isGuestState,
          });
          if (currentUserIdRef.current !== userId) return { ok: false };

          cloudVersionRef.current = result.version;
          hydratedUserIdRef.current = userId;
          if (result.merged) {
            const normalized = normalizeState(result.state);
            const unchanged = persistedRef.current === sent;
            skipNextPushRef.current = unchanged;
            replaceState(
              unchanged
                ? normalized
                : normalizeState(mergePersistedStates(persistedRef.current, normalized))
            );
          }
          setCloudSyncStatus('synced');
          setLastSyncedAt(new Date().toISOString());
          return { ok: true };
        } catch (err) {
          const error =
            err instanceof Error ? err.message : 'Не удалось сохранить прогресс в облако.';
          if (currentUserIdRef.current === userId) {
            setCloudSyncStatus('error');
            setCloudSyncError(error);
          }
          return { ok: false, error };
        }
      });
      syncQueueRef.current = job;
      return job;
    },
    [replaceState]
  );

  const hydrateAndMergeCloud = useCallback(
    async (user: CloudUser): Promise<{ ok: boolean; error?: string }> => {
      if (hydratingUserIdRef.current === user.id) return { ok: false };
      hydratingUserIdRef.current = user.id;
      currentUserIdRef.current = user.id;
      cloudVersionRef.current = null;

      const owner = loadOwner();
      const stash = readStash(user.id);
      let local = persistedRef.current;
      let isGuestState = owner === null;

      if (owner !== null && owner !== user.id) {
        // This device holds another account's progress: put it aside, never merge it
        stashState(owner, local);
        local = { ...createInitialPersistedState(), settings: local.settings };
      }
      if (stash) {
        const base = isGuestState ? adoptGuestState(local, stash) : local;
        local = normalizeState(mergePersistedStates(base, stash));
        isGuestState = false;
      }
      if (local !== persistedRef.current) {
        replaceState(local);
        openResumeLesson(local);
      }
      if (!isGuestState) {
        saveOwner(user.id);
        ownedRef.current = true;
      }

      const result = await runSync(user.id, isGuestState);
      if (hydratingUserIdRef.current === user.id) hydratingUserIdRef.current = null;
      if (currentUserIdRef.current !== user.id) return result;

      if (result.ok) {
        saveOwner(user.id);
        ownedRef.current = true;
        dropStash(user.id);
        if (persistedRef.current.settings.onboardingCompleted) setShowOnboarding(false);
        // Do not pull the lesson away from someone who picked it or is already typing
        if (!isTypingRef.current && activeLessonIdRef.current === autoLessonIdRef.current) {
          openResumeLesson(persistedRef.current);
        }
      }
      return result;
    },
    [openResumeLesson, replaceState, runSync]
  );

  useEffect(() => {
    if (!supabase) return;
    let active = true;

    void supabase.auth.getSession().then(({ data, error }) => {
      if (!active) return;
      if (error) {
        setCloudSyncStatus('error');
        setCloudSyncError(error.message);
        return;
      }
      const user = data.session?.user;
      if (user) {
        const mapped = extractCloudUser(user);
        setCloudUser(mapped);
        void hydrateAndMergeCloud(mapped);
      } else {
        setCloudUser(null);
        hydratedUserIdRef.current = null;
        setCloudSyncStatus('local');
      }
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (session?.user) {
        const mapped = extractCloudUser(session.user);
        setCloudUser(mapped);
        if (hydratedUserIdRef.current !== mapped.id) {
          void hydrateAndMergeCloud(mapped);
        }
      } else {
        setCloudUser(null);
        currentUserIdRef.current = null;
        hydratedUserIdRef.current = null;
        hydratingUserIdRef.current = null;
        cloudVersionRef.current = null;
        setCloudSyncStatus('local');
        setLastSyncedAt(null);
        setCloudSyncError(null);
        // "Sign out" was pressed here or in another tab. An expired session keeps its owner,
        // so its progress stays on screen until the same person signs in again.
        if (event === 'SIGNED_OUT' && ownedRef.current && loadOwner() === null) {
          resetToGuest();
        }
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrateAndMergeCloud, resetToGuest]);

  // Debounced auto-push to Supabase when signed in & already hydrated
  useEffect(() => {
    if (!supabase || !cloudUser || hydratedUserIdRef.current !== cloudUser.id) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    const timerId = window.setTimeout(() => {
      void runSync(cloudUser.id);
    }, 1400);

    return () => window.clearTimeout(timerId);
  }, [persisted, cloudUser, runSync]);

  const sendEmailOtp = useCallback(async (email: string): Promise<{ ok: boolean; error?: string }> => {
    if (!supabase) {
      return { ok: false, error: 'Облако Supabase ещё не подключено.' };
    }
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Введите корректный email.' };
    }
    const emailRedirectTo =
      typeof window !== 'undefined' ? window.location.origin : undefined;

    const { error } = await supabase.auth.signInWithOtp({
      email: cleanEmail,
      options: {
        shouldCreateUser: true,
        emailRedirectTo,
      },
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    return { ok: true };
  }, []);

  const verifyEmailOtp = useCallback(
    async (email: string, token: string): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase) {
        return { ok: false, error: 'Облако Supabase ещё не подключено.' };
      }
      const cleanEmail = email.trim().toLowerCase();
      const cleanToken = token.trim();
      if (!cleanToken) {
        return { ok: false, error: 'Введите код из письма.' };
      }

      const { error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type: 'email',
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    },
    []
  );

  const signInWithOAuth = useCallback(
    async (provider: 'google' | 'github'): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase) {
        return { ok: false, error: 'Облако Supabase ещё не подключено.' };
      }
      const redirectTo =
        typeof window !== 'undefined' ? window.location.origin : undefined;
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo },
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    },
    []
  );

  const signInWithGoogleIdToken = useCallback(
    async (idToken: string, nonce: string): Promise<{ ok: boolean; error?: string }> => {
      if (!supabase) {
        return { ok: false, error: 'Облако Supabase ещё не подключено.' };
      }
      const { error } = await supabase.auth.signInWithIdToken({
        provider: 'google',
        token: idToken,
        nonce,
      });
      if (error) {
        return { ok: false, error: error.message };
      }
      return { ok: true };
    },
    []
  );

  const signOutCloud = useCallback(async () => {
    if (!supabase || !cloudUser) return;
    const userId = cloudUser.id;
    const owned = ownedRef.current;

    if (owned) {
      const saved = hydratedUserIdRef.current === userId && (await runSync(userId)).ok;
      if (!saved && !stashState(userId, persistedRef.current)) {
        setCloudSyncStatus('error');
        setCloudSyncError('Не получилось сохранить прогресс. Проверь интернет и выйди ещё раз.');
        return;
      }
      saveOwner(null);
    }

    const { error } = await supabase.auth.signOut({ scope: 'local' });
    if (error) {
      if (owned) saveOwner(userId);
      setCloudSyncStatus('error');
      setCloudSyncError(error.message);
      return;
    }
    // The rest happens in onAuthStateChange, the same way for every open tab
  }, [cloudUser, runSync]);

  const syncCloudNow = useCallback(async () => {
    if (!supabase || !cloudUser) return;
    if (hydratedUserIdRef.current !== cloudUser.id) {
      await hydrateAndMergeCloud(cloudUser);
      return;
    }
    cloudVersionRef.current = null; // forces a fresh read
    await runSync(cloudUser.id);
  }, [cloudUser, hydrateAndMergeCloud, runSync]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = persisted.settings.theme;
    }
  }, [persisted.settings.theme]);

  const setActiveView = useCallback((view: AppView) => {
    setIsZenMode(false);
    setActiveViewState(view);
  }, []);

  // Keep the address bar in sync with the active tab: /app, /app/levels, /app/diagnostic, /app/profile
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const target = pathForView(activeView);
    if (window.location.pathname.replace(/\/+$/, '') !== target) {
      window.history.pushState({ view: activeView }, '', target + window.location.search);
    }
  }, [activeView]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onPop = () => {
      setIsZenMode(false);
      setActiveViewState(viewFromPath());
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  const finishBootLoader = useCallback(() => {
    setShowBootLoader(false);
  }, []);

  const replayBootLoader = useCallback(() => {
    setIsZenMode(false);
    setShowBootLoader(true);
  }, []);

  const openOnboarding = useCallback(() => {
    setIsZenMode(false);
    setShowOnboarding(true);
  }, []);

  const dismissOnboarding = useCallback(() => {
    setShowOnboarding(false);
    setPersisted((prev) => ({
      ...prev,
      settings: { ...prev.settings, onboardingCompleted: true },
    }));
  }, []);

  const setEnglishEnabled = useCallback((enabled: boolean) => {
    setPersisted((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId ? { ...p, englishChoice: makeEnglishChoice(enabled) } : p
      ),
    }));
  }, []);

  const switchLanguage = useCallback((lang: Language) => {
    setIsZenMode(false);
    setPersisted((prev) => {
      const updated = prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const norm = normalizeProfile(p);
        const nextLevel = norm.levelByLang?.[lang] ?? norm.level;
        const nextKeys = norm.keyMetricsByLang?.[lang] ?? {};
        const nextBigrams = norm.bigramMetricsByLang?.[lang] ?? {};
        const nextDiag = norm.diagnosticByLang?.[lang];
        const next = {
          ...norm,
          language: lang,
          level: nextLevel,
          keyMetrics: nextKeys,
          bigramMetrics: nextBigrams,
          lastDiagnostic: nextDiag,
        };
        setActiveLesson(getResumeLesson(next));
        return next;
      });
      return { ...prev, profiles: updated };
    });
  }, []);

  const switchProfile = useCallback((profileId: string) => {
    setIsZenMode(false);
    setDaily(null);
    setPersisted((prev) => {
      const target = prev.profiles.find((p) => p.id === profileId);
      if (!target) return prev;
      setActiveLesson(getResumeLesson(target));
      return {
        ...prev,
        activeProfileId: target.id,
      };
    });
  }, []);

  const completeOnboardingWithLevel = useCallback((lang: Language, level: SkillLevel) => {
    setIsZenMode(false);
    setPersisted((prev) => {
      const updatedProfiles = prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const norm = normalizeProfile(p);
        return {
          ...norm,
          language: lang,
          level,
          levelByLang: {
            ...(norm.levelByLang ?? { ru: 'zero', en: 'beginner' }),
            [lang]: level,
          },
          keyMetrics: norm.keyMetricsByLang?.[lang] ?? {},
          bigramMetrics: norm.bigramMetricsByLang?.[lang] ?? {},
          lastDiagnostic: norm.diagnosticByLang?.[lang],
        };
      });
      return {
        ...prev,
        profiles: updatedProfiles,
        settings: {
          ...prev.settings,
          onboardingCompleted: true,
          guideLevel: level === 'advanced' ? 'zones' : 'full',
        },
      };
    });
    setActiveLesson(
      getResumeLesson({
        ...activeProfile,
        language: lang,
        level,
        levelByLang: { ...(activeProfile.levelByLang ?? { ru: 'zero', en: 'beginner' }), [lang]: level },
      })
    );
    setActiveViewState('train');
    setShowOnboarding(false);
  }, [activeProfile]);

  const startLesson = useCallback((lesson: Lesson) => {
    setIsZenMode(false);
    setPersisted((prev) => {
      const active = prev.profiles.find((p) => p.id === prev.activeProfileId);
      if (!active || active.language === lesson.language) return prev;
      return {
        ...prev,
        profiles: prev.profiles.map((p) => {
          if (p.id !== prev.activeProfileId) return p;
          const norm = normalizeProfile(p);
          const lang = lesson.language;
          return {
            ...norm,
            language: lang,
            level: norm.levelByLang?.[lang] ?? norm.level,
            keyMetrics: norm.keyMetricsByLang?.[lang] ?? {},
            bigramMetrics: norm.bigramMetricsByLang?.[lang] ?? {},
            lastDiagnostic: norm.diagnosticByLang?.[lang],
          };
        }),
      };
    });
    setActiveLesson(lesson);
    setActiveViewState('train');
  }, []);

  const startAdaptivePractice = useCallback(() => {
    setIsZenMode(false);
    const lang = activeProfile.language;
    const keySource = activeProfile.keyMetricsByLang?.[lang] ?? activeProfile.keyMetrics;
    const bgSource = activeProfile.bigramMetricsByLang?.[lang] ?? activeProfile.bigramMetrics;

    let rankedBigrams = getRankedWeakBigrams(bgSource, 8);
    if (rankedBigrams.length < 2) {
      rankedBigrams = getRankedWeakBigrams(bgSource, 3);
    }

    let rankedKeys = getRankedWeakKeys(keySource, 8);
    if (rankedKeys.length < 2) {
      rankedKeys = getRankedWeakKeys(keySource, 3);
    }

    const drill = buildAdaptiveDrill(
      lang,
      rankedKeys.map((k) => k.key),
      rankedBigrams.map((b) => b.bigram),
      { allowed: getLearnedLetters(activeProfile, lang) }
    );
    setActiveLesson(drill);
    setActiveViewState('train');
  }, [activeProfile]);

  const startQuickWarmup = useCallback(() => {
    setIsZenMode(false);
    const lang = activeProfile.language;
    const keySource = activeProfile.keyMetricsByLang?.[lang] ?? activeProfile.keyMetrics;
    const bgSource = activeProfile.bigramMetricsByLang?.[lang] ?? activeProfile.bigramMetrics;

    let rankedBigrams = getRankedWeakBigrams(bgSource, 8);
    if (rankedBigrams.length < 2) {
      rankedBigrams = getRankedWeakBigrams(bgSource, 3);
    }

    let rankedKeys = getRankedWeakKeys(keySource, 8);
    if (rankedKeys.length < 2) {
      rankedKeys = getRankedWeakKeys(keySource, 3);
    }

    const baseDrill = buildAdaptiveDrill(
      lang,
      rankedKeys.slice(0, 3).map((k) => k.key),
      rankedBigrams.slice(0, 3).map((b) => b.bigram),
      { allowed: getLearnedLetters(activeProfile, lang) }
    );
    const clipped = baseDrill.text.slice(0, 145).replace(/\s+\S*$/, '').trim();
    const warmupLesson: Lesson = {
      ...baseDrill,
      id: `${lang}-warmup-${Date.now()}`,
      moduleId: `${lang}-warmup`,
      title: 'Разминка (60 сек)',
      stepKind: 'warmup',
      stepLabel: 'Разминка',
      text: clipped.length >= 60 ? clipped : baseDrill.text,
    };
    setActiveLesson(warmupLesson);
    setActiveViewState('train');
  }, [activeProfile]);

  // Starts from a random snippet, so a reload does not bring back the same one
  const [firstSnippetIdx] = useState(() =>
    Math.floor(Math.random() * CODE_PRACTICE_SNIPPETS.length)
  );
  const codeSnippetIdxRef = useRef(firstSnippetIdx);

  const startCodePractice = useCallback(() => {
    setIsZenMode(false);
    const idx = codeSnippetIdxRef.current % CODE_PRACTICE_SNIPPETS.length;
    codeSnippetIdxRef.current += 1;
    const snippet = CODE_PRACTICE_SNIPPETS[idx];
    const codeLesson: Lesson = {
      id: `en-code-${Date.now()}`,
      moduleId: 'en-code',
      moduleIndex: 0,
      title: 'Символы кода',
      stepKind: 'code',
      stepLabel: 'Код',
      language: 'en',
      focusKeys: ['{', '}', '[', ']', '(', ')', '=', ';'],
      targetWpm: 40,
      text: snippet,
    };
    setActiveLesson(codeLesson);
    setActiveViewState('train');
  }, []);

  const lastSprintTextRef = useRef('');

  const startFreeSprint = useCallback(() => {
    setIsZenMode(false);
    const lang = activeProfile.language;
    const pool = lang === 'ru' ? FREE_SPRINT_TEXTS_RU : FREE_SPRINT_TEXTS_EN;
    // Never the same text twice in a row
    const fresh = pool.filter((t) => t !== lastSprintTextRef.current);
    const text = fresh[Math.floor(Math.random() * fresh.length)];
    lastSprintTextRef.current = text;
    const sprintLesson: Lesson = {
      id: `${lang}-sprint-${Date.now()}`,
      moduleId: `${lang}-sprint`,
      moduleIndex: 0,
      title: lang === 'ru' ? 'Свободная практика ритма' : 'Free rhythm practice',
      stepKind: 'sprint',
      stepLabel: 'Практика',
      language: lang,
      focusKeys: [],
      targetWpm: 45,
      text,
    };
    setActiveLesson(sprintLesson);
    setActiveViewState('train');
  }, [activeProfile.language]);

  const goToNextLesson = useCallback(() => {
    setIsZenMode(false);
    const all = getAllLessons(activeProfile.language);
    const idx = all.findIndex((l) => l.id === activeLesson.id);
    // After a course lesson: the one that follows it. After extra practice or the
    // last lesson: back to where the course was left. Course finished: free practice.
    const next =
      idx >= 0 && idx + 1 < all.length
        ? all[idx + 1]
        : getNextCourseLesson(activeProfile, activeProfile.language);
    if (next && next.id !== activeLesson.id) {
      setActiveLesson(next);
    } else {
      startFreeSprint();
    }
  }, [activeProfile, activeLesson.id, startFreeSprint]);

  const openDailyStep = useCallback(
    (session: DailySession) => {
      const lang = activeProfile.language;
      const keys = activeProfile.keyMetricsByLang?.[lang] ?? activeProfile.keyMetrics;
      const step = nextDailyStep(session, {
        weakSpots: getRankedWeakKeys(keys, 8).length >= 2,
        phrases:
          isEnglishEnabled(activeProfile) &&
          buildPhraseSteps(ALL_PHRASES, activeProfile.phraseProgress ?? {}, new Date()).length > 0,
      });
      dailyStepStartedAtRef.current = Date.now();
      setDaily({ ...session, current: step, finished: step === null });

      if (step === 'phrases') {
        setActiveView('english');
        return;
      }
      setActiveView('train');
      if (step === 'drill') {
        startAdaptivePractice();
        return;
      }
      const next = getNextCourseLesson(activeProfile, lang);
      if (next && next.id !== activeLesson.id) setActiveLesson(next);
      // The lesson on the screen is already finished, so it can't be opened again
      else if (session.done.length > 0) goToNextLesson();
    },
    [activeLesson.id, activeProfile, goToNextLesson, setActiveView, startAdaptivePractice]
  );

  const startDaily = useCallback(() => openDailyStep(NEW_DAILY_SESSION), [openDailyStep]);

  const continueDaily = useCallback(() => {
    if (daily) openDailyStep(daily);
  }, [daily, openDailyStep]);

  const stopDaily = useCallback(() => setDaily(null), []);

  const createProfile = useCallback((input: CreateProfileInput): Profile => {
    const starter = makeStarterProfile({
      id: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim() || 'Новый профиль',
      language: input.language,
      level: input.level,
      accentColor: input.accentColor,
      dailyGoalMinutes: input.dailyGoalMinutes,
    });
    const newProfile: Profile = {
      ...starter,
      englishChoice: makeEnglishChoice(input.englishEnabled),
    };

    setPersisted((prev) => ({
      ...prev,
      activeProfileId: newProfile.id,
      profiles: [...prev.profiles, newProfile],
    }));
    setActiveLesson(getResumeLesson(newProfile));
    return newProfile;
  }, []);

  const updateProfile = useCallback((profileId: string, patch: Partial<CreateProfileInput>) => {
    setPersisted((prev) => {
      const updated = prev.profiles.map((p) => {
        if (p.id !== profileId) return p;
        const norm = normalizeProfile(p);
        const targetLang = patch.language ?? norm.language;
        const nextLevel = patch.level ?? norm.level;
        return {
          ...norm,
          name: patch.name !== undefined ? patch.name.trim() || norm.name : norm.name,
          language: targetLang,
          level: nextLevel,
          levelByLang: {
            ...(norm.levelByLang ?? { ru: 'zero', en: 'beginner' }),
            [targetLang]: nextLevel,
          },
          accentColor: patch.accentColor ?? norm.accentColor,
          dailyGoalMinutes: patch.dailyGoalMinutes ?? norm.dailyGoalMinutes,
          // An unchanged value must not look like a newer choice to other devices
          ...(patch.englishEnabled !== undefined && patch.englishEnabled !== isEnglishEnabled(norm)
            ? { englishChoice: makeEnglishChoice(patch.englishEnabled) }
            : {}),
        };
      });
      return { ...prev, profiles: updated };
    });
  }, []);

  const deleteProfile = useCallback((profileId: string) => {
    setPersisted((prev) => {
      if (prev.profiles.length <= 1) return prev;
      const filtered = prev.profiles.filter((p) => p.id !== profileId);
      const nextActiveId =
        prev.activeProfileId === profileId ? filtered[0].id : prev.activeProfileId;
      const nextActive = filtered.find((p) => p.id === nextActiveId) ?? filtered[0];
      if (prev.activeProfileId === profileId) {
        setActiveLesson(getResumeLesson(nextActive));
      }
      return {
        ...prev,
        activeProfileId: nextActive.id,
        profiles: filtered,
        deletedProfiles: {
          ...prev.deletedProfiles,
          [profileId]: new Date().toISOString(),
        },
      };
    });
  }, []);

  const setGuideLevel = useCallback((guideLevel: GuideLevel) => {
    setPersisted((prev) => ({
      ...prev,
      settings: { ...prev.settings, guideLevel },
    }));
  }, []);

  const cycleGuideLevel = useCallback((): GuideLevel => {
    const order: GuideLevel[] = ['full', 'zones', 'blind'];
    const current = persisted.settings.guideLevel;
    const next = order[(order.indexOf(current) + 1) % order.length];
    setPersisted((prev) => ({
      ...prev,
      settings: { ...prev.settings, guideLevel: next },
    }));
    return next;
  }, [persisted.settings.guideLevel]);

  const setSoundProfile = useCallback((profile: SoundProfile) => {
    setPersisted((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        soundProfile: profile,
        soundEnabled: profile !== 'off',
      },
    }));
    if (profile !== 'off') {
      playKeyClick(profile);
    }
  }, []);

  const toggleSound = useCallback(() => {
    setPersisted((prev) => {
      const nextProfile: SoundProfile = prev.settings.soundProfile === 'off' ? 'thock' : 'off';
      return {
        ...prev,
        settings: {
          ...prev.settings,
          soundProfile: nextProfile,
          soundEnabled: nextProfile !== 'off',
        },
      };
    });
  }, []);

  const setErrorMode = useCallback((errorMode: ErrorMode) => {
    setPersisted((prev) => ({
      ...prev,
      settings: { ...prev.settings, errorMode },
    }));
  }, []);

  const toggleErrorMode = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        errorMode: prev.settings.errorMode === 'stop' ? 'flow' : 'stop',
      },
    }));
  }, []);

  const toggleEmulateLayout = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      settings: { ...prev.settings, emulateLayout: !prev.settings.emulateLayout },
    }));
  }, []);

  const toggleTheme = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: prev.settings.theme === 'light' ? 'dark' : 'light',
      },
    }));
  }, []);

  const toggleSpeedUnit = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      settings: {
        ...prev.settings,
        speedUnit: prev.settings.speedUnit === 'wpm' ? 'cpm' : 'wpm',
      },
    }));
  }, []);

  const recordSession = useCallback((lesson: Lesson, analysis: SessionAnalysis) => {
    const stepWallMs = Date.now() - dailyStepStartedAtRef.current;
    dailyStepStartedAtRef.current = Date.now();
    setDaily((prev) =>
      prev && addDailyStep(prev, dailyStepOf(lesson.stepKind), stepWallMs, analysis.elapsedMs)
    );
    const todayKey = formatLocalDate(new Date());
    const logEntry: SessionLog = {
      id: `sess-${Date.now()}`,
      timestamp: new Date().toISOString(),
      language: lesson.language,
      lessonId: lesson.id,
      lessonTitle: lesson.title,
      stepKind: lesson.stepKind,
      durationMs: analysis.elapsedMs,
      charsTyped: analysis.totalChars,
      errors: analysis.errors,
      wpm: analysis.wpm,
      cpm: analysis.cpm,
      accuracy: analysis.accuracy,
      rhythmScore: analysis.rhythmScore,
    };

    setPersisted((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const norm = normalizeProfile(p);
        const lang = lesson.language;

        const nextLogs = [logEntry, ...norm.sessionLogs].slice(0, 500);
        const avgWpm = Math.round(
          nextLogs.reduce((acc, item) => acc + item.wpm, 0) / nextLogs.length
        );
        const prevDay = norm.dailyActivity[todayKey];
        const nextDaily = {
          ...norm.dailyActivity,
          [todayKey]: {
            date: todayKey,
            chars: (prevDay?.chars ?? 0) + analysis.totalChars,
            errors: (prevDay?.errors ?? 0) + analysis.errors,
            durationMs: (prevDay?.durationMs ?? 0) + analysis.elapsedMs,
            sessions: (prevDay?.sessions ?? 0) + 1,
            bestWpm: Math.max(prevDay?.bestWpm ?? 0, analysis.wpm),
          },
        };

        const passedGate = isCourseStep(lesson.stepKind) && analysis.accuracy >= MIN_PASS_ACCURACY;
        const completedLessonIds =
          passedGate && !norm.completedLessonIds.includes(lesson.id)
            ? [...norm.completedLessonIds, lesson.id]
            : norm.completedLessonIds;

        const mergedLangKeys = mergeKeyMetrics(
          norm.keyMetricsByLang?.[lang] ?? {},
          analysis.keyStats
        );
        const mergedLangBigrams = mergeBigramMetrics(
          norm.bigramMetricsByLang?.[lang] ?? {},
          analysis.bigramStats
        );

        const nextKeyMetricsByLang: Record<Language, Record<string, KeyAggregate>> = {
          ru: norm.keyMetricsByLang?.ru ?? {},
          en: norm.keyMetricsByLang?.en ?? {},
          [lang]: mergedLangKeys,
        };
        const nextBigramMetricsByLang: Record<Language, Record<string, BigramAggregate>> = {
          ru: norm.bigramMetricsByLang?.ru ?? {},
          en: norm.bigramMetricsByLang?.en ?? {},
          [lang]: mergedLangBigrams,
        };

        return {
          ...norm,
          totalTimeMs: norm.totalTimeMs + analysis.elapsedMs,
          totalChars: norm.totalChars + analysis.totalChars,
          totalErrors: norm.totalErrors + analysis.errors,
          bestWpm: Math.max(norm.bestWpm, analysis.wpm),
          avgWpm,
          completedLessonIds,
          lessonBestWpm: {
            ...norm.lessonBestWpm,
            [lesson.id]: Math.max(norm.lessonBestWpm[lesson.id] ?? 0, analysis.wpm),
          },
          keyMetrics: nextKeyMetricsByLang[norm.language],
          bigramMetrics: nextBigramMetricsByLang[norm.language],
          keyMetricsByLang: nextKeyMetricsByLang,
          bigramMetricsByLang: nextBigramMetricsByLang,
          sessionLogs: nextLogs,
          dailyActivity: nextDaily,
        };
      }),
    }));
  }, []);

  const recordPhrase = useCallback((phraseId: string, passed: boolean) => {
    const now = new Date();
    setPersisted((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) =>
        p.id === prev.activeProfileId
          ? {
              ...p,
              phraseProgress: {
                ...p.phraseProgress,
                [phraseId]: reviewPhrase(p.phraseProgress?.[phraseId], passed, now),
              },
            }
          : p
      ),
    }));
  }, []);

  const recordDiagnostic = useCallback((report: DiagnosticReport) => {
    const recommended = getAllLessons(report.language).find(
      (l) => l.id === report.recommendedLessonId
    );
    if (recommended) setActiveLesson(recommended);
    setPersisted((prev) => ({
      ...prev,
      settings: { ...prev.settings, onboardingCompleted: true },
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const norm = normalizeProfile(p);
        const lang = report.language;
        const mergedLangKeys = mergeKeyMetrics(
          norm.keyMetricsByLang?.[lang] ?? {},
          report.analysis.keyStats
        );
        const mergedLangBigrams = mergeBigramMetrics(
          norm.bigramMetricsByLang?.[lang] ?? {},
          report.analysis.bigramStats
        );

        const nextKeyMetricsByLang: Record<Language, Record<string, KeyAggregate>> = {
          ru: norm.keyMetricsByLang?.ru ?? {},
          en: norm.keyMetricsByLang?.en ?? {},
          [lang]: mergedLangKeys,
        };
        const nextBigramMetricsByLang: Record<Language, Record<string, BigramAggregate>> = {
          ru: norm.bigramMetricsByLang?.ru ?? {},
          en: norm.bigramMetricsByLang?.en ?? {},
          [lang]: mergedLangBigrams,
        };
        const nextLevelByLang: Record<Language, SkillLevel> = {
          ru: norm.levelByLang?.ru ?? 'zero',
          en: norm.levelByLang?.en ?? 'beginner',
          [lang]: report.assignedLevel,
        };
        const nextDiagnosticByLang: Partial<Record<Language, DiagnosticReport>> = {
          ...(norm.diagnosticByLang ?? {}),
          [lang]: report,
        };

        return {
          ...norm,
          level: nextLevelByLang[norm.language],
          lastDiagnostic: nextDiagnosticByLang[norm.language],
          keyMetrics: nextKeyMetricsByLang[norm.language],
          bigramMetrics: nextBigramMetricsByLang[norm.language],
          keyMetricsByLang: nextKeyMetricsByLang,
          bigramMetricsByLang: nextBigramMetricsByLang,
          levelByLang: nextLevelByLang,
          diagnosticByLang: nextDiagnosticByLang,
        };
      }),
    }));
  }, []);

  const loadDemoHistoryForActiveProfile = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const demoRu = generateDemoHistory('ru');
        const demoEn = generateDemoHistory('en');
        const combinedLogs = [...demoRu.sessionLogs, ...demoEn.sessionLogs]
          .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
          .slice(0, 60);
        const avgWpm = Math.round(
          combinedLogs.reduce((acc, s) => acc + s.wpm, 0) / Math.max(1, combinedLogs.length)
        );
        return {
          ...p,
          totalTimeMs: demoRu.totalTimeMs + demoEn.totalTimeMs,
          totalChars: demoRu.totalChars + demoEn.totalChars,
          totalErrors: demoRu.totalErrors + demoEn.totalErrors,
          bestWpm: Math.max(demoRu.bestWpm, demoEn.bestWpm),
          avgWpm,
          completedLessonIds: [...demoRu.completedLessonIds, ...demoEn.completedLessonIds],
          lessonBestWpm: { ...demoRu.lessonBestWpm, ...demoEn.lessonBestWpm },
          keyMetrics: p.language === 'ru' ? demoRu.keyMetrics : demoEn.keyMetrics,
          bigramMetrics: p.language === 'ru' ? demoRu.bigramMetrics : demoEn.bigramMetrics,
          keyMetricsByLang: { ru: demoRu.keyMetrics, en: demoEn.keyMetrics },
          bigramMetricsByLang: { ru: demoRu.bigramMetrics, en: demoEn.bigramMetrics },
          sessionLogs: combinedLogs,
          dailyActivity: mergeDailyActivities(demoRu.dailyActivity, demoEn.dailyActivity),
        };
      }),
    }));
  }, []);

  const clearActiveProfileHistory = useCallback(async (): Promise<{
    ok: boolean;
    error?: string;
  }> => {
    const current = persistedRef.current;
    const nextState: PersistedState = {
      ...current,
      profiles: current.profiles.map((p) =>
        p.id === current.activeProfileId ? resetProfileProgress(p) : p
      ),
    };

    skipNextPushRef.current =
      cloudUser !== null && hydratedUserIdRef.current === cloudUser.id;
    replaceState(nextState);
    openResumeLesson(nextState);

    if (!supabase || !cloudUser) return { ok: true };
    return hydratedUserIdRef.current === cloudUser.id
      ? runSync(cloudUser.id)
      : hydrateAndMergeCloud(cloudUser);
  }, [cloudUser, hydrateAndMergeCloud, openResumeLesson, replaceState, runSync]);

  const exportActiveProfileJson = useCallback(() => {
    return JSON.stringify(activeProfile, null, 2);
  }, [activeProfile]);

  const importProfileJson = useCallback((raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(raw) as Profile;
      if (!parsed || !parsed.name || (parsed.language !== 'ru' && parsed.language !== 'en')) {
        return { ok: false, error: 'Некорректный формат файла профиля.' };
      }
      const imported = normalizeProfile({
        ...makeStarterProfile({
          id: `profile-${Date.now()}`,
          name: parsed.name,
          language: parsed.language,
          level: parsed.level ?? 'beginner',
          accentColor: parsed.accentColor ?? '#4285F4',
          dailyGoalMinutes: parsed.dailyGoalMinutes ?? 15,
        }),
        ...parsed,
        id: `profile-${Date.now()}`,
      });

      setPersisted((prev) => ({
        ...prev,
        activeProfileId: imported.id,
        profiles: [...prev.profiles, imported],
      }));
      setActiveLesson(getResumeLesson(imported));
      return { ok: true };
    } catch {
      return { ok: false, error: 'Не удалось разобрать JSON.' };
    }
  }, []);

  const { streakDays, todayMinutes } = useMemo(() => {
    const today = new Date();
    const todayKey = formatLocalDate(today);
    const todayEntry = activeProfile.dailyActivity[todayKey];
    const mins = Math.round(((todayEntry?.durationMs ?? 0) / 60000) * 10) / 10;

    let streak = 0;
    const cursor = new Date(today);
    if (!activeProfile.dailyActivity[todayKey]) {
      cursor.setDate(cursor.getDate() - 1);
    }
    while (true) {
      const key = formatLocalDate(cursor);
      const day = activeProfile.dailyActivity[key];
      if (!day || day.chars <= 0) break;
      streak += 1;
      cursor.setDate(cursor.getDate() - 1);
    }

    return { streakDays: streak, todayMinutes: mins };
  }, [activeProfile.dailyActivity]);

  const value: AppContextValue = {
    daily,
    startDaily,
    continueDaily,
    stopDaily,
    englishEnabled: isEnglishEnabled(activeProfile),
    profiles: persisted.profiles,
    activeProfile,
    settings: persisted.settings,
    activeView,
    activeLesson,
    showBootLoader,
    showOnboarding,
    isZenMode,
    streakDays,
    todayMinutes,
    setActiveView,
    setIsZenMode,
    finishBootLoader,
    replayBootLoader,
    openOnboarding,
    dismissOnboarding,
    completeOnboardingWithLevel,
    startLesson,
    startAdaptivePractice,
    startQuickWarmup,
    startCodePractice,
    startFreeSprint,
    goToNextLesson,
    switchLanguage,
    switchProfile,
    setEnglishEnabled,
    createProfile,
    updateProfile,
    deleteProfile,
    setGuideLevel,
    cycleGuideLevel,
    setSoundProfile,
    toggleSound,
    setErrorMode,
    toggleErrorMode,
    toggleEmulateLayout,
    toggleTheme,
    toggleSpeedUnit,
    recordSession,
    recordPhrase,
    recordDiagnostic,
    loadDemoHistoryForActiveProfile,
    clearActiveProfileHistory,
    exportActiveProfileJson,
    importProfileJson,
    cloudConfigured: isCloudConfigured,
    cloudUser,
    cloudSyncStatus,
    lastSyncedAt,
    cloudSyncError,
    sendEmailOtp,
    verifyEmailOtp,
    signInWithOAuth,
    signInWithGoogleIdToken,
    signOutCloud,
    syncCloudNow,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
