import type { Language, Lesson, Module, Profile, SkillLevel } from '../types';
import { CURRICULUM_EN, getAllLessonsEn } from './curriculumEn';
import { CURRICULUM_RU, getAllLessonsRu } from './curriculumRu';

export function getCurriculum(lang: Language): Module[] {
  return lang === 'ru' ? CURRICULUM_RU : CURRICULUM_EN;
}

export function getAllLessons(lang: Language): Lesson[] {
  return lang === 'ru' ? getAllLessonsRu() : getAllLessonsEn();
}

/** Module each skill level starts from. Onboarding shows the same numbers. */
export const START_MODULE_BY_LEVEL: Record<SkillLevel, number> = {
  zero: 1,
  beginner: 6,
  advanced: 14,
};

export function getRecommendedLessonForLevel(lang: Language, level: SkillLevel): Lesson {
  return getCurriculum(lang)[START_MODULE_BY_LEVEL[level] - 1].lessons[0];
}

/**
 * The lesson to continue the course from: the first one not completed yet,
 * counting from the user's starting point (diagnostic result or chosen level).
 * Earlier skipped lessons come after that. Returns null when the course is finished.
 */
export function getNextCourseLesson(
  profile: Pick<Profile, 'completedLessonIds' | 'level' | 'levelByLang' | 'diagnosticByLang'>,
  lang: Language
): Lesson | null {
  const all = getAllLessons(lang);
  const done = new Set(profile.completedLessonIds);
  const level = profile.levelByLang?.[lang] ?? profile.level;
  const report = profile.diagnosticByLang?.[lang];

  // The diagnostic is more precise than the level, unless the level was changed by hand later
  const startId =
    report && report.assignedLevel === level
      ? report.recommendedLessonId
      : getRecommendedLessonForLevel(lang, level).id;
  const start = Math.max(0, all.findIndex((l) => l.id === startId));

  return (
    all.slice(start).find((l) => !done.has(l.id)) ?? all.find((l) => !done.has(l.id)) ?? null
  );
}

/** By this module every letter of the alphabet has been introduced. */
const LAST_LETTER_MODULE = 13;

/**
 * Letters the user already knows: every module up to the current one, plus the letters
 * of the lesson being trained now. Returns null when the whole alphabet is available.
 */
export function getLearnedLetters(
  profile: Parameters<typeof getNextCourseLesson>[0],
  lang: Language,
  currentLesson?: Lesson
): Set<string> | null {
  const next = getNextCourseLesson(profile, lang);
  const done = new Set(profile.completedLessonIds);
  const furthestDone = Math.max(
    0,
    ...getAllLessons(lang).filter((l) => done.has(l.id)).map((l) => l.moduleIndex)
  );
  const current = Math.max(next?.moduleIndex ?? LAST_LETTER_MODULE, furthestDone);
  if (current >= LAST_LETTER_MODULE) return null;

  const letters = getCurriculum(lang)
    .filter((m) => m.index <= current)
    .flatMap((m) => m.focusKeys);
  const fromLesson = currentLesson?.language === lang ? [...currentLesson.text.toLowerCase()] : [];
  return new Set([...letters, ...fromLesson].filter((ch) => /^\p{L}$/u.test(ch)));
}
