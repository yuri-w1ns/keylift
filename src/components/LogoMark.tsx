import React from 'react';
import keycapLogoDarkUrl from '../assets/logo-keycap-dark.png';
import keycapLogoLightUrl from '../assets/logo-keycap.png';
import { useApp } from '../store/AppContext';
import { HotLogo } from './HotLogo';

interface LogoMarkProps {
  size?: number;
  className?: string;
  /** Heats up from many quick clicks (easter egg) */
  hot?: boolean;
}

export const LogoMark: React.FC<LogoMarkProps> = ({ size = 28, className, hot = false }) => {
  const { settings } = useApp();
  const src = settings.theme === 'dark' ? keycapLogoDarkUrl : keycapLogoLightUrl;

  const imgClassName = className ? `logo-keycap-img ${className}` : 'logo-keycap-img';

  if (hot) return <HotLogo src={src} size={size} imgClassName={imgClassName} />;

  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      draggable={false}
      aria-hidden="true"
      className={imgClassName}
    />
  );
};
