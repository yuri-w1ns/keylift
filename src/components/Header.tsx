import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  Check,
  ChevronDown,
  Keyboard,
  Layers,
  Plus,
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
    switchProfile,
    settings,
    toggleSound,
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

  return (
    <header className="site-header">
      <div className="site-header__inner">
        <button
          type="button"
          className="brand-btn"
          onClick={() => setActiveView('train')}
          title="Перейти к тренировке"
        >
          <LogoMark size={26} />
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
                {isActive && (
                  <motion.span
                    layoutId="activeNavPill"
                    className="header-nav__pill"
                    transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                  />
                )}
                <Icon size={15} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="header-actions">
          <div className="profile-chip-wrap" ref={wrapRef}>
            <button
              type="button"
              id="profile-switcher-btn"
              className="profile-chip"
              onClick={() => setDropdownOpen((v) => !v)}
              aria-expanded={dropdownOpen}
              aria-haspopup="menu"
            >
              <span
                className="profile-chip__dot"
                style={{ backgroundColor: activeProfile.accentColor }}
              />
              <span className="profile-chip__lang">
                {activeProfile.language.toUpperCase()}
              </span>
              <span className="profile-chip__name">{activeProfile.name}</span>
              <ChevronDown size={14} style={{ color: 'var(--ink-muted)' }} />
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
                        <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span className="profile-chip__lang">{p.language.toUpperCase()}</span>
                          {isCurrent && <Check size={14} />}
                        </span>
                      </button>
                    );
                  })}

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
            className="icon-btn"
            onClick={toggleSound}
            title={settings.soundEnabled ? 'Отключить звук клавиш' : 'Включить звук клавиш'}
            aria-label={settings.soundEnabled ? 'Отключить звук клавиш' : 'Включить звук клавиш'}
          >
            {settings.soundEnabled ? <Volume2 size={17} /> : <VolumeX size={17} />}
          </button>
        </div>
      </div>
    </header>
  );
};
