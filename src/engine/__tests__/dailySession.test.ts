import { describe, expect, it } from 'vitest';
import { addDailyStep, type DailyStep, NEW_DAILY_SESSION, nextDailyStep } from '../dailySession';

const MINUTE = 60_000;

function runSession(available: { weakSpots: boolean; phrases: boolean }): DailyStep[] {
  let session = NEW_DAILY_SESSION;
  for (let i = 0; i < 50; i++) {
    const step = nextDailyStep(session, available);
    if (!step) return session.done;
    session = addDailyStep(session, step, MINUTE, MINUTE);
  }
  throw new Error('the session never ends');
}

describe('daily session', () => {
  it('starts with weak spots, then lessons, and has English once near the end', () => {
    const steps = runSession({ weakSpots: true, phrases: true });
    expect(steps).toHaveLength(10);
    expect(steps.slice(0, 5)).toEqual(['drill', 'lesson', 'lesson', 'lesson', 'drill']);
    expect(steps.indexOf('phrases')).toBe(6);
    expect(steps.filter((s) => s === 'phrases')).toHaveLength(1);
  });

  it('gives a newcomer without English only lessons', () => {
    expect(new Set(runSession({ weakSpots: false, phrases: false }))).toEqual(new Set(['lesson']));
  });

  it('does not count a long break as practice', () => {
    expect(addDailyStep(NEW_DAILY_SESSION, 'lesson', 30 * MINUTE, MINUTE).spentMs).toBe(2 * MINUTE);
  });
});
