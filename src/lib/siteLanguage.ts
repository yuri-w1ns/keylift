import type { Language } from '../types';

const LANDING_KEY = 'keylift_landing_lang';
const HANDOFF_KEY = 'keylift_lang_handoff';

const asLanguage = (v: string | null): Language | null => (v === 'ru' || v === 'en' ? v : null);

export function loadLandingLanguage(): Language {
  try {
    return asLanguage(window.localStorage.getItem(LANDING_KEY)) ?? 'ru';
  } catch {
    return 'ru';
  }
}

/** Remembers the visitor's choice for the landing and leaves a one-time note for the trainer. */
export function saveLandingLanguage(lang: Language): void {
  try {
    window.localStorage.setItem(LANDING_KEY, lang);
    window.sessionStorage.setItem(HANDOFF_KEY, lang);
  } catch {
    // Storage can be blocked: the switch still works until the page is reloaded
  }
}

/** The language picked on the landing in this tab, or null. Reading it removes the note. */
export function takeLanguageHandoff(): Language | null {
  try {
    const lang = asLanguage(window.sessionStorage.getItem(HANDOFF_KEY));
    window.sessionStorage.removeItem(HANDOFF_KEY);
    return lang;
  } catch {
    return null;
  }
}
