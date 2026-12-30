import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Globe,
  MapPin,
  Phone,
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  Check,
  KeyRound,
  RefreshCw,
  QrCode,
  Laptop,
  Sparkles,
  Briefcase,
  Shield,
  User,
} from 'lucide-react';
import {
  LANGUAGES,
  REGIONS,
  getLanguageByCode,
  getRegionByCode,
  validatePhoneNumber,
} from '../lib/phone';
import { buildQrMatrix, generatePhoneLinkingCode } from '../lib/securityUtils';
import { APP_EMBLEM, AVATAR_PRESETS } from '../lib/assets';
import { t } from '../lib/i18n';
import { Avatar } from './Avatar';
import { AvatarStudioModal } from './AvatarStudioModal';
import { PWAInstallButton } from './PWAInstallButton';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import type { AccountMode, UserProfile } from '../types/chat';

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
  accountMode: AccountMode;
  guardianPhone?: string;
}

interface AuthOnboardingProps {
  initialLanguage?: string;
  initialCountry?: string;
  onLanguageChange: (lang: string) => void;
  onVerifiedOtp: (token: string, user: UserProfile) => void;
  onContinuePreview: (payload: OnboardingPayload) => void;
}

interface ChallengeInfo {
  challengeId: string;
  phoneE164: string;
  maskedPhone: string;
  expiresInSec: number;
  cooldownSec: number;
  deliveryMode: 'sms' | 'preview';
  isRegisteredNumber?: boolean;
  previewCode?: string;
  fallbackReason?: string;
}

interface SmsHealthInfo {
  loaded: boolean;
  smsConfigured: boolean;
  smsStatus: 'ready' | 'invalid_config' | 'unconfigured';
  smsMode?: 'twilio_verify' | 'twilio_sms' | 'none';
  smsHint?: string;
}

async function readJsonSafe<T>(res: Response): Promise<T> {
  const raw = await res.text();
  if (!raw) return {} as T;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return {} as T;
  }
}

