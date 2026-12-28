import { motion } from 'framer-motion';
import { RotateCcw, Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import type { CreateProfileInput } from '../store/AppContext';
import type { Language, Profile, SkillLevel } from '../types';

interface ProfileModalProps {
  mode: 'create' | 'edit';
  initialProfile?: Profile;
  canDelete?: boolean;
  isCloudSignedIn?: boolean;
  onSave: (input: CreateProfileInput) => void;
  onDelete?: () => void;
  onResetHistory?: () => void | Promise<unknown>;
  onClose: () => void;
}

const ACCENT_OPTIONS = ['#4285F4', '#34A853', '#EA4335', '#F9AB00', '#70757A'];
const DAILY_GOAL_PRESETS = [10, 15, 20, 30];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  mode,
  initialProfile,
  canDelete = false,
  isCloudSignedIn = false,
  onSave,
  onDelete,
  onResetHistory,
  onClose,
}) => {
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [language, setLanguage] = useState<Language>(initialProfile?.language ?? 'ru');
  const [level, setLevel] = useState<SkillLevel>(initialProfile?.level ?? 'zero');
  const [accentColor, setAccentColor] = useState(initialProfile?.accentColor ?? '#4285F4');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    initialProfile?.dailyGoalMinutes ?? 15
  );
  const [englishEnabled, setEnglishEnabled] = useState(
    initialProfile?.englishChoice?.enabled ?? true
  );
  const [confirmReset, setConfirmReset] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim() || 'Мой профиль',
      language,
      level,
      accentColor,
      dailyGoalMinutes,
      englishEnabled,
    });
    onClose();
  };

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="modal-card"
        style={{ maxWidth: 460 }}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: '1.22rem' }}>
              {mode === 'create' ? 'Новый профиль' : 'Настройки профиля'}
            </h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
              <X size={18} />
            </button>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="profile-name-input">
              Имя
            </label>
            <input
              id="profile-name-input"
              className="form-input"
              type="text"
              placeholder="Например: Юрий"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          {mode === 'create' && (
            <div className="form-field">
              <span className="form-label">Стартовая раскладка</span>
              <div className="choice-grid choice-grid--2">
                <button
                  type="button"
                  className={`choice-card ${language === 'ru' ? 'choice-card--active' : ''}`}
                  style={{ padding: '10px 12px' }}
                  onClick={() => setLanguage('ru')}
                >
                  <span className="choice-card__title">Русский (ЙЦУКЕН)</span>
                </button>
                <button
                  type="button"
                  className={`choice-card ${language === 'en' ? 'choice-card--active' : ''}`}
                  style={{ padding: '10px 12px' }}
                  onClick={() => setLanguage('en')}
                >
                  <span className="choice-card__title">English (QWERTY)</span>
                </button>
              </div>
            </div>
          )}

          <div className="form-field">
            <span className="form-label">Уровень подготовки</span>
            <div className="segmented-control" style={{ width: '100%', justifyContent: 'space-between' }}>
              {(
                [
                  { id: 'zero', label: 'Базовый' },
                  { id: 'beginner', label: 'Новичок' },
                  { id: 'advanced', label: 'Продвинутый' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  style={{ flex: 1 }}
                  className={`segmented-control__btn ${
                    level === opt.id ? 'segmented-control__btn--active' : ''
                  }`}
                  onClick={() => setLevel(opt.id)}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <span className="form-label">Дневная цель</span>
            <div className="segmented-control" style={{ width: '100%', justifyContent: 'space-between' }}>
              {DAILY_GOAL_PRESETS.map((mins) => (
                <button
                  key={mins}
                  type="button"
                  id={`goal-preset-${mins}`}
                  style={{ flex: 1 }}
                  className={`segmented-control__btn ${
                    dailyGoalMinutes === mins ? 'segmented-control__btn--active' : ''
                  }`}
                  onClick={() => setDailyGoalMinutes(mins)}
                >
                  {mins} мин
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <span className="form-label">Английские фразы</span>
            <div
              className="segmented-control"
              role="group"
              aria-label="Вкладка с английскими фразами"
              style={{ width: '100%', justifyContent: 'space-between' }}
            >
              {([true, false] as const).map((on) => (
                <button
                  key={String(on)}
                  type="button"
                  id={`profile-english-${on ? 'on' : 'off'}`}
                  style={{ flex: 1 }}
                  aria-pressed={englishEnabled === on}
                  className={`segmented-control__btn ${
                    englishEnabled === on ? 'segmented-control__btn--active' : ''
                  }`}
                  onClick={() => setEnglishEnabled(on)}
                >
                  {on ? 'Показывать' : 'Скрыть'}
                </button>
              ))}
            </div>
          </div>

          <div className="form-field">
            <span className="form-label">Цвет профиля</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, height: 34 }}>
              {ACCENT_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={`Цвет ${hex}`}
                  onClick={() => setAccentColor(hex)}
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: '50%',
                    backgroundColor: hex,
                    outline: accentColor === hex ? '2px solid var(--ink-primary)' : 'none',
                    outlineOffset: 2,
                  }}
                />
              ))}
            </div>
          </div>

          {mode === 'edit' && onResetHistory && (
            <div
              style={{
                paddingTop: 10,
                borderTop: '1px solid var(--border-hairline)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <span style={{ fontSize: '0.8rem', color: 'var(--ink-muted)' }}>
                {isCloudSignedIn
                  ? 'Очистить прогресс локально и в облаке'
                  : 'Очистить прогресс и статистику'}
              </span>
              {!confirmReset ? (
                <button
                  type="button"
                  id="modal-reset-history-btn"
                  className="btn-ghost"
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw size={14} />
                  <span>Сбросить историю</span>
                </button>
              ) : (
                <button
                  type="button"
                  id="modal-confirm-reset-btn"
                  className="btn-danger"
                  style={{ height: 32, fontSize: '0.8rem', padding: '0 12px' }}
                  onClick={() => {
                    void onResetHistory();
                    onClose();
                  }}
                >
                  Подтвердить сброс
                </button>
              )}
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 }}>
            {mode === 'edit' && canDelete && onDelete ? (
              <button
                type="button"
                className="btn-danger"
                onClick={() => {
                  onDelete();
                  onClose();
                }}
              >
                <Trash2 size={15} />
                <span>Удалить</span>
              </button>
            ) : (
              <span />
            )}

            <div style={{ display: 'flex', gap: 8 }}>
              <button type="button" className="btn-secondary" onClick={onClose}>
                Отмена
              </button>
              <button type="submit" id="save-profile-submit" className="btn-primary">
                {mode === 'create' ? 'Создать' : 'Сохранить'}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};
