import { motion } from 'framer-motion';
import { Activity, ArrowRight, Sparkles } from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import { START_MODULE_BY_LEVEL } from '../data/course';
import type { Language, SkillLevel } from '../types';
import { LogoMark } from './LogoMark';

const LEVELS: Array<{
  id: SkillLevel;
  title: string;
  desc: string;
  startsWith: string;
}> = [
  {
    id: 'zero',
    title: 'Базовый',
    desc: 'Никогда не печатал вслепую. Начнём с базовой постановки пальцев и домашнего ряда.',
    startsWith: 'Опора',
  },
  {
    id: 'beginner',
    title: 'Новичок',
    desc: 'Немного печатаю, но подглядываю на клавиатуру. Уберём взгляд от клавиш и ускоримся.',
    startsWith: 'Верхний ряд',
  },
  {
    id: 'advanced',
    title: 'Продвинутый',
    desc: 'Владею слепой печатью. Хочу держать тонус, пунктуацию, цифры и высокий ритм.',
    startsWith: 'Знаки и цифры',
  },
];

export const OnboardingModal: React.FC = () => {
  const { activeProfile, completeOnboardingWithLevel, dismissOnboarding, setActiveView, switchLanguage } =
    useApp();

  const [selectedLang, setSelectedLang] = useState<Language>(activeProfile.language);
  const [selectedLevel, setSelectedLevel] = useState<SkillLevel>(activeProfile.level);

  const cardRef = useRef<HTMLDivElement>(null);
  useEffect(() => cardRef.current?.focus(), []);

  // Tab walks in a circle inside the window instead of going to the page behind it
  const keepFocusInside = (e: React.KeyboardEvent) => {
    if (e.key !== 'Tab' || !cardRef.current) return;
    const buttons = cardRef.current.querySelectorAll('button');
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || active === cardRef.current)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && active === last) {
      e.preventDefault();
      first.focus();
    }
  };

  const handleStartDiagnostic = () => {
    switchLanguage(selectedLang);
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
        ref={cardRef}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-labelledby="onboarding-title"
        onKeyDown={keepFocusInside}
        className="modal-card modal-card--wide"
        style={{ outline: 'none' }}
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
                <h2 id="onboarding-title" style={{ fontSize: '1.42rem' }}>Добро пожаловать в Keylift</h2>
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
                  15 модулей: от А и О до пунктуации, цифр и длинных текстов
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
                  15 модулей: от F и J до пунктуации, цифр и длинных текстов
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
                    Модуль {START_MODULE_BY_LEVEL[lvl.id]} · {lvl.startsWith}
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
                  Не уверены в уровне? Пройдите тест за минуту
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
