import { WORD_BANK_EN } from '../data/curriculumEn';
import { WORD_BANK_RU } from '../data/curriculumRu';
import type { Language, Lesson } from '../types';

export function buildAdaptiveDrill(
  lang: Language,
  weakKeys: string[],
  weakBigrams: string[]
): Lesson {
  const wordBank = lang === 'ru' ? WORD_BANK_RU : WORD_BANK_EN;
  const fallbackKeys = lang === 'ru' ? ['а', 'о', 'с', 'т', 'р'] : ['e', 't', 'a', 'r', 's'];
  const fallbackBigrams = lang === 'ru' ? ['ст', 'но', 'ра'] : ['th', 'er', 'in'];

  const cleanKeys = weakKeys
    .map((k) => k.toLowerCase().trim())
    .filter((k) => k.length === 1 && k !== ' ');
  const targetKeys = (cleanKeys.length > 0 ? cleanKeys : fallbackKeys).slice(0, 4);

  const cleanBigrams = weakBigrams
    .map((b) => b.toLowerCase().trim())
    .filter((b) => b.length === 2 && !b.includes(' '));
  const targetBigrams = (cleanBigrams.length > 0 ? cleanBigrams : fallbackBigrams).slice(0, 3);

  const tokens: string[] = [];

  // Part 1: Alternating isolated transitions for weak keys
  for (const k of targetKeys.slice(0, 3)) {
    const anchor = lang === 'ru' ? (k === 'а' ? 'о' : 'а') : k === 'f' ? 'j' : 'f';
    tokens.push(`${k}${k}`, `${anchor}${k}${anchor}`, `${k}${anchor}${k}`);
  }

  // Part 2: Focused bigram rhythm blocks
  for (const bg of targetBigrams) {
    tokens.push(bg, bg, `${bg[0]}${bg}${bg[1]}`);
  }

  // Part 3: Real words containing weak bigrams or weak keys
  const matchingWords = wordBank.filter((word) => {
    const lower = word.toLowerCase();
    return (
      targetBigrams.some((bg) => lower.includes(bg)) ||
      targetKeys.some((k) => lower.includes(k))
    );
  });

  const pool = matchingWords.length >= 8 ? matchingWords : wordBank;
  for (let i = 0; i < Math.min(18, pool.length); i++) {
    tokens.push(pool[i]);
  }

  const text = tokens.join(' ').slice(0, 210).trim();

  return {
    id: `${lang}-adaptive-${Date.now()}`,
    moduleId: `${lang}-adaptive`,
    moduleIndex: 0,
    title:
      lang === 'ru'
        ? `Отработка слабых мест (${targetKeys.map((k) => k.toUpperCase()).join(' ')})`
        : `Weak-spot drill (${targetKeys.map((k) => k.toUpperCase()).join(' ')})`,
    stepKind: 'adaptive',
    stepLabel: 'Слабые места',
    language: lang,
    focusKeys: targetKeys,
    targetWpm: 35,
    text,
  };
}
