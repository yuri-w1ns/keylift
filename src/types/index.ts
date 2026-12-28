export type Language = 'ru' | 'en';

export type SkillLevel = 'zero' | 'beginner' | 'advanced';

export type FingerId =
  | 'l-pinky'
  | 'l-ring'
  | 'l-middle'
  | 'l-index'
  | 'l-thumb'
  | 'r-thumb'
  | 'r-index'
  | 'r-middle'
  | 'r-ring'
  | 'r-pinky';

export type ZoneGroup = 'pinky' | 'ring' | 'middle' | 'index' | 'thumb';

export type LessonStepKind =
  | 'drill'
  | 'combos'
  | 'practice'
  | 'adaptive'
  | 'sprint'
  | 'warmup'
  | 'code'
  | 'phrases';

export type AppView = 'train' | 'levels' | 'english' | 'diagnostic' | 'profile';

export type GuideLevel = 'full' | 'zones' | 'blind';

export type ThemeMode = 'light' | 'dark';

export type SpeedUnit = 'wpm' | 'cpm';

export type SoundProfile = 'thock' | 'laptop' | 'clicky' | 'off';

export type ErrorMode = 'stop' | 'flow';

export interface KeyMapping {
  base: string;
  shift?: string;
}

export interface KeyDef {
  code: string;
  widthU: number;
  isModifier?: boolean;
  label?: string;
  ru?: KeyMapping;
  en?: KeyMapping;
  finger: FingerId;
  zone: ZoneGroup;
  isHomeRowBump?: boolean;
}

export interface FingerMeta {
  id: FingerId;
  nameRu: string;
  shortNameRu: string;
  hand: 'left' | 'right';
  zone: ZoneGroup;
  colorVar: string;
  hex: string;
}

export interface Lesson {
  id: string;
  moduleId: string;
  moduleIndex: number;
  title: string;
  stepKind: LessonStepKind;
  stepLabel: string;
  language: Language;
  focusKeys: string[];
  text: string;
  targetWpm: number;
}

export interface Module {
  id: string;
  index: number;
  title: string;
  description: string;
  minLevel: SkillLevel;
  focusKeys: string[];
  lessons: Lesson[];
}

export interface KeystrokeEvent {
  index: number;
  expected: string;
  actual: string;
  code: string;
  correct: boolean;
  timestampMs: number;
  deltaMs: number;
}

export interface KeyAggregate {
  hits: number;
  errors: number;
  totalTimeMs: number;
  timedHits?: number;
}

export interface BigramAggregate {
  hits: number;
  errors: number;
  totalTimeMs: number;
  timedHits?: number;
}

export interface HandFingerBalance {
  leftHand: { hits: number; avgMs: number; accuracy: number };
  rightHand: { hits: number; avgMs: number; accuracy: number };
  zones: Array<{
    zone: 'index' | 'middle' | 'ring' | 'pinky';
    labelRu: string;
    hex: string;
    hits: number;
    avgMs: number;
    accuracy: number;
  }>;
}

export interface SlowWordStat {
  word: string;
  avgLatencyMs: number;
  errors: number;
}

export interface SessionAnalysis {
  wpm: number;
  cpm: number;
  accuracy: number;
  rhythmScore: number;
  elapsedMs: number;
  totalChars: number;
  correctChars: number;
  errors: number;
  keyStats: Record<string, KeyAggregate>;
  bigramStats: Record<string, BigramAggregate>;
  slowWords: SlowWordStat[];
  weakKeys: Array<{ key: string; avgMs: number; errorRate: number; hits: number }>;
  weakBigrams: Array<{ bigram: string; avgMs: number; errorRate: number; hits: number }>;
  wpmTimeline: number[];
}

export interface DiagnosticReport {
  id: string;
  createdAt: string;
  language: Language;
  assignedLevel: SkillLevel;
  recommendedModuleIndex: number;
  recommendedLessonId: string;
  summaryRu: string;
  analysis: SessionAnalysis;
}

export interface SessionLog {
  id: string;
  timestamp: string;
  language: Language;
  lessonId: string;
  lessonTitle: string;
  stepKind: LessonStepKind;
  durationMs: number;
  charsTyped: number;
  errors: number;
  wpm: number;
  cpm: number;
  accuracy: number;
  rhythmScore: number;
}

export interface DailyActivity {
  date: string; // YYYY-MM-DD
  chars: number;
  errors: number;
  durationMs: number;
  sessions: number;
  bestWpm: number;
}

/** Where a phrase is in spaced repetition. See engine/phrases.ts */
export interface PhraseProgress {
  stage: number;
  dueAt: string;
  updatedAt: string;
}

export interface Profile {
  id: string;
  name: string;
  language: Language;
  level: SkillLevel;
  accentColor: string;
  dailyGoalMinutes: number;
  createdAt: string;
  totalTimeMs: number;
  totalChars: number;
  totalErrors: number;
  bestWpm: number;
  avgWpm: number;
  completedLessonIds: string[];
  lessonBestWpm: Record<string, number>;
  keyMetrics: Record<string, KeyAggregate>;
  bigramMetrics: Record<string, BigramAggregate>;
  keyMetricsByLang?: Record<Language, Record<string, KeyAggregate>>;
  bigramMetricsByLang?: Record<Language, Record<string, BigramAggregate>>;
  levelByLang?: Record<Language, SkillLevel>;
  diagnosticByLang?: Partial<Record<Language, DiagnosticReport>>;
  sessionLogs: SessionLog[];
  dailyActivity: Record<string, DailyActivity>;
  lastDiagnostic?: DiagnosticReport;
  phraseProgress?: Record<string, PhraseProgress>;
  /** Whether the English tab is shown. Missing = never asked, so it stays visible. */
  englishChoice?: EnglishChoice;
  /** When progress was last reset. Older progress from other devices is ignored. */
  resetAt?: string;
}

export interface EnglishChoice {
  enabled: boolean;
  /** The latest choice wins when two devices disagree */
  updatedAt: string;
}

export interface AppSettings {
  guideLevel: GuideLevel;
  soundEnabled: boolean;
  soundProfile: SoundProfile;
  errorMode: ErrorMode;
  emulateLayout: boolean;
  onboardingCompleted: boolean;
  theme: ThemeMode;
  speedUnit: SpeedUnit;
}

export interface PersistedState {
  version: 1;
  activeProfileId: string;
  profiles: Profile[];
  settings: AppSettings;
  /** Deleted profile id -> deletion time, so other devices do not bring it back. */
  deletedProfiles?: Record<string, string>;
}