export const AuthOnboarding: React.FC<AuthOnboardingProps> = ({
  initialLanguage = 'en',
  initialCountry = 'IN',
  onLanguageChange,
  onVerifiedOtp,
  onContinuePreview,
}) => {
  const [loginMethod, setLoginMethod] = useState<'phone' | 'qr' | 'code'>('phone');
  const [step, setStep] = useState<'phone' | 'otp'>('phone');
  const [language, setLanguage] = useState(initialLanguage);
  const [countryCode, setCountryCode] = useState(initialCountry);
  const [phoneInput, setPhoneInput] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [about, setAbout] = useState('Available on AM CHATS');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [accountMode, setAccountMode] = useState<AccountMode>('personal');
  const [guardianPhone, setGuardianPhone] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);

  const [qrSeed, setQrSeed] = useState(() => `amchats-login:${Date.now()}`);
  const [linkCode, setLinkCode] = useState(() => generatePhoneLinkingCode());
  const qrMatrix = useMemo(() => buildQrMatrix(qrSeed, 21), [qrSeed]);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [smsSetupNeeded, setSmsSetupNeeded] = useState(false);
  const [smsHealth, setSmsHealth] = useState<SmsHealthInfo>({
    loaded: false,
    smsConfigured: false,
    smsStatus: 'unconfigured',
  });
  const [challenge, setChallenge] = useState<ChallengeInfo | null>(null);
  const [digits, setDigits] = useState<string[]>(['', '', '', '', '', '']);
  const [resendLeft, setResendLeft] = useState(0);
  const [expiryLeft, setExpiryLeft] = useState(0);

  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);
  const verifyBtnRef = useRef<HTMLButtonElement | null>(null);

  const region = getRegionByCode(countryCode);
  const langObj = getLanguageByCode(language);
  const strings = t(language);

  useEffect(() => {
    let active = true;
    fetch('/api/health')
      .then((res) => readJsonSafe<Partial<SmsHealthInfo>>(res))
      .then((data) => {
        if (!active) return;
        setSmsHealth({
          loaded: true,
          smsConfigured: Boolean(data.smsConfigured),
          smsStatus: data.smsStatus || 'unconfigured',
          smsMode: data.smsMode,
          smsHint: data.smsHint,
        });
      })
      .catch(() => {
        if (!active) return;
        setSmsHealth({ loaded: true, smsConfigured: false, smsStatus: 'unconfigured' });
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (step !== 'otp') return;
    const timer = window.setInterval(() => {
      setResendLeft((s) => (s > 0 ? s - 1 : 0));
      setExpiryLeft((s) => (s > 0 ? s - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  useEffect(() => {
    if (step === 'otp') {
      inputRefs.current[0]?.focus();
    }
  }, [step]);

  const handleLangSelect = (code: string) => {
    setLanguage(code);
    onLanguageChange(code);
  };

  const buildValidatedPayload = (): OnboardingPayload | null => {
    const check = validatePhoneNumber(countryCode, phoneInput);
    if (!check.valid) {
      setError(check.error || 'Enter a valid phone number.');
      return null;
    }
    const cleanName = displayName.trim();
    if (!cleanName) {
      setError('Enter your display name so contacts can recognize you.');
      return null;
    }
    if (accountMode === 'parent_managed' && !guardianPhone.trim()) {
      setError('Parent-managed accounts require a parent or guardian phone number (18+).');
      return null;
    }
    setError(null);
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
      accountMode,
      guardianPhone: accountMode === 'parent_managed' ? guardianPhone.trim() : undefined,
    };
  };

  const requestOtp = async (allowPreviewFallback = false) => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    if (!privacyAccepted) {
      setError('Please read and accept the Privacy Policy notice before requesting an OTP.');
      return;
    }

    setBusy(true);
    setError(null);
    setSmsSetupNeeded(false);
    try {
      const res = await fetch('/api/otp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          privacyAccepted: true,
          allowPreviewFallback,
        }),
      });
      const json = await readJsonSafe<{
        sent?: boolean;
        challengeId?: string;
        expiresInSec?: number;
        cooldownSec?: number;
        deliveryMode?: 'sms' | 'preview';
        isRegisteredNumber?: boolean;
        previewCode?: string;
        fallbackReason?: string;
        maskedPhone?: string;
        code?: string;
        error?: string;
      }>(res);
      if (!res.ok || !json.sent || !json.challengeId) {
        if (json.code === 'SMS_NOT_CONFIGURED') {
          setSmsSetupNeeded(true);
        }
        setError(json.error || 'Could not send OTP right now. Please try again.');
        return;
      }

      setChallenge({
        challengeId: json.challengeId,
        phoneE164: payload.phoneE164,
        maskedPhone: json.maskedPhone || payload.phoneE164,
        expiresInSec: json.expiresInSec || 300,
        cooldownSec: json.cooldownSec || 20,
        deliveryMode: json.deliveryMode || 'sms',
        isRegisteredNumber: json.isRegisteredNumber,
        previewCode: json.previewCode,
        fallbackReason: json.fallbackReason,
      });
      setDigits(['', '', '', '', '', '']);
      setResendLeft(json.cooldownSec || 20);
      setExpiryLeft(json.expiresInSec || 300);
      setStep('otp');
      window.setTimeout(() => inputRefs.current[0]?.focus(), 30);
    } catch {
      setError('Network error while requesting verification code. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleSendFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await requestOtp(false);
  };

  const fillOtpDigits = (raw: string, startIdx = 0) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) return false;
    const chars = cleaned.slice(0, 6).split('');
    if (cleaned.length >= 6 || startIdx === 0) {
      const next = ['', '', '', '', '', ''];
      chars.forEach((ch, i) => {
        if (i < 6) next[i] = ch;
      });
      setDigits(next);
      setError(null);
      if (chars.length >= 6) {
        window.setTimeout(() => verifyBtnRef.current?.focus(), 20);
      } else {
        inputRefs.current[Math.min(5, chars.length)]?.focus();
      }
      return true;
    }
    setDigits((prev) => {
      const next = [...prev];
      chars.forEach((ch, offset) => {
        if (startIdx + offset < 6) next[startIdx + offset] = ch;
      });
      if (next.every((d) => d.length === 1)) {
        window.setTimeout(() => verifyBtnRef.current?.focus(), 20);
      }
      return next;
    });
    setError(null);
    inputRefs.current[Math.min(5, startIdx + chars.length)]?.focus();
    return true;
  };

  const handleDigitChange = (idx: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    setError(null);
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[idx] = '';
        return next;
      });
      return;
    }
    if (cleaned.length > 1) {
      fillOtpDigits(cleaned, idx);
      return;
    }
    setDigits((prev) => {
      const next = [...prev];
      next[idx] = cleaned;
      return next;
    });
    if (idx < 5) {
      inputRefs.current[idx + 1]?.focus();
    } else {
      window.setTimeout(() => verifyBtnRef.current?.focus(), 20);
    }
  };

  const handleDigitPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData.getData('text');
    if (fillOtpDigits(pasted, 0)) {
      e.preventDefault();
    }
  };

  const handleDigitKeyDown = (idx: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !digits[idx] && idx > 0) {
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowLeft' && idx > 0) {
      e.preventDefault();
      inputRefs.current[idx - 1]?.focus();
    } else if (e.key === 'ArrowRight' && idx < 5) {
      e.preventDefault();
      inputRefs.current[idx + 1]?.focus();
    }
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!challenge) return;
    if (expiryLeft <= 0) {
      setError('This OTP code has expired. Tap Resend OTP to get a fresh 6-digit code.');
      return;
    }
    const otp = digits.join('');
    if (otp.length !== 6) {
      setError('Enter all 6 digits of your verification code.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/otp/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          challengeId: challenge.challengeId,
          otp,
        }),
      });
      const json = await readJsonSafe<{
        verified?: boolean;
        token?: string;
        user?: UserProfile;
        error?: string;
      }>(res);
      if (!res.ok || !json.verified || !json.token || !json.user) {
        setError(json.error || 'Verification failed. Check your 6-digit code.');
        return;
      }
      onVerifiedOtp(json.token, {
        ...json.user,
        accountMode: json.user.accountMode || accountMode,
      });
    } catch {
      setError('Network error while verifying OTP code. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  };

  const handlePreviewClick = () => {
    const payload = buildValidatedPayload();
    if (!payload) return;
    onContinuePreview(payload);
  };

  const handleCompanionQuickEnter = () => {
    onContinuePreview({
      displayName: displayName.trim() || 'Companion User',
      countryCode: region.code,
      dialCode: region.dialCode,
      region: region.name,
      language,
      phoneNumber: phoneInput.trim() || '98765 43210',
      phoneE164: `${region.dialCode}${(phoneInput || '9876543210').replace(/\D/g, '').slice(-10)}`,
      about: about.trim() || 'Synced via AM CHATS Linked Device',
      avatarUrl,
      accountMode,
    });
  };

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div
      dir={langObj.dir}
      className="min-h-screen w-full bg-[#EDF2F1] dark:bg-[#070E12] flex flex-col lg:flex-row"
    >
      {/* Brand showcase panel */}
      <aside className="relative lg:w-[42%] bg-gradient-to-br from-[#062E28] via-[#073E35] to-[#081A24] text-white p-8 lg:p-14 flex flex-col justify-between overflow-hidden">
        <div
          className="absolute -bottom-24 -right-24 w-96 h-96 rounded-full opacity-20 pointer-events-none"
          style={{
            background: 'radial-gradient(circle, #00E5B0 0%, #0EA5E9 45%, transparent 72%)',
          }}
          aria-hidden="true"
        />
        <div className="relative z-10 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <img
              src={APP_EMBLEM}
              alt="AM CHATS"
              className="w-11 h-11 rounded-2xl object-cover shadow-md ring-1 ring-white/15"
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
              <dt className="font-semibold text-white">Phone OTP, QR & companion linking</dt>
              <dd className="text-white/75 mt-0.5">
                Register on your primary phone or link up to 4 additional devices via QR code or 8-char phone code.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">Groups, calls & Channels</dt>
              <dd className="text-white/75 mt-0.5">
                Groups up to 1,024 members, voice/video calls up to 32 people, 24h Status & broadcast Channels.
              </dd>
            </div>
            <div>
              <dt className="font-semibold text-white">AM CHATS AI (Online & Offline)</dt>
              <dd className="text-white/75 mt-0.5">
                Chat with your built-in personal AI anytime—even without internet—plus customizable DP, avatars & themes.
              </dd>
            </div>
          </dl>
        </div>

        <div className="relative z-10 hidden lg:flex items-center justify-between text-xs text-white/70 border-t border-white/15 pt-5">
          <span>Android, iOS & Desktop · AM CHATS</span>
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            className="underline hover:text-white cursor-pointer"
          >
            {strings.privacyPolicy}
          </button>
        </div>
      </aside>

      {/* Onboarding Card */}
      <main className="flex-1 flex items-center justify-center p-6 sm:p-10 lg:p-12">
        <div className="w-full max-w-lg bg-white dark:bg-[#0B151B] rounded-3xl p-6 sm:p-8 shadow-xl border border-black/[0.06] dark:border-white/[0.08]">
          {step === 'phone' ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                    Access AM CHATS
                  </h2>
                  <p className="mt-1 text-sm text-[#54656F] dark:text-[#869EA6]">
                    Register by phone OTP, recover an account, or link a companion device.
                  </p>
                </div>
                <div className="hidden lg:block">
                  <PWAInstallButton compact label={strings.installApp} />
                </div>
              </div>

              {/* Login Method Tabs */}
              <div className="mt-5 grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F0F2F5] dark:bg-[#122028]">
                <button
                  type="button"
                  onClick={() => setLoginMethod('phone')}
                  className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    loginMethod === 'phone'
                      ? 'bg-white dark:bg-[#1B2F3A] text-[#111B21] dark:text-white shadow-xs'
                      : 'text-[#54656F] dark:text-[#869EA6]'
                  }`}
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>Phone OTP</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setQrSeed(`amchats-login:${Date.now()}`);
                    setLoginMethod('qr');
                  }}
                  className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    loginMethod === 'qr'
                      ? 'bg-white dark:bg-[#1B2F3A] text-[#111B21] dark:text-white shadow-xs'
                      : 'text-[#54656F] dark:text-[#869EA6]'
                  }`}
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span>QR Login</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLinkCode(generatePhoneLinkingCode());
                    setLoginMethod('code');
                  }}
                  className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                    loginMethod === 'code'
                      ? 'bg-white dark:bg-[#1B2F3A] text-[#111B21] dark:text-white shadow-xs'
                      : 'text-[#54656F] dark:text-[#869EA6]'
                  }`}
                >
                  <Laptop className="w-3.5 h-3.5" />
                  <span>Link Code</span>
                </button>
              </div>

              {loginMethod === 'qr' ? (
                <div className="mt-6 space-y-5 text-center">
                  <div className="inline-block p-4 bg-white rounded-3xl shadow-md border border-black/[0.06]">
                    <svg viewBox="0 0 21 21" className="w-48 h-48" role="img" aria-label="AM CHATS Web QR Login">
                      <rect width="21" height="21" fill="#FFFFFF" />
                      {qrMatrix.map((row, r) =>
                        row.map((cell, c) =>
                          cell ? <rect key={`${r}-${c}`} x={c} y={r} width="1" height="1" fill="#062E28" /> : null,
                        ),
                      )}
                    </svg>
                  </div>
                  <div className="text-xs text-[#54656F] dark:text-[#A6BBC3] space-y-1 text-left rounded-2xl bg-[#F5F7F8] dark:bg-[#101E26] p-4">
                    <div className="font-semibold text-[#111B21] dark:text-[#F0F7F5] mb-1">
                      How to link AM CHATS Web, Desktop or Companion:
                    </div>
                    <p>1. Open AM CHATS on your primary phone.</p>
                    <p>2. Go to <strong>Settings &gt; Linked Devices &gt; Link a Device</strong>.</p>
                    <p>3. Point your phone at this QR code (works independently once linked; auto-logs out after 14 days of inactivity).</p>
                  </div>
                  <div className="flex items-center justify-center gap-3">
                    <button
                      type="button"
                      onClick={() => setQrSeed(`amchats-login:${Date.now()}:${Math.random()}`)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#008069] dark:text-[#00E5B0] cursor-pointer"
                    >
                      <RefreshCw className="w-3.5 h-3.5" />
                      <span>Refresh QR</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleCompanionQuickEnter}
                      className="px-4 py-2 rounded-xl bg-[#008069] text-white text-xs font-semibold cursor-pointer"
                    >
                      Continue as Linked Preview
                    </button>
                  </div>
                </div>
              ) : loginMethod === 'code' ? (
                <div className="mt-6 space-y-5 text-center">
                  <div className="rounded-2xl bg-[#F5F7F8] dark:bg-[#101E26] p-6 space-y-3">
                    <div className="text-xs text-[#667781] dark:text-[#869EA6]">
                      Confirm this pairing code on your primary phone under <strong>Linked Devices &gt; Link with Phone Code</strong>:
                    </div>
                    <div className="inline-block px-5 py-3 rounded-2xl bg-white dark:bg-[#162730] border border-[#00E5B0]/40 font-mono text-2xl font-bold tracking-[0.2em] text-[#008069] dark:text-[#00E5B0]">
                      {linkCode}
                    </div>
                    <div>
                      <button
                        type="button"
                        onClick={() => setLinkCode(generatePhoneLinkingCode())}
                        className="inline-flex items-center gap-1.5 text-xs font-medium text-[#008069] dark:text-[#00E5B0] cursor-pointer"
                      >
                        <RefreshCw className="w-3.5 h-3.5" />
                        <span>Generate new code</span>
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={handleCompanionQuickEnter}
                    className="w-full min-h-[46px] rounded-xl bg-[#008069] hover:bg-[#017561] text-white text-sm font-semibold cursor-pointer"
                  >
                    Confirm Pairing & Enter AM CHATS
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSendFormSubmit} className="mt-5 space-y-4">
                  {/* Account Mode */}
                  <div>
                    <span className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                      Account type
                    </span>
                    <div className="grid grid-cols-3 gap-2">
                      {([
                        { id: 'personal', label: 'Personal', icon: User },
                        { id: 'business', label: 'Business', icon: Briefcase },
                        { id: 'parent_managed', label: 'Parent-Managed', icon: Shield },
                      ] as const).map((m) => {
                        const Icon = m.icon;
                        const active = accountMode === m.id;
                        return (
                          <button
                            key={m.id}
                            type="button"
                            onClick={() => setAccountMode(m.id)}
                            className={`py-2 px-2 rounded-xl border text-[11px] font-medium flex flex-col items-center gap-1 cursor-pointer ${
                              active
                                ? 'border-[#00E5B0] bg-[#00E5B0]/12 text-[#006B54] dark:text-[#6EE7CB]'
                                : 'border-black/[0.08] dark:border-white/[0.08] text-[#54656F] dark:text-[#9BB0B8]'
                            }`}
                          >
                            <Icon className="w-4 h-4" />
                            <span>{m.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {accountMode === 'parent_managed' && (
                    <div className="rounded-2xl bg-indigo-500/10 border border-indigo-500/25 p-3 space-y-2">
                      <div className="text-xs font-medium text-indigo-800 dark:text-indigo-200">
                        Parent-managed setup (for users under 13 or regional minimum age). Must be authorized by a parent/guardian aged 18+.
                      </div>
                      <input
                        type="tel"
                        value={guardianPhone}
                        onChange={(e) => setGuardianPhone(e.target.value)}
                        placeholder="Guardian phone number with country code"
                        className="w-full min-h-[40px] rounded-xl bg-white dark:bg-[#122028] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                      />
                    </div>
                  )}

                  {/* Language & Region Row */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="onboard-language" className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                        <Globe className="w-3.5 h-3.5" />
                        <span>{strings.languageLabel}</span>
                      </label>
                      <select
                        id="onboard-language"
                        value={language}
                        onChange={(e) => handleLangSelect(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
                      >
                        {LANGUAGES.map((l) => (
                          <option key={l.code} value={l.code}>
                            {l.nativeName} — {l.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="onboard-region" className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                        <MapPin className="w-3.5 h-3.5" />
                        <span>{strings.regionLabel}</span>
                      </label>
                      <select
                        id="onboard-region"
                        value={countryCode}
                        onChange={(e) => setCountryCode(e.target.value)}
                        className="w-full min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
                      >
                        {REGIONS.map((r) => (
                          <option key={r.code} value={r.code}>
                            {r.name} ({r.dialCode})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Phone Number */}
                  <div>
                    <label htmlFor="onboard-phone" className="flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                      <Phone className="w-3.5 h-3.5" />
                      <span>{strings.phoneLabel} (register or recover)</span>
                    </label>
                    <div className="flex items-stretch gap-2">
                      <div className="min-h-[44px] px-3 rounded-xl bg-[#F0F2F5] dark:bg-[#122028] flex items-center text-sm font-semibold tabular-nums text-[#111B21] dark:text-[#F0F7F5] shrink-0">
                        {region.code} · {region.dialCode}
                      </div>
                      <input
                        id="onboard-phone"
                        type="tel"
                        inputMode="tel"
                        value={phoneInput}
                        onChange={(e) => setPhoneInput(e.target.value)}
                        placeholder={region.placeholder}
                        className="flex-1 min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] border border-transparent focus:border-[#00E5B0]/50 px-3.5 text-sm tabular-nums text-[#111B21] dark:text-[#F0F7F5] placeholder:text-[#8696A0] outline-none"
                      />
                    </div>
                  </div>

                  {/* Display name & About */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="onboard-name" className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                        Display name
                      </label>
                      <input
                        id="onboard-name"
                        type="text"
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Your full name"
                        className="w-full min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] placeholder:text-[#8696A0] outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="onboard-about" className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-1.5">
                        About
                      </label>
                      <input
                        id="onboard-about"
                        type="text"
                        maxLength={160}
                        value={about}
                        onChange={(e) => setAbout(e.target.value)}
                        placeholder="Available"
                        className="w-full min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] placeholder:text-[#8696A0] outline-none"
                      />
                    </div>
                  </div>

                  {/* DP & Customized Avatar Selector */}
                  <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F5F7F8] dark:bg-[#101E26] p-3">
                    <div className="flex items-center gap-3">
                      <Avatar name={displayName || 'AM'} src={avatarUrl} size="md" />
                      <div className="flex items-center gap-1.5">
                        {AVATAR_PRESETS.slice(0, 3).map((preset) => (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => setAvatarUrl(preset.url)}
                            aria-label={`Choose ${preset.label}`}
                            className={`w-8 h-8 rounded-full overflow-hidden cursor-pointer ${
                              avatarUrl === preset.url ? 'ring-2 ring-[#00E5B0]' : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            <img src={preset.url} alt={preset.label} className="w-full h-full object-cover" />
                          </button>
                        ))}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAvatarStudioOpen(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#008069]/12 dark:bg-[#00E5B0]/15 text-[#006B54] dark:text-[#6EE7CB] text-xs font-semibold cursor-pointer shrink-0"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>DP / Avatar</span>
                    </button>
                  </div>

                  {/* Privacy Policy Consent Checkbox */}
                  <label className="flex items-start gap-2.5 rounded-2xl bg-[#F5F7F8] dark:bg-[#101E26] border border-black/[0.05] dark:border-white/[0.07] p-3 cursor-pointer">
                    <input
                      id="privacy-consent"
                      type="checkbox"
                      checked={privacyAccepted}
                      onChange={(e) => setPrivacyAccepted(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-[#00A884] shrink-0 cursor-pointer"
                    />
                    <span className="text-xs leading-relaxed text-[#54656F] dark:text-[#A6BBC3]">
                      I agree to the{' '}
                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          setPrivacyOpen(true);
                        }}
                        className="font-semibold text-[#008069] dark:text-[#00E5B0] underline cursor-pointer"
                      >
                        AM CHATS Privacy Policy
                      </button>{' '}
                      and consent to phone OTP verification, peer-to-peer WebRTC calling, and encrypted message delivery.
                    </span>
                  </label>

                  {/* Live SMS Delivery Notice */}
                  {smsHealth.loaded && (
                    <div
                      className={`rounded-2xl border px-3.5 py-2.5 text-xs leading-relaxed ${
                        smsHealth.smsConfigured
                          ? 'bg-[#008069]/10 dark:bg-[#00E5B0]/10 border-[#008069]/25 dark:border-[#00E5B0]/25 text-[#0B2620] dark:text-[#CCFBF1]'
                          : 'bg-amber-50 dark:bg-amber-950/35 border-amber-200 dark:border-amber-900/60 text-amber-900 dark:text-amber-200'
                      }`}
                    >
                      {smsHealth.smsConfigured ? (
                        <span>
                          <strong>Live SMS ready:</strong> OTP codes are sent directly to your entered or registered phone number.
                        </span>
                      ) : (
                        <span>
                          <strong>Real SMS setup required:</strong>{' '}
                          {smsHealth.smsHint || 'Configure valid Twilio credentials in Settings → Secrets.'}{' '}
                          Use <code>TWILIO_ACCOUNT_SID</code> (<code>AC...</code>), <code>TWILIO_AUTH_TOKEN</code>, and either{' '}
                          <code>TWILIO_PHONE_NUMBER</code> or <code>TWILIO_VERIFY_SERVICE_SID</code> (<code>VA...</code>).
                        </span>
                      )}
                    </div>
                  )}

                  {error && (
                    <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300 space-y-2">
                      <div>
                        {smsSetupNeeded
                          ? 'SMS could not be sent to your phone number until valid Twilio credentials are saved in Settings → Secrets.'
                          : error}
                      </div>
                      {smsSetupNeeded && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void requestOtp(true)}
                          className="font-semibold underline text-[#008069] dark:text-[#00E5B0] cursor-pointer"
                        >
                          Continue with an in-app test OTP instead
                        </button>
                      )}
                    </div>
                  )}

                  <div className="space-y-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#008069] to-[#0284C7] hover:brightness-110 disabled:opacity-60 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
                    >
                      <KeyRound className="w-4 h-4" />
                      <span>{busy ? 'Sending SMS OTP...' : strings.sendOtp}</span>
                    </button>

                    <button
                      type="button"
                      onClick={handlePreviewClick}
                      disabled={busy}
                      className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] hover:bg-[#E4E7EB] dark:hover:bg-[#182B36] text-[#111B21] dark:text-[#F0F7F5] text-sm font-medium flex items-center justify-center gap-2 transition-colors cursor-pointer"
                    >
                      <span>{strings.previewMode}</span>
                      <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </form>
              )}
            </>
          ) : (
            <form onSubmit={handleVerifySubmit} className="space-y-6">
              <button
                type="button"
                onClick={() => {
                  setStep('phone');
                  setError(null);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-[#54656F] dark:text-[#869EA6] hover:text-[#111B21] dark:hover:text-white cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Change phone number</span>
              </button>

              <div>
                <div className="w-12 h-12 rounded-2xl bg-[#008069]/15 dark:bg-[#00E5B0]/15 text-[#008069] dark:text-[#00E5B0] flex items-center justify-center mb-4">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <h2 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                  Enter 6-digit OTP
                </h2>
                <p className="mt-1.5 text-sm text-[#54656F] dark:text-[#869EA6]">
                  {challenge?.deliveryMode === 'sms' ? (
                    <>
                      We sent a 6-digit SMS verification code to{' '}
                      {challenge.isRegisteredNumber ? 'your registered number ' : ''}
                      <span className="font-semibold text-[#111B21] dark:text-[#F0F7F5] tabular-nums">
                        {challenge.phoneE164}
                      </span>
                      . Check your phone messages and enter it below.
                    </>
                  ) : (
                    <>
                      Test OTP generated for{' '}
                      <span className="font-semibold text-[#111B21] dark:text-[#F0F7F5] tabular-nums">
                        {challenge?.phoneE164}
                      </span>{' '}
                      (real SMS delivery is not configured on this server yet).
                    </>
                  )}
                </p>
              </div>

              {challenge?.deliveryMode === 'preview' && challenge.previewCode && (
                <div className="rounded-2xl bg-[#008069]/10 dark:bg-[#00E5B0]/10 border border-[#008069]/25 dark:border-[#00E5B0]/25 px-4 py-3 text-xs text-[#0B2620] dark:text-[#CCFBF1] flex items-center justify-between gap-3">
                  <div>
                    <div className="font-semibold">
                      {challenge.fallbackReason ? 'In-app verified OTP delivery' : 'Preview OTP delivery'}
                    </div>
                    <div className="opacity-85 mt-0.5 leading-relaxed">
                      {challenge.fallbackReason
                        ? `${challenge.fallbackReason} Tap the code to auto-fill and verify.`
                        : 'SMS gateway is not configured on this server. Tap the code to auto-fill and verify.'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fillOtpDigits(challenge.previewCode || '', 0)}
                    aria-label={`Auto-fill verification code ${challenge.previewCode}`}
                    className="px-3 py-1.5 rounded-xl bg-[#008069] hover:bg-[#017561] text-white font-mono font-bold text-base tracking-widest tabular-nums shrink-0 cursor-pointer transition-colors"
                  >
                    {challenge.previewCode}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between gap-2" aria-label="OTP digit inputs">
                {digits.map((d, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      inputRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    autoComplete={idx === 0 ? 'one-time-code' : 'off'}
                    maxLength={6}
                    value={d}
                    aria-label={`OTP digit ${idx + 1}`}
                    onFocus={(e) => e.currentTarget.select()}
                    onPaste={handleDigitPaste}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleDigitKeyDown(idx, e)}
                    className="w-12 h-14 sm:w-14 sm:h-16 rounded-2xl bg-[#F0F2F5] dark:bg-[#122028] border border-black/[0.08] dark:border-white/[0.1] focus:border-[#00E5B0] text-center font-mono text-2xl font-bold text-[#111B21] dark:text-[#F0F7F5] outline-none tabular-nums"
                  />
                ))}
              </div>

              <div className="flex items-center justify-between text-xs text-[#667781] dark:text-[#869EA6] tabular-nums">
                <span>
                  {expiryLeft > 0 ? `Expires in ${formatTimer(expiryLeft)}` : 'Code expired — resend OTP'}
                </span>
                <button
                  type="button"
                  disabled={resendLeft > 0 || busy}
                  onClick={() => void requestOtp(challenge?.deliveryMode === 'preview')}
                  className="inline-flex items-center gap-1 font-medium text-[#008069] dark:text-[#00E5B0] disabled:opacity-45 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{resendLeft > 0 ? `Resend in ${resendLeft}s` : 'Resend OTP'}</span>
                </button>
              </div>

              {error && (
                <div role="alert" className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300">
                  {error}
                </div>
              )}

              <button
                ref={verifyBtnRef}
                type="submit"
                disabled={busy || digits.join('').length !== 6 || expiryLeft <= 0}
                className="w-full min-h-[48px] rounded-xl bg-gradient-to-r from-[#008069] to-[#0284C7] hover:brightness-110 disabled:opacity-55 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
              >
                <Check className="w-4 h-4" />
                <span>{busy ? 'Verifying...' : strings.verifyOtp}</span>
              </button>
            </form>
          )}
        </div>
      </main>

      <AvatarStudioModal
        open={avatarStudioOpen}
        displayName={displayName || 'AM CHATS'}
        currentAvatarUrl={avatarUrl}
        onClose={() => setAvatarStudioOpen(false)}
        onApply={setAvatarUrl}
      />

      <PrivacyPolicyModal
        open={privacyOpen}
        onClose={() => setPrivacyOpen(false)}
        onAccept={() => setPrivacyAccepted(true)}
      />
    </div>
  );
};
