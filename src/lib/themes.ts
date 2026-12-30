import type { ThemeId } from '../types/chat';

export interface ThemeDefinition {
  id: ThemeId;
  name: string;
  description: string;
  isDark: boolean;
  tier: 'Standard' | 'Upgraded';
  accent: string;
  accent2: string;
  bg: string;
  surface: string;
  surfaceAlt: string;
  bubbleOut: string;
  bubbleOutBorder: string;
  swatch: string;
}

export const AM_THEMES: ThemeDefinition[] = [
  {
    id: 'obsidian-emerald',
    name: 'Obsidian Emerald',
    description: 'Signature dark glass with neon emerald & cyan pulse.',
    isDark: true,
    tier: 'Standard',
    accent: '#00E5B0',
    accent2: '#0EA5E9',
    bg: '#070E12',
    surface: '#0B151B',
    surfaceAlt: '#122028',
    bubbleOut: 'linear-gradient(135deg, #045E4C, #027362)',
    bubbleOutBorder: 'rgba(0, 229, 176, 0.22)',
    swatch: 'linear-gradient(135deg, #00E5B0 0%, #0EA5E9 55%, #070E12 100%)',
  },
  {
    id: 'daylight-mint',
    name: 'Daylight Mint',
    description: 'Clean, bright daytime glass with crisp emerald accents.',
    isDark: false,
    tier: 'Standard',
    accent: '#008069',
    accent2: '#0284C7',
    bg: '#EDF2F1',
    surface: '#FFFFFF',
    surfaceAlt: '#F0F2F5',
    bubbleOut: 'linear-gradient(135deg, #D3F9E4, #C2F5DA)',
    bubbleOutBorder: 'rgba(0, 128, 105, 0.14)',
    swatch: 'linear-gradient(135deg, #00A884 0%, #0284C7 55%, #EDF2F1 100%)',
  },
  {
    id: 'cyber-sapphire',
    name: 'Cyber Sapphire',
    description: 'Upgraded midnight blue studio palette with electric sky glow.',
    isDark: true,
    tier: 'Upgraded',
    accent: '#38BDF8',
    accent2: '#6366F1',
    bg: '#060D1A',
    surface: '#0A1529',
    surfaceAlt: '#11213D',
    bubbleOut: 'linear-gradient(135deg, #0C4A6E, #1E3A8A)',
    bubbleOutBorder: 'rgba(56, 189, 248, 0.28)',
    swatch: 'linear-gradient(135deg, #38BDF8 0%, #6366F1 55%, #060D1A 100%)',
  },
  {
    id: 'aurora-violet',
    name: 'Aurora Violet',
    description: 'Upgraded deep plum canvas with soft lavender & rose luminance.',
    isDark: true,
    tier: 'Upgraded',
    accent: '#A78BFA',
    accent2: '#EC4899',
    bg: '#0D0817',
    surface: '#150D26',
    surfaceAlt: '#20143A',
    bubbleOut: 'linear-gradient(135deg, #4C1D95, #701A75)',
    bubbleOutBorder: 'rgba(167, 139, 250, 0.28)',
    swatch: 'linear-gradient(135deg, #A78BFA 0%, #EC4899 55%, #0D0817 100%)',
  },
  {
    id: 'solar-amber',
    name: 'Solar Amber',
    description: 'Upgraded warm obsidian-bronze theme with gold-ember contrast.',
    isDark: true,
    tier: 'Upgraded',
    accent: '#F59E0B',
    accent2: '#F97316',
    bg: '#110D08',
    surface: '#1B140C',
    surfaceAlt: '#271D12',
    bubbleOut: 'linear-gradient(135deg, #78350F, #9A3412)',
    bubbleOutBorder: 'rgba(245, 158, 11, 0.30)',
    swatch: 'linear-gradient(135deg, #F59E0B 0%, #F97316 55%, #110D08 100%)',
  },
];

export function getThemeById(id: string | null | undefined): ThemeDefinition {
  return AM_THEMES.find((t) => t.id === id) || AM_THEMES[0];
}

export function applyThemeToDocument(themeId: ThemeId): ThemeDefinition {
  const theme = getThemeById(themeId);
  const root = document.documentElement;
  root.setAttribute('data-am-theme', theme.id);
  if (theme.isDark) root.classList.add('dark');
  else root.classList.remove('dark');

  root.style.setProperty('--am-accent', theme.accent);
  root.style.setProperty('--am-accent-2', theme.accent2);
  root.style.setProperty('--am-bg', theme.bg);
  root.style.setProperty('--am-surface', theme.surface);
  root.style.setProperty('--am-surface-alt', theme.surfaceAlt);
  root.style.setProperty('--am-bubble-out', theme.bubbleOut);
  root.style.setProperty('--am-bubble-out-border', theme.bubbleOutBorder);
  return theme;
}
