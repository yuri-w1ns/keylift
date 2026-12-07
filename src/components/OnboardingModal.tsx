import { motion } from 'framer-motion';
import { Activity, ArrowRight, Sparkles } from 'lucide-react';
import React, { useState } from 'react';
import { useApp } from '../store/AppContext';
import type { Language, SkillLevel } from '../types';
import { LogoMark } from './LogoMark';

const LEVELS: Array<{
  id: SkillLevel;
  title: string;
  desc: string;
  badge: string;
}> = [
  {
    id: 'zero',
    title: 'Полный ноль',
    desc: 'Никогда не печатал вслепую. Начнём с базовой постановки пальцев и домашнего ряда.',
    badge: 'Модуль 1 · Опора',
  },
  {
    id: 'beginner',
    title: 'Новичок',
    desc: 'Немного печатаю, но подглядываю на клавиатуру. Уберём взгляд от клавиш и ускоримся.',
    badge: 'Модуль 3 · Верхний ряд',
  },
  {
    id: 'advanced',
    title: 'Продвинутый',
    desc: 'Владею слепой печатью. Хочу держать тонус, пунктуацию, цифры и высокий ритм.',
    badge: 'Модуль 6+ · Мастерство',
  },
];

export const OnboardingModal: React.FC = () => {
  const { activeProfile, completeOnboardingWithLevel, dismissOnboarding, setActiveView, switchProfile, profiles } =
    useApp();

  const [selectedLang, setSelectedLang] = useState<Language>(activeProfile.language);
  const [selectedLevel, setSelectedLevel] = useState<SkillLevel>(activeProfile.level);

  const handleStartDiagnostic = () => {
    const match = profiles.find((p) => p.language === selectedLang);
    if (match) {
      switchProfile(match.id);
    }
    dismissOnboarding();
    setActiveView('diagnostic');
  };

  return (
    <motion.div
      className="modal-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="modal-card modal-card--wide"
        initial={{ opacity: 0, scale: 0.96, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.97, y: 10 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <LogoMark size={34} />
              <div>
                <h2 style={{ fontSize: '1.42rem' }}>Добро пожаловать в Keylift</h2>
                <p style={{ fontSize: '0.88rem', color: 'var(--ink-muted)', marginTop: 2 }}>
                  Настройте язык и стартовый уровень — или пройдите быструю диагностику техники
                </p>
              </div>
            </div>
          </div>

          {/* Step 1: Language */}
          <div>
            <div className="form-label" style={{ marginBottom: 8 }}>
              1. Выберите язык тренировки
            </div>
            <div className="choice-grid choice-grid--2">
              <button
                type="button"
                id="onboard-lang-ru"
                className={`choice-card ${selectedLang === 'ru' ? 'choice-card--active' : ''}`}
                onClick={() => setSelectedLang('ru')}
              >
                <span className="choice-card__title">Русский · ЙЦУКЕН</span>
                <span className="choice-card__desc">
                  8 модулей от базовых клавиш А и О до пунктуации и длинных текстов
                </span>
              </button>

              <button
                type="button"
                id="onboard-lang-en"
                className={`choice-card ${selectedLang === 'en' ? 'choice-card--active' : ''}`}
                onClick={() => setSelectedLang('en')}
              >
                <span className="choice-card__title">English · QWERTY</span>
                <span className="choice-card__desc">
                  8 modules covering home row F & J, common bigrams, punctuation, and speed flow
                </span>
              </button>
            </div>
          </div>

          {/* Step 2: Skill Level */}
          <div>
            <div className="form-label" style={{ marginBottom: 8 }}>
              2. Какой у вас сейчас уровень слепой печати?
            </div>
            <div className="choice-grid">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  id={`onboard-level-${lvl.id}`}
                  className={`choice-card ${selectedLevel === lvl.id ? 'choice-card--active' : ''}`}
                  onClick={() => setSelectedLevel(lvl.id)}
                >
                  <span className="choice-card__title">{lvl.title}</span>
                  <span className="choice-card__desc">{lvl.desc}</span>
                  <span
                    style={{
                      marginTop: 'auto',
                      paddingTop: 6,
                      fontSize: '0.73rem',
                      fontFamily: 'var(--font-mono)',
                      color: 'var(--ink-primary)',
                    }}
                  >
                    {lvl.badge}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Diagnostic Highlight Card */}
          <div
            className="surface-card"
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 16,
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, maxWidth: 420 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: '10px',
                  background: 'var(--zone-index-bg)',
                  color: 'var(--zone-index)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                }}
              >
                <Activity size={18} />
              </div>
              <div>
                <div style={{ fontSize: '0.9rem', fontWeight: 560, color: 'var(--ink-primary)' }}>
                  Не уверены в уровне? Пройдите тест за 45 секунд
                </div>
                <div style={{ fontSize: '0.79rem', color: 'var(--ink-muted)' }}>
                  Измерим скорость, ритм, просадки в словах и подберём идеальный старт
                </div>
              </div>
            </div>

            <button
              type="button"
              id="onboard-start-diagnostic"
              className="btn-secondary"
              onClick={handleStartDiagnostic}
            >
              <Sparkles size={15} />
              <span>Пройти диагностику</span>
            </button>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <button type="button" className="btn-ghost" onClick={dismissOnboarding}>
              Пропустить
            </button>
            <button
              type="button"
              id="onboard-continue-btn"
              className="btn-primary"
              onClick={() => completeOnboardingWithLevel(selectedLang, selectedLevel)}
            >
              <span>Начать обучение</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};
