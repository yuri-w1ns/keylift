import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  CODE_PRACTICE_SNIPPETS,
  CURRICULUM_EN,
  FREE_SPRINT_TEXTS_EN,
  getAllLessonsEn,
} from '../data/curriculumEn';
import { CURRICULUM_RU, FREE_SPRINT_TEXTS_RU, getAllLessonsRu } from '../data/curriculumRu';
import { generateDemoHistory } from '../data/demoHistory';
import { buildAdaptiveDrill } from '../engine/adaptiveDrill';
import { playKeyClick } from '../engine/soundEngine';
import {
  getRankedWeakBigrams,
  getRankedWeakKeys,
  isCourseStep,
  mergeBigramMetrics,
  mergeKeyMetrics,
  MIN_PASS_ACCURACY,
} from '../engine/typingMetrics';
import { isCloudConfigured, supabase } from '../lib/supabaseClient';
import type {
  AppSettings,
  AppView,
  BigramAggregate,
  DailyActivity,
  DiagnosticReport,
  ErrorMode,
  GuideLevel,
  KeyAggregate,
  Language,
  Lesson,
  Module,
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
  fetchCloudState,
  mergePersistedStates,
  pushCloudState,
  resetProfileProgress,
} from './cloudSync';
import { storageAdapter } from './storageAdapter';

function formatLocalDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCurriculum(lang: Language): Module[] {
  return lang === 'ru' ? CURRICULUM_RU : CURRICULUM_EN;
}

export function getAllLessons(lang: Language): Lesson[] {
  return lang === 'ru' ? getAllLessonsRu() : getAllLessonsEn();
}

export function findLessonById(lessonId: string): Lesson | null {
  return (
    getAllLessonsRu().find((l) => l.id === lessonId) ??
    getAllLessonsEn().find((l) => l.id === lessonId) ??
    null
  );
}

export function getRecommendedLessonForLevel(lang: Language, level: SkillLevel): Lesson {
  const modules = getCurriculum(lang);
  if (level === 'zero') return modules[0].lessons[0];
  if (level === 'beginner') return modules[5].lessons[0];
  return modules[13].lessons[0];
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
}

