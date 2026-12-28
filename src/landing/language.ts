import { createContext, useContext } from 'react';
import type { Language } from '../types';
import { COPY, type Copy } from './content';

export interface LandingLanguage {
  /** Language of the texts and of every keyboard on the page */
  lang: Language;
  t: Copy;
  toggle: () => void;
}

export const LanguageContext = createContext<LandingLanguage>({
  lang: 'ru',
  t: COPY.ru,
  toggle: () => undefined,
});

export const useLanding = () => useContext(LanguageContext);
