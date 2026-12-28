import {
  Check,
  Cloud,
  Database,
  Download,
  Edit3,
  Flame,
  MoreHorizontal,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
} from 'lucide-react';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { getAllLessons, getRecommendedLessonForLevel } from '../data/course';
import { useApp } from '../store/AppContext';
import type { DailyActivity, Language, SessionLog, SkillLevel } from '../types';
import { UserAvatar } from './UserAvatar';

function formatProviderLabel(provider?: string): string | null {
  if (!provider) return null;
  if (provider === 'google') return 'Google';
  if (provider === 'github') return 'GitHub';
  if (provider === 'email') return 'Email';
  return provider;
}

interface ProfileViewProps {
  onOpenNewProfile: () => void;
  onOpenEditProfile: () => void;
  onOpenAuth: () => void;
}

const LEVEL_NAMES: Record<SkillLevel, string> = {
  zero: 'Базовый',
  beginner: 'Новичок',
  advanced: 'Продвинутый',
};

const MONTH_SHORT = ['Янв', 'Фев', 'Мар', 'Апр', 'Май', 'Июн', 'Июл', 'Авг', 'Сен', 'Окт', 'Ноя', 'Дек'];

function pluralizeRu(n: number, one: string, few: string, many: string): string {
  const abs = Math.abs(n) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return many;
  if (last > 1 && last < 5) return few;
  if (last === 1) return one;
  return many;
}

function formatTimeConsistent(ms: number): string {
  const totalSec = Math.round(ms / 1000);
  if (totalSec === 0) return '0 мин';
  if (totalSec < 60) return `${totalSec} сек`;
  const mins = Math.round(totalSec / 60);
  if (mins < 60) return `${mins} мин`;
  const hours = Math.floor(mins / 60);
  const remMins = mins % 60;
  return remMins > 0 ? `${hours}ч ${remMins}м` : `${hours}ч`;
}

