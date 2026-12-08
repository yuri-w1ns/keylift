import React from 'react';
import keycapLogoUrl from '../assets/logo-keycap.png';

interface LogoMarkProps {
  size?: number;
  className?: string;
}

export const LogoMark: React.FC<LogoMarkProps> = ({ size = 28, className }) => {
  return (
    <img
      src={keycapLogoUrl}
      alt=""
      width={size}
      height={size}
      draggable={false}
      aria-hidden="true"
      className={className ? `logo-keycap-img ${className}` : 'logo-keycap-img'}
    />
  );
};
