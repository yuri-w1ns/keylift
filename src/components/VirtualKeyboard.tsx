import React, { useMemo } from 'react';
import { findKeyForChar, KEYBOARD_ROWS } from '../data/keyboardLayouts';
import type { GuideLevel, KeyAggregate, KeyDef, Language } from '../types';
import { HandOverlay } from './HandGuide';

interface VirtualKeyboardProps {
  language: Language;
  mode?: 'practice' | 'heatmap';
  guideLevel?: GuideLevel;
  expectedChar?: string | null;
  pressedCodes?: Set<string>;
  errorCode?: string | null;
  keyMetrics?: Record<string, KeyAggregate>;
  heatmapMetric?: 'errors' | 'speed';
}

function getHeatmapColor(
  keyDef: KeyDef,
  language: Language,
  keyMetrics: Record<string, KeyAggregate>,
  heatmapMetric: 'errors' | 'speed'
): { bg: string; border: string; text: string; badge?: string; title?: string; isUnstudied?: boolean } | null {
  const mapping = keyDef[language];
  if (!mapping || keyDef.isModifier || mapping.base === ' ') return null;

  const stat = keyMetrics[mapping.base.toLowerCase()];
  if (!stat || stat.hits === 0) {
    return {
      bg: 'transparent',
      border: 'var(--border-strong)',
      text: 'var(--ink-ghost)',
      title: `${mapping.base.toUpperCase()}: ещё не изучена`,
      isUnstudied: true,
    };
  }

  const avgMs =
    stat.timedHits !== undefined
      ? stat.timedHits > 0
        ? Math.round(stat.totalTimeMs / stat.timedHits)
        : 0
      : Math.round(stat.totalTimeMs / stat.hits);
  const errPct = Math.round((stat.errors / stat.hits) * 100);
  const title = `${mapping.base.toUpperCase()} · ${stat.hits} нажатий · ${avgMs > 0 ? `${avgMs} мс` : '—'} · ${errPct}% ошибок`;

  if (heatmapMetric === 'errors') {
    if (errPct === 0) {
      return {
        bg: 'var(--zone-middle-bg)',
        border: 'var(--zone-middle-border)',
        text: 'var(--zone-middle-ink)',
        badge: '0%',
        title,
      };
    }
    if (errPct <= 4) {
      return {
        bg: 'var(--zone-ring-bg)',
        border: 'var(--zone-ring-border)',
        text: 'var(--zone-ring-ink)',
        badge: `${errPct}%`,
        title,
      };
    }
    return {
      bg: 'var(--zone-pinky-bg)',
      border: 'var(--zone-pinky-border)',
      text: 'var(--zone-pinky-ink)',
      badge: `${errPct}%`,
      title,
    };
  }

  if (avgMs === 0) {
    return {
      bg: 'var(--bg-subtle)',
      border: 'var(--border-hairline)',
      text: 'var(--ink-muted)',
      title,
    };
  }

  if (avgMs <= 165) {
    return {
      bg: 'var(--zone-middle-bg)',
      border: 'var(--zone-middle-border)',
      text: 'var(--zone-middle-ink)',
      badge: `${avgMs}`,
      title,
    };
  }
  if (avgMs <= 245) {
    return {
      bg: 'var(--zone-ring-bg)',
      border: 'var(--zone-ring-border)',
      text: 'var(--zone-ring-ink)',
      badge: `${avgMs}`,
      title,
    };
  }
  return {
    bg: 'var(--zone-pinky-bg)',
    border: 'var(--zone-pinky-border)',
    text: 'var(--zone-pinky-ink)',
    badge: `${avgMs}`,
    title,
  };
}

export const VirtualKeyboard: React.FC<VirtualKeyboardProps> = ({
  language,
  mode = 'practice',
  guideLevel = 'full',
  expectedChar = null,
  pressedCodes,
  errorCode = null,
  keyMetrics = {},
  heatmapMetric = 'speed',
}) => {
  const targetLookup = useMemo(() => {
    if (mode !== 'practice' || !expectedChar) return null;
    return findKeyForChar(expectedChar, language);
  }, [mode, expectedChar, language]);

  // Rainbow finger zones ONLY when explicitly in 'zones' mode!
  const showZones = mode === 'practice' && guideLevel === 'zones';
  const showHandOverlay = mode === 'practice' && guideLevel === 'full';

  return (
    <div
      className={`keyboard-board ${mode === 'heatmap' ? 'keyboard-board--framed' : ''}`}
      role="img"
      aria-label="Виртуальная клавиатура"
    >
      {KEYBOARD_ROWS.map((row, rowIdx) => (
        <div key={rowIdx} className="keyboard-row">
          {row.map((keyDef) => {
            const mapping = keyDef[language];
            const isTarget =
              mode === 'practice' &&
              (targetLookup?.key.code === keyDef.code || targetLookup?.shiftKeyCode === keyDef.code);
            const isPressed = pressedCodes?.has(keyDef.code) ?? false;
            const isError = errorCode === keyDef.code;

            const heatStyle =
              mode === 'heatmap'
                ? getHeatmapColor(keyDef, language, keyMetrics, heatmapMetric)
                : null;

            const classes = [
              'keycap',
              keyDef.isModifier ? 'keycap--modifier' : '',
              showZones ? `keycap--zoned zone-${keyDef.zone}` : '',
              isTarget ? `keycap--target zone-${keyDef.zone}` : '',
              isPressed ? 'keycap--pressed' : '',
              isError ? 'keycap--error' : '',
              mode === 'heatmap' ? 'keycap--heatmap' : '',
              heatStyle?.isUnstudied ? 'keycap--unstudied' : '',
            ]
              .filter(Boolean)
              .join(' ');

            let mainText = keyDef.label ?? '';
            let subText = '';

            if (!keyDef.isModifier && mapping) {
              if (keyDef.code === 'Space') {
                mainText = language === 'ru' ? 'Пробел' : 'Space';
              } else {
                mainText = mapping.base.toUpperCase();
                if (mapping.shift && !/[а-яёa-z]/i.test(mapping.base)) {
                  subText = mapping.shift;
                  mainText = mapping.base;
                }
              }
            }

            return (
              <div
                key={keyDef.code}
                className={classes}
                style={{
                  flex: keyDef.widthU,
                  ...(heatStyle
                    ? {
                        backgroundColor: heatStyle.bg,
                        borderColor: heatStyle.border,
                        color: heatStyle.text,
                      }
                    : {}),
                }}
                title={heatStyle?.title}
                data-code={keyDef.code}
              >
                {subText && <span className="keycap__sub">{subText}</span>}
                <span className="keycap__main">{mainText}</span>
                {heatStyle?.badge && (
                  <span className="keycap__heat-badge">{heatStyle.badge}</span>
                )}
                {keyDef.isHomeRowBump && <span className="keycap__bump" />}
              </div>
            );
          })}
        </div>
      ))}

      {showHandOverlay && <HandOverlay language={language} expectedChar={expectedChar} />}
    </div>
  );
};
