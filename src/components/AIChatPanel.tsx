import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send, Copy, Check, Volume2, Trash2, WifiOff, Wifi } from 'lucide-react';
import { Avatar } from './Avatar';
import { formatMessageTime } from '../lib/phone';
import type { AIChatMessage } from '../types/chat';

type AIMode = 'chat' | 'draft' | 'translate' | 'plan';

interface AIChatPanelProps {
  messages: AIChatMessage[];
  languageName: string;
  regionName: string;
  placeholder: string;
  subtitle: string;
  isDark: boolean;
  wallpaperStyle?: React.CSSProperties;
  isOnline: boolean;
  forceOfflineAI: boolean;
  onToggleForceOfflineAI: () => void;
  isBusy: boolean;
  prefillPrompt?: string;
  onPrefillConsumed?: () => void;
  onBack?: () => void;
  onSend: (prompt: string) => void;
  onClear: () => void;
}

const MODE_CONFIG: Array<{ id: AIMode; label: string; prefix: string; placeholder: string }> = [
  { id: 'chat', label: 'Chat', prefix: '', placeholder: 'Ask AM CHATS anything...' },
  { id: 'draft', label: 'Draft', prefix: 'Draft a crisp ready-to-send message for: ', placeholder: 'Describe the message to write...' },
  { id: 'translate', label: 'Translate', prefix: 'Translate naturally into English, Hindi, and Spanish: ', placeholder: 'Paste text to translate...' },
  { id: 'plan', label: 'Plan', prefix: 'Create a short structured step-by-step plan for: ', placeholder: 'What are you planning?' },
];

const STARTER_PROMPTS = [
  'Draft a warm birthday wish for a close friend',
  'Plan a relaxed weekend trip near me',
  'Translate "See you at 7 PM" into 4 languages',
  'Calculate (1250 * 1.18) + 45',
];

