import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { CURRICULUM_EN, FREE_SPRINT_TEXTS_EN, getAllLessonsEn } from '../data/curriculumEn';
import { CURRICULUM_RU, FREE_SPRINT_TEXTS_RU, getAllLessonsRu } from '../data/curriculumRu';
import { generateDemoHistory } from '../data/demoHistory';
import { buildAdaptiveDrill } from '../engine/adaptiveDrill';
import { mergeBigramMetrics, mergeKeyMetrics } from '../engine/typingMetrics';
import type {
  AppSettings,
  AppView,
  DiagnosticReport,
  GuideLevel,
  Language,
  Lesson,
  Module,
  PersistedState,
  Profile,
  SessionAnalysis,
  SessionLog,
  SkillLevel,
} from '../types';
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

export function getRecommendedLessonForLevel(lang: Language, level: SkillLevel): Lesson {
  const modules = getCurriculum(lang);
  if (level === 'zero') return modules[0].lessons[0];
  if (level === 'beginner') return modules[2].lessons[0];
  return modules[5].lessons[0];
}

function makeStarterProfile(params: {
  id: string;
  name: string;
  language: Language;
  level: SkillLevel;
  accentColor: string;
  dailyGoalMinutes?: number;
}): Profile {
  return {
    id: params.id,
    name: params.name,
    language: params.language,
    level: params.level,
    accentColor: params.accentColor,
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
    sessionLogs: [],
    dailyActivity: {},
  };
}

