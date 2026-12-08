import React from 'react';
import keycapLogoDarkUrl from '../assets/logo-keycap-dark.png';
import keycapLogoLightUrl from '../assets/logo-keycap.png';
import { useApp } from '../store/AppContext';

interface LogoMarkProps {
  size?: number;
  className?: string;
}

export const LogoMark: React.FC<LogoMarkProps> = ({ size = 28, className }) => {
  const { settings } = useApp();
  const src = settings.theme === 'dark' ? keycapLogoDarkUrl : keycapLogoLightUrl;

  return (
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      draggable={false}
      aria-hidden="true"
      className={className ? `logo-keycap-img ${className}` : 'logo-keycap-img'}
    />
  );
};
