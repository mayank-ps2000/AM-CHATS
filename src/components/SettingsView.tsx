import React, { useState } from 'react';
import {
  Globe,
  MapPin,
  LogOut,
  Check,
  Smartphone,
  ShieldCheck,
  Sparkles,
  Palette,
  Laptop,
  Lock,
  KeyRound,
  HardDrive,
  Briefcase,
  Shield,
  AtSign,
  Ban,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { AvatarStudioModal } from './AvatarStudioModal';
import { WallpaperStudioSection, type WallpaperChatTarget } from './WallpaperStudioSection';
import { AM_THEMES } from '../lib/themes';
import type { ChatWallpaperConfig } from '../lib/wallpapers';
import { LANGUAGES, REGIONS, getRegionByCode } from '../lib/phone';
import { formatBytes, hashSecretCode, validateUsername } from '../lib/securityUtils';
import { PWAInstallButton } from './PWAInstallButton';
import type {
  AccountMode,
  BusinessProfile,
  ParentManagedConfig,
  SafetyReport,
  StorageSettings,
  ThemeId,
  UserProfile,
} from '../types/chat';

interface SettingsViewProps {
  profile: UserProfile;
  themeId: ThemeId;
  isOtpVerified: boolean;
  linkedDevicesCount: number;
  hasTwoStepPin: boolean;
  hasChatLockPin: boolean;
  storageSettings: StorageSettings;
  storageUsageBytes: { chats: number; ai: number; contacts: number; total: number };
  blockedIds: string[];
  reports: SafetyReport[];
  wallpaperTargets: WallpaperChatTarget[];
  chatWallpapers: Record<string, ChatWallpaperConfig>;
  onChangeChatWallpaper: (targetId: string, config: ChatWallpaperConfig | null) => void;
  onSelectTheme: (id: ThemeId) => void;
  onOpenPrivacy: () => void;
  onOpenLinkedDevices: () => void;
  onSetTwoStepPin: (hash: string | null) => void;
  onSetChatLockPin: (hash: string | null) => void;
  onUpdateStorageSettings: (patch: Partial<StorageSettings>) => void;
  onClearCachedMedia: () => void;
  onClearAiHistory: () => void;
  onUnblockAll: () => void;
  onUpdateProfile: (patch: {
    displayName: string;
    username?: string;
    about: string;
    language: string;
    countryCode: string;
    region: string;
    dialCode: string;
    avatarUrl: string;
    accountMode?: AccountMode;
    businessProfile?: BusinessProfile;
    parentManaged?: ParentManagedConfig;
  }) => Promise<void>;
  onSignOut: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  themeId,
  isOtpVerified,
  linkedDevicesCount,
  hasTwoStepPin,
  hasChatLockPin,
  storageSettings,
  storageUsageBytes,
  blockedIds,
  reports,
  wallpaperTargets,
  chatWallpapers,
  onChangeChatWallpaper,
  onSelectTheme,
  onOpenPrivacy,
  onOpenLinkedDevices,
  onSetTwoStepPin,
  onSetChatLockPin,
  onUpdateStorageSettings,
  onClearCachedMedia,
  onClearAiHistory,
  onUnblockAll,
  onUpdateProfile,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username || '');
  const [about, setAbout] = useState(profile.about);
  const [language, setLanguage] = useState(profile.language);
  const [countryCode, setCountryCode] = useState(profile.countryCode);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);
  const [accountMode, setAccountMode] = useState<AccountMode>(profile.accountMode || 'personal');

  // Business settings
  const [bizName, setBizName] = useState(profile.businessProfile?.businessName || `${profile.displayName} Studio`);
  const [bizCategory, setBizCategory] = useState(profile.businessProfile?.category || 'Small Business');
  const [bizHours, setBizHours] = useState(profile.businessProfile?.hours || 'Mon–Sat · 9:00 AM – 7:00 PM');
  const [bizGreeting, setBizGreeting] = useState(
    profile.businessProfile?.greetingMessage || 'Thanks for messaging us on AM CHATS! How can we help today?',
  );

  // Parent-managed settings
  const [guardianName, setGuardianName] = useState(profile.parentManaged?.guardianName || 'Parent / Guardian');
  const [guardianPhone, setGuardianPhone] = useState(profile.parentManaged?.guardianPhoneE164 || '');
  const [approvedOnly, setApprovedOnly] = useState(profile.parentManaged?.approvedContactsOnly ?? true);

  // Security inputs
  const [twoStepDraft, setTwoStepDraft] = useState('');
  const [chatLockDraft, setChatLockDraft] = useState('');
  const [secNotice, setSecNotice] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [usernameError, setUsernameError] = useState<string | null>(null);
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    let normalizedUser: string | undefined;
    if (username.trim()) {
      const check = validateUsername(username);
      if (!check.valid) {
        setUsernameError(check.error || 'Invalid username.');
        return;
      }
      normalizedUser = check.normalized;
    }
    setUsernameError(null);
    const region = getRegionByCode(countryCode);
    await onUpdateProfile({
      displayName: displayName.trim() || profile.displayName,
      username: normalizedUser,
      about: about.trim(),
      language,
      countryCode: region.code,
      region: region.name,
      dialCode: region.dialCode,
      avatarUrl,
      accountMode,
      businessProfile:
        accountMode === 'business'
          ? {
              businessName: bizName.trim(),
              category: bizCategory.trim(),
              hours: bizHours.trim(),
              greetingMessage: bizGreeting.trim(),
              awayMessage: 'We are currently away and will reply soon.',
              quickReplies: ['Thanks for reaching out!', 'Sharing details shortly.'],
            }
          : profile.businessProfile,
      parentManaged:
        accountMode === 'parent_managed'
          ? {
              guardianName: guardianName.trim(),
              guardianPhoneE164: guardianPhone.trim(),
              approvedContactsOnly: approvedOnly,
              blockUnknownCalls: true,
              verifiedAgeUnder13: true,
            }
          : profile.parentManaged,
    });
    setSavedNotice('Profile saved');
    setTimeout(() => setSavedNotice(null), 2200);
  };

  const handleSaveTwoStep = async () => {
    const clean = twoStepDraft.replace(/\D/g, '');
    if (clean.length !== 6) {
      setSecNotice('Enter a 6-digit PIN for Two-Step Verification.');
      return;
    }
    const hashed = await hashSecretCode(clean);
    onSetTwoStepPin(hashed);
    setTwoStepDraft('');
    setSecNotice('Two-Step Verification PIN enabled.');
    setTimeout(() => setSecNotice(null), 2600);
  };

  const handleSaveChatLock = async () => {
    const clean = chatLockDraft.trim();
    if (clean.length < 4) {
      setSecNotice('Use at least 4 digits/characters for Chat Lock.');
      return;
    }
    const hashed = await hashSecretCode(clean);
    onSetChatLockPin(hashed);
    setChatLockDraft('');
    setSecNotice('Chat Lock passcode saved. You can now lock chats from the chat menu.');
    setTimeout(() => setSecNotice(null), 3000);
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-white dark:bg-[#070E12]">
      <div className="max-w-2xl mx-auto space-y-8 pb-12">
        <div>
          <h1 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#F0F7F5]">
            Settings
          </h1>
          <p className="text-sm text-[#667781] dark:text-[#869EA6]">
            Customize your AM CHATS DP/avatar, theme, linked devices, security PIN, storage & business tools
          </p>
        </div>

        {/* Profile & DP/Avatar Studio */}
        <form onSubmit={handleSave} className="space-y-6 pb-8 border-b border-[#E9EDEF] dark:border-white/[0.08]">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <div className="flex items-center gap-4 min-w-0">
              <Avatar name={displayName || profile.displayName} src={avatarUrl} size="xl" />
              <div className="min-w-0">
                <div className="text-lg font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
                  {profile.displayName}
                </div>
                <div className="text-sm text-[#667781] dark:text-[#869EA6] tabular-nums truncate">
                  {username ? `@${username} · ` : ''}{profile.phoneE164}
                </div>
                <div className="text-xs am-accent-text mt-0.5 font-medium">
                  {isOtpVerified ? 'Phone OTP verified' : 'Local preview mode'} · {accountMode === 'business' ? 'AM CHATS Business' : accountMode === 'parent_managed' ? 'Parent-Managed' : 'Personal'}
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setAvatarStudioOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] hover:bg-[#017561] text-white px-4 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Edit DP / Avatar</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-name" className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                Display name
              </label>
              <input
                id="settings-name"
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
              />
            </div>
            <div>
              <label htmlFor="settings-username" className="flex items-center gap-1 text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                <AtSign className="w-3.5 h-3.5" />
                <span>AM CHATS Username (hides phone number)</span>
              </label>
              <input
                id="settings-username"
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="your_handle"
                className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
              />
              {usernameError && <p className="text-[11px] text-red-500 mt-1">{usernameError}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="settings-about" className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
              About
            </label>
            <input
              id="settings-about"
              type="text"
              maxLength={160}
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
            />
          </div>

          {/* Account Mode Switcher */}
          <div>
            <span className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-2">
              Account Mode
            </span>
            <div className="grid grid-cols-3 gap-2">
              {([
                { id: 'personal', label: 'Personal' },
                { id: 'business', label: 'AM CHATS Business' },
                { id: 'parent_managed', label: 'Parent-Managed' },
              ] as const).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setAccountMode(m.id)}
                  className={`py-2.5 px-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                    accountMode === m.id
                      ? 'border-[#00E5B0] bg-[#00E5B0]/12 text-[#006B54] dark:text-[#6EE7CB]'
                      : 'border-black/[0.08] dark:border-white/[0.08] text-[#54656F] dark:text-[#9BB0B8]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          {accountMode === 'business' && (
            <div className="rounded-2xl bg-[#F5F7F8] dark:bg-[#0E1A21] border border-black/[0.06] dark:border-white/[0.08] p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                <Briefcase className="w-4 h-4 text-[#00E5B0]" />
                <span>AM CHATS Business Profile</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={bizName}
                  onChange={(e) => setBizName(e.target.value)}
                  placeholder="Business name"
                  className="min-h-[40px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
                <input
                  type="text"
                  value={bizCategory}
                  onChange={(e) => setBizCategory(e.target.value)}
                  placeholder="Category"
                  className="min-h-[40px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
              </div>
              <input
                type="text"
                value={bizHours}
                onChange={(e) => setBizHours(e.target.value)}
                placeholder="Business hours"
                className="w-full min-h-[40px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
              />
              <input
                type="text"
                value={bizGreeting}
                onChange={(e) => setBizGreeting(e.target.value)}
                placeholder="Automated greeting message"
                className="w-full min-h-[40px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
              />
            </div>
          )}

          {accountMode === 'parent_managed' && (
            <div className="rounded-2xl bg-indigo-500/10 border border-indigo-500/25 p-4 space-y-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-indigo-800 dark:text-indigo-200">
                <Shield className="w-4 h-4" />
                <span>Parent-Managed Safety Controls (Under-13)</span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={guardianName}
                  onChange={(e) => setGuardianName(e.target.value)}
                  placeholder="Guardian name"
                  className="min-h-[40px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
                <input
                  type="tel"
                  value={guardianPhone}
                  onChange={(e) => setGuardianPhone(e.target.value)}
                  placeholder="Guardian phone (+country)"
                  className="min-h-[40px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
              </div>
              <label className="flex items-center justify-between text-xs text-indigo-900 dark:text-indigo-100 cursor-pointer">
                <span>Restrict chats & calls to approved contacts only</span>
                <input
                  type="checkbox"
                  checked={approvedOnly}
                  onChange={(e) => setApprovedOnly(e.target.checked)}
                  className="w-4 h-4 accent-[#00A884]"
                />
              </label>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="settings-language" className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>App & AM CHATS AI language</span>
              </label>
              <select
                id="settings-language"
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.nativeName} — {l.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="settings-region" className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>Region</span>
              </label>
              <select
                id="settings-region"
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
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
            {savedNotice && <span className="text-xs font-medium am-accent-text">{savedNotice}</span>}
          </div>
        </form>

        {/* Theme Upgrade Studio */}
        <section className="space-y-4 pb-8 border-b border-[#E9EDEF] dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Palette className="w-5 h-5 am-accent-text" />
            <div>
              <h2 className="text-base font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                Appearance & Upgraded Themes
              </h2>
              <p className="text-xs text-[#667781] dark:text-[#869EA6]">
                Switch anytime or upgrade to a futuristic studio palette
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {AM_THEMES.map((theme) => {
              const active = themeId === theme.id;
              return (
                <button
                  key={theme.id}
                  type="button"
                  onClick={() => onSelectTheme(theme.id)}
                  className={`p-3.5 rounded-2xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                    active
                      ? 'border-[#00E5B0] bg-[#00E5B0]/10 ring-1 ring-[#00E5B0]/40'
                      : 'border-black/[0.08] dark:border-white/[0.08] bg-[#F5F7F8] dark:bg-[#0E1A21] hover:brightness-105'
                  }`}
                >
                  <div
                    className="w-11 h-11 rounded-xl shrink-0 flex items-center justify-center shadow-inner"
                    style={{ background: theme.swatch }}
                  >
                    {active && <Check className="w-5 h-5 text-white drop-shadow" />}
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5] flex items-center gap-1.5">
                      <span className="truncate">{theme.name}</span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-black/10 dark:bg-white/10 shrink-0">
                        {theme.tier}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#667781] dark:text-[#869EA6] truncate">
                      {theme.description}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Per-Chat Futuristic Wallpaper Studio */}
        <WallpaperStudioSection
          targets={wallpaperTargets}
          wallpapers={chatWallpapers}
          onChangeWallpaper={onChangeChatWallpaper}
        />

        {/* Linked Devices & Multi-Device */}
        <section className="space-y-4 pb-8 border-b border-[#E9EDEF] dark:border-white/[0.08]">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Laptop className="w-5 h-5 am-accent-text" />
              <div>
                <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                  Linked Devices & Companion Mode
                </div>
                <div className="text-xs text-[#667781] dark:text-[#869EA6]">
                  {linkedDevicesCount}/4 devices linked · QR code & phone-number linking code
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenLinkedDevices}
              className="rounded-xl bg-[#008069] text-white px-4 py-2 text-xs font-semibold cursor-pointer shrink-0"
            >
              Manage
            </button>
          </div>
        </section>

        {/* Security: Two-Step Verification PIN & Chat Lock */}
        <section className="space-y-4 pb-8 border-b border-[#E9EDEF] dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <Lock className="w-5 h-5 am-accent-text" />
            <div>
              <h2 className="text-base font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                Two-Step Verification & Chat Lock
              </h2>
              <p className="text-xs text-[#667781] dark:text-[#869EA6]">
                Stored securely as salted cryptographic hashes — never plaintext
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-2xl bg-[#F5F7F8] dark:bg-[#0E1A21] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                <span className="flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Two-Step PIN</span>
                </span>
                <span className={hasTwoStepPin ? 'text-emerald-500' : 'text-[#869EA6]'}>
                  {hasTwoStepPin ? 'Active' : 'Off'}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  value={twoStepDraft}
                  onChange={(e) => setTwoStepDraft(e.target.value)}
                  placeholder="6-digit PIN"
                  className="flex-1 min-h-[38px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveTwoStep()}
                  className="px-3 rounded-xl bg-[#008069] text-white text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
              </div>
              {hasTwoStepPin && (
                <button
                  type="button"
                  onClick={() => onSetTwoStepPin(null)}
                  className="text-[11px] text-red-500 cursor-pointer"
                >
                  Disable PIN
                </button>
              )}
            </div>

            <div className="rounded-2xl bg-[#F5F7F8] dark:bg-[#0E1A21] p-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                <span className="flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  <span>Chat Lock Passcode</span>
                </span>
                <span className={hasChatLockPin ? 'text-emerald-500' : 'text-[#869EA6]'}>
                  {hasChatLockPin ? 'Active' : 'Off'}
                </span>
              </div>
              <div className="flex gap-2">
                <input
                  type="password"
                  value={chatLockDraft}
                  onChange={(e) => setChatLockDraft(e.target.value)}
                  placeholder="4+ char code"
                  className="flex-1 min-h-[38px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveChatLock()}
                  className="px-3 rounded-xl bg-[#008069] text-white text-xs font-semibold cursor-pointer"
                >
                  Save
                </button>
              </div>
              {hasChatLockPin && (
                <button
                  type="button"
                  onClick={() => onSetChatLockPin(null)}
                  className="text-[11px] text-red-500 cursor-pointer"
                >
                  Clear Lock Passcode
                </button>
              )}
            </div>
          </div>

          {secNotice && <p className="text-xs font-medium am-accent-text">{secNotice}</p>}
        </section>

        {/* Storage, Encrypted Backups & Manual Media Downloads */}
        <section className="space-y-4 pb-8 border-b border-[#E9EDEF] dark:border-white/[0.08]">
          <div className="flex items-center gap-2">
            <HardDrive className="w-5 h-5 am-accent-text" />
            <div>
              <h2 className="text-base font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                Storage, Downloads & Encrypted Backups
              </h2>
              <p className="text-xs text-[#667781] dark:text-[#869EA6]">
                Estimated local usage: <strong>{formatBytes(storageUsageBytes.total)}</strong> (Chats {formatBytes(storageUsageBytes.chats)} · AI {formatBytes(storageUsageBytes.ai)} · Contacts {formatBytes(storageUsageBytes.contacts)})
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
            <label className="flex items-center justify-between rounded-xl bg-[#F5F7F8] dark:bg-[#0E1A21] px-3.5 py-2.5 cursor-pointer">
              <span className="text-[#111B21] dark:text-[#F0F7F5]">Auto-download Photos (Mobile)</span>
              <input
                type="checkbox"
                checked={storageSettings.autoDownloadPhotosMobile}
                onChange={(e) => onUpdateStorageSettings({ autoDownloadPhotosMobile: e.target.checked })}
                className="accent-[#00A884]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl bg-[#F5F7F8] dark:bg-[#0E1A21] px-3.5 py-2.5 cursor-pointer">
              <span className="text-[#111B21] dark:text-[#F0F7F5]">Auto-download Videos (Mobile)</span>
              <input
                type="checkbox"
                checked={storageSettings.autoDownloadVideosMobile}
                onChange={(e) => onUpdateStorageSettings({ autoDownloadVideosMobile: e.target.checked })}
                className="accent-[#00A884]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl bg-[#F5F7F8] dark:bg-[#0E1A21] px-3.5 py-2.5 cursor-pointer">
              <span className="text-[#111B21] dark:text-[#F0F7F5]">Encrypted Backups</span>
              <input
                type="checkbox"
                checked={storageSettings.encryptedBackupsEnabled}
                onChange={(e) =>
                  onUpdateStorageSettings({
                    encryptedBackupsEnabled: e.target.checked,
                    lastBackupAtMs: e.target.checked ? Date.now() : storageSettings.lastBackupAtMs,
                  })
                }
                className="accent-[#00A884]"
              />
            </label>
            <label className="flex items-center justify-between rounded-xl bg-[#F5F7F8] dark:bg-[#0E1A21] px-3.5 py-2.5 cursor-pointer">
              <span className="text-[#111B21] dark:text-[#F0F7F5]">Auto-download Docs (Wi-Fi)</span>
              <input
                type="checkbox"
                checked={storageSettings.autoDownloadDocsWifi}
                onChange={(e) => onUpdateStorageSettings({ autoDownloadDocsWifi: e.target.checked })}
                className="accent-[#00A884]"
              />
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={onClearCachedMedia}
              className="px-3.5 py-2 rounded-xl bg-[#F0F2F5] dark:bg-[#122028] text-xs font-medium text-[#111B21] dark:text-[#F0F7F5] cursor-pointer"
            >
              Reclaim cached media
            </button>
            <button
              type="button"
              onClick={onClearAiHistory}
              className="px-3.5 py-2 rounded-xl bg-[#F0F2F5] dark:bg-[#122028] text-xs font-medium text-[#111B21] dark:text-[#F0F7F5] cursor-pointer"
            >
              Clear offline AI history
            </button>
          </div>
        </section>

        {/* Safety, Privacy, PWA & Sign out */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-3">
              <Ban className="w-5 h-5 text-amber-500" />
              <div>
                <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                  Blocked Contacts & Silent Reports
                </div>
                <div className="text-xs text-[#667781] dark:text-[#869EA6]">
                  {blockedIds.length} blocked · {reports.length} silent report{reports.length === 1 ? '' : 's'} submitted
                </div>
              </div>
            </div>
            {blockedIds.length > 0 && (
              <button
                type="button"
                onClick={onUnblockAll}
                className="rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 py-2 text-xs font-medium text-[#111B21] dark:text-[#F0F7F5] cursor-pointer"
              >
                Unblock all
              </button>
            )}
          </div>

          <div className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-3">
              <ShieldCheck className="w-5 h-5 am-accent-text" />
              <div>
                <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                  Privacy Policy & Safety Notices
                </div>
                <div className="text-xs text-[#667781] dark:text-[#869EA6]">
                  OTP security, WebRTC call privacy, AI notice, and encryption overview
                </div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenPrivacy}
              className="rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-4 py-2 text-xs font-medium text-[#111B21] dark:text-[#F0F7F5] cursor-pointer"
            >
              View Policy
            </button>
          </div>

          <div className="flex items-center justify-between gap-4 py-1">
            <div className="flex items-center gap-3">
              <Smartphone className="w-5 h-5 am-accent-text" />
              <div>
                <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                  Install AM CHATS on Android, iOS & desktop
                </div>
                <div className="text-xs text-[#667781] dark:text-[#869EA6]">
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
        </section>
      </div>

      <AvatarStudioModal
        open={avatarStudioOpen}
        displayName={displayName || profile.displayName}
        currentAvatarUrl={avatarUrl}
        onClose={() => setAvatarStudioOpen(false)}
        onApply={setAvatarUrl}
      />
    </div>
  );
};
