export type AvatarStyle = 'initials' | 'orbit' | 'badge' | 'minimal';

export interface CustomAvatarSpec {
  style: AvatarStyle;
  paletteIndex: number;
  emoji: string;
  showRing: boolean;
}

export const AVATAR_PALETTES = [
  { id: 'emerald', name: 'Emerald Pulse', from: '#00A884', to: '#0EA5E9' },
  { id: 'violet', name: 'Aurora Violet', from: '#6366F1', to: '#EC4899' },
  { id: 'amber', name: 'Solar Amber', from: '#F59E0B', to: '#EF4444' },
  { id: 'cobalt', name: 'Deep Cobalt', from: '#0284C7', to: '#1D4ED8' },
  { id: 'teal', name: 'Midnight Teal', from: '#0F766E', to: '#047857' },
  { id: 'rose', name: 'Neon Rose', from: '#E11D48', to: '#9333EA' },
] as const;

export const AVATAR_EMOJIS = ['✨', '⚡', '🚀', '🎧', '🛡️', '💎', '🌙', '🔥', '🌿', '🎮', '📸', '💼'];

const CUSTOM_PREFIX = 'am-avatar:';

export function encodeCustomAvatar(spec: CustomAvatarSpec): string {
  const safeStyle: AvatarStyle = ['initials', 'orbit', 'badge', 'minimal'].includes(spec.style)
    ? spec.style
    : 'orbit';
  const paletteIdx = Math.max(0, Math.min(AVATAR_PALETTES.length - 1, Math.floor(spec.paletteIndex)));
  const emoji = encodeURIComponent((spec.emoji || '✨').slice(0, 8));
  const ring = spec.showRing ? '1' : '0';
  return `${CUSTOM_PREFIX}${safeStyle}:${paletteIdx}:${ring}:${emoji}`;
}

export function decodeCustomAvatar(src?: string): CustomAvatarSpec | null {
  if (!src || !src.startsWith(CUSTOM_PREFIX)) return null;
  const parts = src.slice(CUSTOM_PREFIX.length).split(':');
  if (parts.length < 4) return null;
  const style = (['initials', 'orbit', 'badge', 'minimal'].includes(parts[0])
    ? parts[0]
    : 'orbit') as AvatarStyle;
  const paletteIndex = Math.max(
    0,
    Math.min(AVATAR_PALETTES.length - 1, Number.parseInt(parts[1], 10) || 0),
  );
  const showRing = parts[2] === '1';
  let emoji = '✨';
  try {
    emoji = decodeURIComponent(parts.slice(3).join(':')) || '✨';
  } catch {
    emoji = '✨';
  }
  return { style, paletteIndex, emoji, showRing };
}

export function isCustomAvatarUrl(src?: string): boolean {
  return Boolean(src && src.startsWith(CUSTOM_PREFIX));
}

export function isSafeImageDataUrl(src?: string): boolean {
  if (!src) return false;
  return /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(src) && src.length <= 220_000;
}

/**
 * Deterministic fallback custom avatar when a user has not uploaded or picked a custom DP.
 */
export function buildDefaultCustomAvatarForName(name: string): CustomAvatarSpec {
  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  return {
    style: 'orbit',
    paletteIndex: hash % AVATAR_PALETTES.length,
    emoji: AVATAR_EMOJIS[hash % AVATAR_EMOJIS.length],
    showRing: true,
  };
}

/**
 * Resizes and compresses an uploaded image file to a crisp 256x256 avatar data URL
 * so it works reliably offline and stays well under payload limits.
 */
export async function processAvatarImageFile(file: File): Promise<{ ok: boolean; dataUrl?: string; error?: string }> {
  const allowedTypes = new Set(['image/png', 'image/jpeg', 'image/webp']);
  if (!allowedTypes.has(file.type)) {
    return { ok: false, error: 'Please select a PNG, JPG, or WebP image.' };
  }
  if (file.size > 6 * 1024 * 1024) {
    return { ok: false, error: 'Image must be smaller than 6 MB.' };
  }

  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onerror = () => resolve({ ok: false, error: 'Could not read that image file.' });
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve({ ok: false, error: 'Invalid or corrupted image file.' });
      img.onload = () => {
        try {
          const size = 256;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve({ ok: false, error: 'Canvas rendering unavailable.' });
            return;
          }
          // Center-crop to square
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);

          let out = canvas.toDataURL('image/webp', 0.82);
          if (!out.startsWith('data:image/webp') || out.length > 180_000) {
            out = canvas.toDataURL('image/jpeg', 0.8);
          }
          if (out.length > 220_000) {
            out = canvas.toDataURL('image/jpeg', 0.62);
          }
          if (!isSafeImageDataUrl(out)) {
            resolve({ ok: false, error: 'Processed image was still too large. Try a simpler photo.' });
            return;
          }
          resolve({ ok: true, dataUrl: out });
        } catch {
          resolve({ ok: false, error: 'Failed to process profile photo.' });
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
}