function createInitialPersistedState(): PersistedState {
  const ruProfile = makeStarterProfile({
    id: 'profile-ru-default',
    name: 'Русский · Основной',
    language: 'ru',
    level: 'zero',
    accentColor: '#4285F4',
  });
  const enProfile = makeStarterProfile({
    id: 'profile-en-default',
    name: 'English · Main',
    language: 'en',
    level: 'beginner',
    accentColor: '#34A853',
  });

  return {
    version: 1,
    activeProfileId: ruProfile.id,
    profiles: [ruProfile, enProfile],
    settings: {
      guideLevel: 'full',
      soundEnabled: true,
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
  return {
    ...loaded,
    settings: {
      ...fallback.settings,
      ...loaded.settings,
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
  startFreeSprint: () => void;
  goToNextLesson: () => void;
  switchProfile: (profileId: string) => void;
  createProfile: (input: CreateProfileInput) => Profile;
  updateProfile: (profileId: string, patch: Partial<CreateProfileInput>) => void;
  deleteProfile: (profileId: string) => void;
  setGuideLevel: (level: GuideLevel) => void;
  cycleGuideLevel: () => GuideLevel;
  toggleSound: () => void;
  toggleEmulateLayout: () => void;
  toggleTheme: () => void;
  toggleSpeedUnit: () => void;
  recordSession: (lesson: Lesson, analysis: SessionAnalysis) => void;
  recordDiagnostic: (report: DiagnosticReport) => void;
  loadDemoHistoryForActiveProfile: () => void;
  clearActiveProfileHistory: () => void;
  exportActiveProfileJson: () => string;
  importProfileJson: (raw: string) => { ok: boolean; error?: string };
}

const AppContext = createContext<AppContextValue | null>(null);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [persisted, setPersisted] = useState<PersistedState>(() => loadNormalizedState());

  const activeProfile = useMemo(() => {
    return (
      persisted.profiles.find((p) => p.id === persisted.activeProfileId) ?? persisted.profiles[0]
    );
  }, [persisted.profiles, persisted.activeProfileId]);

  const [activeView, setActiveViewState] = useState<AppView>('train');
  const [showBootLoader, setShowBootLoader] = useState<boolean>(true);
  const [showOnboarding, setShowOnboarding] = useState<boolean>(
    () => !persisted.settings.onboardingCompleted
  );
  const [isZenMode, setIsZenMode] = useState<boolean>(false);
  const [activeLesson, setActiveLesson] = useState<Lesson>(() =>
    getRecommendedLessonForLevel(activeProfile.language, activeProfile.level)
  );

  // Persist every state change cleanly
  useEffect(() => {
    storageAdapter.saveState(persisted);
  }, [persisted]);

  // Sync light / dark theme attribute on root <html>
  useEffect(() => {
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.theme = persisted.settings.theme;
    }
  }, [persisted.settings.theme]);

  const setActiveView = useCallback((view: AppView) => {
    setIsZenMode(false);
    setActiveViewState(view);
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
      // Find matching language profile or update active profile language
      const matching = prev.profiles.find((p) => p.language === lang) ?? prev.profiles[0];
      const updatedProfiles = prev.profiles.map((p) =>
        p.id === matching.id ? { ...p, level } : p
      );
      return {
        ...prev,
        activeProfileId: matching.id,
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
    setActiveLesson(lesson);
    setActiveViewState('train');
  }, []);

  const startAdaptivePractice = useCallback(() => {
    setIsZenMode(false);
    const weakBigrams = Object.entries(activeProfile.bigramMetrics)
      .filter(([, s]) => s.hits >= 1)
      .sort((a, b) => {
        const aLat = a[1].totalTimeMs / Math.max(1, a[1].hits);
        const bLat = b[1].totalTimeMs / Math.max(1, b[1].hits);
        const aErr = (a[1].errors / Math.max(1, a[1].hits)) * 450;
        const bErr = (b[1].errors / Math.max(1, b[1].hits)) * 450;
        return bLat + bErr - (aLat + aErr);
      })
      .slice(0, 3)
      .map(([bg]) => bg);

    const weakKeys = Object.entries(activeProfile.keyMetrics)
      .filter(([k]) => k !== ' ')
      .sort((a, b) => {
        const aLat = a[1].totalTimeMs / Math.max(1, a[1].hits);
        const bLat = b[1].totalTimeMs / Math.max(1, b[1].hits);
        const aErr = (a[1].errors / Math.max(1, a[1].hits)) * 500;
        const bErr = (b[1].errors / Math.max(1, b[1].hits)) * 500;
        return bLat + bErr - (aLat + aErr);
      })
      .slice(0, 4)
      .map(([k]) => k);

    const drill = buildAdaptiveDrill(activeProfile.language, weakKeys, weakBigrams);
    setActiveLesson(drill);
    setActiveViewState('train');
  }, [activeProfile]);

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
      name: input.name.trim() || (input.language === 'ru' ? 'Новый профиль' : 'New Profile'),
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
        return {
          ...p,
          name: patch.name !== undefined ? patch.name.trim() || p.name : p.name,
          language: patch.language ?? p.language,
          level: patch.level ?? p.level,
          accentColor: patch.accentColor ?? p.accentColor,
          dailyGoalMinutes: patch.dailyGoalMinutes ?? p.dailyGoalMinutes,
        };
      });
      const currentActive = updated.find((p) => p.id === prev.activeProfileId);
      if (currentActive && currentActive.id === profileId && patch.language) {
        setActiveLesson(getRecommendedLessonForLevel(currentActive.language, currentActive.level));
      }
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

  const toggleSound = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      settings: { ...prev.settings, soundEnabled: !prev.settings.soundEnabled },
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

        const nextLogs = [logEntry, ...p.sessionLogs].slice(0, 500);
        const avgWpm = Math.round(
          nextLogs.reduce((acc, item) => acc + item.wpm, 0) / nextLogs.length
        );
        const prevDay = p.dailyActivity[todayKey];
        const nextDaily = {
          ...p.dailyActivity,
          [todayKey]: {
            date: todayKey,
            chars: (prevDay?.chars ?? 0) + analysis.totalChars,
            errors: (prevDay?.errors ?? 0) + analysis.errors,
            durationMs: (prevDay?.durationMs ?? 0) + analysis.elapsedMs,
            sessions: (prevDay?.sessions ?? 0) + 1,
            bestWpm: Math.max(prevDay?.bestWpm ?? 0, analysis.wpm),
          },
        };

        const completedLessonIds =
          lesson.stepKind !== 'adaptive' &&
          lesson.stepKind !== 'sprint' &&
          !p.completedLessonIds.includes(lesson.id)
            ? [...p.completedLessonIds, lesson.id]
            : p.completedLessonIds;

        return {
          ...p,
          totalTimeMs: p.totalTimeMs + analysis.elapsedMs,
          totalChars: p.totalChars + analysis.totalChars,
          totalErrors: p.totalErrors + analysis.errors,
          bestWpm: Math.max(p.bestWpm, analysis.wpm),
          avgWpm,
          completedLessonIds,
          lessonBestWpm: {
            ...p.lessonBestWpm,
            [lesson.id]: Math.max(p.lessonBestWpm[lesson.id] ?? 0, analysis.wpm),
          },
          keyMetrics: mergeKeyMetrics(p.keyMetrics, analysis.keyStats),
          bigramMetrics: mergeBigramMetrics(p.bigramMetrics, analysis.bigramStats),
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
        return {
          ...p,
          level: report.assignedLevel,
          lastDiagnostic: report,
          keyMetrics: mergeKeyMetrics(p.keyMetrics, report.analysis.keyStats),
          bigramMetrics: mergeBigramMetrics(p.bigramMetrics, report.analysis.bigramStats),
        };
      }),
    }));
  }, []);

  const loadDemoHistoryForActiveProfile = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        const demo = generateDemoHistory(p.language);
        return {
          ...p,
          ...demo,
        };
      }),
    }));
  }, []);

  const clearActiveProfileHistory = useCallback(() => {
    setPersisted((prev) => ({
      ...prev,
      profiles: prev.profiles.map((p) => {
        if (p.id !== prev.activeProfileId) return p;
        return {
          ...p,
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
          lastDiagnostic: undefined,
        };
      }),
    }));
  }, []);

  const exportActiveProfileJson = useCallback(() => {
    return JSON.stringify(activeProfile, null, 2);
  }, [activeProfile]);

  const importProfileJson = useCallback((raw: string): { ok: boolean; error?: string } => {
    try {
      const parsed = JSON.parse(raw) as Profile;
      if (!parsed || !parsed.name || (parsed.language !== 'ru' && parsed.language !== 'en')) {
        return { ok: false, error: 'Некорректный формат файла профиля.' };
      }
      const imported: Profile = {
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
      };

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
    startFreeSprint,
    goToNextLesson,
    switchProfile,
    createProfile,
    updateProfile,
    deleteProfile,
    setGuideLevel,
    cycleGuideLevel,
    toggleSound,
    toggleEmulateLayout,
    toggleTheme,
    toggleSpeedUnit,
    recordSession,
    recordDiagnostic,
    loadDemoHistoryForActiveProfile,
    clearActiveProfileHistory,
    exportActiveProfileJson,
    importProfileJson,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