interface AppContextValue {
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
  const [isZenMode, setIsZenMode] = useState<boolean>(false);
  const [activeLesson, setActiveLesson] = useState<Lesson>(() =>
    getRecommendedLessonForLevel(activeProfile.language, activeProfile.level)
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

  useEffect(() => {
    persistedRef.current = persisted;
    storageAdapter.saveState(persisted);
  }, [persisted]);

  const hydrateAndMergeCloud = useCallback(async (user: CloudUser) => {
    if (!supabase) return;
    if (hydratingUserIdRef.current === user.id) return;

    hydratingUserIdRef.current = user.id;
    setCloudSyncStatus('syncing');
    setCloudSyncError(null);

    try {
      const remote = await fetchCloudState(user.id);
      let stateToPush = persistedRef.current;

      if (remote) {
        const mergedRaw = mergePersistedStates(persistedRef.current, remote);
        const normalizedMerged: PersistedState = {
          ...mergedRaw,
          profiles: mergedRaw.profiles.map(normalizeProfile),
        };
        stateToPush = normalizedMerged;
        skipNextPushRef.current = true;
        persistedRef.current = normalizedMerged;
        setPersisted(normalizedMerged);

        if (normalizedMerged.settings.onboardingCompleted) {
          setShowOnboarding(false);
        }
        const nextActive =
          normalizedMerged.profiles.find((p) => p.id === normalizedMerged.activeProfileId) ??
          normalizedMerged.profiles[0];
        if (nextActive) {
          setActiveLesson(getRecommendedLessonForLevel(nextActive.language, nextActive.level));
        }
      }

      const pushRes = await pushCloudState(user.id, stateToPush);
      if (!pushRes.ok) {
        setCloudSyncStatus('error');
        setCloudSyncError(pushRes.error ?? 'Не удалось сохранить прогресс в облако.');
      } else {
        hydratedUserIdRef.current = user.id;
        setCloudSyncStatus('synced');
        setLastSyncedAt(new Date().toISOString());
      }
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError(
        err instanceof Error ? err.message : 'Ошибка загрузки облачного прогресса.'
      );
    } finally {
      if (hydratingUserIdRef.current === user.id) {
        hydratingUserIdRef.current = null;
      }
    }
  }, []);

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

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!active) return;
      if (session?.user) {
        const mapped = extractCloudUser(session.user);
        setCloudUser(mapped);
        if (hydratedUserIdRef.current !== mapped.id) {
          void hydrateAndMergeCloud(mapped);
        }
      } else {
        setCloudUser(null);
        hydratedUserIdRef.current = null;
        hydratingUserIdRef.current = null;
        setCloudSyncStatus('local');
        setLastSyncedAt(null);
        setCloudSyncError(null);
      }
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [hydrateAndMergeCloud]);

  // Debounced auto-push to Supabase when signed in & already hydrated
  useEffect(() => {
    if (!supabase || !cloudUser || hydratedUserIdRef.current !== cloudUser.id) return;
    if (skipNextPushRef.current) {
      skipNextPushRef.current = false;
      return;
    }

    const timerId = window.setTimeout(() => {
      setCloudSyncStatus('syncing');
      void pushCloudState(cloudUser.id, persisted).then((res) => {
        if (!res.ok) {
          setCloudSyncStatus('error');
          setCloudSyncError(res.error ?? 'Не удалось синхронизировать изменения.');
        } else {
          setCloudSyncStatus('synced');
          setCloudSyncError(null);
          setLastSyncedAt(new Date().toISOString());
        }
      });
    }, 1400);

    return () => window.clearTimeout(timerId);
  }, [persisted, cloudUser]);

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
    if (!supabase) return;
    await supabase.auth.signOut();
    setCloudUser(null);
    hydratedUserIdRef.current = null;
    hydratingUserIdRef.current = null;
    setCloudSyncStatus('local');
    setLastSyncedAt(null);
    setCloudSyncError(null);
  }, []);

  const syncCloudNow = useCallback(async () => {
    if (!supabase || !cloudUser) return;
    await hydrateAndMergeCloud(cloudUser);
  }, [cloudUser, hydrateAndMergeCloud]);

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
        setActiveLesson(getRecommendedLessonForLevel(lang, nextLevel));
        return {
          ...norm,
          language: lang,
          level: nextLevel,
          keyMetrics: nextKeys,
          bigramMetrics: nextBigrams,
          lastDiagnostic: nextDiag,
        };
      });
      return { ...prev, profiles: updated };
    });
  }, []);

  const switchProfile = useCallback((profileId: string) => {
    setIsZenMode(false);
    setPersisted((prev) => {
      const target = prev.profiles.find((p) => p.id === profileId);
      if (!target) return prev;
      setActiveLesson(getRecommendedLessonForLevel(target.language, target.level));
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
    setActiveLesson(getRecommendedLessonForLevel(lang, level));
    setActiveViewState('train');
    setShowOnboarding(false);
  }, []);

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
      rankedBigrams.map((b) => b.bigram)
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
      rankedBigrams.slice(0, 3).map((b) => b.bigram)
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

  const codeSnippetIdxRef = useRef(0);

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

  const startFreeSprint = useCallback(() => {
    setIsZenMode(false);
    const lang = activeProfile.language;
    const pool = lang === 'ru' ? FREE_SPRINT_TEXTS_RU : FREE_SPRINT_TEXTS_EN;
    const text = pool[Math.floor(Math.random() * pool.length)];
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
    if (idx >= 0 && idx + 1 < all.length) {
      setActiveLesson(all[idx + 1]);
    } else {
      setActiveLesson(all[0]);
    }
  }, [activeProfile.language, activeLesson.id]);

  const createProfile = useCallback((input: CreateProfileInput): Profile => {
    const newProfile = makeStarterProfile({
      id: `profile-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: input.name.trim() || 'Новый профиль',
      language: input.language,
      level: input.level,
      accentColor: input.accentColor,
      dailyGoalMinutes: input.dailyGoalMinutes,
    });

    setPersisted((prev) => ({
      ...prev,
      activeProfileId: newProfile.id,
      profiles: [...prev.profiles, newProfile],
    }));
    setActiveLesson(getRecommendedLessonForLevel(newProfile.language, newProfile.level));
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
        setActiveLesson(getRecommendedLessonForLevel(nextActive.language, nextActive.level));
      }
      return {
        ...prev,
        activeProfileId: nextActive.id,
        profiles: filtered,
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

  const recordDiagnostic = useCallback((report: DiagnosticReport) => {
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

    persistedRef.current = nextState;
    storageAdapter.saveState(nextState);
    if (supabase && cloudUser && hydratedUserIdRef.current === cloudUser.id) {
      skipNextPushRef.current = true;
    }
    setPersisted(nextState);

    const nextActive =
      nextState.profiles.find((p) => p.id === nextState.activeProfileId) ??
      nextState.profiles[0];
    if (nextActive) {
      setActiveLesson(getRecommendedLessonForLevel(nextActive.language, 'zero'));
    }

    if (supabase && cloudUser) {
      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      const res = await pushCloudState(cloudUser.id, nextState);
      if (!res.ok) {
        setCloudSyncStatus('error');
        setCloudSyncError(res.error ?? 'Не удалось сбросить прогресс в облаке.');
        return { ok: false, error: res.error };
      }
      hydratedUserIdRef.current = cloudUser.id;
      setCloudSyncStatus('synced');
      setLastSyncedAt(new Date().toISOString());
    }

    return { ok: true };
  }, [cloudUser]);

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
      setActiveLesson(getRecommendedLessonForLevel(imported.language, imported.level));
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
