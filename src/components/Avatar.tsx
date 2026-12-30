import React, { useState } from 'react';
import { APP_EMBLEM } from '../lib/assets';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isAI?: boolean;
  isOnline?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'w-8 h-8 text-xs',
  sm: 'w-10 h-10 text-sm',
  md: 'w-12 h-12 text-base',
  lg: 'w-14 h-14 text-lg',
  xl: 'w-24 h-24 text-2xl',
};

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const Avatar: React.FC<AvatarProps> = ({
  name,
  src,
  size = 'md',
  isAI = false,
  isOnline = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (isAI) {
    return (
      <div className={`relative shrink-0 inline-flex items-center justify-center rounded-full p-[2.5px] ${SIZE_CLASSES[size]} ${className}`}>
        <div
          className="absolute inset-0 rounded-full am-ai-ring-spin"
          style={{
            background: 'conic-gradient(from 0deg, #00A884, #0EA5E9, #6366F1, #00A884)',
          }}
          aria-hidden="true"
        />
        <div className="relative w-full h-full rounded-full overflow-hidden bg-[#005C4B] border-2 border-white dark:border-[#111B21]">
          {!imgFailed ? (
            <img
              src={APP_EMBLEM}
              alt="AM CHATS AI"
              referrerPolicy="no-referrer"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <span className="w-full h-full flex items-center justify-center font-semibold text-white text-xs">
              AM
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`relative shrink-0 inline-flex items-center justify-center rounded-full ${SIZE_CLASSES[size]} ${className}`}>
      {src && !imgFailed ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full rounded-full object-cover bg-[#DFE5E7] dark:bg-[#2A3942]"
        />
      ) : (
        <div className="w-full h-full rounded-full bg-[#008069]/15 dark:bg-[#00A884]/25 text-[#005C4B] dark:text-[#6EE7B7] font-semibold flex items-center justify-center select-none">
          {initialsOf(name)}
        </div>
      )}
      {isOnline && (
        <span
          aria-label="Online"
          className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#00A884] ring-2 ring-white dark:ring-[#111B21]"
        />
      )}
    </div>
  );
};
