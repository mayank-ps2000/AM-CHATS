import React, { useState } from 'react';
import { Lock, X, ShieldCheck, Fingerprint } from 'lucide-react';
import { verifySecretCode } from '../lib/securityUtils';

interface ChatLockModalProps {
  open: boolean;
  title: string;
  subtitle: string;
  storedHash: string;
  onClose: () => void;
  onUnlocked: () => void;
}

export const ChatLockModal: React.FC<ChatLockModalProps> = ({
  open,
  title,
  subtitle,
  storedHash,
  onClose,
  onUnlocked,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pin.trim()) {
      setError('Enter your passcode or secret code.');
      return;
    }
    setBusy(true);
    setError(null);
    const ok = await verifySecretCode(pin.trim(), storedHash);
    setBusy(false);
    if (!ok) {
      setError('Incorrect passcode. Please try again.');
      return;
    }
    setPin('');
    onUnlocked();
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-sm rounded-3xl bg-white dark:bg-[#0B151B] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl p-6 space-y-5">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-[#008069]/15 dark:bg-[#00E5B0]/15 text-[#008069] dark:text-[#00E5B0] flex items-center justify-center">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                {title}
              </h2>
              <p className="text-xs text-[#667781] dark:text-[#869EA6]">{subtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPin('');
              setError(null);
              onClose();
            }}
            aria-label="Close lock prompt"
            className="p-1.5 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          <input
            type="password"
            inputMode="numeric"
            autoFocus
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="Enter secret passcode"
            aria-label="Secret passcode"
            className="w-full min-h-[46px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-4 text-center text-lg font-mono tracking-[0.25em] text-[#111B21] dark:text-[#F0F7F5] outline-none"
          />

          {error && (
            <div className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900 px-3 py-2 text-xs text-red-700 dark:text-red-300">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full min-h-[44px] rounded-xl bg-[#008069] hover:bg-[#017561] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            <span>{busy ? 'Checking...' : 'Unlock'}</span>
          </button>
          <p className="text-[11px] text-center text-[#667781] dark:text-[#869EA6] flex items-center justify-center gap-1.5">
            <Fingerprint className="w-3.5 h-3.5" />
            <span>Locked chat previews stay hidden in notifications</span>
          </p>
        </form>
      </div>
    </div>
  );
};
