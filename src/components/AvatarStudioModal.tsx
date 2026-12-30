import React, { useRef, useState } from 'react';
import { X, Upload, Sparkles, Check, Trash2 } from 'lucide-react';
import { Avatar } from './Avatar';
import { AVATAR_PRESETS } from '../lib/assets';
import {
  AVATAR_EMOJIS,
  AVATAR_PALETTES,
  buildDefaultCustomAvatarForName,
  decodeCustomAvatar,
  encodeCustomAvatar,
  processAvatarImageFile,
  type AvatarStyle,
} from '../lib/avatarStudio';

interface AvatarStudioModalProps {
  open: boolean;
  displayName: string;
  currentAvatarUrl: string;
  onClose: () => void;
  onApply: (nextAvatarUrl: string) => void;
}

const STYLE_OPTIONS: Array<{ id: AvatarStyle; label: string }> = [
  { id: 'orbit', label: 'Orbit' },
  { id: 'initials', label: 'Initials' },
  { id: 'badge', label: 'Badge' },
  { id: 'minimal', label: 'Symbol' },
];

export const AvatarStudioModal: React.FC<AvatarStudioModalProps> = ({
  open,
  displayName,
  currentAvatarUrl,
  onClose,
  onApply,
}) => {
  const initialCustom = decodeCustomAvatar(currentAvatarUrl) || buildDefaultCustomAvatarForName(displayName || 'AM');
  const [tab, setTab] = useState<'avatar' | 'photo'>('avatar');
  const [style, setStyle] = useState<AvatarStyle>(initialCustom.style);
  const [paletteIndex, setPaletteIndex] = useState(initialCustom.paletteIndex);
  const [emoji, setEmoji] = useState(initialCustom.emoji);
  const [showRing, setShowRing] = useState(initialCustom.showRing);
  const [uploadedUrl, setUploadedUrl] = useState<string>(
    currentAvatarUrl.startsWith('data:image/') ? currentAvatarUrl : '',
  );
  const [selectedPreset, setSelectedPreset] = useState<string>(
    AVATAR_PRESETS.some((p) => p.url === currentAvatarUrl) ? currentAvatarUrl : '',
  );
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  if (!open) return null;

  const customPreviewUrl = encodeCustomAvatar({ style, paletteIndex, emoji, showRing });
  const activePreviewUrl =
    tab === 'avatar' ? customPreviewUrl : uploadedUrl || selectedPreset || customPreviewUrl;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    setUploading(true);
    const res = await processAvatarImageFile(file);
    setUploading(false);
    if (!res.ok || !res.dataUrl) {
      setUploadError(res.error || 'Could not process image.');
      return;
    }
    setUploadedUrl(res.dataUrl);
    setSelectedPreset('');
    setTab('photo');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="DP and Avatar Studio"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0B151B] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-[#F0F2F5] dark:bg-[#0F1E26] flex items-center justify-between">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#111B21] dark:text-[#F0F7F5]">
              DP & Avatar Studio
            </h2>
            <p className="text-xs text-[#667781] dark:text-[#869EA6]">
              Upload a photo or design a customized avatar
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Avatar Studio"
            className="p-2 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Live Preview */}
          <div className="flex flex-col items-center gap-2 py-2">
            <Avatar name={displayName || 'AM CHATS'} src={activePreviewUrl} size="xl" />
            <span className="text-xs text-[#667781] dark:text-[#869EA6]">
              {tab === 'avatar' ? 'Customized avatar preview' : 'Profile photo (DP) preview'}
            </span>
          </div>

          {/* Mode Tabs */}
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F0F2F5] dark:bg-[#122028]">
            <button
              type="button"
              onClick={() => setTab('avatar')}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'avatar'
                  ? 'bg-white dark:bg-[#1B2F3A] text-[#111B21] dark:text-white shadow-xs'
                  : 'text-[#54656F] dark:text-[#869EA6]'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Custom Avatar</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('photo')}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                tab === 'photo'
                  ? 'bg-white dark:bg-[#1B2F3A] text-[#111B21] dark:text-white shadow-xs'
                  : 'text-[#54656F] dark:text-[#869EA6]'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Photo / DP</span>
            </button>
          </div>

          {tab === 'avatar' ? (
            <div className="space-y-4">
              <div>
                <span className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-2">
                  Style
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setStyle(opt.id)}
                      className={`py-2 rounded-xl text-xs font-medium border transition-colors cursor-pointer ${
                        style === opt.id
                          ? 'border-[#00E5B0] bg-[#00E5B0]/15 text-[#006B54] dark:text-[#6EE7CB]'
                          : 'border-black/[0.08] dark:border-white/[0.08] text-[#54656F] dark:text-[#9BB0B8]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-2">
                  Color gradient
                </span>
                <div className="flex items-center gap-2.5 flex-wrap">
                  {AVATAR_PALETTES.map((p, idx) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setPaletteIndex(idx)}
                      aria-label={`Select ${p.name} gradient`}
                      className={`w-9 h-9 rounded-full flex items-center justify-center cursor-pointer transition-transform ${
                        paletteIndex === idx ? 'ring-2 ring-offset-2 ring-[#00E5B0] dark:ring-offset-[#0B151B] scale-110' : ''
                      }`}
                      style={{ background: `linear-gradient(135deg, ${p.from}, ${p.to})` }}
                    >
                      {paletteIndex === idx && <Check className="w-4 h-4 text-white" />}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <span className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-2">
                  Badge / Symbol
                </span>
                <div className="grid grid-cols-6 gap-2">
                  {AVATAR_EMOJIS.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setEmoji(em)}
                      className={`h-10 rounded-xl text-lg flex items-center justify-center border cursor-pointer ${
                        emoji === em
                          ? 'border-[#00E5B0] bg-[#00E5B0]/15'
                          : 'border-black/[0.06] dark:border-white/[0.08] bg-[#F5F7F8] dark:bg-[#122028]'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 rounded-2xl bg-[#F5F7F8] dark:bg-[#122028] px-4 py-3 cursor-pointer">
                <span className="text-xs font-medium text-[#111B21] dark:text-[#F0F7F5]">
                  Glow accent ring
                </span>
                <input
                  type="checkbox"
                  checked={showRing}
                  onChange={(e) => setShowRing(e.target.checked)}
                  className="w-4 h-4 accent-[#00A884] cursor-pointer"
                />
              </label>
            </div>
          ) : (
            <div className="space-y-4">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="w-full py-5 rounded-2xl border-2 border-dashed border-[#008069]/35 dark:border-[#00E5B0]/35 bg-[#008069]/5 dark:bg-[#00E5B0]/5 hover:bg-[#008069]/10 text-sm font-medium text-[#006B54] dark:text-[#6EE7CB] flex flex-col items-center gap-1.5 cursor-pointer"
              >
                <Upload className="w-5 h-5" />
                <span>{uploading ? 'Optimizing image...' : 'Choose photo from device'}</span>
                <span className="text-[11px] opacity-75">PNG, JPG, or WebP · resized automatically</span>
              </button>

              {uploadError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {uploadError}
                </div>
              )}

              {uploadedUrl && (
                <button
                  type="button"
                  onClick={() => setUploadedUrl('')}
                  className="inline-flex items-center gap-1.5 text-xs text-red-600 dark:text-red-400 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Remove uploaded photo (use custom avatar)</span>
                </button>
              )}

              <div>
                <span className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-2">
                  Or choose a built-in portrait
                </span>
                <div className="flex items-center gap-3">
                  {AVATAR_PRESETS.map((preset) => {
                    const active = !uploadedUrl && selectedPreset === preset.url;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => {
                          setUploadedUrl('');
                          setSelectedPreset(preset.url);
                        }}
                        className={`relative w-12 h-12 rounded-full overflow-hidden cursor-pointer ${
                          active ? 'ring-2 ring-[#00E5B0] scale-105' : 'opacity-80 hover:opacity-100'
                        }`}
                      >
                        <img
                          src={preset.url}
                          alt={preset.label}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        {active && (
                          <span className="absolute inset-0 bg-[#008069]/35 flex items-center justify-center">
                            <Check className="w-4 h-4 text-white" />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="px-6 py-4 bg-[#F5F7F8] dark:bg-[#0F1E26] border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-medium text-[#54656F] dark:text-[#AEBAC1] cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onApply(activePreviewUrl);
              onClose();
            }}
            className="px-5 py-2 rounded-xl bg-[#008069] hover:bg-[#017561] text-white text-xs font-semibold cursor-pointer"
          >
            Apply DP / Avatar
          </button>
        </div>
      </div>
    </div>
  );
};
