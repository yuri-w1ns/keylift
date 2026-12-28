import { WORD_BANK_EN } from '../data/wordsEn';
import { WORD_BANK_RU } from '../data/wordsRu';
import type { Language, Lesson } from '../types';

export interface DrillOptions {
  /** Letters the user has already learned. Null means the whole alphabet. */
  allowed?: Set<string> | null;
  /** Replaced in tests to get predictable results */
  random?: () => number;
}

const MAX_CHARS = 210;
const MIN_REAL_WORDS = 6;

function pick<T>(items: T[], random: () => number): T {
  return items[Math.floor(random() * items.length)];
}

/** Takes words one by one; the higher the weight, the sooner a word is likely to come up. */
function shuffleByWeight(words: Array<{ word: string; weight: number }>, random: () => number) {
  return words
    .map(({ word, weight }) => ({ word, order: Math.pow(random(), 1 / weight) }))
    .sort((a, b) => b.order - a.order)
    .map((w) => w.word);
}

/** Letter groups like "ава вова" for the first modules, where real words do not exist yet. */
function makeSyllable(targets: string[], letters: string[], random: () => number): string {
  const length = 2 + Math.floor(random() * 3);
  const chars = Array.from({ length }, (_, i) => pick(i % 2 === 0 ? targets : letters, random));
  return chars.join('');
}

export function buildAdaptiveDrill(
  lang: Language,
  weakKeys: string[],
  weakBigrams: string[],
  { allowed = null, random = Math.random }: DrillOptions = {}
): Lesson {
  const isKnown = (text: string) => !allowed || [...text].every((ch) => allowed.has(ch));
  const knownLetters = allowed ? [...allowed].filter((ch) => /\p{L}/u.test(ch)) : [];
  const words = (lang === 'ru' ? WORD_BANK_RU : WORD_BANK_EN).filter(isKnown);

  const cleanKeys = weakKeys
    .map((k) => k.toLowerCase().trim())
    .filter((k) => k.length === 1 && isKnown(k));
  const defaultKeys = (lang === 'ru' ? [...'аостр'] : [...'etars']).filter(isKnown);
  const fallbackKeys = defaultKeys.length > 0 ? defaultKeys : knownLetters;
  const targetKeys = (cleanKeys.length > 0 ? cleanKeys : fallbackKeys).slice(0, 4);

  const cleanBigrams = weakBigrams
    .map((b) => b.toLowerCase().trim())
    .filter((b) => b.length === 2 && !b.includes(' ') && isKnown(b));
  const defaultBigrams = (lang === 'ru' ? ['ст', 'но', 'ра'] : ['th', 'er', 'in']).filter(isKnown);
  // Common pairs are only for someone without any data yet: next to known weak keys
  // they would crowd those keys out
  const noData = cleanBigrams.length === 0 && cleanKeys.length === 0;
  const targetBigrams = (noData ? defaultBigrams : cleanBigrams).slice(0, 3);

  // Part 1: a short warm-up on the slowest pairs
  const tokens: string[] = [];
  for (const bg of targetBigrams) {
    const variants = [bg, `${bg[0]}${bg}`, `${bg}${bg[1]}`, `${bg}${bg}`];
    tokens.push(bg, pick(variants, random), pick(variants, random));
  }

  // Part 2: real words. Those with weak pairs and keys come first, in a new order every time
  const weighted = words
    .map((word) => ({
      word,
      weight:
        targetBigrams.filter((bg) => word.includes(bg)).length * 4 +
        targetKeys.filter((k) => word.includes(k)).length,
    }))
    .filter((w) => w.weight > 0);
  const queue = shuffleByWeight(weighted, random);
  const useSyllables = queue.length < MIN_REAL_WORDS && knownLetters.length > 0;

  let length = tokens.join(' ').length;
  const syllableTargets = targetKeys.length > 0 ? targetKeys : knownLetters;
  while (length < MAX_CHARS) {
    const next =
      queue.shift() ??
      (useSyllables
        ? makeSyllable(syllableTargets, knownLetters, random)
        : words.length > 0
          ? pick(words, random)
          : null);
    if (next === null || length + next.length + 1 > MAX_CHARS) break;
    tokens.push(next);
    length += next.length + 1;
  }

  const focus = (targetBigrams.length > 0 ? targetBigrams : targetKeys).join(' · ');

  return {
    id: `${lang}-adaptive-${Date.now()}`,
    moduleId: `${lang}-adaptive`,
    moduleIndex: 0,
    title: lang === 'ru' ? `Слабые места: ${focus}` : `Weak spots: ${focus}`,
    stepKind: 'adaptive',
    stepLabel: 'Слабые места',
    language: lang,
    focusKeys: targetKeys,
    targetWpm: 35,
    text: tokens.join(' ').trim(),
  };
}
