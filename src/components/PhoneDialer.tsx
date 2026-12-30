import React, { useState } from 'react';
import { Phone, Video, Delete, PhoneCall, Lock } from 'lucide-react';
import { REGIONS, getRegionByCode, validatePhoneNumber } from '../lib/phone';
import type { CallType } from '../types/chat';

interface PhoneDialerProps {
  defaultCountryCode: string;
  onDialNumber: (phoneE164: string, type: CallType) => Promise<{ ok: boolean; error?: string }>;
}

const PAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

export const PhoneDialer: React.FC<PhoneDialerProps> = ({
  defaultCountryCode,
  onDialNumber,
}) => {
  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [digits, setDigits] = useState('');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [dialing, setDialing] = useState(false);

  const region = getRegionByCode(countryCode);
  const check = validatePhoneNumber(countryCode, digits);

  const handlePlaceCall = async (type: CallType) => {
    if (!check.valid) {
      setStatusError(check.error || 'Enter a valid phone number to call.');
      return;
    }
    setStatusError(null);
    setDialing(true);
    try {
      const result = await onDialNumber(check.e164, type);
      if (!result.ok) {
        setStatusError(result.error || 'Could not connect that call right now.');
      }
    } finally {
      setDialing(false);
    }
  };

  return (
    <div className="rounded-3xl bg-[#F5F7F8] dark:bg-[#0E1A21] border border-black/[0.06] dark:border-white/[0.08] p-5 space-y-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-[#111B21] dark:text-[#F0F7F5]">
            Dial any phone number
          </h2>
          <p className="text-xs text-[#667781] dark:text-[#869EA6]">
            Call AM CHATS users live by phone number, or use your carrier dialer.
          </p>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-[#008069] dark:text-[#00E5B0] shrink-0">
          <Lock className="w-3 h-3" />
          <span>WebRTC</span>
        </span>
      </div>

      {/* Country + Display */}
      <div className="flex items-stretch gap-2">
        <select
          value={countryCode}
          onChange={(e) => setCountryCode(e.target.value)}
          aria-label="Dialer country code"
          className="min-h-[48px] rounded-2xl bg-white dark:bg-[#13232D] border border-black/[0.06] dark:border-white/[0.08] px-3 text-sm font-medium text-[#111B21] dark:text-[#F0F7F5] outline-none shrink-0"
        >
          {REGIONS.map((r) => (
            <option key={r.code} value={r.code}>
              {r.code} {r.dialCode}
            </option>
          ))}
        </select>
        <input
          type="tel"
          inputMode="tel"
          value={digits}
          onChange={(e) => setDigits(e.target.value.replace(/[^\d+\s\-*()#]/g, ''))}
          placeholder={region.placeholder}
          aria-label="Phone number to dial"
          className="flex-1 min-h-[48px] rounded-2xl bg-white dark:bg-[#13232D] border border-black/[0.06] dark:border-white/[0.08] px-4 text-lg font-mono font-semibold tracking-wider tabular-nums text-[#111B21] dark:text-[#F0F7F5] placeholder:text-[#8696A0] outline-none"
        />
        <button
          type="button"
          onClick={() => setDigits((prev) => prev.slice(0, -1))}
          aria-label="Backspace digit"
          className="min-w-[48px] min-h-[48px] rounded-2xl bg-white dark:bg-[#13232D] border border-black/[0.06] dark:border-white/[0.08] flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
        >
          <Delete className="w-5 h-5" />
        </button>
      </div>

      {/* Tactile Keypad */}
      <div className="grid grid-cols-3 gap-2">
        {PAD_KEYS.map((key) => (
          <button
            key={key}
            type="button"
            onClick={() => setDigits((prev) => (prev + key).slice(0, 20))}
            className="h-12 rounded-2xl bg-white dark:bg-[#13232D] hover:bg-[#E8F5F1] dark:hover:bg-[#18303B] border border-black/[0.05] dark:border-white/[0.06] font-display text-lg font-semibold text-[#111B21] dark:text-[#F0F7F5] transition-colors cursor-pointer"
          >
            {key}
          </button>
        ))}
      </div>

      {statusError && (
        <div className="rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 space-y-2">
          <p>{statusError}</p>
          {check.valid && (
            <a
              href={`tel:${check.e164}`}
              className="inline-flex items-center gap-1.5 font-semibold text-[#008069] dark:text-[#00E5B0] underline"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              <span>Call {check.e164} using your phone’s carrier dialer</span>
            </a>
          )}
        </div>
      )}

      {/* Action Buttons */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        <button
          type="button"
          disabled={dialing}
          onClick={() => void handlePlaceCall('audio')}
          className="min-h-[48px] rounded-2xl bg-gradient-to-r from-[#008069] to-[#00A884] hover:brightness-110 disabled:opacity-55 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
        >
          <Phone className="w-4 h-4" />
          <span>Voice Call</span>
        </button>

        <button
          type="button"
          disabled={dialing}
          onClick={() => void handlePlaceCall('video')}
          className="min-h-[48px] rounded-2xl bg-gradient-to-r from-[#0284C7] to-[#0EA5E9] hover:brightness-110 disabled:opacity-55 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer shadow-sm"
        >
          <Video className="w-4 h-4" />
          <span>Video Call</span>
        </button>

        {check.valid ? (
          <a
            href={`tel:${check.e164}`}
            className="col-span-2 sm:col-span-1 min-h-[48px] rounded-2xl bg-white dark:bg-[#13232D] border border-black/[0.08] dark:border-white/[0.1] hover:bg-black/5 dark:hover:bg-white/10 text-[#111B21] dark:text-[#F0F7F5] text-sm font-medium flex items-center justify-center gap-2 transition-colors"
          >
            <PhoneCall className="w-4 h-4 text-[#008069] dark:text-[#00E5B0]" />
            <span>Carrier Dial</span>
          </a>
        ) : (
          <button
            type="button"
            disabled
            className="col-span-2 sm:col-span-1 min-h-[48px] rounded-2xl bg-white/60 dark:bg-[#13232D]/60 border border-black/[0.05] dark:border-white/[0.06] text-[#8696A0] text-sm font-medium flex items-center justify-center gap-2 opacity-60 cursor-not-allowed"
          >
            <PhoneCall className="w-4 h-4" />
            <span>Carrier Dial</span>
          </button>
        )}
      </div>
    </div>
  );
};
