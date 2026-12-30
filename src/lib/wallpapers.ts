export type WallpaperPresetId =
  | 'default'
  | 'nebula-emerald'
  | 'cyber-horizon'
  | 'plasma-violet'
  | 'solar-flare'
  | 'arctic-glass'
  | 'carbon-pulse'
  | 'custom';

export interface ChatWallpaperConfig {
  presetId: WallpaperPresetId;
  customColorA?: string;
  customColorB?: string;
  angleDeg?: number;
  showGrid?: boolean;
}

export interface WallpaperPreset {
  id: Exclude<WallpaperPresetId, 'custom'>;
  name: string;
  subtitle: string;
  colorA: string;
  colorB: string;
  angleDeg: number;
  gridOpacity: number;
  swatch: string;
}

export const WALLPAPER_PRESETS: WallpaperPreset[] = [
  {
    id: 'default',
    name: 'Theme Default',
    subtitle: 'Matches your active app theme',
    colorA: '#070E12',
    colorB: '#0E2428',
    angleDeg: 135,
    gridOpacity: 0.04,
    swatch: 'linear-gradient(135deg, #070E12 0%, #0E3430 60%, #0EA5E9 100%)',
  },
  {
    id: 'nebula-emerald',
    name: 'Nebula Emerald',
    subtitle: 'Deep obsidian with neon teal glow',
    colorA: '#041A18',
    colorB: '#073B35',
    angleDeg: 145,
    gridOpacity: 0.06,
    swatch: 'linear-gradient(145deg, #041A18 0%, #065F46 55%, #00E5B0 100%)',
  },
  {
    id: 'cyber-horizon',
    name: 'Cyber Horizon',
    subtitle: 'Midnight indigo to electric cyan',
    colorA: '#070D21',
    colorB: '#0C2D57',
    angleDeg: 135,
    gridOpacity: 0.065,
    swatch: 'linear-gradient(135deg, #070D21 0%, #1D4ED8 60%, #38BDF8 100%)',
  },
  {
    id: 'plasma-violet',
    name: 'Plasma Violet',
    subtitle: 'Obsidian plum with orchid aura',
    colorA: '#120821',
    colorB: '#3B1152',
    angleDeg: 135,
    gridOpacity: 0.055,
    swatch: 'linear-gradient(135deg, #120821 0%, #6D28D9 60%, #EC4899 100%)',
  },
  {
    id: 'solar-flare',
    name: 'Solar Flare',
    subtitle: 'Warm graphite bronze to amber dusk',
    colorA: '#1A1109',
    colorB: '#4D230B',
    angleDeg: 140,
    gridOpacity: 0.05,
    swatch: 'linear-gradient(140deg, #1A1109 0%, #B45309 62%, #F59E0B 100%)',
  },
  {
    id: 'arctic-glass',
    name: 'Arctic Glass',
    subtitle: 'Crisp cool mist with soft cyan tint',
    colorA: '#E6F2F4',
    colorB: '#CFE4EC',
    angleDeg: 135,
    gridOpacity: 0.045,
    swatch: 'linear-gradient(135deg, #E6F2F4 0%, #BAE6FD 65%, #99F6E4 100%)',
  },
  {
    id: 'carbon-pulse',
    name: 'Carbon Pulse',
    subtitle: 'Minimal stealth slate with fine matrix',
    colorA: '#0A0D10',
    colorB: '#182026',
    angleDeg: 160,
    gridOpacity: 0.07,
    swatch: 'linear-gradient(160deg, #0A0D10 0%, #1F2937 65%, #374151 100%)',
  },
];

export const DEFAULT_WALLPAPER_CONFIG: ChatWallpaperConfig = {
  presetId: 'default',
  customColorA: '#071B24',
  customColorB: '#0D4A43',
  angleDeg: 135,
  showGrid: true,
};

export function sanitizeHexColor(raw: string | undefined, fallback: string): string {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed : fallback;
}

export function sanitizeAngle(raw: number | undefined, fallback = 135): number {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return fallback;
  const normalized = Math.round(raw) % 360;
  return normalized < 0 ? normalized + 360 : normalized;
}

/**
 * Looks up the effective wallpaper for a specific chat id, falling back to the
 * user's global `'default'` wallpaper when no per-chat override is saved.
 */
export function getEffectiveWallpaperConfig(
  wallpapers: Record<string, ChatWallpaperConfig>,
  targetId: string,
): ChatWallpaperConfig | null {
  const specific = wallpapers[targetId];
  if (specific && specific.presetId !== 'default') return specific;
  const fallback = wallpapers.default;
  if (fallback && fallback.presetId !== 'default') return fallback;
  return null;
}

/**
 * Builds a safe inline CSS background object for the chat canvas,
 * or returns undefined to keep the active theme's default wallpaper class.
 */
export function buildWallpaperCss(
  config: ChatWallpaperConfig | null | undefined,
): { backgroundColor: string; backgroundImage: string; backgroundSize: string } | undefined {
  if (!config || config.presetId === 'default') return undefined;

  let colorA = '#071B24';
  let colorB = '#0D4A43';
  let angle = 135;
  let gridAlpha = config.showGrid === false ? 0 : 0.06;

  if (config.presetId === 'custom') {
    colorA = sanitizeHexColor(config.customColorA, '#071B24');
    colorB = sanitizeHexColor(config.customColorB, '#0D4A43');
    angle = sanitizeAngle(config.angleDeg, 135);
    gridAlpha = config.showGrid === false ? 0 : 0.055;
  } else {
    const preset = WALLPAPER_PRESETS.find((p) => p.id === config.presetId);
    if (!preset) return undefined;
    colorA = preset.colorA;
    colorB = preset.colorB;
    angle = preset.angleDeg;
    gridAlpha = config.showGrid === false ? 0 : preset.gridOpacity;
  }

  const baseGradient = `linear-gradient(${angle}deg, ${colorA} 0%, ${colorB} 100%)`;
  if (gridAlpha <= 0) {
    return {
      backgroundColor: colorA,
      backgroundImage: baseGradient,
      backgroundSize: '100% 100%',
    };
  }

  const dotColor = config.presetId === 'arctic-glass' ? `rgba(15, 23, 42, ${gridAlpha})` : `rgba(255, 255, 255, ${gridAlpha})`;
  return {
    backgroundColor: colorA,
    backgroundImage: `radial-gradient(${dotColor} 1px, transparent 1px), ${baseGradient}`,
    backgroundSize: '24px 24px, 100% 100%',
  };
}
