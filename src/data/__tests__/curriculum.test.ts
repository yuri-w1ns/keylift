import { describe, expect, it } from 'vitest';
import { CODE_PRACTICE_SNIPPETS, CURRICULUM_EN, getAllLessonsEn } from '../curriculumEn';
import { CURRICULUM_RU, getAllLessonsRu } from '../curriculumRu';
import { findKeyForChar } from '../keyboardLayouts';

describe('curricula structure & cumulative alphabet discipline', () => {
  it('defines 15 RU modules and 45 unique lessons, >= 110 chars each, mapping cleanly to RU keys', () => {
    expect(CURRICULUM_RU).toHaveLength(15);
    const lessons = getAllLessonsRu();
    expect(lessons).toHaveLength(45);
    expect(new Set(lessons.map((l) => l.id)).size).toBe(45);

    for (const lesson of lessons) {
      expect(lesson.text.length, `${lesson.id} length`).toBeGreaterThanOrEqual(110);
      for (const ch of lesson.text) {
        expect(findKeyForChar(ch, 'ru'), `RU ${lesson.id} unmapped char '${ch}'`).not.toBeNull();
      }
    }
  });

  it('defines 15 EN modules and 45 unique lessons, >= 110 chars each, mapping cleanly to EN keys', () => {
    expect(CURRICULUM_EN).toHaveLength(15);
    const lessons = getAllLessonsEn();
    expect(lessons).toHaveLength(45);
    expect(new Set(lessons.map((l) => l.id)).size).toBe(45);

    for (const lesson of lessons) {
      expect(lesson.text.length, `${lesson.id} length`).toBeGreaterThanOrEqual(110);
      for (const ch of lesson.text) {
        expect(findKeyForChar(ch, 'en'), `EN ${lesson.id} unmapped char '${ch}'`).not.toBeNull();
      }
    }
  });

  it('never introduces unlearned letters in RU modules 1–13 and covers all 33 Cyrillic letters by module 13', () => {
    const allowed = new Set<string>([' ']);
    for (const mod of CURRICULUM_RU.filter((m) => m.index <= 13)) {
      for (const key of mod.focusKeys) {
        allowed.add(key);
      }
      for (const lesson of mod.lessons) {
        for (const ch of lesson.text) {
          expect(allowed.has(ch), `RU ${lesson.id} uses untaught char '${ch}'`).toBe(true);
        }
      }
    }

    const expectedCyrillic = 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя'.split('');
    for (const letter of expectedCyrillic) {
      expect(allowed.has(letter), `Missing Cyrillic letter '${letter}' by m13`).toBe(true);
    }
  });

  it('never introduces unlearned letters in EN modules 1–13 and covers all 26 Latin letters by module 13', () => {
    const allowed = new Set<string>([' ']);
    for (const mod of CURRICULUM_EN.filter((m) => m.index <= 13)) {
      for (const key of mod.focusKeys) {
        allowed.add(key);
      }
      for (const lesson of mod.lessons) {
        for (const ch of lesson.text) {
          expect(allowed.has(ch), `EN ${lesson.id} uses untaught char '${ch}'`).toBe(true);
        }
      }
    }

    const expectedLatin = 'abcdefghijklmnopqrstuvwxyz'.split('');
    for (const letter of expectedLatin) {
      expect(allowed.has(letter), `Missing Latin letter '${letter}' by m13`).toBe(true);
    }
  });

  it('maps every character in CODE_PRACTICE_SNIPPETS to EN physical keys', () => {
    expect(CODE_PRACTICE_SNIPPETS.length).toBeGreaterThanOrEqual(3);
    for (const snippet of CODE_PRACTICE_SNIPPETS) {
      expect(snippet.length).toBeGreaterThanOrEqual(70);
      for (const ch of snippet) {
        expect(findKeyForChar(ch, 'en'), `Code snippet unmapped char '${ch}'`).not.toBeNull();
      }
    }
  });
});
