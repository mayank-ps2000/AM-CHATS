import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Phone,
  Video,
  Send,
  Mic,
  Smile,
  Check,
  CheckCheck,
  Reply,
  X,
  PhoneIncoming,
  PhoneMissed,
  Square,
  Search,
  Sparkles,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { formatCallDuration, formatMessageTime } from '../lib/phone';
import type { CallType, ChatMessage, ConversationItem } from '../types/chat';

interface ChatThreadProps {
  conversation: ConversationItem;
  messages: ChatMessage[];
  currentUserId: string;
  isDark: boolean;
  isPeerOnline: boolean;
  placeholder: string;
  onBack: () => void;
  onSendMessage: (text: string, opts?: { type?: ChatMessage['type']; durationSec?: number; mediaUrl?: string; replyTo?: ChatMessage }) => void;
  onReact: (messageId: string, emoji: string) => void;
  onStartCall: (type: CallType) => void;
  onAskAIWithDraft: (contextText: string) => void;
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏', '🔥', '🎉', '✅'];
const COMPOSER_EMOJIS = ['😀', '😊', '😂', '❤️', '👍', '🙏', '🔥', '🎉', '✨', '👌', '🤩', '🥳', '💯', '☕', '📞', '✅'];

export const ChatThread: React.FC<ChatThreadProps> = ({
  conversation,
  messages,
  currentUserId,
  isDark,
  isPeerOnline,
  placeholder,
  onBack,
  onSendMessage,
  onReact,
  onStartCall,
  onAskAIWithDraft,
}) => {
  const peerId = conversation.participantIds.find((id) => id !== currentUserId) || '';
  const peerName = conversation.participantNames[peerId] || 'Contact';
  const peerAvatar = conversation.participantAvatars[peerId] || '';
  const peerPhone = conversation.participantPhones[peerId] || '';

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, conversation.id]);

  useEffect(() => {
    return () => {
      if (recordTimerRef.current !== null) clearInterval(recordTimerRef.current);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      }
    };
  }, []);

  const visibleMessages = searchQuery.trim()
    ? messages.filter((m) => m.text.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : messages;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = draft.trim();
    if (!clean) return;
    onSendMessage(clean, { replyTo: replyTo || undefined });
    setDraft('');
    setReplyTo(null);
    setShowEmojiPicker(false);
  };

  const toggleVoiceRecording = async () => {
    if (isRecording) {
      setIsRecording(false);
      if (recordTimerRef.current !== null) {
        clearInterval(recordTimerRef.current);
        recordTimerRef.current = null;
      }
      const recordedLength = Math.max(1, recordSec);
      setRecordSec(0);
      if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
        mediaRecorderRef.current.stop();
      } else {
        onSendMessage(`Voice message · ${formatCallDuration(recordedLength)}`, {
          type: 'audio',
          durationSec: recordedLength,
        });
      }
      return;
    }

    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        onSendMessage('Voice message · 00:05', { type: 'audio', durationSec: 5 });
        return;
      }
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const recorder = new MediaRecorder(stream);
      chunksRef.current = [];
      mediaRecorderRef.current = recorder;
      const startedAt = Date.now();
      setIsRecording(true);
      setRecordSec(0);
      recordTimerRef.current = window.setInterval(() => {
        setRecordSec(Math.floor((Date.now() - startedAt) / 1000));
      }, 500);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const duration = Math.max(1, Math.floor((Date.now() - startedAt) / 1000));
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const url = URL.createObjectURL(blob);
        onSendMessage(`Voice message · ${formatCallDuration(duration)}`, {
          type: 'audio',
          durationSec: duration,
          mediaUrl: url,
        });
      };
      recorder.start();
    } catch {
      setIsRecording(false);
    }
  };

  return (
    <div className="flex flex-col h-full w-full min-w-0 bg-[#EFEAE2] dark:bg-[#0B141A]">
      {/* Chat Header */}
      <header className="h-[60px] shrink-0 px-3 sm:px-4 bg-[#F0F2F5] dark:bg-[#202C33] border-b border-[#E9EDEF] dark:border-[#2A3942] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="lg:hidden min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Avatar name={peerName} src={peerAvatar} size="sm" isOnline={isPeerOnline} />
          <div className="min-w-0">
            <h2 className="text-[15px] font-semibold text-[#111B21] dark:text-[#E9EDEF] truncate leading-tight">
              {peerName}
            </h2>
            <p className="text-xs text-[#667781] dark:text-[#8696A0] truncate tabular-nums">
              {isPeerOnline ? 'Online' : peerPhone || 'Last seen recently'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onStartCall('video')}
            aria-label={`Video call ${peerName}`}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Video className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => onStartCall('audio')}
            aria-label={`Voice call ${peerName}`}
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Phone className="w-5 h-5" />
          </button>
          <button
            type="button"
            onClick={() => setShowSearch((s) => !s)}
            aria-label="Search messages in chat"
            className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 transition-colors cursor-pointer"
          >
            <Search className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* In-chat Search Bar */}
      {showSearch && (
        <div className="px-4 py-2 bg-white dark:bg-[#111B21] border-b border-[#E9EDEF] dark:border-[#2A3942] flex items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search messages..."
            className="flex-1 text-sm bg-transparent text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#8696A0] outline-none"
          />
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setShowSearch(false);
            }}
            aria-label="Close message search"
            className="p-1 text-[#54656F] dark:text-[#8696A0] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Messages Canvas */}
      <div
        className={`flex-1 overflow-y-auto px-3 sm:px-6 lg:px-10 py-4 space-y-2 ${
          isDark ? 'chat-wallpaper-dark' : 'chat-wallpaper-light'
        }`}
      >
        <div className="flex justify-center mb-3">
          <span className="rounded-lg bg-white/85 dark:bg-[#182229] px-3 py-1 text-[11px] font-medium text-[#54656F] dark:text-[#8696A0] shadow-xs">
            Messages & calls stay inside your AM CHATS conversation
          </span>
        </div>

        {visibleMessages.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#667781] dark:text-[#8696A0]">
            {searchQuery.trim() ? 'No matching messages found.' : `Say hello to ${peerName}.`}
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMine = msg.senderId === currentUserId;
            return (
              <div
                key={msg.id}
                className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="relative max-w-[85%] sm:max-w-[70%]">
                  <div
                    className={`rounded-2xl px-3.5 py-2 shadow-xs text-[14.5px] leading-relaxed ${
                      isMine
                        ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#111B21] dark:text-[#E9EDEF] rounded-tr-sm'
                        : 'bg-white dark:bg-[#202C33] text-[#111B21] dark:text-[#E9EDEF] rounded-tl-sm'
                    }`}
                  >
                    {msg.replyToText && (
                      <div className="mb-1.5 rounded-lg bg-black/5 dark:bg-black/20 px-2.5 py-1.5 text-xs text-[#54656F] dark:text-[#AEBAC1] truncate">
                        {msg.replyToText}
                      </div>
                    )}

                    {msg.type === 'call_log' ? (
                      <button
                        type="button"
                        onClick={() => onStartCall(msg.text.toLowerCase().includes('video') ? 'video' : 'audio')}
                        className="flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
                          {msg.text.toLowerCase().includes('missed') ? (
                            <PhoneMissed className="w-4 h-4 text-[#EF4444]" />
                          ) : (
                            <PhoneIncoming className="w-4 h-4 text-[#008069] dark:text-[#00A884]" />
                          )}
                        </span>
                        <span className="text-sm font-medium">{msg.text}</span>
                      </button>
                    ) : msg.type === 'audio' ? (
                      <div className="space-y-1.5 min-w-[210px]">
                        <div className="text-xs font-medium text-[#008069] dark:text-[#6EE7B7]">
                          {msg.text}
                        </div>
                        {msg.mediaUrl && (
                          <audio controls src={msg.mediaUrl} className="w-full h-8 max-w-[230px]" />
                        )}
                      </div>
                    ) : (
                      <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                    )}

                    <div className="mt-0.5 flex items-center justify-end gap-1 text-[11px] tabular-nums text-[#667781] dark:text-[#8696A0]">
                      <span>{formatMessageTime(msg.createdAtMs)}</span>
                      {isMine &&
                        (msg.status === 'read' ? (
                          <CheckCheck className="w-3.5 h-3.5 text-[#53BDEB]" aria-label="Read" />
                        ) : msg.status === 'delivered' ? (
                          <CheckCheck className="w-3.5 h-3.5" aria-label="Delivered" />
                        ) : (
                          <Check className="w-3.5 h-3.5" aria-label="Sent" />
                        ))}
                    </div>
                  </div>

                  {msg.reaction && (
                    <span className="absolute -bottom-2.5 right-2 rounded-full bg-white dark:bg-[#202C33] px-1.5 py-0.5 text-xs shadow-sm border border-[#E9EDEF] dark:border-[#2A3942]">
                      {msg.reaction}
                    </span>
                  )}

                  {/* Quick Hover Actions */}
                  <div
                    className={`hidden sm:group-hover:flex items-center gap-0.5 absolute top-1/2 -translate-y-1/2 ${
                      isMine ? '-left-[88px]' : '-right-[88px]'
                    } bg-white dark:bg-[#202C33] rounded-full p-0.5 shadow-sm border border-[#E9EDEF] dark:border-[#2A3942]`}
                  >
                    <button
                      type="button"
                      onClick={() => setReplyTo(msg)}
                      aria-label="Reply to message"
                      className="p-1.5 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 cursor-pointer"
                    >
                      <Reply className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveReactionMsgId((id) => (id === msg.id ? null : msg.id))
                      }
                      aria-label="React to message"
                      className="p-1.5 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 cursor-pointer"
                    >
                      <Smile className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onAskAIWithDraft(`Help me reply to this message: "${msg.text}"`)}
                      aria-label="Draft reply with AM CHATS AI"
                      className="p-1.5 rounded-full text-[#008069] dark:text-[#00A884] hover:bg-black/5 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {activeReactionMsgId === msg.id && (
                    <div
                      className={`mt-1 flex items-center gap-1 rounded-full bg-white dark:bg-[#202C33] px-2 py-1 shadow-md border border-[#E9EDEF] dark:border-[#2A3942] ${
                        isMine ? 'ml-auto' : 'mr-auto'
                      }`}
                    >
                      {QUICK_EMOJIS.map((emoji) => (
                        <button
                          key={emoji}
                          type="button"
                          onClick={() => {
                            onReact(msg.id, emoji);
                            setActiveReactionMsgId(null);
                          }}
                          className="p-1 text-base hover:scale-125 transition-transform cursor-pointer"
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>

      {/* Reply Bar */}
      {replyTo && (
        <div className="px-4 py-2 bg-[#F0F2F5] dark:bg-[#202C33] border-t border-[#E9EDEF] dark:border-[#2A3942] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#008069] dark:text-[#00A884]">Replying to message</div>
            <div className="text-xs text-[#54656F] dark:text-[#8696A0] truncate">{replyTo.text}</div>
          </div>
          <button
            type="button"
            onClick={() => setReplyTo(null)}
            aria-label="Cancel reply"
            className="p-1.5 rounded-full hover:bg-black/5 text-[#54656F] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Emoji Drawer */}
      {showEmojiPicker && (
        <div className="px-4 py-2.5 bg-[#F0F2F5] dark:bg-[#202C33] border-t border-[#E9EDEF] dark:border-[#2A3942] flex flex-wrap gap-2">
          {COMPOSER_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setDraft((d) => d + em)}
              className="w-9 h-9 rounded-lg hover:bg-black/5 dark:hover:bg-white/10 text-xl flex items-center justify-center cursor-pointer"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={handleSubmit}
        className="shrink-0 px-2.5 sm:px-4 py-2.5 pb-safe bg-[#F0F2F5] dark:bg-[#202C33] flex items-center gap-2"
      >
        <button
          type="button"
          onClick={() => setShowEmojiPicker((v) => !v)}
          aria-label="Toggle emoji picker"
          className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0"
        >
          <Smile className="w-5 h-5" />
        </button>

        {isRecording ? (
          <div className="flex-1 min-h-[42px] rounded-full bg-white dark:bg-[#2A3942] px-4 flex items-center justify-between text-sm text-[#111B21] dark:text-[#E9EDEF]">
            <span className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#EF4444] animate-pulse" aria-hidden="true" />
              <span>Recording voice message</span>
            </span>
            <span className="font-mono text-xs tabular-nums">{formatCallDuration(recordSec)}</span>
          </div>
        ) : (
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={placeholder}
            aria-label="Message input"
            className="flex-1 min-h-[42px] rounded-full bg-white dark:bg-[#2A3942] px-4 text-[14.5px] text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#8696A0] outline-none"
          />
        )}

        {draft.trim() ? (
          <button
            type="submit"
            aria-label="Send message"
            className="min-w-[42px] min-h-[42px] rounded-full bg-[#008069] hover:bg-[#017561] text-white flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={toggleVoiceRecording}
            aria-label={isRecording ? 'Stop and send voice message' : 'Record voice message'}
            className={`min-w-[42px] min-h-[42px] rounded-full flex items-center justify-center transition-colors shrink-0 cursor-pointer ${
              isRecording
                ? 'bg-[#EF4444] text-white hover:bg-[#DC2626]'
                : 'bg-[#008069] text-white hover:bg-[#017561]'
            }`}
          >
            {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}
      </form>
    </div>
  );
};
