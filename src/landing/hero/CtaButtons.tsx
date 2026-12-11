import { ArrowUpRight, Download } from 'lucide-react';
import React, { useState } from 'react';
import { APP_URL } from '../content';
import { useInstallPrompt } from './useInstallPrompt';

const MANUAL_HINT: Record<'manual' | 'manual-ios', string> = {
  manual: 'Открой меню браузера и выбери «Установить Keylift». Версия для Windows и macOS скоро.',
  'manual-ios': 'Нажми «Поделиться» и выбери «На экран Домой».',
};

interface CtaButtonsProps {
  size?: 'small' | 'large';
  className?: string;
}

export const CtaButtons: React.FC<CtaButtonsProps> = ({ size = 'large', className }) => {
  const { install } = useInstallPrompt();
  const [hint, setHint] = useState<string | null>(null);
  const small = size === 'small';

  const onDownload = async () => {
    const result = await install();
    setHint(result === 'prompted' ? null : MANUAL_HINT[result]);
  };

  return (
    <div className={`l-cta ${small ? 'l-cta--small' : ''} ${className ?? ''}`}>
      <div className="l-cta__row">
        <a href={APP_URL} className={`l-btn l-btn--soft ${small ? 'l-btn--small' : ''}`}>
          Открыть в браузере
          {small && <ArrowUpRight size={15} strokeWidth={2} aria-hidden="true" />}
        </a>
        <button type="button" className={`l-btn ${small ? 'l-btn--small' : ''}`} onClick={onDownload}>
          Скачать
          <Download size={small ? 15 : 18} strokeWidth={2} aria-hidden="true" />
        </button>
      </div>
      {hint && (
        <p className="l-cta__hint" role="status">
          {hint}
        </p>
      )}
    </div>
  );
};