function formatTodayMinutes(mins: number): string {
  if (mins <= 0) return '0';
  if (mins < 1) return mins.toFixed(1);
  return String(Math.round(mins));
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
  onOpenAuth,
}) => {
  const {
    profiles,
    activeProfile,
    switchProfile,
    streakDays,
    todayMinutes,
    startLesson,
    cloudUser,
    cloudSyncStatus,
    loadDemoHistoryForActiveProfile,
    exportActiveProfileJson,
    importProfileJson,
    setActiveView,
    openOnboarding,
  } = useApp();

  const [langFilter, setLangFilter] = useState<'all' | Language>('all');
  const [menuOpen, setMenuOpen] = useState(false);
  const [hoveredDay, setHoveredDay] = useState<{ date: string; data?: DailyActivity } | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  // Filtered stats for KPIs, chart, and session history (calendar & streak stay unified!)
  const filteredMetrics = useMemo(() => {
    const logs =
      langFilter === 'all'
        ? activeProfile.sessionLogs
        : activeProfile.sessionLogs.filter((l) => l.language === langFilter);

    // Each language is its own course, so "all" shows the one being studied now
    const courseLang = langFilter === 'all' ? activeProfile.language : langFilter;
    const courseLessons = getAllLessons(courseLang);
    const done = new Set(activeProfile.completedLessonIds);
    const completedCount = courseLessons.filter((l) => done.has(l.id)).length;
    const totalCourseLessons = courseLessons.length;

    if (langFilter === 'all') {
      const totalAttempts = activeProfile.totalChars + activeProfile.totalErrors;
      const accuracy =
        totalAttempts > 0
          ? Math.max(0, Math.round((activeProfile.totalChars / totalAttempts) * 100))
          : 100;
      return {
        logs,
        totalTimeMs: activeProfile.totalTimeMs,
        totalChars: activeProfile.totalChars,
        totalErrors: activeProfile.totalErrors,
        accuracy,
        avgWpm: activeProfile.avgWpm,
        bestWpm: activeProfile.bestWpm,
        courseLang,
        completedCount,
        totalCourseLessons,
      };
    }

    const totalTimeMs = logs.reduce((s, l) => s + l.durationMs, 0);
    const totalChars = logs.reduce((s, l) => s + l.charsTyped, 0);
    const totalErrors = logs.reduce((s, l) => s + l.errors, 0);
    const totalAttempts = totalChars + totalErrors;
    const accuracy =
      totalAttempts > 0 ? Math.max(0, Math.round((totalChars / totalAttempts) * 100)) : 100;
    const avgWpm =
      logs.length > 0 ? Math.round(logs.reduce((s, l) => s + l.wpm, 0) / logs.length) : 0;
    const bestWpm = logs.reduce((m, l) => Math.max(m, l.wpm), 0);

    return {
      logs,
      totalTimeMs,
      totalChars,
      totalErrors,
      accuracy,
      avgWpm,
      bestWpm,
      courseLang,
      completedCount,
      totalCourseLessons,
    };
  }, [activeProfile, langFilter]);

  // 14-week (98-day) compact GitHub-style calendar grid
  const heatmapData = useMemo(() => {
    const today = new Date();
    const dayOfWeek = (today.getDay() + 6) % 7; // Mon=0..Sun=6
    const totalWeeks = 14;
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

    const goalMs = activeProfile.dailyGoalMinutes * 60_000;
    const activeDaysCount = Object.values(activeProfile.dailyActivity).filter(
      (d) => d.chars > 0
    ).length;

    return { weeks, monthLabels, activeDaysCount, goalMs };
  }, [activeProfile.dailyActivity, activeProfile.dailyGoalMinutes]);

  const chartSessions = useMemo(() => {
    return filteredMetrics.logs.slice(0, 16).reverse();
  }, [filteredMetrics.logs]);

  const handleExport = () => {
    const json = exportActiveProfileJson();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `keylift-${activeProfile.name.toLowerCase().replace(/\s+/g, '-')}.json`;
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

  const handleReplaySession = (log: SessionLog) => {
    if (log.stepKind === 'phrases') {
      setActiveView('english');
      return;
    }
    const found = getAllLessons(log.language).find((l) => l.id === log.lessonId);
    if (found) {
      startLesson(found);
      return;
    }
    const fallback = getRecommendedLessonForLevel(log.language, activeProfile.level);
    startLesson(fallback);
  };

  const getCellLevelClass = (data?: DailyActivity): string => {
    if (!data || data.chars === 0) return '';
    const goalMet = data.durationMs >= heatmapData.goalMs;
    if (goalMet) return 'heatmap-cell--l4 heatmap-cell--goal';
    if (data.chars < 150) return 'heatmap-cell--l1';
    if (data.chars < 400) return 'heatmap-cell--l2';
    if (data.chars < 800) return 'heatmap-cell--l3';
    return 'heatmap-cell--l4';
  };

  const goalCompletedToday = todayMinutes >= activeProfile.dailyGoalMinutes;

  return (
    <div className="profile-container">
      {/* 1. Single-Row Profile Header */}
      <div className="profile-header">
        <div className="profile-identity">
          {cloudUser ? (
            <button
              type="button"
              className="profile-identity__avatar-btn"
              onClick={onOpenAuth}
              title="Аккаунт и облачная синхронизация"
              aria-label="Открыть настройки аккаунта"
            >
              <UserAvatar
                size={48}
                avatarUrl={cloudUser.avatarUrl}
                name={cloudUser.fullName ?? activeProfile.name}
                email={cloudUser.email}
                accentColor={activeProfile.accentColor}
              />
            </button>
          ) : (
            <span
              className="profile-identity__dot"
              style={{ backgroundColor: activeProfile.accentColor }}
            />
          )}
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <h1 style={{ fontSize: '1.5rem' }}>
                {cloudUser?.fullName || activeProfile.name}
              </h1>
              {cloudUser?.fullName &&
                activeProfile.name !== 'Мой профиль' &&
                activeProfile.name !== cloudUser.fullName && (
                  <span className="step-badge" style={{ height: 22, fontSize: '0.7rem' }}>
                    {activeProfile.name}
                  </span>
                )}
            </div>
            {cloudUser?.email && (
              <div className="profile-identity__email">
                <span>{cloudUser.email}</span>
                {cloudUser.emailVerified && (
                  <ShieldCheck
                    size={13}
                    style={{ color: 'var(--status-success)', flexShrink: 0 }}
                    aria-label="Почта подтверждена"
                  />
                )}
                {formatProviderLabel(cloudUser.provider) && (
                  <span className="profile-identity__provider">
                    {formatProviderLabel(cloudUser.provider)}
                  </span>
                )}
              </div>
            )}
            <p className="profile-identity__sub tabular">
              <span>{LEVEL_NAMES[activeProfile.level]}</span>
              <span>·</span>
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Flame
                  size={13}
                  style={{ color: streakDays > 0 ? '#EA4335' : 'var(--ink-ghost)' }}
                />
                <span>Серия {streakDays} дн.</span>
              </span>
              <span>·</span>
              <span style={goalCompletedToday ? { color: 'var(--status-success)', fontWeight: 560 } : undefined}>
                Сегодня {formatTodayMinutes(todayMinutes)} / {activeProfile.dailyGoalMinutes} мин
              </span>
            </p>
          </div>
        </div>

        <div className="profile-header__actions">
          <div className="segmented-control" role="group" aria-label="Фильтр статистики по языку">
            {(['all', 'ru', 'en'] as const).map((code) => (
              <button
                key={code}
                type="button"
                id={`profile-filter-${code}`}
                className={`segmented-control__btn ${
                  langFilter === code ? 'segmented-control__btn--active' : ''
                }`}
                onClick={() => setLangFilter(code)}
              >
                {code === 'all' ? 'Все' : code.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            id="profile-cloud-btn"
            className="cloud-status-btn"
            onClick={onOpenAuth}
            title={
              cloudUser
                ? `Облако: ${cloudUser.email}`
                : 'Войти и сохранить прогресс в облаке'
            }
          >
            {cloudUser ? (
              <span
                className={`cloud-status-dot ${
                  cloudSyncStatus === 'synced'
                    ? 'cloud-status-dot--synced'
                    : cloudSyncStatus === 'syncing'
                      ? 'cloud-status-dot--syncing'
                      : cloudSyncStatus === 'error'
                        ? 'cloud-status-dot--error'
                        : ''
                }`}
              />
            ) : (
              <Cloud size={14} />
            )}
            <span>
              {cloudUser
                ? cloudSyncStatus === 'syncing'
                  ? 'Синхр…'
                  : 'Облако'
                : 'Облако'}
            </span>
          </button>

          <div className="profile-chip-wrap" ref={menuRef}>
            <button
              type="button"
              id="profile-more-btn"
              className="icon-btn"
              style={{ border: '1px solid var(--border-hairline)', borderRadius: 'var(--radius-pill)', width: 34, height: 34 }}
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Действия профиля"
              aria-expanded={menuOpen}
            >
              <MoreHorizontal size={16} />
            </button>

            {menuOpen && (
              <div className="profile-dropdown" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  id="menu-cloud-btn"
                  className="profile-dropdown__item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenAuth();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Cloud size={14} />
                    <span>{cloudUser ? 'Облачный аккаунт' : 'Аккаунт и облако'}</span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  id="edit-profile-btn"
                  className="profile-dropdown__item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenEditProfile();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Edit3 size={14} />
                    <span>Настройки профиля</span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  id="replay-wizard-btn"
                  className="profile-dropdown__item"
                  onClick={() => {
                    setMenuOpen(false);
                    openOnboarding();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Sparkles size={14} />
                    <span>Пройти знакомство заново</span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  id="add-profile-btn"
                  className="profile-dropdown__item"
                  onClick={() => {
                    setMenuOpen(false);
                    onOpenNewProfile();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Plus size={14} />
                    <span>Новый профиль</span>
                  </span>
                </button>

                {profiles.length > 1 && (
                  <>
                    <div className="profile-dropdown__divider" />
                    <div className="profile-dropdown__section">Переключить профиль</div>
                    {profiles.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        role="menuitem"
                        className={`profile-dropdown__item ${
                          p.id === activeProfile.id ? 'profile-dropdown__item--active' : ''
                        }`}
                        onClick={() => {
                          switchProfile(p.id);
                          setMenuOpen(false);
                        }}
                      >
                        <span>{p.name}</span>
                        {p.id === activeProfile.id && <Check size={14} />}
                      </button>
                    ))}
                  </>
                )}

                <div className="profile-dropdown__divider" />

                <button
                  type="button"
                  role="menuitem"
                  className="profile-dropdown__item"
                  onClick={() => {
                    setMenuOpen(false);
                    handleExport();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Download size={14} />
                    <span>Экспорт JSON</span>
                  </span>
                </button>

                <button
                  type="button"
                  role="menuitem"
                  className="profile-dropdown__item"
                  onClick={() => {
                    setMenuOpen(false);
                    fileInputRef.current?.click();
                  }}
                >
                  <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Upload size={14} />
                    <span>Импорт JSON</span>
                  </span>
                </button>

                {import.meta.env.DEV && (
                  <>
                    <div className="profile-dropdown__divider" />
                    <button
                      type="button"
                      role="menuitem"
                      id="load-demo-history-btn"
                      className="profile-dropdown__item"
                      onClick={() => {
                        setMenuOpen(false);
                        loadDemoHistoryForActiveProfile();
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--ink-muted)' }}>
                        <Database size={14} />
                        <span>Демо-данные (dev)</span>
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              style={{ display: 'none' }}
              onChange={handleImportFile}
            />
          </div>
        </div>
      </div>

      {importStatus && (
        <div
          className="layout-alert-pill"
          style={{
            background: 'var(--zone-index-bg)',
            borderColor: 'var(--zone-index-border)',
            color: 'var(--zone-index-ink)',
          }}
        >
          <span>{importStatus}</span>
        </div>
      )}

      {/* 2. Hero metric: one big number, everything else whispers */}
      <section className="profile-hero" aria-label="Главная метрика">
        <div className="profile-hero__number">
          <span className="profile-hero__value">{filteredMetrics.avgWpm}</span>
          <span className="profile-hero__unit">WPM</span>
        </div>
        <p className="profile-hero__caption">средняя скорость · рекорд {filteredMetrics.bestWpm}</p>
        <div className="profile-hero__progress" aria-hidden="true">
          <span
            style={{
              width: `${
                filteredMetrics.totalCourseLessons > 0
                  ? Math.round((filteredMetrics.completedCount / filteredMetrics.totalCourseLessons) * 100)
                  : 0
              }%`,
            }}
          />
        </div>
        <p className="profile-hero__meta">
          <span>Точность {filteredMetrics.accuracy}%</span>
          <span
            title="Учитывается только чистое время набора — простой на сайте, уход со вкладки и паузы > 3 сек не засчитываются"
          >
            {formatTimeConsistent(filteredMetrics.totalTimeMs)} печати
          </span>
          <span>
            Курс {filteredMetrics.courseLang.toUpperCase()}: {filteredMetrics.completedCount} / {filteredMetrics.totalCourseLessons}
          </span>
          <span>
            {filteredMetrics.logs.length}{' '}
            {pluralizeRu(filteredMetrics.logs.length, 'сессия', 'сессии', 'сессий')}
          </span>
        </p>
      </section>

      {/* 3. Side-by-Side Calendar (14 Weeks) & WPM Trend Chart */}
      <div className="profile-charts-grid">
        <div className="heatmap-card">
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <h2 style={{ fontSize: '1rem' }}>Календарь (14 недель)</h2>
            <span style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>
              {hoveredDay ? (
                <span style={{ color: 'var(--ink-primary)', fontWeight: 520 }}>
                  {hoveredDay.date}:{' '}
                  {hoveredDay.data
                    ? `${formatTimeConsistent(hoveredDay.data.durationMs)} · ${hoveredDay.data.chars} симв.${
                        hoveredDay.data.durationMs >= heatmapData.goalMs ? ' · Цель ✓' : ''
                      }`
                    : 'нет практики'}
                </span>
              ) : (
                `Активных дней: ${heatmapData.activeDaysCount}`
              )}
            </span>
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
                <div
                  className="heatmap-months"
                  style={{ position: 'relative', width: heatmapData.weeks.length * 17 }}
                >
                  {heatmapData.monthLabels.map((m, idx) => (
                    <span
                      key={`${m.label}-${idx}`}
                      style={{ position: 'absolute', left: m.weekIdx * 17 }}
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
                          className={`heatmap-cell ${
                            cell.future ? '' : getCellLevelClass(cell.data)
                          }`}
                          style={cell.future ? { opacity: 0.25 } : undefined}
                          onMouseEnter={() =>
                            setHoveredDay({ date: cell.dateKey, data: cell.data })
                          }
                          onMouseLeave={() => setHoveredDay(null)}
                          title={
                            cell.data
                              ? `${cell.dateKey}: ${cell.data.chars} симв. (${formatTimeConsistent(cell.data.durationMs)})`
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
            <span>Яркий контур — дневная норма ({activeProfile.dailyGoalMinutes} мин)</span>
            <div className="heatmap-legend">
              <span>Меньше</span>
              <span className="heatmap-cell" />
              <span className="heatmap-cell heatmap-cell--l1" />
              <span className="heatmap-cell heatmap-cell--l2" />
              <span className="heatmap-cell heatmap-cell--l3" />
              <span className="heatmap-cell heatmap-cell--l4" />
              <span>Цель</span>
            </div>
          </div>
        </div>

        <div className="heatmap-card">
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
            <h2 style={{ fontSize: '1rem' }}>Динамика скорости</h2>
            <span style={{ fontSize: '0.77rem', color: 'var(--ink-muted)' }}>
              {chartSessions.length >= 2
                ? `последние ${chartSessions.length} сессий`
                : 'нужно от 2 сессий'}
            </span>
          </div>

          {chartSessions.length >= 2 ? (
            <WpmTrendChart sessions={chartSessions} />
          ) : (
            <div
              style={{
                flex: 1,
                minHeight: 145,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '0.84rem',
                color: 'var(--ink-muted)',
                textAlign: 'center',
              }}
            >
              Пройдите ещё пару тренировок — здесь появится график роста WPM со шкалой.
            </div>
          )}
        </div>
      </div>

      {/* 4. Session History with 1-Click Replay */}
      <div className="surface-card surface-card--white" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8 }}>
          <h2 style={{ fontSize: '1rem' }}>История сессий</h2>
          {filteredMetrics.logs.length > 0 && (
            <span style={{ fontSize: '0.78rem', color: 'var(--ink-muted)' }}>
              Нажмите на строку, чтобы перепройти урок
            </span>
          )}
        </div>

        {filteredMetrics.logs.length === 0 ? (
          <p style={{ fontSize: '0.84rem', color: 'var(--ink-muted)' }}>
            Пока нет завершённых сессий. Перейдите во вкладку «Тренировка» и пройдите первый шаг.
          </p>
        ) : (
          <div className="logs-table-wrap">
            <table className="logs-table">
              <thead>
                <tr>
                  <th>Дата</th>
                  <th>Урок</th>
                  <th>Время</th>
                  <th>Символы</th>
                  <th>Скорость</th>
                  <th>Точность</th>
                  <th style={{ width: 42 }} />
                </tr>
              </thead>
              <tbody>
                {filteredMetrics.logs.slice(0, 20).map((log) => (
                  <tr
                    key={log.id}
                    className="session-row--clickable"
                    onClick={() => handleReplaySession(log)}
                    title="Повторить этот урок"
                  >
                    <td className="tabular">
                      {new Date(log.timestamp).toLocaleString('ru-RU', {
                        day: '2-digit',
                        month: 'short',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td style={{ color: 'var(--ink-primary)', fontWeight: 500 }}>
                      <span className="profile-chip__lang" style={{ marginRight: 7 }}>
                        {log.language.toUpperCase()}
                      </span>
                      {log.lessonTitle}
                    </td>
                    <td className="tabular">{(log.durationMs / 1000).toFixed(0)} сек</td>
                    <td className="tabular">{log.charsTyped}</td>
                    <td className="tabular" style={{ fontWeight: 560, color: 'var(--ink-primary)' }}>
                      {log.wpm} WPM
                    </td>
                    <td className="tabular">{log.accuracy}%</td>
                    <td style={{ textAlign: 'right' }}>
                      <span className="session-replay-icon" aria-label="Повторить урок">
                        <RotateCcw size={14} />
                      </span>
                    </td>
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

const WpmTrendChart: React.FC<{ sessions: SessionLog[] }> = ({ sessions }) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const width = 440;
  const height = 148;
  const padLeft = 32;
  const padRight = 14;
  const padTop = 14;
  const padBottom = 24;

  const wpms = sessions.map((s) => s.wpm);
  const rawMin = Math.min(...wpms);
  const rawMax = Math.max(...wpms);

  // Choose clean multiples of 5 or 10 for 3 Y-axis guide ticks
  const yMin = Math.max(0, Math.floor((rawMin - 4) / 5) * 5);
  const yMax = Math.max(yMin + 10, Math.ceil((rawMax + 4) / 5) * 5);
  const yMid = Math.round((yMin + yMax) / 2);
  const yTicks = [yMin, yMid, yMax];

  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const toY = (v: number) =>
    padTop + plotH - ((v - yMin) / Math.max(1, yMax - yMin)) * plotH;

  const coords = sessions.map((s, idx) => ({
    x: padLeft + (idx / Math.max(1, sessions.length - 1)) * plotW,
    y: toY(s.wpm),
    session: s,
  }));

  const points = coords.map((c) => `${c.x},${c.y}`).join(' ');
  const firstDate = new Date(sessions[0].timestamp).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'short',
  });
  const lastDate = new Date(sessions[sessions.length - 1].timestamp).toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'short',
  });

  const activePoint = hoveredIdx !== null ? coords[hoveredIdx] : null;

  return (
    <div style={{ position: 'relative' }}>
      {activePoint && (
        <div className="wpm-chart-tooltip">
          <strong className="tabular">{activePoint.session.wpm} WPM</strong> ·{' '}
          <span className="tabular">{activePoint.session.accuracy}%</span> ·{' '}
          <span>
            {new Date(activePoint.session.timestamp).toLocaleDateString('ru-RU', {
              day: '2-digit',
              month: 'short',
            })}
          </span>
        </div>
      )}

      <svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', height: 152, overflow: 'visible' }}>
        {yTicks.map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border-hairline)"
                strokeDasharray="3 3"
                strokeWidth="1"
              />
              <text
                x={padLeft - 6}
                y={y + 3.5}
                textAnchor="end"
                fontSize="10"
                fontFamily="var(--font-mono)"
                fill="var(--ink-muted)"
              >
                {tick}
              </text>
            </g>
          );
        })}

        <polyline
          fill="none"
          stroke="var(--zone-middle)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={points}
        />

        {coords.map((c, idx) => (
          <g
            key={c.session.id}
            style={{ cursor: 'pointer' }}
            onMouseEnter={() => setHoveredIdx(idx)}
            onMouseLeave={() => setHoveredIdx(null)}
          >
            <circle
              cx={c.x}
              cy={c.y}
              r={hoveredIdx === idx ? 5 : 3.2}
              fill={hoveredIdx === idx ? 'var(--zone-middle)' : 'var(--ink-primary)'}
              stroke="var(--bg-canvas)"
              strokeWidth="1.5"
            />
            <circle cx={c.x} cy={c.y} r="12" fill="transparent" />
          </g>
        ))}

        <text
          x={padLeft}
          y={height - 4}
          textAnchor="start"
          fontSize="10"
          fill="var(--ink-muted)"
        >
          {firstDate}
        </text>
        <text
          x={width - padRight}
          y={height - 4}
          textAnchor="end"
          fontSize="10"
          fill="var(--ink-muted)"
        >
          {lastDate}
        </text>
      </svg>
    </div>
  );
};