export const AIChatPanel: React.FC<AIChatPanelProps> = ({
  messages,
  languageName,
  regionName,
  placeholder,
  subtitle,
  isDark,
  wallpaperStyle,
  isOnline,
  forceOfflineAI,
  onToggleForceOfflineAI,
  isBusy,
  prefillPrompt,
  onPrefillConsumed,
  onBack,
  onSend,
  onClear,
}) => {
  const [input, setInput] = useState('');
  const [mode, setMode] = useState<AIMode>('chat');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  const isOfflineActive = !isOnline || forceOfflineAI;

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      setMode('chat');
      onPrefillConsumed?.();
    }
  }, [prefillPrompt, onPrefillConsumed]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messages[messages.length - 1]?.text]);

  const activeMode = MODE_CONFIG.find((m) => m.id === mode) || MODE_CONFIG[0];

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean || isBusy) return;
    setInput('');
    onSend(`${activeMode.prefix}${clean}`);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // clipboard blocked
    }
  };

  const handleSpeak = (text: string) => {
    try {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      window.speechSynthesis.speak(utter);
    } catch {
      // safe ignore
    }
  };

  return (
    <div className="flex flex-col h-full w-full min-w-0 min-h-0 bg-[#EDF2F1] dark:bg-[#070E12]">
      {/* Frosted Header */}
      <header className="glass-panel h-[62px] shrink-0 px-3 sm:px-5 bg-white/85 dark:bg-[#0B151B]/85 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 z-10">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="lg:hidden min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <Avatar name="AM CHATS" isAI size="sm" />
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
              AM CHATS
            </h2>
            <p className="text-xs text-[#667781] dark:text-[#869EA6] truncate">
              {isOfflineActive ? 'Offline on-device AI active' : `${subtitle} · ${languageName} · ${regionName}`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onToggleForceOfflineAI}
            aria-label={isOfflineActive ? 'Offline AI enabled' : 'Switch to Offline AI mode'}
            title={isOfflineActive ? 'Using on-device offline AI' : 'Tap to test offline AI without internet'}
            className={`px-2.5 py-1.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              isOfflineActive
                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/35'
                : 'bg-[#F0F2F5] dark:bg-[#122028] text-[#54656F] dark:text-[#9BB0B8]'
            }`}
          >
            {isOfflineActive ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isOfflineActive ? 'Offline AI' : 'Live AI'}</span>
          </button>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onClear}
              aria-label="Clear AM CHATS conversation"
              className="min-w-[38px] min-h-[38px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#9BB0B8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </header>

      {/* Body */}
      <div
        className={`flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-3 ${
          wallpaperStyle ? '' : isDark ? 'chat-wallpaper-dark' : 'chat-wallpaper-light'
        }`}
        style={wallpaperStyle}
      >
        {isOfflineActive && (
          <div className="max-w-xl mx-auto rounded-2xl bg-amber-500/12 border border-amber-500/25 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              <strong>Offline AI ready:</strong> Draft messages, calculate math, convert units, translate common phrases, plan schedules, and explore AM CHATS guides with zero internet.
            </span>
          </div>
        )}

        {messages.length === 0 ? (
          <div className="max-w-xl mx-auto pt-4 pb-4 text-center">
            <div className="relative flex justify-center">
              <div
                className="absolute w-32 h-32 rounded-full blur-2xl opacity-35 pointer-events-none"
                style={{
                  background: 'radial-gradient(circle, var(--am-accent) 0%, var(--am-accent-2) 60%, transparent 100%)',
                }}
                aria-hidden="true"
              />
              <Avatar name="AM CHATS" isAI size="xl" />
            </div>
            <h3 className="mt-5 font-display text-2xl sm:text-3xl font-semibold text-[#111B21] dark:text-[#F0F7F5]">
              Ask AM CHATS anything
            </h3>
            <p className="mt-2 text-sm text-[#54656F] dark:text-[#869EA6] max-w-md mx-auto">
              Works live online and seamlessly <strong>offline on-device</strong> when you have no internet.
            </p>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSend(prompt)}
                  className="glass-panel rounded-2xl bg-white/85 dark:bg-[#122028]/85 hover:bg-white dark:hover:bg-[#172A34] border border-black/[0.06] dark:border-white/[0.09] px-4 py-3.5 text-sm text-[#111B21] dark:text-[#ECF4F2] transition-all shadow-xs cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div key={msg.id} className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
                <div
                  className={`max-w-[88%] sm:max-w-[74%] rounded-2xl px-4 py-2.5 shadow-sm border text-[14.5px] leading-relaxed ${
                    isUser
                      ? 'am-bubble-outgoing text-[#0B2620] dark:text-[#F0FCF8] rounded-tr-sm'
                      : msg.error
                        ? 'bg-red-50 dark:bg-red-950/50 border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 rounded-tl-sm'
                        : 'glass-panel bg-white/92 dark:bg-[#122028]/92 border-black/[0.05] dark:border-white/[0.08] text-[#111B21] dark:text-[#ECF4F2] rounded-tl-sm'
                  }`}
                >
                  {!isUser && (
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-semibold am-accent-text">
                        AM CHATS
                      </span>
                      {msg.isOfflineReply && (
                        <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-700 dark:text-amber-300">
                          Offline
                        </span>
                      )}
                    </div>
                  )}
                  <div className="whitespace-pre-wrap break-words space-y-1">
                    {!msg.text && msg.isStreaming
                      ? 'Thinking...'
                      : msg.text.split('\n').map((line, lineIdx) => {
                          const isQuote = line.startsWith('> ');
                          const cleanLine = isQuote ? line.slice(2) : line;
                          const segments = cleanLine.split(/(\*\*[^*]+\*\*)/g);
                          return (
                            <p
                              key={lineIdx}
                              className={
                                isQuote
                                  ? 'pl-3 border-l-2 border-[#00E5B0]/50 text-[#111B21] dark:text-[#ECF4F2]/95 italic opacity-90'
                                  : ''
                              }
                            >
                              {segments.map((seg, segIdx) =>
                                seg.startsWith('**') && seg.endsWith('**') ? (
                                  <strong key={segIdx} className="font-semibold">
                                    {seg.slice(2, -2)}
                                  </strong>
                                ) : (
                                  <React.Fragment key={segIdx}>{seg}</React.Fragment>
                                ),
                              )}
                            </p>
                          );
                        })}
                  </div>
                  <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] text-[#667781] dark:text-white/55">
                    <div className="flex items-center gap-1">
                      {!isUser && !msg.error && msg.text && !msg.isStreaming && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleCopy(msg.id, msg.text)}
                            aria-label="Copy AI reply"
                            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          >
                            {copiedId === msg.id ? (
                              <Check className="w-3.5 h-3.5 text-[#00A884]" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleSpeak(msg.text)}
                            aria-label="Read reply aloud"
                            className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}
                    </div>
                    <span className="tabular-nums">{formatMessageTime(msg.createdAtMs)}</span>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Mode Switcher + Glass Composer */}
      <div className="glass-panel shrink-0 px-3 sm:px-6 pt-2.5 pb-[calc(0.875rem+env(safe-area-inset-bottom,0px))] bg-white/85 dark:bg-[#0B151B]/85 border-t border-black/[0.06] dark:border-white/[0.08] space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto">
          {MODE_CONFIG.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setMode(item.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                mode === item.id
                  ? 'bg-[#008069] dark:bg-[#00E5B0]/20 text-white dark:text-[#00E5B0]'
                  : 'bg-[#F0F2F5] dark:bg-[#13222B] text-[#54656F] dark:text-[#8FA5AD] hover:text-[#111B21] dark:hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <form onSubmit={handleSubmit} className="flex items-center gap-2.5">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={activeMode.id === 'chat' ? placeholder : activeMode.placeholder}
            aria-label="Ask AM CHATS"
            className="flex-1 min-h-[44px] rounded-full bg-[#F0F2F5] dark:bg-[#13222B] border border-transparent focus:border-[#00E5B0]/50 px-4 text-[14.5px] text-[#111B21] dark:text-[#F0F7F5] placeholder:text-[#8696A0] outline-none transition-colors"
          />
          <button
            type="submit"
            disabled={!input.trim() || isBusy}
            aria-label="Send prompt to AM CHATS"
            className="min-w-[44px] min-h-[44px] rounded-full am-accent-bg hover:brightness-110 disabled:opacity-45 text-white flex items-center justify-center transition-all shadow-sm shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
};
