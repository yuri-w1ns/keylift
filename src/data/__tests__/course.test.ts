import { describe, expect, it } from 'vitest';
import { TARGET_WPM_BY_MODULE } from '../../landing/content';
import type { DiagnosticReport, Profile } from '../../types';
import { getAllLessons, getCurriculum, getNextCourseLesson } from '../course';

type CourseProfile = Pick<
  Profile,
  'completedLessonIds' | 'level' | 'levelByLang' | 'diagnosticByLang'
>;

const profile = (overrides: Partial<CourseProfile> = {}): CourseProfile => ({
  completedLessonIds: [],
  level: 'zero',
  ...overrides,
});

const ids = getAllLessons('ru').map((l) => l.id);

describe('getNextCourseLesson', () => {
  it('starts where the level says', () => {
    expect(getNextCourseLesson(profile(), 'ru')?.id).toBe('ru-m1-drill');
    expect(getNextCourseLesson(profile({ level: 'beginner' }), 'ru')?.id).toBe('ru-m6-drill');
  });

  it('continues after the completed lessons', () => {
    const done = ids.slice(0, 4);
    expect(getNextCourseLesson(profile({ completedLessonIds: done }), 'ru')?.id).toBe(ids[4]);
  });

  it('does not send an advanced user back to module 1 after the first lesson', () => {
    const p = profile({ level: 'advanced', completedLessonIds: ['ru-m14-drill'] });
    expect(getNextCourseLesson(p, 'ru')?.id).toBe('ru-m14-combos');
  });

  it('follows the diagnostic until the level is changed by hand', () => {
    const report = {
      assignedLevel: 'beginner',
      recommendedLessonId: 'ru-m11-drill',
    } as DiagnosticReport;
    const p = profile({ level: 'beginner', diagnosticByLang: { ru: report } });
    expect(getNextCourseLesson(p, 'ru')?.id).toBe('ru-m11-drill');
    expect(getNextCourseLesson({ ...p, level: 'zero' }, 'ru')?.id).toBe('ru-m1-drill');
  });

  it('returns to skipped lessons, then reports a finished course', () => {
    const all = profile({ completedLessonIds: ids, level: 'beginner' });
    expect(getNextCourseLesson(all, 'ru')).toBeNull();
    const skipped = { ...all, completedLessonIds: ids.slice(1) };
    expect(getNextCourseLesson(skipped, 'ru')?.id).toBe(ids[0]);
  });
});

it.each(['ru', 'en'] as const)('landing shows the real target speeds of the %s course', (lang) => {
  const modules = getCurriculum(lang);
  expect(TARGET_WPM_BY_MODULE[lang]).toEqual([
    modules[0].lessons[0].targetWpm,
    ...modules.map((m) => m.lessons[m.lessons.length - 1].targetWpm),
  ]);
});
