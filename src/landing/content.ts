import type { KeyAggregate } from '../types';

export const APP_URL = '/app';
export const DIAGNOSTIC_URL = '/app/diagnostic';

export const NAV_LINKS = [
  { href: '#path', label: 'Как это работает' },
  { href: '#diagnostic', label: 'Диагностика' },
  { href: '#progress', label: 'Прогресс' },
];

// 15 modules, grouped the way the sticky "path" section will light them up
export const PATH_STAGES = [
  { range: '01–05', title: 'Домашний ряд', keys: 'Ф Ы В А П Р О Л Д Ж Э', text: 'Пальцы находят опору на А и О и больше не ищут клавиши глазами.' },
  { range: '06–10', title: 'Верхний ряд', keys: 'Й Ц У К Е Н Г Ш Щ З Х Ъ', text: 'Выходы наверх и обратно, без потери домашней позиции.' },
  { range: '11–13', title: 'Нижний ряд', keys: 'Я Ч С М И Т Ь Б Ю', text: 'Самые неудобные движения превращаются в привычку.' },
  { range: '14–15', title: 'Заглавные, знаки и цифры', keys: 'Shift , . 1 2 3', text: 'Пунктуация и цифры, чтобы печатать настоящие тексты и код.' },
];

export const SLOW_BIGRAMS = ['ст', 'пр', 'щи', 'ъе', 'нн'];

// Demo heatmap: a believable "first diagnostic" picture
function stat(hits: number, errors: number, avgMs: number): KeyAggregate {
  return { hits, errors, totalTimeMs: hits * avgMs, timedHits: hits };
}

export const DEMO_KEY_METRICS: Record<string, KeyAggregate> = {
  а: stat(40, 0, 150), о: stat(42, 0, 150), в: stat(30, 0, 170), л: stat(28, 1, 180),
  ы: stat(20, 1, 220), д: stat(22, 0, 200), п: stat(24, 1, 210), р: stat(26, 0, 190),
  е: stat(35, 1, 190), н: stat(33, 1, 200), к: stat(25, 1, 230), г: stat(14, 1, 260),
  т: stat(34, 1, 200), и: stat(30, 0, 190), с: stat(28, 2, 240), м: stat(18, 1, 260),
  у: stat(16, 2, 290), ш: stat(10, 2, 330), щ: stat(6, 2, 420), з: stat(10, 1, 300),
  ж: stat(8, 2, 380), э: stat(5, 2, 450), х: stat(6, 2, 410), ц: stat(7, 2, 400),
  й: stat(8, 1, 350), я: stat(14, 1, 280), ч: stat(9, 2, 360), б: stat(10, 1, 300),
  ю: stat(5, 2, 430), ь: stat(12, 1, 290), ф: stat(4, 2, 460), ъ: stat(2, 1, 520),
};

export const PROGRESS_POINTS = [18, 21, 24, 23, 28, 31, 34, 33, 38, 41, 44, 47, 46, 51, 55, 58, 61, 64];

export const DETAILS = [
  { title: 'Звук свитчей', text: 'Thock, clicky или тихий ноутбук.' },
  { title: 'Zen-режим', text: 'Интерфейс исчезает, пока ты печатаешь.' },
  { title: 'Авто-раскладка', text: 'Учись на ЙЦУКЕН, даже если в системе стоит EN.' },
  { title: 'Облако', text: 'Прогресс сохраняется между устройствами.' },
  { title: 'Тёмная тема', text: 'Для вечерних тренировок.' },
];
