import React, { useState } from 'react';
import { Globe, MapPin, Moon, Sun, LogOut, Check, Smartphone } from 'lucide-react';
import { Avatar } from './Avatar';
import { AVATAR_PRESETS } from '../lib/assets';
import { LANGUAGES, REGIONS, getRegionByCode } from '../lib/phone';
import { PWAInstallButton } from './PWAInstallButton';
import type { UserProfile } from '../types/chat';

interface SettingsViewProps {
  profile: UserProfile;
  isDark: boolean;
  isFirebaseAuthenticated: boolean;
  onToggleTheme: () => void;
  onUpdateProfile: (patch: {
    displayName: string;
    about: string;
    language: string;
    countryCode: string;
    region: string;
    dialCode: string;
    avatarUrl: string;
  }) => Promise<void>;
  onSignOut: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  isDark,
  isFirebaseAuthenticated,
  onToggleTheme,
  onUpdateProfile,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [about, setAbout] = useState(profile.about);
  const [language, setLanguage] = useState(profile.language);
  const [countryCode, setCountryCode] = useState(profile.countryCode);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [savedNotice, setSavedNotice] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const region = getRegionByCode(countryCode);
    await onUpdateProfile({
      displayName: displayName.trim() || profile.displayName,
      about: about.trim(),
      language,
      countryCode: region.code,
      region: region.name,
      dialCode: region.dialCode,
      avatarUrl,
    });
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2000);
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-white dark:bg-[#111B21]">
      <div className="max-w-2xl mx-auto space-y-8">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#E9EDEF]">
            Settings
          </h1>
          <p className="text-sm text-[#667781] dark:text-[#8696A0]">
            Manage your AM CHATS profile, language, region, and appearance
          </p>
        </div>

        {/* Profile Card */}
        <form onSubmit={handleSave} className="space-y-6 pb-8 border-b border-[#E9EDEF] dark:border-[#202C33]">
          <div className="flex items-center gap-4">
            <Avatar name={displayName} src={avatarUrl} size="xl" />
            <div className="min-w-0">
              <div className="text-lg font-semibold text-[#111B21] dark:text-[#E9EDEF] truncate">
                {profile.displayName}
              </div>
              <div className="text-sm text-[#667781] dark:text-[#8696A0] tabular-nums">
                {profile.phoneE164} · {profile.region}
              </div>
              <div className="text-xs text-[#667781] dark:text-[#8696A0] mt-0.5">
                {isFirebaseAuthenticated ? 'Synced with Firebase' : 'Local preview mode'}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {AVATAR_PRESETS.map((preset) => {
              const selected = avatarUrl === preset.url;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setAvatarUrl(preset.url)}
                  aria-label={`Select ${preset.label}`}
                  className={`relative w-11 h-11 rounded-full overflow-hidden cursor-pointer ${
                    selected ? 'ring-2 ring-[#008069]' : 'opacity-75 hover:opacity-100'
                  }`}
                >
                  <img
                    src={preset.url}
                    alt={preset.label}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                  {selected && (
                    <span className="absolute inset-0 bg-[#008069]/35 flex items-center justify-center">
                      <Check className="w-4 h-4 text-white" />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-name" className="block text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5">
                Display name
              </label>
              <input
                id="settings-name"
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] px-3.5 text-sm text-[#111B21] dark:text-[#E9EDEF] outline-none"
              />
            </div>
            <div>
              <label htmlFor="settings-about" className="block text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5">
                About
              </label>
              <input
                id="settings-about"
                type="text"
                maxLength={160}
                value={about}
                onChange={(e) => setAbout(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] px-3.5 text-sm text-[#111B21] dark:text-[#E9EDEF] outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-language" className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>App & AM CHATS AI language</span>
              </label>
              <select
                id="settings-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] px-3.5 text-sm text-[#111B21] dark:text-[#E9EDEF] outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} — {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="settings-region" className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>Region</span>
              </label>
              <select
                id="settings-region"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] px-3.5 text-sm text-[#111B21] dark:text-[#E9EDEF] outline-none"
              >
                {REGIONS.map((r) => (
                  <option key={r.code} value={r.code}>
                    {r.name} ({r.dialCode})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="submit"
              className="rounded-xl bg-[#008069] hover:bg-[#017561] text-white px-5 py-2.5 text-sm font-medium transition-colors cursor-pointer"
            >
              Save changes
            </button>
            {savedNotice && (
              <span className="text-xs font-medium text-[#008069] dark:text-[#00A884]">
                Saved
              </span>
            )}
          </div>
        </form>

        {/* Preferences */}
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4 py-2">
            <div className="flex items-center gap-3">
              {isDark ? <Moon className="w-5 h-5 text-[#00A884]" /> : <Sun className="w-5 h-5 text-[#008069]" />}
              <div>
                <div className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">Appearance</div>
                <div className="text-xs text-[#667781] dark:text-[#8696A0]">
                  {isDark ? 'Dark mode enabled' : 'Light mode enabled'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onToggleTheme}
              className="rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] px-4 py-2 text-xs font-medium text-[#111B21] dark:text-[#E9EDEF] cursor-pointer"
            >
              Switch to {isDark ? 'Light' : 'Dark'}
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 py-2">
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 text-[#008069] dark:text-[#00A884]" />
              <div>
                <div className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF]">
                  Install AM CHATS for iOS & desktop
                </div>
                <div className="text-xs text-[#667781] dark:text-[#8696A0]">
                  Appears on your home screen as AM CHATS
                </div>
              </div>
            </div>
            <PWAInstallButton compact />
          </div>

          <div className="pt-4">
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 dark:border-red-900/60 px-4 py-2.5 text-sm font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign out</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
