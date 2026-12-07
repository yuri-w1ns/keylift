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

  // Part 1: High-priority rhythmic bigram drill blocks for the slowest pairs
  for (const bg of targetBigrams) {
    tokens.push(bg, bg, `${bg[0]}${bg}`, `${bg}${bg[1]}`);
  }

  // Part 2: Real words containing the exact slow bigrams first
  const bigramWords = wordBank.filter((word) => {
    const lower = word.toLowerCase();
    return targetBigrams.some((bg) => lower.includes(bg));
  });

  // Part 3: Fallback words containing weak keys
  const keyWords = wordBank.filter((word) => {
    const lower = word.toLowerCase();
    return (
      !bigramWords.includes(word) &&
      targetKeys.some((k) => lower.includes(k))
    );
  });

  const combinedWords = [...bigramWords, ...keyWords];
  const pool = combinedWords.length >= 6 ? combinedWords : wordBank;
  for (let i = 0; i < Math.min(18, pool.length); i++) {
    tokens.push(pool[i]);
  }

  // Ensure weak keys also appear if no matching words surfaced them
  if (tokens.length < 10) {
    for (const k of targetKeys.slice(0, 3)) {
      const anchor = lang === 'ru' ? (k === 'а' ? 'о' : 'а') : k === 'f' ? 'j' : 'f';
      tokens.push(`${k}${anchor}${k}`);
    }
  }

  const text = tokens.join(' ').slice(0, 210).trim();
  const bigramPreview = targetBigrams.join(' · ');

  return {
    id: `${lang}-adaptive-${Date.now()}`,
    moduleId: `${lang}-adaptive`,
    moduleIndex: 0,
    title:
      lang === 'ru'
        ? `Слабые связки: ${bigramPreview}`
        : `Weak bigrams: ${bigramPreview}`,
    stepKind: 'adaptive',
    stepLabel: 'Слабые места',
    language: lang,
    focusKeys: targetKeys,
    targetWpm: 35,
    text,
  };
}
