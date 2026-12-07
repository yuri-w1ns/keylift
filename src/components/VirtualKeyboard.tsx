import React, { useMemo } from 'react';
import { findKeyForChar, KEYBOARD_ROWS } from '../data/keyboardLayouts';
import type { GuideLevel, KeyAggregate, KeyDef, Language } from '../types';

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
): { bg: string; border: string; text: string; badge?: string; title?: string } | null {
  const mapping = keyDef[language];
  if (!mapping || keyDef.isModifier || mapping.base === ' ') return null;

  const stat = keyMetrics[mapping.base.toLowerCase()];
  if (!stat || stat.hits === 0) {
    return {
      bg: '#F8F9FA',
      border: '#E8EAED',
      text: '#70757A',
      title: `${mapping.base.toUpperCase()}: нет данных`,
    };
  }

  const avgMs = Math.round(stat.totalTimeMs / stat.hits);
  const errPct = Math.round((stat.errors / stat.hits) * 100);
  const title = `${mapping.base.toUpperCase()} · ${stat.hits} нажатий · ${avgMs} мс · ${errPct}% ошибок`;

  if (heatmapMetric === 'errors') {
    if (errPct === 0) {
      return { bg: '#EEF8F1', border: '#A8DAB5', text: '#137333', badge: '0%', title };
    }
    if (errPct <= 4) {
      return { bg: '#FEF9E7', border: '#FDE293', text: '#8C5E00', badge: `${errPct}%`, title };
    }
    return { bg: '#FCE8E6', border: '#F6AEA9', text: '#C5221F', badge: `${errPct}%`, title };
  }

  // Speed metric (ms)
  if (avgMs <= 165) {
    return { bg: '#EEF8F1', border: '#A8DAB5', text: '#137333', badge: `${avgMs}`, title };
  }
  if (avgMs <= 245) {
    return { bg: '#FEF9E7', border: '#FDE293', text: '#8C5E00', badge: `${avgMs}`, title };
  }
  return { bg: '#FCE8E6', border: '#F6AEA9', text: '#C5221F', badge: `${avgMs}`, title };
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

  const showZones = mode === 'practice' && guideLevel !== 'blind';

  return (
    <div className="keyboard-board" role="img" aria-label="Виртуальная клавиатура с цветовыми зонами">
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
              !showZones && mode === 'practice' && keyDef.isModifier ? 'keycap--blind-mod' : '',
              isTarget ? `keycap--target zone-${keyDef.zone}` : '',
              isPressed ? 'keycap--pressed' : '',
              isError ? 'keycap--error' : '',
              mode === 'heatmap' ? 'keycap--heatmap' : '',
            ]
              .filter(Boolean)
              .join(' ');

            let mainText = keyDef.label ?? '';
            let subText = '';
            let secText = '';

            if (!keyDef.isModifier && mapping) {
              if (keyDef.code === 'Space') {
                mainText = language === 'ru' ? 'Пробел' : 'Space';
              } else {
                mainText = mapping.base.toUpperCase();
                if (mapping.shift && !/[а-яёa-z]/i.test(mapping.base)) {
                  subText = mapping.shift;
                  mainText = mapping.base;
                }
                const otherLang = language === 'ru' ? 'en' : 'ru';
                const alt = keyDef[otherLang];
                if (alt && alt.base.toLowerCase() !== mapping.base.toLowerCase() && /^[a-zа-яё]$/i.test(alt.base)) {
                  secText = alt.base.toUpperCase();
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
                        boxShadow: `0 2px 0 ${heatStyle.border}`,
                      }
                    : {}),
                }}
                title={heatStyle?.title}
                data-code={keyDef.code}
              >
                {subText && <span className="keycap__sub">{subText}</span>}
                <span className="keycap__main">{mainText}</span>
                {secText && mode === 'practice' && (
                  <span className="keycap__sec">{secText}</span>
                )}
                {heatStyle?.badge && (
                  <span className="keycap__heat-badge">{heatStyle.badge}</span>
                )}
                {keyDef.isHomeRowBump && <span className="keycap__bump" />}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};
