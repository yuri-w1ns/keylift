import { motion } from 'framer-motion';
import { Trash2, X } from 'lucide-react';
import React, { useState } from 'react';
import type { CreateProfileInput } from '../store/AppContext';
import type { Language, Profile, SkillLevel } from '../types';

interface ProfileModalProps {
  mode: 'create' | 'edit';
  initialProfile?: Profile;
  canDelete?: boolean;
  onSave: (input: CreateProfileInput) => void;
  onDelete?: () => void;
  onClose: () => void;
}

const ACCENT_OPTIONS = ['#4285F4', '#34A853', '#EA4335', '#F9AB00', '#70757A'];

export const ProfileModal: React.FC<ProfileModalProps> = ({
  mode,
  initialProfile,
  canDelete = false,
  onSave,
  onDelete,
  onClose,
}) => {
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [language, setLanguage] = useState<Language>(initialProfile?.language ?? 'ru');
  const [level, setLevel] = useState<SkillLevel>(initialProfile?.level ?? 'zero');
  const [accentColor, setAccentColor] = useState(initialProfile?.accentColor ?? '#4285F4');
  const [dailyGoalMinutes, setDailyGoalMinutes] = useState(
    initialProfile?.dailyGoalMinutes ?? 15
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim() || (language === 'ru' ? 'Профиль RU' : 'English Profile'),
      language,
      level,
      accentColor,
      dailyGoalMinutes,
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
        style={{ maxWidth: 480 }}
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        onClick={(e) => e.stopPropagation()}
      >
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <h2 style={{ fontSize: '1.25rem' }}>
              {mode === 'create' ? 'Новый профиль' : 'Редактирование профиля'}
            </h2>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Закрыть">
              <X size={18} />
            </button>
          </div>

          <div className="form-field">
            <label className="form-label" htmlFor="profile-name-input">
              Название профиля
            </label>
            <input
              id="profile-name-input"
              className="form-input"
              type="text"
              placeholder="Например: Работа (EN) или Вечерняя практика"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="form-field">
            <span className="form-label">Язык клавиатуры</span>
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

          <div className="form-field">
            <span className="form-label">Уровень подготовки</span>
            <div className="segmented-control" style={{ width: '100%', justifyContent: 'space-between' }}>
              {(
                [
                  { id: 'zero', label: 'Полный ноль' },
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

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
            <div className="form-field">
              <label className="form-label" htmlFor="profile-goal-input">
                Цель в день (мин)
              </label>
              <input
                id="profile-goal-input"
                className="form-input"
                type="number"
                min={5}
                max={120}
                value={dailyGoalMinutes}
                onChange={(e) => setDailyGoalMinutes(Math.max(5, Number(e.target.value) || 15))}
              />
            </div>

            <div className="form-field">
              <span className="form-label">Цвет акцента</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 40 }}>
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
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 6 }}>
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
                {mode === 'create' ? 'Создать профиль' : 'Сохранить'}
              </button>
            </div>
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
};
