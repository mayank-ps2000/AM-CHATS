import React, { useState } from 'react';
import { Image as ImageIcon, Check, RotateCcw, Sparkles } from 'lucide-react';
import {
  DEFAULT_WALLPAPER_CONFIG,
  WALLPAPER_PRESETS,
  buildWallpaperCss,
  sanitizeHexColor,
  type ChatWallpaperConfig,
  type WallpaperPresetId,
} from '../lib/wallpapers';

export interface WallpaperChatTarget {
  id: string;
  label: string;
  kind: 'default' | 'ai' | 'direct' | 'group' | 'self';
}

interface WallpaperStudioSectionProps {
  targets: WallpaperChatTarget[];
  wallpapers: Record<string, ChatWallpaperConfig>;
  onChangeWallpaper: (targetId: string, config: ChatWallpaperConfig | null) => void;
}

const ANGLE_OPTIONS = [
  { label: 'Diagonal', deg: 135 },
  { label: 'Vertical', deg: 180 },
  { label: 'Horizontal', deg: 90 },
  { label: 'Reverse', deg: 225 },
];

export const WallpaperStudioSection: React.FC<WallpaperStudioSectionProps> = ({
  targets,
  wallpapers,
  onChangeWallpaper,
}) => {
  const [selectedTargetId, setSelectedTargetId] = useState<string>('default');

  const activeConfig: ChatWallpaperConfig =
    wallpapers[selectedTargetId] || DEFAULT_WALLPAPER_CONFIG;
  const previewStyle = buildWallpaperCss(activeConfig);
  const activeTarget = targets.find((t) => t.id === selectedTargetId) || targets[0];
  const customizedCount = Object.values(wallpapers).filter((w) => w.presetId !== 'default').length;

  const updateConfig = (patch: Partial<ChatWallpaperConfig>) => {
    const next: ChatWallpaperConfig = {
      ...DEFAULT_WALLPAPER_CONFIG,
      ...activeConfig,
      ...patch,
    };
    onChangeWallpaper(selectedTargetId, next.presetId === 'default' ? null : next);
  };

  const selectPreset = (presetId: WallpaperPresetId) => {
    if (presetId === 'default') {
      onChangeWallpaper(selectedTargetId, null);
      return;
    }
    if (presetId === 'custom') {
      updateConfig({
        presetId: 'custom',
        customColorA: sanitizeHexColor(activeConfig.customColorA, '#071B24'),
        customColorB: sanitizeHexColor(activeConfig.customColorB, '#0D4A43'),
        angleDeg: activeConfig.angleDeg ?? 135,
        showGrid: activeConfig.showGrid ?? true,
      });
      return;
    }
    updateConfig({ presetId, showGrid: activeConfig.showGrid ?? true });
  };

  const isLightPreview = activeConfig.presetId === 'arctic-glass';

  return (
    <section className="space-y-4 pb-8 border-b border-[#E9EDEF] dark:border-white/[0.08]">
      <div className="flex items-start justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2">
          <ImageIcon className="w-5 h-5 am-accent-text shrink-0" />
          <div>
            <h2 className="text-base font-semibold text-[#111B21] dark:text-[#F0F7F5]">
              Chat Wallpapers
            </h2>
            <p className="text-xs text-[#667781] dark:text-[#869EA6]">
              Customize individual chats with futuristic gradients or your own colors
              {customizedCount > 0 ? ` · ${customizedCount} customized` : ''}
            </p>
          </div>
        </div>

        {activeConfig.presetId !== 'default' && (
          <button
            type="button"
            onClick={() => onChangeWallpaper(selectedTargetId, null)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3 py-1.5 text-xs font-medium text-[#54656F] dark:text-[#AEBAC1] hover:text-[#111B21] dark:hover:text-white cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset</span>
          </button>
        )}
      </div>

      {/* Chat Target Selector */}
      <div>
        <label
          htmlFor="wallpaper-chat-select"
          className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5"
        >
          Apply wallpaper to
        </label>
        <select
          id="wallpaper-chat-select"
          value={selectedTargetId}
          onChange={(e) => setSelectedTargetId(e.target.value)}
          className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
        >
          {targets.map((target) => {
            const hasOverride = wallpapers[target.id] && wallpapers[target.id].presetId !== 'default';
            return (
              <option key={target.id} value={target.id}>
                {target.label}
                {hasOverride ? ' · Custom' : ''}
              </option>
            );
          })}
        </select>
      </div>

      {/* Live Mini Chat Preview */}
      <div
        className={`rounded-2xl border border-black/[0.08] dark:border-white/[0.1] p-4 space-y-2.5 overflow-hidden transition-all ${
          previewStyle ? '' : 'chat-wallpaper-dark'
        }`}
        style={previewStyle}
        aria-label={`Live wallpaper preview for ${activeTarget?.label || 'chat'}`}
      >
        <div className="flex justify-center">
          <span
            className={`text-[10px] font-medium px-2.5 py-0.5 rounded-full backdrop-blur-sm ${
              isLightPreview
                ? 'bg-slate-900/10 text-slate-700'
                : 'bg-white/10 text-white/75'
            }`}
          >
            {activeTarget?.label || 'All chats'} · Live preview
          </span>
        </div>
        <div className="flex justify-start">
          <div
            className={`rounded-2xl rounded-tl-sm px-3 py-1.5 text-xs shadow-xs max-w-[78%] ${
              isLightPreview
                ? 'bg-white/90 text-slate-900 border border-slate-900/5'
                : 'bg-[#122028]/90 text-[#ECF4F2] border border-white/10'
            }`}
          >
            Ready to try this futuristic wallpaper?
          </div>
        </div>
        <div className="flex justify-end">
          <div className="rounded-2xl rounded-tr-sm px-3 py-1.5 text-xs shadow-xs max-w-[78%] am-bubble-outgoing text-[#0B2620] dark:text-[#F0FCF8] border">
            Looks crisp and easy to read!
          </div>
        </div>
      </div>

      {/* Futuristic Gradient Preset Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
        {WALLPAPER_PRESETS.map((preset) => {
          const active = activeConfig.presetId === preset.id;
          return (
            <button
              key={preset.id}
              type="button"
              onClick={() => selectPreset(preset.id)}
              aria-label={`Select ${preset.name} wallpaper`}
              className={`group rounded-2xl p-2 border text-left transition-all cursor-pointer ${
                active
                  ? 'border-[#00E5B0] bg-[#00E5B0]/10 ring-1 ring-[#00E5B0]/40'
                  : 'border-black/[0.08] dark:border-white/[0.08] bg-[#F5F7F8] dark:bg-[#0E1A21] hover:brightness-105'
              }`}
            >
              <div
                className="h-12 w-full rounded-xl relative flex items-center justify-center shadow-inner"
                style={{ background: preset.swatch }}
              >
                {active && (
                  <span className="w-6 h-6 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center">
                    <Check className="w-3.5 h-3.5 text-white" />
                  </span>
                )}
              </div>
              <div className="mt-1.5 text-xs font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
                {preset.name}
              </div>
              <div className="text-[10px] text-[#667781] dark:text-[#869EA6] truncate">
                {preset.subtitle}
              </div>
            </button>
          );
        })}

        {/* Custom Color Card */}
        <button
          type="button"
          onClick={() => selectPreset('custom')}
          aria-label="Select custom color wallpaper"
          className={`group rounded-2xl p-2 border text-left transition-all cursor-pointer ${
            activeConfig.presetId === 'custom'
              ? 'border-[#00E5B0] bg-[#00E5B0]/10 ring-1 ring-[#00E5B0]/40'
              : 'border-black/[0.08] dark:border-white/[0.08] bg-[#F5F7F8] dark:bg-[#0E1A21] hover:brightness-105'
          }`}
        >
          <div
            className="h-12 w-full rounded-xl relative flex items-center justify-center shadow-inner"
            style={{
              background: `linear-gradient(${activeConfig.angleDeg ?? 135}deg, ${sanitizeHexColor(
                activeConfig.customColorA,
                '#071B24',
              )}, ${sanitizeHexColor(activeConfig.customColorB, '#0D4A43')})`,
            }}
          >
            {activeConfig.presetId === 'custom' ? (
              <span className="w-6 h-6 rounded-full bg-black/45 backdrop-blur-xs flex items-center justify-center">
                <Check className="w-3.5 h-3.5 text-white" />
              </span>
            ) : (
              <Sparkles className="w-4 h-4 text-white drop-shadow" />
            )}
          </div>
          <div className="mt-1.5 text-xs font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
            Custom Colors
          </div>
          <div className="text-[10px] text-[#667781] dark:text-[#869EA6] truncate">
            Pick your own gradient
          </div>
        </button>
      </div>

      {/* Custom Color Studio Controls */}
      {activeConfig.presetId === 'custom' && (
        <div className="rounded-2xl bg-[#F5F7F8] dark:bg-[#0E1A21] border border-black/[0.06] dark:border-white/[0.08] p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#122028] px-3 py-2 cursor-pointer">
              <span className="text-xs font-medium text-[#111B21] dark:text-[#F0F7F5]">Start color</span>
              <input
                type="color"
                aria-label="Wallpaper start color"
                value={sanitizeHexColor(activeConfig.customColorA, '#071B24')}
                onChange={(e) => updateConfig({ presetId: 'custom', customColorA: e.target.value })}
                className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
              />
            </label>
            <label className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#122028] px-3 py-2 cursor-pointer">
              <span className="text-xs font-medium text-[#111B21] dark:text-[#F0F7F5]">End color</span>
              <input
                type="color"
                aria-label="Wallpaper end color"
                value={sanitizeHexColor(activeConfig.customColorB, '#0D4A43')}
                onChange={(e) => updateConfig({ presetId: 'custom', customColorB: e.target.value })}
                className="w-8 h-7 rounded cursor-pointer bg-transparent border-0"
              />
            </label>
          </div>

          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 flex-wrap">
              {ANGLE_OPTIONS.map((opt) => (
                <button
                  key={opt.deg}
                  type="button"
                  onClick={() => updateConfig({ presetId: 'custom', angleDeg: opt.deg })}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                    (activeConfig.angleDeg ?? 135) === opt.deg
                      ? 'bg-[#008069] text-white'
                      : 'bg-white dark:bg-[#122028] text-[#54656F] dark:text-[#9BB0B8]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <label className="flex items-center gap-2 text-xs text-[#111B21] dark:text-[#F0F7F5] cursor-pointer">
              <input
                type="checkbox"
                checked={activeConfig.showGrid !== false}
                onChange={(e) => updateConfig({ showGrid: e.target.checked })}
                className="accent-[#00A884]"
              />
              <span>Dot matrix</span>
            </label>
          </div>
        </div>
      )}

      {/* Subtle Matrix Toggle for Preset Wallpapers */}
      {activeConfig.presetId !== 'default' && activeConfig.presetId !== 'custom' && (
        <label className="flex items-center justify-between rounded-xl bg-[#F5F7F8] dark:bg-[#0E1A21] px-3.5 py-2.5 text-xs text-[#111B21] dark:text-[#F0F7F5] cursor-pointer">
          <span>Show subtle futuristic dot matrix overlay</span>
          <input
            type="checkbox"
            checked={activeConfig.showGrid !== false}
            onChange={(e) => updateConfig({ showGrid: e.target.checked })}
            className="accent-[#00A884]"
          />
        </label>
      )}
    </section>
  );
};
