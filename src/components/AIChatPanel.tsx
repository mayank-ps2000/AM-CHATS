import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Send, Copy, Check, Volume2, Trash2 } from 'lucide-react';
import { Avatar } from './Avatar';
import { formatMessageTime } from '../lib/phone';
import type { AIChatMessage } from '../types/chat';

interface AIChatPanelProps {
  messages: AIChatMessage[];
  languageName: string;
  regionName: string;
  placeholder: string;
  subtitle: string;
  isDark: boolean;
  isBusy: boolean;
  prefillPrompt?: string;
  onPrefillConsumed?: () => void;
  onBack?: () => void;
  onSend: (prompt: string) => void;
  onClear: () => void;
}

const STARTER_PROMPTS = [
  'Draft a warm birthday wish for a close friend',
  'Plan a relaxed weekend trip near me',
  'Translate "See you at 7 PM" into 4 languages',
  'Write a crisp message asking to reschedule a call',
];

export const AIChatPanel: React.FC<AIChatPanelProps> = ({
  messages,
  languageName,
  regionName,
  placeholder,
  subtitle,
  isDark,
  isBusy,
  prefillPrompt,
  onPrefillConsumed,
  onBack,
  onSend,
  onClear,
}) => {
  const [input, setInput] = useState('');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefillPrompt) {
      setInput(prefillPrompt);
      onPrefillConsumed?.();
    }
  }, [prefillPrompt, onPrefillConsumed]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, messages[messages.length - 1]?.text]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = input.trim();
    if (!clean || isBusy) return;
    setInput('');
    onSend(clean);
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
    <div className="flex flex-col h-full w-full min-w-0 bg-white dark:bg-[#0B141A]">
      {/* Header */}
      <header className="h-[60px] shrink-0 px-3 sm:px-4 bg-[#F0F2F5] dark:bg-[#202C33] border-b border-[#E9EDEF] dark:border-[#2A3942] flex items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="lg:hidden min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <Avatar name="AM CHATS" isAI size="sm" />
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#111B21] dark:text-[#E9EDEF] truncate">
              AM CHATS
            </h2>
            <p className="text-xs text-[#667781] dark:text-[#8696A0] truncate">
              {subtitle} · {languageName} · {regionName}
            </p>
          </div>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            aria-label="Clear AM CHATS conversation"
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </header>

      {/* Body */}
      <div
        className={`flex-1 overflow-y-auto px-4 sm:px-8 py-6 space-y-3 ${
          isDark ? 'chat-wallpaper-dark' : 'chat-wallpaper-light'
        }`}
      >
        {messages.length === 0 ? (
          <div className="max-w-xl mx-auto pt-8 pb-4 text-center">
            <div className="flex justify-center">
              <Avatar name="AM CHATS" isAI size="xl" />
            </div>
            <h3 className="mt-5 font-display text-2xl font-semibold text-[#111B21] dark:text-[#E9EDEF]">
              Ask AM CHATS anything
            </h3>
            <p className="mt-2 text-sm text-[#54656F] dark:text-[#8696A0] max-w-md mx-auto">
              Your personal AI inside the app. Draft messages, translate languages, plan trips, or get fast answers in {languageName}.
            </p>

            <div className="mt-7 grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-left">
              {STARTER_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => onSend(prompt)}
                  className="rounded-2xl bg-white/95 dark:bg-[#202C33] hover:bg-white dark:hover:bg-[#2A3942] border border-[#E9EDEF] dark:border-[#2A3942] px-4 py-3 text-sm text-[#111B21] dark:text-[#E9EDEF] transition-colors shadow-xs cursor-pointer"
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
                  className={`max-w-[88%] sm:max-w-[74%] rounded-2xl px-4 py-2.5 shadow-xs text-[14.5px] leading-relaxed ${
                    isUser
                      ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#111B21] dark:text-[#E9EDEF] rounded-tr-sm'
                      : msg.error
                        ? 'bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-red-800 dark:text-red-200 rounded-tl-sm'
                        : 'bg-white dark:bg-[#202C33] text-[#111B21] dark:text-[#E9EDEF] rounded-tl-sm'
                  }`}
                >
                  {!isUser && (
                    <div className="text-[11px] font-semibold text-[#008069] dark:text-[#2DD4BF] mb-1">
                      AM CHATS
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
                                  ? 'pl-3 border-l border-[#008069]/35 text-[#111B21] dark:text-[#E9EDEF]/95 italic'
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
                  <div className="mt-1.5 flex items-center justify-between gap-3 text-[11px] text-[#667781] dark:text-[#8696A0]">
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
                              <Check className="w-3.5 h-3.5 text-[#008069]" />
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

      {/* Prompt Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 px-3 sm:px-6 py-3 pb-safe bg-[#F0F2F5] dark:bg-[#202C33] flex items-center gap-2.5"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder={placeholder}
          aria-label="Ask AM CHATS"
          className="flex-1 min-h-[44px] rounded-full bg-white dark:bg-[#2A3942] px-4 text-[14.5px] text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#8696A0] outline-none"
        />
        <button
          type="submit"
          disabled={!input.trim() || isBusy}
          aria-label="Send prompt to AM CHATS"
          className="min-w-[44px] min-h-[44px] rounded-full bg-[#008069] hover:bg-[#017561] disabled:opacity-50 text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
        >
          <Send className="w-4 h-4" />
        </button>
      </form>
    </div>
  );
};
