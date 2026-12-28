import type { KeyAggregate, Language } from '../types';

export const APP_URL = '/app';
export const DIAGNOSTIC_URL = '/app/diagnostic';

const ru = {
  meta: { title: 'Keylift — научись печатать вслепую на русском и английском' },
  nav: {
    home: 'Keylift, на главную',
    sections: 'Разделы',
    path: 'Как это работает',
    diagnostic: 'Диагностика',
    progress: 'Прогресс',
    switchLang: 'Switch to English',
  },
  cta: { start: 'Начать печатать', open: 'Открыть тренажёр' },
  layoutName: 'Русский · ЙЦУКЕН',
  hero: { line1: 'Печатай вслепую.', line2: 'Быстрее, чем думаешь.', hint: 'Нажми любую клавишу' },
  problem: 'Ты смотришь на клавиатуру, а не на экран. Каждый взгляд вниз сбивает мысль.',
  path: {
    module: 'Модуль',
    title: '15 модулей. От А и О до цифр.',
    // Grouped the way the pinned section lights the keys up
    stages: [
      { title: 'Домашний ряд', text: 'Пальцы находят опору на А и О и больше не ищут клавиши глазами.' },
      { title: 'Верхний ряд', text: 'Выходы наверх и обратно, без потери домашней позиции.' },
      { title: 'Нижний ряд', text: 'Самые неудобные движения превращаются в привычку.' },
      { title: 'Заглавные, знаки и цифры', text: 'Пунктуация и цифры, чтобы печатать настоящие тексты и код.' },
    ],
  },
  diagnostic: {
    eyebrow: 'Диагностика',
    title: 'Одна минута, и мы знаем твои слабые места.',
    fast: 'быстро',
    mid: 'средне',
    slow: 'медленно',
    speed: 'скорость',
    accuracy: 'точность',
    rhythm: 'ровность ритма',
    bigrams: 'Медленные сочетания',
  },
  adaptive: {
    eyebrow: 'Адаптивные тренировки',
    title: 'Упражнения из твоих же ошибок.',
    weakKeys: 'Слабые клавиши',
    drill: 'Упражнение',
  },
  progress: {
    eyebrow: 'Прогресс',
    title: (first: number, last: number) =>
      `Цель по скорости растёт с ${first} до ${last} слов в минуту за 15 модулей`,
    text: (first: number, last: number) =>
      `Начинаешь с цели ${first}. К последнему модулю она вырастает до ${last}.`,
    firstModule: 'Модуль 1',
    lastModule: 'Модуль 15',
  },
  languages: { eyebrow: 'Два языка', title: ['ЙЦУКЕН и QWERTY', 'в одном тренажёре.'] },
  details: {
    eyebrow: 'Детали',
    title: ['Мелочи, которые', 'приятно чувствовать.'],
    sound: { title: 'Звук настоящей механики.', text: 'Thock, clicky или тихий ноутбук. Синтезируется прямо в браузере.' },
    theme: { title: 'Тёмная тема.', text: 'Для вечерних тренировок.' },
    layout: { title: 'Авто-раскладка.', text: 'Забыл переключить язык? Тренажёр поймёт.' },
    zen: { title: 'Zen-режим.', text: 'Интерфейс исчезает, пока ты печатаешь.' },
    cloud: { title: 'Облако.', text: 'Прогресс с тобой на любом устройстве.' },
    streak: { title: 'Серия дней.', text: 'Календарь, который не хочется прерывать.' },
    keys: { title: 'Руки не уходят с клавиатуры.', text: 'Всё управление на горячих клавишах.' },
    quiet: 'Тихий',
    pressKey: 'Нажми на клавишу',
    pressKeyLabel: 'Нажми, чтобы услышать звук',
    themeWord: 'печатай',
    zenWord: 'тишина',
    layoutLabel: 'ghbdtn превращается в привет',
    synced: 'синхронизировано',
    streakBadge: 'Серия 21 день',
    shortcuts: { pause: 'пауза и настройки', restart: 'начать заново', hints: 'сменить подсказки' },
  },
  final: {
    eyebrow: 'Начни с диагностики за минуту',
    press: 'Нажми',
    // Russian puts a comma after the key, English does not
    comma: ',',
    toStart: 'чтобы начать.',
    touch: ['Начни', 'прямо сейчас.'],
    enterLabel: 'Enter — открыть тренажёр',
    sub: 'Бесплатно. Без установки. Прямо в браузере.',
  },
  footer: {
    tagline: ['Тренажёр слепой печати', 'для русского и английского.'],
    links: 'Ссылки в подвале',
    trainer: 'Тренажёр',
    lessons: 'Уроки',
    profile: 'Профиль и статистика',
    how: 'Как это работает',
    modules: '15 модулей',
    weakMap: 'Карта слабых клавиш',
    wpm: 'Прогресс в WPM',
    details: 'Детали',
    community: 'Сообщество',
    report: 'Сообщить об ошибке',
    madeBy: 'Сделано W1ns.',
    free: 'Бесплатно',
    browser: 'Работает в браузере',
    type: 'Напечатай',
  },
};

