import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Check,
  ChevronDown,
  Keyboard,
  Layers,
  Moon,
  Plus,
  Sun,
  User,
  Volume2,
  VolumeX,
} from 'lucide-react';
import React, { useEffect, useRef, useState } from 'react';
import { useApp } from '../store/AppContext';
import type { AppView } from '../types';
import { LogoMark } from './LogoMark';

interface HeaderProps {
  onOpenNewProfile: () => void;
}

const NAV_ITEMS: Array<{ id: AppView; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { id: 'train', label: 'Тренировка', icon: Keyboard },
  { id: 'levels', label: 'Уровни', icon: Layers },
  { id: 'diagnostic', label: 'Диагностика', icon: Activity },
  { id: 'profile', label: 'Профиль', icon: User },
];

export const Header: React.FC<HeaderProps> = ({ onOpenNewProfile }) => {
  const {
    profiles,
    activeProfile,
    activeView,
    setActiveView,
    switchLanguage,
    switchProfile,
    settings,
    isZenMode,
    toggleSound,
    toggleTheme,
  } = useApp();

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const hideInZen = isZenMode && activeView === 'train';

  return (
    <header className={`site-header ${hideInZen ? 'site-header--zen' : ''}`}>
      <div className="site-header__inner">
        <div className="header-left-group">
          <button
            type="button"
            className="brand-btn"
            onClick={() => setActiveView('train')}
            title="Перейти к тренировке"
          >
            <LogoMark size={22} />
            <span className="brand-wordmark">Keylift</span>
          </button>

          <nav className="header-nav" aria-label="Основная навигация">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeView === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  id={`nav-${item.id}`}
                  className={`header-nav__item ${isActive ? 'header-nav__item--active' : ''}`}
                  onClick={() => setActiveView(item.id)}
                >
                  <Icon size={15} />
                  <span>{item.label}</span>
                  {isActive && (
                    <motion.span
                      layoutId="navUnderline"
                      className="header-nav__underline"
                      transition={{ type: 'spring', stiffness: 480, damping: 36 }}
                    />
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="header-actions">
          <div className="profile-chip-wrap" ref={wrapRef}>
            <button
              type="button"
              id="profile-switcher-btn"
              className="profile-trigger"
              onClick={() => setDropdownOpen((v) => !v)}
              aria-expanded={dropdownOpen}
              aria-haspopup="menu"
              title={`Профиль: ${activeProfile.name}`}
            >
              <span
                className="profile-chip__dot"
                style={{ backgroundColor: activeProfile.accentColor }}
              />
              <span className="profile-trigger__lang">
                {activeProfile.language.toUpperCase()}
              </span>
              <ChevronDown size={13} style={{ color: 'var(--ink-muted)' }} />
            </button>

            <AnimatePresence>
              {dropdownOpen && (
                <motion.div
                  className="profile-dropdown"
                  role="menu"
                  initial={{ opacity: 0, y: 6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.97 }}
                  transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                >
                  <div className="profile-dropdown__section">Раскладка</div>

                  <button
                    type="button"
                    role="menuitem"
                    id="switch-lang-ru"
                    className={`profile-dropdown__item ${
                      activeProfile.language === 'ru' ? 'profile-dropdown__item--active' : ''
                    }`}
                    onClick={() => {
                      switchLanguage('ru');
                      setDropdownOpen(false);
                    }}
                  >
                    <span>Русский · ЙЦУКЕН</span>
                    {activeProfile.language === 'ru' && <Check size={14} />}
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    id="switch-lang-en"
                    className={`profile-dropdown__item ${
                      activeProfile.language === 'en' ? 'profile-dropdown__item--active' : ''
                    }`}
                    onClick={() => {
                      switchLanguage('en');
                      setDropdownOpen(false);
                    }}
                  >
                    <span>English · QWERTY</span>
                    {activeProfile.language === 'en' && <Check size={14} />}
                  </button>

                  {profiles.length > 1 && (
                    <>
                      <div className="profile-dropdown__divider" />
                      <div className="profile-dropdown__section">Профили</div>
                      {profiles.map((p) => {
                        const isCurrent = p.id === activeProfile.id;
                        return (
                          <button
                            key={p.id}
                            type="button"
                            role="menuitem"
                            className={`profile-dropdown__item ${
                              isCurrent ? 'profile-dropdown__item--active' : ''
                            }`}
                            onClick={() => {
                              switchProfile(p.id);
                              setDropdownOpen(false);
                            }}
                          >
                            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                              <span
                                className="profile-chip__dot"
                                style={{ backgroundColor: p.accentColor }}
                              />
                              <span>{p.name}</span>
                            </span>
                            {isCurrent && <Check size={14} />}
                          </button>
                        );
                      })}
                    </>
                  )}

                  <div className="profile-dropdown__divider" />

                  <button
                    type="button"
                    role="menuitem"
                    className="profile-dropdown__item"
                    onClick={() => {
                      setDropdownOpen(false);
                      onOpenNewProfile();
                    }}
                  >
                    <span style={{ display: 'flex', alignItems: 'center', gap: 7, color: 'var(--ink-primary)' }}>
                      <Plus size={14} />
                      <span>Новый профиль</span>
                    </span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            type="button"
            id="sound-toggle-btn"
            className="icon-btn-flat"
            onClick={toggleSound}
            title={settings.soundEnabled ? 'Отключить звук клавиш' : 'Включить звук клавиш'}
            aria-label={settings.soundEnabled ? 'Отключить звук клавиш' : 'Включить звук клавиш'}
          >
            {settings.soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>

          <button
            type="button"
            id="theme-toggle-btn"
            className="icon-btn-flat"
            onClick={toggleTheme}
            title={settings.theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
            aria-label={settings.theme === 'light' ? 'Включить тёмную тему' : 'Включить светлую тему'}
          >
            {settings.theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        </div>
      </div>
    </header>
  );
};
