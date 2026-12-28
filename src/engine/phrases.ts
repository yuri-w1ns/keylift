import type { Phrase } from '../data/phrases';
import type { PhraseProgress } from '../types';

/** copy: retype the phrase you see. recall: type it from memory, seeing only the translation. */
export type PhraseMode = 'copy' | 'recall';

export interface PhraseStep {
  phrase: Phrase;
  mode: PhraseMode;
  /** Second try inside the same session: does not change the review date */
  isRetry?: boolean;
}

export type PhraseProgressMap = Record<string, PhraseProgress>;

export const SESSION_SIZE = 8;
/** Recall comes after a few other phrases, otherwise it is just an echo */
const CHUNK_SIZE = 4;
const DAY_MS = 86_400_000;

/** Days until the next review for each stage. Every success moves one stage up. */
const REVIEW_DAYS = [0, 1, 3, 7, 14, 30];
/** From this stage on (remembered three times on different days) a phrase counts as learned */
export const LEARNED_STAGE = 3;
/** One slip of a finger is not a gap in memory */
export const MAX_MISTAKES_TO_PASS = 1;

export function isDue(progress: PhraseProgress | undefined, now: Date): boolean {
  return progress !== undefined && new Date(progress.dueAt).getTime() <= now.getTime();
}

export function getDuePhrases(phrases: Phrase[], map: PhraseProgressMap, now: Date): Phrase[] {
  return phrases
    .filter((p) => isDue(map[p.id], now))
    .sort((a, b) => map[a.id].dueAt.localeCompare(map[b.id].dueAt));
}

/** Phrases to repeat first, then new ones: retype four, recall the same four. */
export function buildPhraseSteps(
  phrases: Phrase[],
  map: PhraseProgressMap,
  now: Date
): PhraseStep[] {
  const due = getDuePhrases(phrases, map, now).slice(0, SESSION_SIZE);
  const fresh = phrases.filter((p) => !map[p.id]).slice(0, SESSION_SIZE - due.length);

  const steps: PhraseStep[] = due.map((phrase) => ({ phrase, mode: 'recall' }));
  for (let i = 0; i < fresh.length; i += CHUNK_SIZE) {
    const chunk = fresh.slice(i, i + CHUNK_SIZE);
    steps.push(...chunk.map((phrase) => ({ phrase, mode: 'copy' as const })));
    steps.push(...chunk.map((phrase) => ({ phrase, mode: 'recall' as const })));
  }
  return steps;
}

/** A forgotten phrase starts over tomorrow; a remembered one waits longer each time. */
export function reviewPhrase(
  previous: PhraseProgress | undefined,
  passed: boolean,
  now: Date
): PhraseProgress {
  const stage = passed ? Math.min((previous?.stage ?? 0) + 1, REVIEW_DAYS.length - 1) : 0;
  const days = Math.max(1, REVIEW_DAYS[stage]);
  // Due from the start of that day, so an evening lesson can be repeated the next morning
  const due = new Date(now.getTime() + days * DAY_MS);
  due.setHours(0, 0, 0, 0);
  return { stage, dueAt: due.toISOString(), updatedAt: now.toISOString() };
}

/** When recalling, punctuation is filled in automatically and only words are typed. */
export function needsTyping(ch: string, mode: PhraseMode): boolean {
  return mode === 'copy' || /[a-z0-9 ]/i.test(ch);
}

/** Position of the next character the user has to type, starting from `from`. */
export function nextTypedIndex(text: string, from: number, mode: PhraseMode): number {
  let i = from;
  while (i < text.length && !needsTyping(text[i], mode)) i += 1;
  return i;
}

/** Capital letters matter when copying and do not matter when recalling. */
export function isExpectedChar(expected: string, actual: string, mode: PhraseMode): boolean {
  return mode === 'copy' ? expected === actual : expected.toLowerCase() === actual.toLowerCase();
}

export function mergePhraseProgress(
  a: PhraseProgressMap = {},
  b: PhraseProgressMap = {}
): PhraseProgressMap {
  const out = { ...a };
  for (const [id, item] of Object.entries(b)) {
    if (!out[id] || item.updatedAt > out[id].updatedAt) out[id] = item;
  }
  return out;
}