export type Copy = typeof ru;

const en: Copy = {
  meta: { title: 'Keylift — learn to touch type in English and Russian' },
  nav: {
    home: 'Keylift, home',
    sections: 'Sections',
    path: 'How it works',
    diagnostic: 'Diagnostic',
    progress: 'Progress',
    switchLang: 'Переключить на русский',
  },
  cta: { start: 'Start typing', open: 'Open the trainer' },
  layoutName: 'English · QWERTY',
  hero: { line1: 'Type without looking.', line2: 'Faster than you think.', hint: 'Press any key' },
  problem: 'You look at the keyboard, not at the screen. Every glance down breaks your thought.',
  path: {
    module: 'Module',
    title: '15 modules. From F and J to numbers.',
    stages: [
      { title: 'Home row', text: 'Your fingers settle on F and J and stop hunting for keys.' },
      { title: 'Top row', text: 'Reach up and come back without losing the home position.' },
      { title: 'Bottom row', text: 'The most awkward moves become a habit.' },
      { title: 'Capitals, symbols and numbers', text: 'Punctuation and digits, so you can type real texts and code.' },
    ],
  },
  diagnostic: {
    eyebrow: 'Diagnostic',
    title: 'One minute, and we know your weak spots.',
    fast: 'fast',
    mid: 'medium',
    slow: 'slow',
    speed: 'speed',
    accuracy: 'accuracy',
    rhythm: 'steady rhythm',
    bigrams: 'Slow letter pairs',
  },
  adaptive: {
    eyebrow: 'Adaptive practice',
    title: 'Drills made from your own mistakes.',
    weakKeys: 'Weak keys',
    drill: 'Drill',
  },
  progress: {
    eyebrow: 'Progress',
    title: (first, last) => `The target speed grows from ${first} to ${last} words per minute over 15 modules`,
    text: (first, last) => `Your first target is ${first}. By the last module it grows to ${last}.`,
    firstModule: 'Module 1',
    lastModule: 'Module 15',
  },
  languages: { eyebrow: 'Two languages', title: ['QWERTY and ЙЦУКЕН', 'in one trainer.'] },
  details: {
    eyebrow: 'Details',
    title: ['Small things', 'that feel good.'],
    sound: { title: 'The sound of a real mechanical board.', text: 'Thock, clicky or a quiet laptop. Synthesised right in the browser.' },
    theme: { title: 'Dark theme.', text: 'For evening practice.' },
    layout: { title: 'Auto layout.', text: 'Forgot to switch the language? The trainer gets it.' },
    zen: { title: 'Zen mode.', text: 'The interface disappears while you type.' },
    cloud: { title: 'Cloud.', text: 'Your progress on every device.' },
    streak: { title: 'Day streak.', text: 'A calendar you will not want to break.' },
    keys: { title: 'Hands stay on the keyboard.', text: 'Everything has a shortcut.' },
    quiet: 'Quiet',
    pressKey: 'Press the key',
    pressKeyLabel: 'Press to hear the sound',
    themeWord: 'typing',
    zenWord: 'silence',
    layoutLabel: 'руддщ turns into hello',
    synced: 'synced',
    streakBadge: '21-day streak',
    shortcuts: { pause: 'pause and settings', restart: 'start over', hints: 'change hints' },
  },
  final: {
    eyebrow: 'Start with a one-minute diagnostic',
    press: 'Press',
    comma: '',
    toStart: 'to start.',
    touch: ['Start', 'right now.'],
    enterLabel: 'Enter: open the trainer',
    sub: 'Free. No install. English lessons, menus in Russian for now.',
  },
  footer: {
    tagline: ['A touch typing trainer', 'for English and Russian.'],
    links: 'Footer links',
    trainer: 'Trainer',
    lessons: 'Lessons',
    profile: 'Profile and stats',
    how: 'How it works',
    modules: '15 modules',
    weakMap: 'Map of weak keys',
    wpm: 'Progress in WPM',
    details: 'Details',
    community: 'Community',
    report: 'Report a bug',
    madeBy: 'Made by W1ns.',
    free: 'Free',
    browser: 'Works in the browser',
    type: 'Type',
  },
};

