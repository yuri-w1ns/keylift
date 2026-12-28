import type { LessonStepKind } from '../types';

/** Length of the "today" session. The button and the texts take the number from here. */
export const DAILY_SESSION_MINUTES = 10;

const GOAL_MS = DAILY_SESSION_MINUTES * 60_000;
/** Less than this left is not worth starting another step */
const ALMOST_DONE_MS = 30_000;
/** English comes near the end: the calm part after the finger work */
const PHRASES_FROM = 0.6;
const LESSONS_BETWEEN_DRILLS = 3;

export type DailyStep = 'drill' | 'lesson' | 'phrases';

export interface DailySession {
  spentMs: number;
  done: DailyStep[];
  current: DailyStep | null;
  finished: boolean;
}

export const NEW_DAILY_SESSION: DailySession = {
  spentMs: 0,
  done: [],
  current: null,
  finished: false,
};

export function dailyStepOf(stepKind: LessonStepKind): DailyStep {
  if (stepKind === 'phrases') return 'phrases';
  return stepKind === 'adaptive' ? 'drill' : 'lesson';
}

/**
 * Real time counts, thinking included, but a step left open during a tea break
 * can't take more than twice its typing time.
 */
export function addDailyStep(
  session: DailySession,
  step: DailyStep,
  wallMs: number,
  typingMs: number
): DailySession {
  return {
    ...session,
    spentMs: session.spentMs + Math.min(wallMs, typingMs * 2),
    done: [...session.done, step],
  };
}

/** What to open next, or null when the time is up. */
export function nextDailyStep(
  session: DailySession,
  available: { weakSpots: boolean; phrases: boolean }
): DailyStep | null {
  if (session.spentMs >= GOAL_MS - ALMOST_DONE_MS) return null;
  if (
    available.phrases &&
    !session.done.includes('phrases') &&
    session.spentMs >= GOAL_MS * PHRASES_FROM
  ) {
    return 'phrases';
  }
  const lastDrill = session.done.lastIndexOf('drill');
  const isDrillTurn =
    session.done.length === 0 || session.done.length - lastDrill - 1 >= LESSONS_BETWEEN_DRILLS;
  return available.weakSpots && isDrillTurn ? 'drill' : 'lesson';
}

export function dailyMinutes(session: DailySession): number {
  return Math.min(DAILY_SESSION_MINUTES, Math.floor(session.spentMs / 60_000));
}
