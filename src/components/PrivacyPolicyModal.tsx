import React from 'react';
import { X, ShieldCheck, Phone, Video, Lock, EyeOff, Trash2, Bot } from 'lucide-react';

interface PrivacyPolicyModalProps {
  open: boolean;
  onClose: () => void;
  onAccept?: () => void;
}

const SECTIONS = [
  {
    icon: Phone,
    title: 'Phone Number & OTP Verification',
    body: 'AM CHATS verifies accounts using a 6-digit one-time passcode (OTP) sent to your selected phone number. No Google account or email login is required. OTP codes are stored as salted cryptographic hashes on the server, expire automatically after 5 minutes, and lock after 5 failed attempts. Your full phone number is masked in the public directory.',
  },
  {
    icon: Video,
    title: 'Voice & Video Calling Privacy',
    body: 'Voice and video calls between AM CHATS users connect peer-to-peer using WebRTC directly between devices. Microphone and camera access is requested only when you start or answer a call, and you can mute audio, toggle video, flip cameras, or hang up at any moment. AM CHATS does not record or store call audio or video.',
  },
  {
    icon: Lock,
    title: 'Messaging & Transport Security',
    body: 'Chat messages, reactions, and call signaling travel over encrypted HTTPS transport between your browser and the AM CHATS server. Direct peer-to-peer media uses encrypted WebRTC channels. Only the two participants inside a conversation or call can access its content.',
  },
  {
    icon: Bot,
    title: 'AM CHATS Personal AI Notice',
    body: 'When you message the AM CHATS AI assistant or tap Translate on a chat message, only that prompt text and your chosen language/region are sent to the server-side AI service to generate your reply. Your private peer-to-peer messages are never shared automatically with the AI.',
  },
  {
    icon: EyeOff,
    title: 'Zero Third-Party Ad Tracking',
    body: 'AM CHATS does not sell your phone number, contacts, call history, or messages to advertisers or data brokers. You can call unregistered phone numbers through your device’s built-in carrier dialer without uploading your address book.',
  },
  {
    icon: Trash2,
    title: 'Your Controls & Session Deletion',
    body: 'Your active OTP session token is held only in app memory — never written to persistent browser storage — and is cleared immediately when you sign out or close the tab. You can enable disappearing message timers (24h or 7d), clear AI chat history, or update your profile anytime from Settings.',
  },
];

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  open,
  onClose,
  onAccept,
}) => {
  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="AM CHATS Privacy Policy"
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-md p-3 sm:p-6"
    >
      <div className="w-full max-w-2xl max-h-[88vh] rounded-3xl bg-white dark:bg-[#0B151B] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden flex flex-col">
        <header className="px-6 py-4 bg-[#F0F2F5] dark:bg-[#0F1E26] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-2xl bg-[#008069]/15 dark:bg-[#00E5B0]/15 text-[#008069] dark:text-[#00E5B0] flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="font-display text-lg font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
                AM CHATS Privacy Policy & Notices
              </h2>
              <p className="text-xs text-[#667781] dark:text-[#869EA6]">
                Effective December 2026 · Phone OTP & WebRTC Safety
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close privacy policy"
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#9BB0B8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <p className="text-sm leading-relaxed text-[#54656F] dark:text-[#A6BBC3]">
            This Privacy Policy explains how AM CHATS handles your phone number, one-time verification codes, messages, voice/video calls, and optional AI requests on Android, iOS, and desktop web.
          </p>

          <div className="grid grid-cols-1 gap-3">
            {SECTIONS.map((sec) => {
              const Icon = sec.icon;
              return (
                <section
                  key={sec.title}
                  className="rounded-2xl bg-[#F5F7F8] dark:bg-[#101F27] border border-black/[0.05] dark:border-white/[0.07] p-4"
                >
                  <div className="flex items-center gap-2.5 text-[#111B21] dark:text-[#F0F7F5] font-semibold text-sm">
                    <Icon className="w-4 h-4 text-[#008069] dark:text-[#00E5B0] shrink-0" />
                    <h3>{sec.title}</h3>
                  </div>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#54656F] dark:text-[#9BB0B8]">
                    {sec.body}
                  </p>
                </section>
              );
            })}
          </div>

          <div className="rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/50 p-4 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
            <strong>SMS Delivery Notice:</strong> When an SMS carrier gateway is configured on the server, OTP codes are sent via SMS directly to your mobile number (standard carrier rates may apply). In test/preview environments without SMS credentials, AM CHATS displays the server-generated OTP code inside the verification screen for testing only.
          </div>
        </div>

        <footer className="px-6 py-4 bg-[#F5F7F8] dark:bg-[#0F1E26] border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-end gap-3 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[42px] px-4 rounded-xl bg-white dark:bg-[#162933] border border-black/[0.08] dark:border-white/[0.1] text-sm font-medium text-[#111B21] dark:text-[#F0F7F5] cursor-pointer"
          >
            Close
          </button>
          {onAccept && (
            <button
              type="button"
              onClick={() => {
                onAccept();
                onClose();
              }}
              className="min-h-[42px] px-5 rounded-xl bg-gradient-to-r from-[#008069] to-[#0284C7] hover:brightness-110 text-sm font-semibold text-white cursor-pointer"
            >
              I Understand & Accept
            </button>
          )}
        </footer>
      </div>
    </div>
  );
};
