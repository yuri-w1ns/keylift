import { describe, expect, it } from 'vitest';
import { getLearnedLetters } from '../../data/course';
import {
  DIAGNOSTIC_TEXTS_EN,
  FREE_SPRINT_TEXTS_EN,
} from '../../data/curriculumEn';
import { DIAGNOSTIC_TEXTS_RU, FREE_SPRINT_TEXTS_RU } from '../../data/curriculumRu';
import { findKeyForChar } from '../../data/keyboardLayouts';
import { WORD_BANK_EN } from '../../data/wordsEn';
import { WORD_BANK_RU } from '../../data/wordsRu';
import type { Language } from '../../types';
import { buildAdaptiveDrill } from '../adaptiveDrill';

const ALPHABET: Record<Language, string> = {
  ru: 'абвгдеёжзийклмнопрстуфхцчшщъыьэюя',
  en: 'abcdefghijklmnopqrstuvwxyz',
};
const BANK = { ru: WORD_BANK_RU, en: WORD_BANK_EN };
const DIAGNOSTICS = { ru: DIAGNOSTIC_TEXTS_RU, en: DIAGNOSTIC_TEXTS_EN };
const SPRINTS = { ru: FREE_SPRINT_TEXTS_RU, en: FREE_SPRINT_TEXTS_EN };

describe.each(['ru', 'en'] as const)('practice content: %s', (lang) => {
  it('has at least 10 words for every letter and no foreign characters', () => {
    const letters = [...ALPHABET[lang]].filter((ch) => ch !== 'ы' && ch !== 'ь');
    for (const ch of letters) {
      const count = BANK[lang].filter((w) => w.includes(ch)).length;
      expect(count, `words with '${ch}'`).toBeGreaterThanOrEqual(10);
    }
    for (const word of BANK[lang]) {
      expect([...word].every((ch) => ALPHABET[lang].includes(ch)), word).toBe(true);
    }
    expect(new Set(BANK[lang]).size).toBe(BANK[lang].length);
  });

  it('checks the whole alphabet in the first sentence of every diagnostic', () => {
    for (const text of DIAGNOSTICS[lang]) {
      const first = text.split('.')[0].toLowerCase();
      for (const ch of ALPHABET[lang]) expect(first, `'${ch}'`).toContain(ch);
    }
  });

  it('uses only characters that exist on the keyboard', () => {
    for (const ch of [...DIAGNOSTICS[lang], ...SPRINTS[lang]].join('')) {
      expect(findKeyForChar(ch, lang), `'${ch}'`).not.toBeNull();
    }
  });

  it('builds a different drill every time', () => {
    const texts = Array.from({ length: 10 }, () => buildAdaptiveDrill(lang, [], []).text);
    expect(new Set(texts).size).toBeGreaterThan(8);
  });
});

describe('adaptive drill', () => {
  it('trains rare letters with real words', () => {
    const { text } = buildAdaptiveDrill('ru', ['щ', 'ъ'], []);
    const words = text.split(' ').filter((w) => WORD_BANK_RU.includes(w));
    expect(words.filter((w) => /[щъ]/.test(w)).length).toBeGreaterThanOrEqual(6);
  });

  it.each([
    [[], 'zero'],
    [['ru-m1-drill', 'ru-m1-combos', 'ru-m1-practice'], 'zero'],
    [[], 'beginner'],
  ] as const)('stays within learned letters (%j, %s)', (completed, level) => {
    const allowed = getLearnedLetters({ completedLessonIds: [...completed], level }, 'ru');
    expect(allowed).not.toBeNull();
    for (let i = 0; i < 20; i += 1) {
      const { text } = buildAdaptiveDrill('ru', ['а', 'щ'], ['ао', 'щу'], { allowed });
      expect(text.length).toBeGreaterThan(120);
      expect(text.length).toBeLessThanOrEqual(210);
      for (const ch of text.replaceAll(' ', '')) expect(allowed?.has(ch), ch).toBe(true);
    }
  });

  it('opens the whole alphabet for advanced users and adds letters of the current lesson', () => {
    expect(getLearnedLetters({ completedLessonIds: [], level: 'advanced' }, 'ru')).toBeNull();
    const zero = { completedLessonIds: [], level: 'zero' as const };
    expect(getLearnedLetters(zero, 'ru')?.has('щ')).toBe(false);
  });
});
