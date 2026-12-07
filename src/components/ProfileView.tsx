import {
  Database,
  Download,
  Edit3,
  Flame,
  Plus,
  RotateCcw,
  Target,
  Upload,
} from 'lucide-react';
import React, { useMemo, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import type { DailyActivity, SkillLevel } from '../types';
import { VirtualKeyboard } from './VirtualKeyboard';

interface ProfileViewProps {
  onOpenNewProfile: () => void;
  onOpenEditProfile: () => void;
}

const LEVEL_NAMES: Record<SkillLevel, string> = {
  zero: 'Полный ноль',
  beginner: 'Новичок',
  advanced: 'Продвинутый',
};

const MONTH_SHORT = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

function formatDurationHuman(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  if (totalSec < 60) return `${totalSec}с`;
  const mins = Math.floor(totalSec / 60);
  if (mins < 60) return `${mins}м`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return `${hours}ч ${remMins}м`;
}

function formatDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  onOpenNewProfile,
  onOpenEditProfile,
}) => {
  const {
    profiles,
    activeProfile,
    switchProfile,
    streakDays,
    todayMinutes,
    startAdaptivePractice,
    loadDemoHistoryForActiveProfile,
    clearActiveProfileHistory,
    exportActiveProfileJson,
    importProfileJson,
  } = useApp();

  const [heatmapMetric, setHeatmapMetric] = useState<'errors' | 'speed'>('errors');
  const [hoveredDay, setHoveredDay] = useState<{ date: string; data?: DailyActivity } | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const lifetimeAccuracy = useMemo(() => {
    const totalAttempts = activeProfile.totalChars + activeProfile.totalErrors;
    if (totalAttempts <= 0) return 100;
    return Math.max(0, Math.round((activeProfile.totalChars / totalAttempts) * 100));
  }, [activeProfile.totalChars, activeProfile.totalErrors]);

  // Build 26 weeks (182 days) GitHub-style calendar grid aligned to Monday
  const heatmapData = useMemo(() => {
    const today = new Date();
    const dayOfWeek = (today.getDay() + 6) % 7; // Mon=0..Sun=6
    const totalWeeks = 26;
    const endSunday = new Date(today);
    endSunday.setDate(today.getDate() + (6 - dayOfWeek));

    const startMonday = new Date(endSunday);
    startMonday.setDate(endSunday.getDate() - totalWeeks * 7 + 1);

    const weeks: Array<Array<{ dateKey: string; future: boolean; data?: DailyActivity }>> = [];
    const monthLabels: Array<{ weekIdx: number; label: string }> = [];
    let lastMonth = -1;

    for (let w = 0; w < totalWeeks; w++) {
      const weekCells: Array<{ dateKey: string; future: boolean; data?: DailyActivity }> = [];
      for (let d = 0; d < 7; d++) {
        const cellDate = new Date(startMonday);
        cellDate.setDate(startMonday.getDate() + w * 7 + d);
        const dateKey = formatDateKey(cellDate);
        const future = cellDate > today;
        if (d === 0 && cellDate.getMonth() !== lastMonth) {
          lastMonth = cellDate.getMonth();
          monthLabels.push({ weekIdx: w, label: MONTH_SHORT[lastMonth] });
        }
        weekCells.push({
          dateKey,
          future,
          data: activeProfile.dailyActivity[dateKey],
        });
      }
      weeks.push(weekCells);
    }

    const activeDaysCount = Object.values(activeProfile.dailyActivity).filter(
      (d) => d.chars > 0
    ).length;

    return { weeks, monthLabels, activeDaysCount };
  }, [activeProfile.dailyActivity]);

  const topWeakKeys = useMemo(() => {
    return Object.entries(activeProfile.keyMetrics)
      .filter(([k, s]) => k !== ' ' && s.hits >= 3)
      .map(([key, stat]) => ({
        key,
        avgMs: Math.round(stat.totalTimeMs / stat.hits),
        errorRate: Math.round((stat.errors / stat.hits) * 100),
        hits: stat.hits,
      }))
      .sort((a, b) => b.errorRate * 8 + b.avgMs - (a.errorRate * 8 + a.avgMs))
      .slice(0, 5);
  }, [activeProfile.keyMetrics]);

  const topWeakBigrams = useMemo(() => {
    return Object.entries(activeProfile.bigramMetrics)
      .filter(([, s]) => s.hits >= 2)
      .map(([bigram, stat]) => ({
        bigram,
        avgMs: Math.round(stat.totalTimeMs / stat.hits),
        errorRate: Math.round((stat.errors / stat.hits) * 100),
        hits: stat.hits,
      }))
      .sort((a, b) => b.errorRate * 8 + b.avgMs - (a.errorRate * 8 + a.avgMs))
      .slice(0, 5);
  }, [activeProfile.bigramMetrics]);

  const wpmSeries = useMemo(() => {
    return activeProfile.sessionLogs
      .slice(0, 20)
      .reverse()
      .map((s) => s.wpm);
  }, [activeProfile.sessionLogs]);

  const handleExport = () => {
    const json = exportActiveProfileJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `keylift-${activeProfile.language}-${activeProfile.name.toLowerCase().replace(/\s+/g, '-')}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const res = importProfileJson(String(reader.result ?? ''));
      setImportStatus(res.ok ? 'Профиль успешно импортирован.' : res.error ?? 'Ошибка импорта.');
      window.setTimeout(() => setImportStatus(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const getCellLevelClass = (data?: DailyActivity): string => {
    if (!data || data.chars === 0) return '';
    if (data.chars < 150) return 'heatmap-cell--l1';
    if (data.chars < 400) return 'heatmap-cell--l2';
    if (data.chars < 800) return 'heatmap-cell--l3';
    return 'heatmap-cell--l4';
  };

  return (
    <div className="page-stack">
      {/* Profile Selector & Action Bar */}
      <div className="page-header-row">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h1 style={{ fontSize: '1.65rem' }}>Профиль и статистика</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            {profiles.map((p) => {
              const isCurrent = p.id === activeProfile.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => switchProfile(p.id)}
                  className="profile-chip"
                  style={
                    isCurrent
                      ? {
                          borderColor: 'var(--ink-primary)',
                          boxShadow: '0 0 0 1px var(--ink-primary)',
                          background: 'var(--bg-surface)',
                        }
                      : undefined
                  }
                >
                  <span
                    className="profile-chip__dot"
                    style={{ backgroundColor: p.accentColor }}
                  />
                  <span className="profile-chip__lang">{p.language.toUpperCase()}</span>
                  <span>{p.name}</span>
                  <span style={{ fontSize: '0.72rem', color: 'var(--ink-muted)' }}>
                    · {LEVEL_NAMES[p.level]}
                  </span>
                </button>
              );
            })}

            <button
              type="button"
              id="add-profile-btn"
              className="btn-secondary"
              style={{ height: 36, padding: '0 14px', fontSize: '0.83rem' }}
              onClick={onOpenNewProfile}
            >
              <Plus size={14} />
              <span>Добавить профиль</span>
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <button
            type="button"
            id="edit-profile-btn"
            className="btn-secondary"
            onClick={onOpenEditProfile}
          >
            <Edit3 size={14} />
            <span>Редактировать</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={handleExport}
            title="Экспортировать профиль в JSON"
          >
            <Download size={14} />
            <span>Экспорт</span>
          </button>

          <button
            type="button"
            className="btn-secondary"
            onClick={() => fileInputRef.current?.click()}
            title="Импортировать профиль из JSON"
          >
            <Upload size={14} />
            <span>Импорт</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
        </div>
      </div>

      {importStatus && (
        <div className="layout-alert-pill" style={{ background: 'var(--zone-index-bg)', borderColor: 'var(--zone-index-border)', color: 'var(--zone-index-ink)' }}>
          <span>{importStatus}</span>
        </div>
      )}

      {/* 5 Lifetime Telemetry Tiles */}
      <div className="stats-strip">
        <div className="stat-tile">
          <span className="stat-tile__label">Общее время печати</span>
          <span className="stat-tile__value">{formatDurationHuman(activeProfile.totalTimeMs)}</span>
          <span className="stat-tile__sub">
            сегодня: {todayMinutes} / {activeProfile.dailyGoalMinutes} мин
          </span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile__label">Всего символов</span>
          <span className="stat-tile__value">{activeProfile.totalChars.toLocaleString('ru-RU')}</span>
          <span className="stat-tile__sub">сессий: {activeProfile.sessionLogs.length}</span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile__label">Ошибки и точность</span>
          <span className="stat-tile__value">{activeProfile.totalErrors}</span>
          <span className="stat-tile__sub">точность за всё время: {lifetimeAccuracy}%</span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile__label">Скорость (лучш. / ср.)</span>
          <span className="stat-tile__value">
            {activeProfile.bestWpm} <span style={{ fontSize: '0.9rem', color: 'var(--ink-muted)' }}>/ {activeProfile.avgWpm}</span>
          </span>
          <span className="stat-tile__sub">слов в минуту (WPM)</span>
        </div>

        <div className="stat-tile">
          <span className="stat-tile__label">Серия дней</span>
          <span className="stat-tile__value" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Flame size={18} style={{ color: streakDays > 0 ? '#EA4335' : 'var(--ink-ghost)' }} />
            <span>{streakDays}</span>
          </span>
          <span className="stat-tile__sub">
            пройдено уроков: {activeProfile.completedLessonIds.length} / 24
          </span>
        </div>
      </div>

      {/* GitHub-Style Contribution Heatmap */}
      <div className="heatmap-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: '1.08rem' }}>Календарь активности печати</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              Активных дней за полгода: {heatmapData.activeDaysCount}
              {hoveredDay && (
                <span style={{ marginLeft: 10, color: 'var(--ink-primary)', fontWeight: 520 }}>
                  · {hoveredDay.date}:{' '}
                  {hoveredDay.data
                    ? `${hoveredDay.data.chars} симв., ${formatDurationHuman(hoveredDay.data.durationMs)}, ошибок ${hoveredDay.data.errors}, до ${hoveredDay.data.bestWpm} WPM`
                    : 'нет практики'}
                </span>
              )}
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <button
              type="button"
              id="load-demo-history-btn"
              className="btn-ghost"
              onClick={loadDemoHistoryForActiveProfile}
              title="Заполнить 120 дней примерами для просмотра графиков и квадратиков"
            >
              <Database size={14} />
              <span>Загрузить демо-историю</span>
            </button>
            {activeProfile.totalChars > 0 && (
              <button
                type="button"
                id="clear-history-btn"
                className="btn-ghost"
                onClick={clearActiveProfileHistory}
              >
                <RotateCcw size={14} />
                <span>Сбросить логи</span>
              </button>
            )}
          </div>
        </div>

        <div className="heatmap-scroll">
          <div className="heatmap-grid-wrap">
            <div className="heatmap-weekdays">
              <span>Пн</span>
              <span />
              <span>Ср</span>
              <span />
              <span>Пт</span>
              <span />
              <span>Вс</span>
            </div>

            <div className="heatmap-columns">
              <div className="heatmap-months" style={{ position: 'relative', width: heatmapData.weeks.length * 16 }}>
                {heatmapData.monthLabels.map((m, idx) => (
                  <span
                    key={`${m.label}-${idx}`}
                    style={{ position: 'absolute', left: m.weekIdx * 16 }}
                  >
                    {m.label}
                  </span>
                ))}
              </div>

              <div className="heatmap-weeks">
                {heatmapData.weeks.map((week, wIdx) => (
                  <div key={wIdx} className="heatmap-week">
                    {week.map((cell) => (
                      <div
                        key={cell.dateKey}
                        className={`heatmap-cell ${cell.future ? '' : getCellLevelClass(cell.data)}`}
                        style={cell.future ? { opacity: 0.28 } : undefined}
                        onMouseEnter={() => setHoveredDay({ date: cell.dateKey, data: cell.data })}
                        onMouseLeave={() => setHoveredDay(null)}
                        title={
                          cell.data
                            ? `${cell.dateKey}: ${cell.data.chars} симв. (${cell.data.sessions} сесс.)`
                            : `${cell.dateKey}: нет записей`
                        }
                      />
                    ))}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        <div className="heatmap-footer">
          <span>Каждый квадратик отражает объём символов за день</span>
          <div className="heatmap-legend">
            <span>Меньше</span>
            <span className="heatmap-cell" />
            <span className="heatmap-cell heatmap-cell--l1" />
            <span className="heatmap-cell heatmap-cell--l2" />
            <span className="heatmap-cell heatmap-cell--l3" />
            <span className="heatmap-cell heatmap-cell--l4" />
            <span>Больше</span>
          </div>
        </div>
      </div>

      {/* Keyboard Weakness Heatmap + Speed Trend */}
      <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
          <div>
            <h2 style={{ fontSize: '1.08rem' }}>Карта точности и скорости клавиш ({activeProfile.language.toUpperCase()})</h2>
            <p style={{ fontSize: '0.8rem', color: 'var(--ink-muted)', marginTop: 2 }}>
              Накопленная статистика по каждой клавише за всё время работы профиля
            </p>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className="segmented-control">
              <button
                type="button"
                className={`segmented-control__btn ${
                  heatmapMetric === 'errors' ? 'segmented-control__btn--active' : ''
                }`}
                onClick={() => setHeatmapMetric('errors')}
              >
                Ошибки (%)
              </button>
              <button
                type="button"
                className={`segmented-control__btn ${
                  heatmapMetric === 'speed' ? 'segmented-control__btn--active' : ''
                }`}
                onClick={() => setHeatmapMetric('speed')}
              >
                Скорость (мс)
              </button>
            </div>
            <button
              type="button"
              className="btn-primary"
              style={{ height: 34, padding: '0 14px', fontSize: '0.82rem' }}
              onClick={startAdaptivePractice}
            >
              <Target size={14} />
              <span>Тренировать слабые места</span>
            </button>
          </div>
        </div>

        <VirtualKeyboard
          language={activeProfile.language}
          mode="heatmap"
          keyMetrics={activeProfile.keyMetrics}
          heatmapMetric={heatmapMetric}
        />
      </div>

      {/* Weakest Keys + Weakest Bigrams + Speed Trend */}
      <div className="two-col-grid">
        <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: '1rem' }}>Проблемные клавиши и сочетания</h3>
          {topWeakKeys.length === 0 && topWeakBigrams.length === 0 ? (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              Пройдите хотя бы один урок или загрузите демо-историю, чтобы увидеть детальный разбор просадок.
            </p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {topWeakKeys.slice(0, 3).map((item) => (
                <div key={item.key} className="weak-row">
                  <span className="weak-row__token">Клавиша {item.key.toUpperCase()}</span>
                  <span className="tabular" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                    {item.avgMs} мс · {item.errorRate}% ошибок ({item.hits}×)
                  </span>
                </div>
              ))}
              {topWeakBigrams.slice(0, 3).map((bg) => (
                <div key={bg.bigram} className="weak-row">
                  <span className="weak-row__token">Связка «{bg.bigram}»</span>
                  <span className="tabular" style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                    {bg.avgMs} мс · {bg.errorRate}% ошибок ({bg.hits}×)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <h3 style={{ fontSize: '1rem' }}>Динамика скорости (последние сессии)</h3>
          {wpmSeries.length >= 2 ? (
            <WpmTrendChart values={wpmSeries} />
          ) : (
            <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
              График появится после завершения минимум двух тренировок.
            </p>
          )}
        </div>
      </div>

      {/* Session Logs Table */}
      <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <h3 style={{ fontSize: '1rem' }}>Журнал тренировок (логи)</h3>
        {activeProfile.sessionLogs.length === 0 ? (
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            Пока нет завершённых сессий. Перейдите во вкладку «Тренировка» и пройдите первый шаг.
          </p>
        ) : (
          <div className="logs-table-wrap">
            <table className="logs-table">
              <thead>
                <tr>
                  <th>Дата и время</th>
                  <th>Урок</th>
                  <th>Время</th>
                  <th>Символы</th>
                  <th>Ошибки</th>
                  <th>Скорость</th>
                  <th>Точность</th>
                </tr>
              </thead>
              <tbody>
                {activeProfile.sessionLogs.slice(0, 25).map((log) => (
                  <tr key={log.id}>
                    <td className="tabular">
                      {new Date(log.timestamp).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>{log.lessonTitle}</td>
                    <td className="tabular">{(log.durationMs / 1000).toFixed(1)}с</td>
                    <td className="tabular">{log.charsTyped}</td>
                    <td className="tabular">{log.errors}</td>
                    <td className="tabular" style={{ fontWeight: 560, color: 'var(--ink-primary)' }}>
                      {log.wpm} WPM
                    </td>
                    <td className="tabular">{log.accuracy}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const WpmTrendChart: React.FC<{ values: number[] }> = ({ values }) => {
  const width = 460;
  const height = 110;
  const min = Math.max(0, Math.min(...values) - 5);
  const max = Math.max(min + 10, Math.max(...values) + 5);
  const span = max - min;

  const coords = values.map((v, i) => {
    const x = (i / Math.max(1, values.length - 1)) * (width - 24) + 12;
    const y = height - 14 - ((v - min) / span) * (height - 28);
    return { x, y, v };
  });

  const points = coords.map((c) => `${c.x},${c.y}`).join(' ');

  return (
    <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 118, overflow: 'visible' }}>
      <line x1="12" y1={height - 14} x2={width - 12} y2={height - 14} stroke="var(--border-hairline)" strokeWidth="1" />
      <line x1="12" y1={height / 2} x2={width - 12} y2={height / 2} stroke="var(--bg-subtle)" strokeWidth="1" />
      <polyline
        fill="none"
        stroke="var(--zone-middle)"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={points}
      />
      {coords.map((c, idx) => (
        <g key={idx}>
          <circle cx={c.x} cy={c.y} r="3.2" fill="var(--ink-primary)" />
          <title>{`${c.v} WPM`}</title>
        </g>
      ))}
    </svg>
  );
};
