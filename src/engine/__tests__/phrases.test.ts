import { describe, expect, it } from 'vitest';
import { findKeyForChar } from '../../data/keyboardLayouts';
import { ALL_PHRASES, PHRASE_PACKS } from '../../data/phrases';
import type { PhraseProgress } from '../../types';
import {
  buildPhraseSteps,
  isDue,
  isExpectedChar,
  LEARNED_STAGE,
  mergePhraseProgress,
  nextTypedIndex,
  reviewPhrase,
  SESSION_SIZE,
} from '../phrases';

const now = new Date(2026, 11, 28, 21, 0);
const phrases = PHRASE_PACKS[0].phrases;
const progress = (dueAt: Date, stage = 1): PhraseProgress => ({
  stage,
  dueAt: dueAt.toISOString(),
  updatedAt: now.toISOString(),
});

describe('phrase packs', () => {
  it('have unique ids, both languages and only typeable characters', () => {
    expect(new Set(ALL_PHRASES.map((p) => p.id)).size).toBe(ALL_PHRASES.length);
    expect(new Set(ALL_PHRASES.map((p) => p.en)).size).toBe(ALL_PHRASES.length);
    for (const p of ALL_PHRASES) {
      expect(p.ru, p.id).toMatch(/[а-яё]/i);
      for (const ch of p.en) expect(findKeyForChar(ch, 'en'), `${p.id} '${ch}'`).not.toBeNull();
    }
  });
});

describe('buildPhraseSteps', () => {
  it('shows every new phrase before asking to recall it', () => {
    const steps = buildPhraseSteps(phrases, {}, now);
    expect(steps).toHaveLength(SESSION_SIZE * 2);
    const seen = new Set<string>();
    for (const step of steps) {
      if (step.mode === 'copy') seen.add(step.phrase.id);
      else expect(seen.has(step.phrase.id)).toBe(true);
    }
  });

  it('starts with phrases to repeat and leaves out those not due yet', () => {
    const map = {
      [phrases[0].id]: progress(new Date(2026, 11, 30)),
      [phrases[1].id]: progress(new Date(2026, 11, 28)),
    };
    const steps = buildPhraseSteps(phrases, map, now);
    expect(steps[0]).toEqual({ phrase: phrases[1], mode: 'recall' });
    expect(steps.some((s) => s.phrase.id === phrases[0].id)).toBe(false);
    expect(new Set(steps.map((s) => s.phrase.id)).size).toBe(SESSION_SIZE);
  });

  it('is empty when everything is learned for now', () => {
    const map = Object.fromEntries(
      phrases.map((p) => [p.id, progress(new Date(2027, 0, 5))])
    );
    expect(buildPhraseSteps(phrases, map, now)).toEqual([]);
  });
});

describe('reviewPhrase', () => {
  it('returns the next morning after the first success, then waits longer', () => {
    const first = reviewPhrase(undefined, true, now);
    expect(isDue(first, now)).toBe(false);
    expect(isDue(first, new Date(2026, 11, 29, 8, 0))).toBe(true);

    const second = reviewPhrase(first, true, now);
    expect(new Date(second.dueAt).getTime()).toBeGreaterThan(new Date(first.dueAt).getTime());
    expect(reviewPhrase(second, true, now).stage).toBe(LEARNED_STAGE);
  });

  it('starts over after a failure', () => {
    const failed = reviewPhrase(progress(now, 4), false, now);
    expect(failed.stage).toBe(0);
    expect(isDue(failed, new Date(2026, 11, 29, 8, 0))).toBe(true);
  });
});

describe('typing rules', () => {
  it('skips punctuation and ignores case only when recalling', () => {
    expect(nextTypedIndex("Let's go.", 3, 'recall')).toBe(4);
    expect(nextTypedIndex("Let's go.", 8, 'recall')).toBe(9);
    expect(nextTypedIndex("Let's go.", 3, 'copy')).toBe(3);
    expect(isExpectedChar('L', 'l', 'recall')).toBe(true);
    expect(isExpectedChar('L', 'l', 'copy')).toBe(false);
  });
});

it('keeps the latest answer from either device', () => {
  const older = { stage: 3, dueAt: 'x', updatedAt: '2026-12-01T00:00:00.000Z' };
  const newer = { stage: 0, dueAt: 'y', updatedAt: '2026-12-02T00:00:00.000Z' };
  expect(mergePhraseProgress({ a: older }, { a: newer, b: older })).toEqual({ a: newer, b: older });
  expect(mergePhraseProgress({ a: newer }, { a: older })).toEqual({ a: newer });
});