export const COPY: Record<Language, Copy> = { ru, en };

/* ---------- Demo data for the keyboards: one set per layout ---------- */

/** Characters each path stage introduces */
export const STAGE_CHARS: Record<Language, string[]> = {
  ru: ['фывапролджэ ', 'йцукенгшщзхъё', 'ячсмитьбю.', ',-1234567890'],
  en: ['asdfghjkl; ', 'qwertyuiop', 'zxcvbnm,.', '?:"-1234567890'],
};

export const SLOW_BIGRAMS: Record<Language, string[]> = {
  ru: ['ст', 'пр', 'щи', 'ъе', 'нн'],
  en: ['qu', 'ex', 'za', 'mp', 'ct'],
};

/** Every weak key has to appear in the drill */
export const WEAK_DEMO: Record<Language, { keys: string[]; drill: string }> = {
  ru: { keys: ['щ', 'ж', 'э', 'х', 'ц'], drill: 'щи жэ эхо щит цех жест эра щука' },
  en: { keys: ['q', 'z', 'x', 'p', 'b'], drill: 'quiz box zip pixel bop zebra apex' },
};

/** What comes out when the wrong layout is on */
export const WRONG_LAYOUT: Record<Language, { typed: string; meant: string }> = {
  ru: { typed: 'ghbdtn', meant: 'привет' },
  en: { typed: 'руддщ', meant: 'hello' },
};

// Demo heatmap: a believable "first diagnostic" picture
function stat(hits: number, errors: number, avgMs: number): KeyAggregate {
  return { hits, errors, totalTimeMs: hits * avgMs, timedHits: hits };
}

export const DEMO_KEY_METRICS: Record<Language, Record<string, KeyAggregate>> = {
  ru: {
    а: stat(40, 0, 150), о: stat(42, 0, 150), в: stat(30, 0, 170), л: stat(28, 1, 180),
    ы: stat(20, 1, 220), д: stat(22, 0, 200), п: stat(24, 1, 210), р: stat(26, 0, 190),
    е: stat(35, 1, 190), н: stat(33, 1, 200), к: stat(25, 1, 230), г: stat(14, 1, 260),
    т: stat(34, 1, 200), и: stat(30, 0, 190), с: stat(28, 2, 240), м: stat(18, 1, 260),
    у: stat(16, 2, 290), ш: stat(10, 2, 330), щ: stat(6, 2, 420), з: stat(10, 1, 300),
    ж: stat(8, 2, 380), э: stat(5, 2, 450), х: stat(6, 2, 410), ц: stat(7, 2, 400),
    й: stat(8, 1, 350), я: stat(14, 1, 280), ч: stat(9, 2, 360), б: stat(10, 1, 300),
    ю: stat(5, 2, 430), ь: stat(12, 1, 290), ф: stat(4, 2, 460), ъ: stat(2, 1, 520),
  },
  en: {
    f: stat(24, 0, 150), j: stat(8, 0, 160), d: stat(30, 0, 170), k: stat(12, 1, 180),
    s: stat(36, 1, 200), l: stat(26, 0, 200), a: stat(42, 1, 200), g: stat(16, 1, 220),
    h: stat(32, 0, 190), e: stat(50, 1, 170), r: stat(34, 1, 190), t: stat(44, 0, 180),
    i: stat(38, 0, 200), o: stat(40, 1, 210), u: stat(18, 1, 230), n: stat(36, 1, 200),
    w: stat(14, 2, 290), y: stat(12, 1, 300), m: stat(16, 1, 250), c: stat(18, 2, 270),
    v: stat(10, 1, 260), b: stat(9, 2, 350), p: stat(12, 2, 370), x: stat(4, 2, 430),
    z: stat(3, 1, 460), q: stat(2, 1, 480),
  },
};

// Target speed of each course: the first lesson, then the last lesson of each module.
// These are the trainer's real numbers; a test compares them with the curriculum.
export const TARGET_WPM_BY_MODULE: Record<Language, number[]> = {
  ru: [14, 20, 22, 24, 26, 28, 28, 30, 30, 32, 32, 34, 36, 40, 44, 55],
  en: [16, 22, 24, 26, 28, 30, 32, 34, 36, 38, 38, 38, 40, 42, 46, 60],
};
