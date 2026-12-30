import React, { useState } from 'react';
import { Globe, MapPin, Phone, ShieldCheck, ArrowRight, Check } from 'lucide-react';
import { LANGUAGES, REGIONS, getLanguageByCode, getRegionByCode, validatePhoneNumber } from '../lib/phone';
import { APP_EMBLEM, AVATAR_PRESETS } from '../lib/assets';
import { t } from '../lib/i18n';
import { PWAInstallButton } from './PWAInstallButton';

export interface OnboardingPayload {
  displayName: string;
  countryCode: string;
  dialCode: string;
  region: string;
  language: string;
  phoneNumber: string;
  phoneE164: string;
  about: string;
  avatarUrl: string;
}

interface AuthOnboardingProps {
  initialLanguage?: string;
  initialCountry?: string;
  initialName?: string;
  initialAvatar?: string;
  isGoogleAuthenticated: boolean;
  googleEmail?: string | null;
  busy: boolean;
  error: string | null;
  onLanguageChange: (lang: string) => void;
  onCompleteWithGoogle: (payload: OnboardingPayload) => Promise<void>;
  onContinuePreview: (payload: OnboardingPayload) => void;
}

export const AuthOnboarding: React.FC<AuthOnboardingProps> = ({
  initialLanguage = 'en',
  initialCountry = 'IN',
  initialName = '',
  initialAvatar = AVATAR_PRESETS[0].url,
  isGoogleAuthenticated,
  googleEmail,
  busy,
  error,
  onLanguageChange,
  onCompleteWithGoogle,
  onContinuePreview,
}) => {
  const [language, setLanguage] = useState(initialLanguage);
  const [countryCode, setCountryCode] = useState(initialCountry);
  const [phoneInput, setPhoneInput] = useState('');
  const [displayName, setDisplayName] = useState(initialName);
  const [about, setAbout] = useState('Hey there! I am using AM CHATS.');
  const [avatarUrl, setAvatarUrl] = useState(initialAvatar || AVATAR_PRESETS[0].url);
  const [localError, setLocalError] = useState<string | null>(null);

  const region = getRegionByCode(countryCode);
  const langObj = getLanguageByCode(language);
  const strings = t(language);

  const handleLangSelect = (code: string) => {
    setLanguage(code);
    onLanguageChange(code);
  };

  const buildValidatedPayload = (): OnboardingPayload | null => {
    const check = validatePhoneNumber(countryCode, phoneInput);
    if (!check.valid) {
      setLocalError(check.error || 'Enter a valid phone number.');
      return null;
    }
    const cleanName = displayName.trim();
    if (!cleanName) {
      setLocalError('Enter your display name so contacts can recognize you.');
      return null;
    }
    setLocalError(null);
    return {
      displayName: cleanName.slice(0, 80),
      countryCode: region.code,
      dialCode: region.dialCode,
      region: region.name,
      language,
      phoneNumber: phoneInput.trim(),
      phoneE164: check.e164,
      about: about.trim().slice(0, 160) || 'Hey there! I am using AM CHATS.',
      avatarUrl,
    };
  };

  const handleGoogleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = buildValidatedPayload();
    if (!payload) return;
    await onCompleteWithGoogle(payload);
  };

  const handlePreviewClick = () => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    onContinuePreview(payload);
  };

  const shownError = localError || error;

  return (
    <div
      dir={langObj.dir}
      className="min-h-screen w-full bg-[#F0F2F5] dark:bg-[#0B141A] flex flex-col lg:flex-row"
    >
      {/* Brand showcase panel */}
      <aside className="relative lg:w-[44%] bg-[#005C4B] text-white p-8 lg:p-14 flex flex-col justify-between overflow-hidden">
        <div
          className="absolute -bottom-24 -right-24 w-80 h-80 rounded-full opacity-15 pointer-events-none"
          style={{
            background: 'radial-gradient(circle, #38BDF8 0%, transparent 70%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={APP_EMBLEM}
              alt="AM CHATS"
              className="w-11 h-11 rounded-2xl object-cover shadow-md"
              referrerPolicy="no-referrer"
            />
            <span className="font-display text-xl font-bold tracking-tight">AM CHATS</span>
          </div>
          <div className="lg:hidden">
            <PWAInstallButton compact label={strings.installApp} />
          </div>
        </div>

        <div className="relative z-10 my-10 lg:my-0 max-w-md">
          <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight text-balance">
            {strings.welcomeTitle}
          </h1>
          <p className="mt-4 text-base text-white/85 leading-relaxed">
            {strings.welcomeSubtitle}
          </p>

          <dl className="mt-8 space-y-4 text-sm text-white/90 border-t border-white/15 pt-6">
            <div>
              <dt className="font-semibold text-white">Authorized phone directory</dt>
              <dd className="text-white/75 mt-0.5">
                Connect with people using region-validated phone numbers and private hashed lookup.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">Real voice & video calling</dt>
              <dd className="text-white/75 mt-0.5">
                Peer-to-peer WebRTC calls with live microphone, camera flip, mute, hold, and call logs.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">AM CHATS personal AI</dt>
              <dd className="text-white/75 mt-0.5">
                Ask questions, draft replies, translate messages, and plan faster in your chosen language.
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative z-10 hidden lg:flex items-center justify-between text-xs text-white/70 border-t border-white/15 pt-5">
          <span>iOS Home Screen Ready · AM CHATS</span>
          <span>Encrypted transport</span>
        </div>
      </aside>

      {/* Onboarding Form */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-14">
        <div className="w-full max-w-lg bg-white dark:bg-[#111B21] rounded-3xl p-6 sm:p-8 shadow-sm border border-[#E9EDEF] dark:border-[#202C33]">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#E9EDEF]">
                Set up your account
              </h2>
              <p className="mt-1 text-sm text-[#54656F] dark:text-[#8696A0]">
                {isGoogleAuthenticated && googleEmail
                  ? `Signed in as ${googleEmail}. Confirm your phone number, region, and language.`
                  : 'Choose your language, region, and authorized phone number to begin.'}
              </p>
            </div>
            <div className="hidden lg:block">
              <PWAInstallButton compact label={strings.installApp} />
            </div>
          </div>

          <form onSubmit={handleGoogleSubmit} className="mt-6 space-y-5">
            {/* Language & Region Row */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="onboard-language"
                  className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5"
                >
                  <Globe className="w-3.5 h-3.5" />
                  <span>{strings.languageLabel}</span>
                </label>
                <select
                  id="onboard-language"
                  value={language}
                  onChange={(e) => handleLangSelect(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] border border-transparent focus:border-[#008069] px-3.5 text-sm text-[#111B21] dark:text-[#E9EDEF] outline-none transition-colors"
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.nativeName} — {l.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="onboard-region"
                  className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5"
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{strings.regionLabel}</span>
                </label>
                <select
                  id="onboard-region"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] border border-transparent focus:border-[#008069] px-3.5 text-sm text-[#111B21] dark:text-[#E9EDEF] outline-none transition-colors"
                >
                  {REGIONS.map((r) => (
                    <option key={r.code} value={r.code}>
                      {r.name} ({r.dialCode})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Authorized Phone Number */}
            <div>
              <label
                htmlFor="onboard-phone"
                className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5"
              >
                <Phone className="w-3.5 h-3.5" />
                <span>{strings.phoneLabel}</span>
              </label>
              <div className="flex items-stretch gap-2">
                <div className="min-h-[44px] px-3.5 rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] flex items-center text-sm font-semibold tabular-nums text-[#111B21] dark:text-[#E9EDEF] shrink-0">
                  {region.code} · {region.dialCode}
                </div>
                <input
                  id="onboard-phone"
                  type="tel"
                  inputMode="tel"
                  value={phoneInput}
                  onChange={(e) => setPhoneInput(e.target.value)}
                  placeholder={region.placeholder}
                  className="flex-1 min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] border border-transparent focus:border-[#008069] px-3.5 text-sm tabular-nums text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#8696A0] outline-none transition-colors"
                />
              </div>
              <p className="mt-1.5 text-xs text-[#667781] dark:text-[#8696A0]">
                Saved privately under your account and hashed for contact lookup.
              </p>
            </div>

            {/* Profile Name & About */}
            <div className="space-y-4">
              <div>
                <label
                  htmlFor="onboard-name"
                  className="block text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5"
                >
                  Display name
                </label>
                <input
                  id="onboard-name"
                  type="text"
                  maxLength={80}
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Your full name"
                  className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] border border-transparent focus:border-[#008069] px-3.5 text-sm text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#8696A0] outline-none transition-colors"
                />
              </div>
              <div>
                <label
                  htmlFor="onboard-about"
                  className="block text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-1.5"
                >
                  About
                </label>
                <input
                  id="onboard-about"
                  type="text"
                  maxLength={160}
                  value={about}
                  onChange={(e) => setAbout(e.target.value)}
                  placeholder="Available"
                  className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] border border-transparent focus:border-[#008069] px-3.5 text-sm text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#8696A0] outline-none transition-colors"
                />
              </div>
            </div>

            {/* Avatar Selector */}
            <div>
              <span className="block text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-2">
                Profile photo
              </span>
              <div className="flex items-center gap-3">
                {AVATAR_PRESETS.map((preset) => {
                  const selected = avatarUrl === preset.url;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setAvatarUrl(preset.url)}
                      aria-label={`Choose ${preset.label}`}
                      className={`relative w-12 h-12 rounded-full overflow-hidden transition-transform cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#008069] ${
                        selected ? 'ring-2 ring-[#008069] scale-105' : 'opacity-80 hover:opacity-100'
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
            </div>

            {shownError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
              >
                {shownError}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <button
                type="submit"
                disabled={busy}
                className="w-full min-h-[48px] rounded-xl bg-[#008069] hover:bg-[#017561] disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                <span>
                  {busy
                    ? 'Setting up your account...'
                    : isGoogleAuthenticated
                      ? strings.continueBtn
                      : strings.signInGoogle}
                </span>
              </button>

              {!isGoogleAuthenticated && (
                <button
                  type="button"
                  onClick={handlePreviewClick}
                  disabled={busy}
                  className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] hover:bg-[#E4E7EB] dark:hover:bg-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <span>{strings.previewMode}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              )}
            </div>
          </form>
        </div>
      </main>
    </div>
  );
};
