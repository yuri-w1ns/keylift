import type { PersistedState } from '../types';

/**
 * Remembers which account the progress on this device belongs to.
 * Without it, a second person signing in on the same computer would get the
 * first person's lessons merged into their own cloud copy.
 *
 * - no owner: guest progress, it joins whichever account signs in first
 * - owner = user id: progress of that account only
 */
const OWNER_KEY = 'keylift_owner_v1';
const STASH_PREFIX = 'keylift_stash_v1:';

function storage(): Storage | null {
  return typeof window === 'undefined' ? null : window.localStorage;
}

export function loadOwner(): string | null {
  try {
    return storage()?.getItem(OWNER_KEY) ?? null;
  } catch {
    return null;
  }
}

export function saveOwner(userId: string | null): void {
  try {
    if (userId) storage()?.setItem(OWNER_KEY, userId);
    else storage()?.removeItem(OWNER_KEY);
  } catch {
    // Storage is blocked: the app still works, just without persistence
  }
}

/** Keeps progress that did not reach the cloud until its owner signs in again. */
export function stashState(userId: string, state: PersistedState): boolean {
  try {
    const store = storage();
    if (!store) return false;
    store.setItem(STASH_PREFIX + userId, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function readStash(userId: string): PersistedState | null {
  try {
    const raw = storage()?.getItem(STASH_PREFIX + userId);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedState;
    return Array.isArray(parsed?.profiles) && parsed.profiles.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function dropStash(userId: string): void {
  try {
    storage()?.removeItem(STASH_PREFIX + userId);
  } catch {
    // Nothing to clean up
  }
}
