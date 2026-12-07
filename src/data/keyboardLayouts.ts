import type { FingerId, FingerMeta, KeyDef, Language } from '../types';

export const FINGER_META: Record<FingerId, FingerMeta> = {
  'l-pinky': {
    id: 'l-pinky',
    nameRu: 'Левый мизинец',
    shortNameRu: 'Л. мизинец',
    hand: 'left',
    zone: 'pinky',
    colorVar: 'var(--zone-pinky)',
    hex: '#EA4335',
  },
  'l-ring': {
    id: 'l-ring',
    nameRu: 'Левый безымянный',
    shortNameRu: 'Л. безымян.',
    hand: 'left',
    zone: 'ring',
    colorVar: 'var(--zone-ring)',
    hex: '#F9AB00',
  },
  'l-middle': {
    id: 'l-middle',
    nameRu: 'Левый средний',
    shortNameRu: 'Л. средний',
    hand: 'left',
    zone: 'middle',
    colorVar: 'var(--zone-middle)',
    hex: '#34A853',
  },
  'l-index': {
    id: 'l-index',
    nameRu: 'Левый указательный',
    shortNameRu: 'Л. указат.',
    hand: 'left',
    zone: 'index',
    colorVar: 'var(--zone-index)',
    hex: '#4285F4',
  },
  'l-thumb': {
    id: 'l-thumb',
    nameRu: 'Левый большой',
    shortNameRu: 'Большой',
    hand: 'left',
    zone: 'thumb',
    colorVar: 'var(--zone-thumb)',
    hex: '#5F6368',
  },
  'r-thumb': {
    id: 'r-thumb',
    nameRu: 'Правый большой',
    shortNameRu: 'Большой',
    hand: 'right',
    zone: 'thumb',
    colorVar: 'var(--zone-thumb)',
    hex: '#5F6368',
  },
  'r-index': {
    id: 'r-index',
    nameRu: 'Правый указательный',
    shortNameRu: 'П. указат.',
    hand: 'right',
    zone: 'index',
    colorVar: 'var(--zone-index)',
    hex: '#4285F4',
  },
  'r-middle': {
    id: 'r-middle',
    nameRu: 'Правый средний',
    shortNameRu: 'П. средний',
    hand: 'right',
    zone: 'middle',
    colorVar: 'var(--zone-middle)',
    hex: '#34A853',
  },
  'r-ring': {
    id: 'r-ring',
    nameRu: 'Правый безымянный',
    shortNameRu: 'П. безымян.',
    hand: 'right',
    zone: 'ring',
    colorVar: 'var(--zone-ring)',
    hex: '#F9AB00',
  },
  'r-pinky': {
    id: 'r-pinky',
    nameRu: 'Правый мизинец',
    shortNameRu: 'П. мизинец',
    hand: 'right',
    zone: 'pinky',
    colorVar: 'var(--zone-pinky)',
    hex: '#EA4335',
  },
};

