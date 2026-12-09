import React, { useState } from 'react';

interface UserAvatarProps {
  name?: string;
  email?: string;
  avatarUrl?: string;
  accentColor?: string;
  size?: number;
  className?: string;
}

function getInitials(name?: string, email?: string): string {
  const cleanName = name?.trim();
  if (cleanName) {
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      return `${words[0][0]}${words[1][0]}`.toUpperCase();
    }
    return words[0].slice(0, 1).toUpperCase();
  }
  const cleanEmail = email?.trim();
  if (cleanEmail) {
    return cleanEmail.slice(0, 1).toUpperCase();
  }
  return 'K';
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  email,
  avatarUrl,
  accentColor = '#4285F4',
  size = 36,
  className = '',
}) => {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImg = Boolean(avatarUrl) && failedUrl !== avatarUrl;
  const label = name?.trim() || email?.trim() || 'Аккаунт Keylift';
  const fontSize = Math.max(10, Math.round(size * 0.4));

  return (
    <span
      className={`user-avatar ${className}`.trim()}
      style={{
        width: size,
        height: size,
        fontSize,
        borderColor: showImg ? undefined : `${accentColor}44`,
      }}
      aria-hidden={!showImg}
    >
      {showImg ? (
        <img
          src={avatarUrl}
          alt={label}
          className="user-avatar__img"
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailedUrl(avatarUrl ?? null)}
        />
      ) : (
        <span
          className="user-avatar__fallback"
          style={{
            backgroundColor: `${accentColor}1f`,
            color: accentColor,
          }}
        >
          {getInitials(name, email)}
        </span>
      )}
    </span>
  );
};
