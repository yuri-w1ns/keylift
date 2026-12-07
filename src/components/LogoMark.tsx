import React from 'react';

interface LogoMarkProps {
  size?: number;
}

export const LogoMark: React.FC<LogoMarkProps> = ({ size = 28 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <rect
        x="7"
        y="7"
        width="34"
        height="27"
        rx="8"
        fill="var(--bg-canvas)"
        stroke="var(--ink-primary)"
        strokeWidth="2.4"
      />
      <line
        x1="13"
        y1="41"
        x2="35"
        y2="41"
        stroke="var(--ink-primary)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="15.5" cy="20.5" r="2.3" fill="#4285F4" />
      <circle cx="21.2" cy="20.5" r="2.3" fill="#EA4335" />
      <circle cx="26.8" cy="20.5" r="2.3" fill="#FBBC04" />
      <circle cx="32.5" cy="20.5" r="2.3" fill="#34A853" />
    </svg>
  );
};