export const KEYBOARD_ROWS: KeyDef[][] = [
  // Row 0: Numbers & Symbols
  [
    { code: 'Backquote', widthU: 1, ru: { base: 'ё', shift: 'Ё' }, en: { base: '`', shift: '~' }, finger: 'l-pinky', zone: 'pinky' },
    { code: 'Digit1', widthU: 1, ru: { base: '1', shift: '!' }, en: { base: '1', shift: '!' }, finger: 'l-pinky', zone: 'pinky' },
    { code: 'Digit2', widthU: 1, ru: { base: '2', shift: '"' }, en: { base: '2', shift: '@' }, finger: 'l-ring', zone: 'ring' },
    { code: 'Digit3', widthU: 1, ru: { base: '3', shift: '№' }, en: { base: '3', shift: '#' }, finger: 'l-middle', zone: 'middle' },
    { code: 'Digit4', widthU: 1, ru: { base: '4', shift: ';' }, en: { base: '4', shift: '$' }, finger: 'l-index', zone: 'index' },
    { code: 'Digit5', widthU: 1, ru: { base: '5', shift: '%' }, en: { base: '5', shift: '%' }, finger: 'l-index', zone: 'index' },
    { code: 'Digit6', widthU: 1, ru: { base: '6', shift: ':' }, en: { base: '6', shift: '^' }, finger: 'r-index', zone: 'index' },
    { code: 'Digit7', widthU: 1, ru: { base: '7', shift: '?' }, en: { base: '7', shift: '&' }, finger: 'r-index', zone: 'index' },
    { code: 'Digit8', widthU: 1, ru: { base: '8', shift: '*' }, en: { base: '8', shift: '*' }, finger: 'r-middle', zone: 'middle' },
    { code: 'Digit9', widthU: 1, ru: { base: '9', shift: '(' }, en: { base: '9', shift: '(' }, finger: 'r-ring', zone: 'ring' },
    { code: 'Digit0', widthU: 1, ru: { base: '0', shift: ')' }, en: { base: '0', shift: ')' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'Minus', widthU: 1, ru: { base: '-', shift: '_' }, en: { base: '-', shift: '_' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'Equal', widthU: 1, ru: { base: '=', shift: '+' }, en: { base: '=', shift: '+' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'Backspace', widthU: 2, isModifier: true, label: '⌫', finger: 'r-pinky', zone: 'pinky' },
  ],
  // Row 1: Top alpha row
  [
    { code: 'Tab', widthU: 1.5, isModifier: true, label: 'Tab', finger: 'l-pinky', zone: 'pinky' },
    { code: 'KeyQ', widthU: 1, ru: { base: 'й', shift: 'Й' }, en: { base: 'q', shift: 'Q' }, finger: 'l-pinky', zone: 'pinky' },
    { code: 'KeyW', widthU: 1, ru: { base: 'ц', shift: 'Ц' }, en: { base: 'w', shift: 'W' }, finger: 'l-ring', zone: 'ring' },
    { code: 'KeyE', widthU: 1, ru: { base: 'у', shift: 'У' }, en: { base: 'e', shift: 'E' }, finger: 'l-middle', zone: 'middle' },
    { code: 'KeyR', widthU: 1, ru: { base: 'к', shift: 'К' }, en: { base: 'r', shift: 'R' }, finger: 'l-index', zone: 'index' },
    { code: 'KeyT', widthU: 1, ru: { base: 'е', shift: 'Е' }, en: { base: 't', shift: 'T' }, finger: 'l-index', zone: 'index' },
    { code: 'KeyY', widthU: 1, ru: { base: 'н', shift: 'Н' }, en: { base: 'y', shift: 'Y' }, finger: 'r-index', zone: 'index' },
    { code: 'KeyU', widthU: 1, ru: { base: 'г', shift: 'Г' }, en: { base: 'u', shift: 'U' }, finger: 'r-index', zone: 'index' },
    { code: 'KeyI', widthU: 1, ru: { base: 'ш', shift: 'Ш' }, en: { base: 'i', shift: 'I' }, finger: 'r-middle', zone: 'middle' },
    { code: 'KeyO', widthU: 1, ru: { base: 'щ', shift: 'Щ' }, en: { base: 'o', shift: 'O' }, finger: 'r-ring', zone: 'ring' },
    { code: 'KeyP', widthU: 1, ru: { base: 'з', shift: 'З' }, en: { base: 'p', shift: 'P' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'BracketLeft', widthU: 1, ru: { base: 'х', shift: 'Х' }, en: { base: '[', shift: '{' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'BracketRight', widthU: 1, ru: { base: 'ъ', shift: 'Ъ' }, en: { base: ']', shift: '}' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'Backslash', widthU: 1.5, ru: { base: '\\', shift: '/' }, en: { base: '\\', shift: '|' }, finger: 'r-pinky', zone: 'pinky' },
  ],
  // Row 2: Home row
  [
    { code: 'CapsLock', widthU: 1.75, isModifier: true, label: 'Caps', finger: 'l-pinky', zone: 'pinky' },
    { code: 'KeyA', widthU: 1, ru: { base: 'ф', shift: 'Ф' }, en: { base: 'a', shift: 'A' }, finger: 'l-pinky', zone: 'pinky' },
    { code: 'KeyS', widthU: 1, ru: { base: 'ы', shift: 'Ы' }, en: { base: 's', shift: 'S' }, finger: 'l-ring', zone: 'ring' },
    { code: 'KeyD', widthU: 1, ru: { base: 'в', shift: 'В' }, en: { base: 'd', shift: 'D' }, finger: 'l-middle', zone: 'middle' },
    { code: 'KeyF', widthU: 1, ru: { base: 'а', shift: 'А' }, en: { base: 'f', shift: 'F' }, finger: 'l-index', zone: 'index', isHomeRowBump: true },
    { code: 'KeyG', widthU: 1, ru: { base: 'п', shift: 'П' }, en: { base: 'g', shift: 'G' }, finger: 'l-index', zone: 'index' },
    { code: 'KeyH', widthU: 1, ru: { base: 'р', shift: 'Р' }, en: { base: 'h', shift: 'H' }, finger: 'r-index', zone: 'index' },
    { code: 'KeyJ', widthU: 1, ru: { base: 'о', shift: 'О' }, en: { base: 'j', shift: 'J' }, finger: 'r-index', zone: 'index', isHomeRowBump: true },
    { code: 'KeyK', widthU: 1, ru: { base: 'л', shift: 'Л' }, en: { base: 'k', shift: 'K' }, finger: 'r-middle', zone: 'middle' },
    { code: 'KeyL', widthU: 1, ru: { base: 'д', shift: 'Д' }, en: { base: 'l', shift: 'L' }, finger: 'r-ring', zone: 'ring' },
    { code: 'Semicolon', widthU: 1, ru: { base: 'ж', shift: 'Ж' }, en: { base: ';', shift: ':' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'Quote', widthU: 1, ru: { base: 'э', shift: 'Э' }, en: { base: "'", shift: '"' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'Enter', widthU: 2.25, isModifier: true, label: 'Enter ↵', finger: 'r-pinky', zone: 'pinky' },
  ],
  // Row 3: Bottom alpha row
  [
    { code: 'ShiftLeft', widthU: 2.25, isModifier: true, label: 'Shift', finger: 'l-pinky', zone: 'pinky' },
    { code: 'KeyZ', widthU: 1, ru: { base: 'я', shift: 'Я' }, en: { base: 'z', shift: 'Z' }, finger: 'l-pinky', zone: 'pinky' },
    { code: 'KeyX', widthU: 1, ru: { base: 'ч', shift: 'Ч' }, en: { base: 'x', shift: 'X' }, finger: 'l-ring', zone: 'ring' },
    { code: 'KeyC', widthU: 1, ru: { base: 'с', shift: 'С' }, en: { base: 'c', shift: 'C' }, finger: 'l-middle', zone: 'middle' },
    { code: 'KeyV', widthU: 1, ru: { base: 'м', shift: 'М' }, en: { base: 'v', shift: 'V' }, finger: 'l-index', zone: 'index' },
    { code: 'KeyB', widthU: 1, ru: { base: 'и', shift: 'И' }, en: { base: 'b', shift: 'B' }, finger: 'l-index', zone: 'index' },
    { code: 'KeyN', widthU: 1, ru: { base: 'т', shift: 'Т' }, en: { base: 'n', shift: 'N' }, finger: 'r-index', zone: 'index' },
    { code: 'KeyM', widthU: 1, ru: { base: 'ь', shift: 'Ь' }, en: { base: 'm', shift: 'M' }, finger: 'r-index', zone: 'index' },
    { code: 'Comma', widthU: 1, ru: { base: 'б', shift: 'Б' }, en: { base: ',', shift: '<' }, finger: 'r-middle', zone: 'middle' },
    { code: 'Period', widthU: 1, ru: { base: 'ю', shift: 'Ю' }, en: { base: '.', shift: '>' }, finger: 'r-ring', zone: 'ring' },
    { code: 'Slash', widthU: 1, ru: { base: '.', shift: ',' }, en: { base: '/', shift: '?' }, finger: 'r-pinky', zone: 'pinky' },
    { code: 'ShiftRight', widthU: 2.75, isModifier: true, label: 'Shift', finger: 'r-pinky', zone: 'pinky' },
  ],
  // Row 4: Space row
  [
    { code: 'ControlLeft', widthU: 1.5, isModifier: true, label: 'Ctrl', finger: 'l-pinky', zone: 'pinky' },
    { code: 'AltLeft', widthU: 1.25, isModifier: true, label: 'Alt', finger: 'l-thumb', zone: 'thumb' },
    { code: 'Space', widthU: 8.25, ru: { base: ' ', shift: ' ' }, en: { base: ' ', shift: ' ' }, label: 'Пробел', finger: 'r-thumb', zone: 'thumb' },
    { code: 'AltRight', widthU: 1.25, isModifier: true, label: 'Alt', finger: 'r-thumb', zone: 'thumb' },
    { code: 'ControlRight', widthU: 1.5, isModifier: true, label: 'Ctrl', finger: 'r-pinky', zone: 'pinky' },
  ],
];

const ALL_KEYS: KeyDef[] = KEYBOARD_ROWS.flat();
const KEY_BY_CODE = new Map<string, KeyDef>(ALL_KEYS.map((k) => [k.code, k]));

export interface CharKeyLookup {
  key: KeyDef;
  requiresShift: boolean;
  shiftKeyCode: 'ShiftLeft' | 'ShiftRight' | null;
  shiftFinger: FingerId | null;
}

export function getKeyByCode(code: string): KeyDef | undefined {
  return KEY_BY_CODE.get(code);
}

export function findKeyForChar(char: string, lang: Language): CharKeyLookup | null {
  // Handle typographic quotes gracefully if encountered
  const normalized =
    char === '«' || char === '»'
      ? '"'
      : char === '—' || char === '–'
        ? '-'
        : char;

  for (const key of ALL_KEYS) {
    const mapping = key[lang];
    if (!mapping) continue;
    if (mapping.base === normalized) {
      return {
        key,
        requiresShift: false,
        shiftKeyCode: null,
        shiftFinger: null,
      };
    }
    if (mapping.shift === normalized) {
      const isLeftHandKey = FINGER_META[key.finger].hand === 'left';
      return {
        key,
        requiresShift: true,
        shiftKeyCode: isLeftHandKey ? 'ShiftRight' : 'ShiftLeft',
        shiftFinger: isLeftHandKey ? 'r-pinky' : 'l-pinky',
      };
    }
  }
  return null;
}

export function emulateCharFromCode(code: string, shiftKey: boolean, lang: Language): string | null {
  const key = KEY_BY_CODE.get(code);
  if (!key) return null;
  const mapping = key[lang];
  if (!mapping) return null;
  if (shiftKey && mapping.shift !== undefined) {
    return mapping.shift;
  }
  return mapping.base;
}

export function detectCharScript(char: string): Language | null {
  if (/[\u0400-\u04FF]/.test(char)) return 'ru';
  if (/[a-zA-Z]/.test(char)) return 'en';
  return null;
}
