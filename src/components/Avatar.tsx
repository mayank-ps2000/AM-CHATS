import React, { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { APP_EMBLEM } from '../lib/assets';
import {
  AVATAR_PALETTES,
  buildDefaultCustomAvatarForName,
  decodeCustomAvatar,
  type CustomAvatarSpec,
} from '../lib/avatarStudio';

interface AvatarProps {
  name: string;
  src?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  isAI?: boolean;
  isGroup?: boolean;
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

const EMOJI_SIZES: Record<NonNullable<AvatarProps['size']>, string> = {
  xs: 'text-[10px]',
  sm: 'text-[11px]',
  md: 'text-xs',
  lg: 'text-sm',
  xl: 'text-xl',
};

function initialsOf(name: string): string {
  const parts = name
    .replace(/[^a-zA-Z0-9\s]/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length === 0) return 'A';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

const CustomAvatarGlyph: React.FC<{
  name: string;
  spec: CustomAvatarSpec;
  size: NonNullable<AvatarProps['size']>;
}> = ({ name, spec, size }) => {
  const palette = AVATAR_PALETTES[spec.paletteIndex] || AVATAR_PALETTES[0];
  const gradient = `linear-gradient(135deg, ${palette.from}, ${palette.to})`;
  const initials = initialsOf(name);

  return (
    <div
      className={`relative w-full h-full rounded-full flex items-center justify-center select-none overflow-hidden ${
        spec.showRing ? 'p-[2px]' : ''
      }`}
      style={{
        background: spec.showRing
          ? `conic-gradient(from 0deg, ${palette.from}, ${palette.to}, ${palette.from})`
          : gradient,
      }}
      aria-label={`${name} custom avatar`}
    >
      <div
        className="relative w-full h-full rounded-full flex items-center justify-center text-white font-display font-bold shadow-inner"
        style={{ background: gradient }}
      >
        {spec.style === 'orbit' && (
          <svg
            viewBox="0 0 100 100"
            className="absolute inset-0 w-full h-full opacity-35 pointer-events-none"
            aria-hidden="true"
          >
            <circle cx="50" cy="50" r="39" fill="none" stroke="white" strokeWidth="1.5" strokeDasharray="6 6" />
            <circle cx="82" cy="24" r="5" fill="white" />
          </svg>
        )}
        {spec.style === 'minimal' ? (
          <span className="leading-none tracking-tight">{spec.emoji}</span>
        ) : (
          <span className="leading-none tracking-tight drop-shadow-xs">{initials}</span>
        )}
        {spec.style === 'badge' && (
          <span
            className={`absolute bottom-0 right-0 rounded-full bg-black/50 backdrop-blur-xs leading-none p-0.5 ${EMOJI_SIZES[size]}`}
            aria-hidden="true"
          >
            {spec.emoji}
          </span>
        )}
      </div>
    </div>
  );
};

export const Avatar: React.FC<AvatarProps> = ({
  name,
  src,
  size = 'md',
  isAI = false,
  isGroup = false,
  isOnline = false,
  className = '',
}) => {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  if (isAI) {
    return (
      <div
        className={`relative shrink-0 inline-flex items-center justify-center rounded-full p-[2.5px] ${SIZE_CLASSES[size]} ${className}`}
      >
        <div
          className="absolute inset-0 rounded-full am-ai-ring-spin"
          style={{
            background: 'conic-gradient(from 0deg, var(--am-accent), var(--am-accent-2), #6366F1, var(--am-accent))',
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

  const customSpec = decodeCustomAvatar(src);
  const showImage = Boolean(src && !customSpec && !imgFailed);
  const fallbackSpec = customSpec || buildDefaultCustomAvatarForName(name || 'AM');

  return (
    <div
      className={`relative shrink-0 inline-flex items-center justify-center rounded-full ${SIZE_CLASSES[size]} ${className}`}
    >
      {showImage ? (
        <img
          src={src}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="w-full h-full rounded-full object-cover bg-[#DFE5E7] dark:bg-[#2A3942]"
        />
      ) : isGroup && !customSpec ? (
        <div
          className="w-full h-full rounded-full text-white flex items-center justify-center shadow-inner"
          style={{
            background: `linear-gradient(135deg, ${AVATAR_PALETTES[fallbackSpec.paletteIndex].from}, ${AVATAR_PALETTES[fallbackSpec.paletteIndex].to})`,
          }}
        >
          <Users className={size === 'xs' ? 'w-4 h-4' : size === 'xl' ? 'w-10 h-10' : 'w-5 h-5'} />
        </div>
      ) : (
        <CustomAvatarGlyph name={name} spec={fallbackSpec} size={size} />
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
