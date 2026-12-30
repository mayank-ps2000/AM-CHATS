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
  Timer,
  Languages,
  Pin,
  Paperclip,
  FileText,
  Download,
  Lock,
  Unlock,
  ShieldAlert,
  Flag,
  Ban,
  MoreVertical,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { formatCallDuration, formatMessageTime } from '../lib/phone';
import { detectSuspiciousMessage, formatBytes, MAX_GROUP_CALL_PARTICIPANTS } from '../lib/securityUtils';
import type { CallType, ChatMessage, ConversationItem } from '../types/chat';

export type DisappearTimer = 'off' | '24h' | '7d';

interface ChatThreadProps {
  conversation: ConversationItem;
  messages: ChatMessage[];
  currentUserId: string;
  isDark: boolean;
  wallpaperStyle?: React.CSSProperties;
  isPeerOnline: boolean;
  isPinned: boolean;
  isLocked: boolean;
  isBlocked: boolean;
  disappearTimer: DisappearTimer;
  placeholder: string;
  languageName: string;
  onBack: () => void;
  onTogglePin: () => void;
  onToggleLock: () => void;
  onToggleBlock: () => void;
  onReportTarget: (reason: string) => void;
  onCycleDisappearTimer: () => void;
  onSendMessage: (
    text: string,
    opts?: {
      type?: ChatMessage['type'];
      durationSec?: number;
      mediaUrl?: string;
      fileName?: string;
      fileSizeBytes?: number;
      downloaded?: boolean;
      replyTo?: ChatMessage;
    },
  ) => void;
  onReact: (messageId: string, emoji: string) => void;
  onStartCall: (type: CallType) => void;
  onAskAIWithDraft: (contextText: string) => void;
  onTranslateMessage: (text: string) => Promise<string>;
}

const QUICK_EMOJIS = ['👍', '❤️', '😂', '😮', '🙏', '🔥', '🎉', '✅'];
const COMPOSER_EMOJIS = ['😀', '😊', '😂', '❤️', '👍', '🙏', '🔥', '🎉', '✨', '👌', '🤩', '🥳', '💯', '☕', '📞', '✅'];
const WAVE_BARS = [0.45, 0.85, 0.6, 1, 0.5, 0.9, 0.7, 0.4, 0.95, 0.65, 0.8, 0.5, 0.75, 0.45];

export const ChatThread: React.FC<ChatThreadProps> = ({
  conversation,
  messages,
  currentUserId,
  isDark,
  wallpaperStyle,
  isPeerOnline,
  isPinned,
  isLocked,
  isBlocked,
  disappearTimer,
  placeholder,
  languageName,
  onBack,
  onTogglePin,
  onToggleLock,
  onToggleBlock,
  onReportTarget,
  onCycleDisappearTimer,
  onSendMessage,
  onReact,
  onStartCall,
  onAskAIWithDraft,
  onTranslateMessage,
}) => {
  const isGroup = conversation.kind === 'group';
  const isSelf = conversation.kind === 'self';
  const peerId = conversation.participantIds.find((id) => id !== currentUserId) || '';
  const headerName = isSelf
    ? 'You (Saved Notes)'
    : isGroup
      ? conversation.groupName || 'Group Chat'
      : conversation.participantNames[peerId] || 'Contact';
  const headerAvatar = isGroup ? conversation.groupAvatar || '' : conversation.participantAvatars[peerId] || '';
  const peerPhone = conversation.participantPhones[peerId] || '';

  const [draft, setDraft] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [activeReactionMsgId, setActiveReactionMsgId] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [showSearch, setShowSearch] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [translations, setTranslations] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [downloadedIds, setDownloadedIds] = useState<Record<string, boolean>>({});
  const [reportNotice, setReportNotice] = useState(false);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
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
    if (!clean || isBlocked) return;
    onSendMessage(clean, { replyTo: replyTo || undefined });
    setDraft('');
    setReplyTo(null);
    setShowEmojiPicker(false);
  };

  const handleFileAttach = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isBlocked) return;
    const isImage = file.type.startsWith('image/');
    const isVideo = file.type.startsWith('video/');
    const msgType: ChatMessage['type'] = isImage ? 'image' : isVideo ? 'video' : 'document';
    const mediaUrl = URL.createObjectURL(file);
    onSendMessage(
      isImage ? `Photo · ${file.name}` : isVideo ? `HD Video · ${file.name}` : `Document · ${file.name}`,
      {
        type: msgType,
        mediaUrl,
        fileName: file.name,
        fileSizeBytes: file.size,
        downloaded: true,
      },
    );
    e.target.value = '';
  };

  const handleTranslate = async (msg: ChatMessage) => {
    if (!msg.text.trim() || translatingId) return;
    if (translations[msg.id]) {
      setTranslations((prev) => {
        const next = { ...prev };
        delete next[msg.id];
        return next;
      });
      return;
    }
    setTranslatingId(msg.id);
    try {
      const result = await onTranslateMessage(msg.text);
      if (result) {
        setTranslations((prev) => ({ ...prev, [msg.id]: result }));
      }
    } finally {
      setTranslatingId(null);
    }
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
    <div className="relative flex flex-col h-full w-full min-w-0 bg-[#EDF2F1] dark:bg-[#070E12]">
      {/* Frosted Glass Chat Header */}
      <header className="glass-panel h-[62px] shrink-0 px-3 sm:px-5 bg-white/85 dark:bg-[#0B151B]/85 border-b border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-2 z-20">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={onBack}
            aria-label="Back to chats"
            className="lg:hidden min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <Avatar name={headerName} src={headerAvatar} size="sm" isGroup={isGroup} isOnline={!isGroup && !isSelf && isPeerOnline} />
          <div className="min-w-0">
            <h2 className="font-display text-[15px] font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate leading-tight flex items-center gap-1.5">
              <span className="truncate">{headerName}</span>
              {isLocked && <Lock className="w-3.5 h-3.5 text-[#00E5B0] shrink-0" />}
            </h2>
            <p className="text-xs text-[#667781] dark:text-[#869EA6] truncate tabular-nums">
              {isSelf
                ? 'Synced across linked devices'
                : isGroup
                  ? `${conversation.participantIds.length} members · max 1,024`
                  : isPeerOnline
                    ? 'Online'
                    : peerPhone || 'Last seen recently'}
              {disappearTimer !== 'off' ? ` · Auto-clear ${disappearTimer}` : ''}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1 shrink-0 relative">
          <button
            type="button"
            onClick={onCycleDisappearTimer}
            aria-label={`Disappearing messages: ${disappearTimer}`}
            title={`Auto-clear messages (${disappearTimer})`}
            className={`min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center transition-colors cursor-pointer ${
              disappearTimer !== 'off'
                ? 'bg-[#00A884]/15 text-[#008069] dark:text-[#00E5B0]'
                : 'text-[#54656F] dark:text-[#9BB0B8] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Timer className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={onTogglePin}
            aria-label={isPinned ? 'Unpin conversation' : 'Pin conversation'}
            className={`hidden sm:flex min-w-[36px] min-h-[36px] rounded-full items-center justify-center transition-colors cursor-pointer ${
              isPinned
                ? 'bg-[#00A884]/15 text-[#008069] dark:text-[#00E5B0]'
                : 'text-[#54656F] dark:text-[#9BB0B8] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Pin className="w-4 h-4" />
          </button>
          {!isSelf && (
            <>
              <button
                type="button"
                onClick={() => onStartCall('video')}
                aria-label={`Video call ${headerName}`}
                title={isGroup ? `Group video call (up to ${MAX_GROUP_CALL_PARTICIPANTS})` : 'Video call'}
                className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#9BB0B8] hover:bg-[#00A884]/15 hover:text-[#008069] dark:hover:text-[#00E5B0] transition-colors cursor-pointer"
              >
                <Video className="w-[18px] h-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => onStartCall('audio')}
                aria-label={`Voice call ${headerName}`}
                title={isGroup ? `Group voice call (up to ${MAX_GROUP_CALL_PARTICIPANTS})` : 'Voice call'}
                className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#9BB0B8] hover:bg-[#00A884]/15 hover:text-[#008069] dark:hover:text-[#00E5B0] transition-colors cursor-pointer"
              >
                <Phone className="w-[18px] h-[18px]" />
              </button>
            </>
          )}
          <button
            type="button"
            onClick={() => setShowMenu((m) => !m)}
            aria-label="More chat options"
            className="min-w-[36px] min-h-[36px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#9BB0B8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <MoreVertical className="w-4 h-4" />
          </button>

          {showMenu && (
            <div className="absolute right-0 top-11 w-52 rounded-2xl bg-white dark:bg-[#122028] border border-black/[0.08] dark:border-white/[0.1] shadow-xl py-1.5 z-30 text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowSearch((s) => !s);
                  setShowMenu(false);
                }}
                className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[#111B21] dark:text-[#F0F7F5] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                <Search className="w-4 h-4" />
                <span>Search messages</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onToggleLock();
                  setShowMenu(false);
                }}
                className="w-full px-4 py-2.5 flex items-center gap-2.5 text-[#111B21] dark:text-[#F0F7F5] hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
              >
                {isLocked ? <Unlock className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                <span>{isLocked ? 'Unlock this chat' : 'Lock chat (hide preview)'}</span>
              </button>
              {!isSelf && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      onToggleBlock();
                      setShowMenu(false);
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-2.5 text-amber-600 dark:text-amber-400 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <Ban className="w-4 h-4" />
                    <span>{isBlocked ? 'Unblock contact' : 'Block contact'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onReportTarget('Suspicious or unwanted messages');
                      setReportNotice(true);
                      setShowMenu(false);
                      setTimeout(() => setReportNotice(false), 3000);
                    }}
                    className="w-full px-4 py-2.5 flex items-center gap-2.5 text-red-600 dark:text-red-400 hover:bg-black/5 dark:hover:bg-white/5 cursor-pointer"
                  >
                    <Flag className="w-4 h-4" />
                    <span>Report silently</span>
                  </button>
                </>
              )}
            </div>
          )}
        </div>
      </header>

      {reportNotice && (
        <div className="px-4 py-2 bg-emerald-600 text-white text-xs text-center font-medium">
          Silent report saved. The other person will not be notified.
        </div>
      )}

      {/* In-chat Search Bar */}
      {showSearch && (
        <div className="px-4 py-2 bg-white/95 dark:bg-[#0E1920] border-b border-black/[0.06] dark:border-white/[0.08] flex items-center gap-2">
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search messages..."
            className="flex-1 text-sm bg-transparent text-[#111B21] dark:text-[#F0F7F5] placeholder:text-[#8696A0] outline-none"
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
        className={`flex-1 overflow-y-auto px-3 sm:px-6 lg:px-10 py-5 space-y-2.5 ${
          wallpaperStyle ? '' : isDark ? 'chat-wallpaper-dark' : 'chat-wallpaper-light'
        }`}
        style={wallpaperStyle}
      >
        <div className="flex justify-center mb-3">
          <span className="glass-panel rounded-full bg-white/75 dark:bg-[#101F27]/80 border border-black/[0.05] dark:border-white/[0.07] px-3.5 py-1 text-[11px] font-medium text-[#54656F] dark:text-[#9BB0B8]">
            {isSelf
              ? 'AM CHATS Self-Messaging · Notes & file transfer across linked devices'
              : disappearTimer !== 'off'
                ? `Disappearing messages active · clears after ${disappearTimer}`
                : 'AM CHATS · End-to-end encrypted transport across linked devices'}
          </span>
        </div>

        {isBlocked && (
          <div className="max-w-md mx-auto rounded-2xl bg-amber-500/15 border border-amber-500/30 px-4 py-2.5 text-xs text-amber-900 dark:text-amber-200 text-center">
            You blocked this contact. Open the chat menu to unblock them.
          </div>
        )}

        {visibleMessages.length === 0 ? (
          <div className="py-16 text-center text-sm text-[#667781] dark:text-[#869EA6]">
            {searchQuery.trim() ? 'No matching messages found.' : `Start messaging in ${headerName}.`}
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isMine = msg.senderId === currentUserId;
            const translatedText = translations[msg.id];
            const spamCheck = !isMine && msg.type === 'text' ? detectSuspiciousMessage(msg.text) : { suspicious: false };
            const isDownloaded = msg.downloaded !== false || Boolean(downloadedIds[msg.id]);

            return (
              <div
                key={msg.id}
                className={`group flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div className="relative max-w-[85%] sm:max-w-[70%]">
                  <div
                    className={`rounded-2xl px-3.5 py-2.5 text-[14.5px] leading-relaxed border ${
                      isMine
                        ? 'am-bubble-outgoing text-[#0B2620] dark:text-[#F0FCF8] rounded-tr-sm shadow-sm'
                        : 'glass-panel bg-white/90 dark:bg-[#122028]/90 border-black/[0.05] dark:border-white/[0.08] text-[#111B21] dark:text-[#ECF4F2] rounded-tl-sm shadow-sm'
                    }`}
                  >
                    {isGroup && !isMine && msg.senderName && (
                      <div className="text-[11px] font-semibold am-accent-text mb-0.5">
                        {msg.senderName}
                      </div>
                    )}

                    {msg.replyToText && (
                      <div className="mb-1.5 rounded-lg bg-black/5 dark:bg-white/[0.07] px-2.5 py-1.5 text-xs text-[#54656F] dark:text-[#B4C6CC] truncate">
                        {msg.replyToText}
                      </div>
                    )}

                    {(spamCheck.suspicious || msg.isSpamWarning) && (
                      <div className="mb-2 rounded-xl bg-amber-500/15 border border-amber-500/35 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-200 flex items-center gap-1.5">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                        <span>{spamCheck.reason || 'Potential spam detected automatically.'}</span>
                      </div>
                    )}

                    {msg.type === 'call_log' ? (
                      <button
                        type="button"
                        onClick={() =>
                          onStartCall(msg.text.toLowerCase().includes('video') ? 'video' : 'audio')
                        }
                        className="flex items-center gap-2.5 text-left cursor-pointer"
                      >
                        <span className="w-8 h-8 rounded-full bg-black/5 dark:bg-white/10 flex items-center justify-center">
                          {msg.text.toLowerCase().includes('missed') ? (
                            <PhoneMissed className="w-4 h-4 text-[#EF4444]" />
                          ) : (
                            <PhoneIncoming className="w-4 h-4 text-[#008069] dark:text-[#00E5B0]" />
                          )}
                        </span>
                        <span className="text-sm font-medium">{msg.text}</span>
                      </button>
                    ) : msg.type === 'image' ? (
                      <div className="space-y-1.5">
                        {isDownloaded && msg.mediaUrl ? (
                          <img src={msg.mediaUrl} alt={msg.fileName || 'Photo'} className="max-h-60 rounded-xl object-cover" />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDownloadedIds((p) => ({ ...p, [msg.id]: true }))}
                            className="flex items-center gap-2 rounded-xl bg-black/10 px-3 py-2 text-xs font-medium cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>Download photo ({formatBytes(msg.fileSizeBytes || 0)})</span>
                          </button>
                        )}
                        <div className="text-xs opacity-85">{msg.text}</div>
                      </div>
                    ) : msg.type === 'video' ? (
                      <div className="space-y-1.5">
                        {isDownloaded && msg.mediaUrl ? (
                          <video controls src={msg.mediaUrl} className="max-h-56 rounded-xl" />
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDownloadedIds((p) => ({ ...p, [msg.id]: true }))}
                            className="flex items-center gap-2 rounded-xl bg-black/10 px-3 py-2 text-xs font-medium cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                            <span>Download HD video ({formatBytes(msg.fileSizeBytes || 0)})</span>
                          </button>
                        )}
                        <div className="text-xs opacity-85">{msg.text}</div>
                      </div>
                    ) : msg.type === 'document' ? (
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-10 h-10 rounded-xl bg-black/10 dark:bg-white/10 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="text-xs font-semibold truncate">{msg.fileName || msg.text}</div>
                          <div className="text-[10px] opacity-75">{formatBytes(msg.fileSizeBytes || 0)}</div>
                        </div>
                        {msg.mediaUrl && (
                          <a
                            href={msg.mediaUrl}
                            download={msg.fileName || 'file'}
                            aria-label="Download document"
                            className="p-2 rounded-full hover:bg-black/10"
                          >
                            <Download className="w-4 h-4" />
                          </a>
                        )}
                      </div>
                    ) : msg.type === 'audio' ? (
                      <div className="space-y-2 min-w-[220px]">
                        <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#008069] dark:text-[#5EF2CF]">
                          <span>{msg.text}</span>
                        </div>
                        <div className="flex items-center gap-0.5 h-6" aria-hidden="true">
                          {WAVE_BARS.map((h, i) => (
                            <span
                              key={i}
                              className="w-1 rounded-full bg-[#008069]/60 dark:bg-[#00E5B0]/70"
                              style={{ height: `${Math.round(h * 22)}px` }}
                            />
                          ))}
                        </div>
                        {msg.mediaUrl && (
                          <audio controls src={msg.mediaUrl} className="w-full h-8 max-w-[230px]" />
                        )}
                      </div>
                    ) : (
                      <>
                        <p className="whitespace-pre-wrap break-words">{msg.text}</p>
                        {translatedText && (
                          <div className="mt-2 pt-1.5 border-t border-black/10 dark:border-white/15 text-xs text-[#006954] dark:text-[#6EE7CB]">
                            <span className="font-semibold">{languageName}:</span> {translatedText}
                          </div>
                        )}
                      </>
                    )}

                    <div className="mt-1 flex items-center justify-end gap-1 text-[11px] tabular-nums text-[#54656F] dark:text-white/60">
                      <span>{formatMessageTime(msg.createdAtMs)}</span>
                      {isMine &&
                        (msg.status === 'read' ? (
                          <CheckCheck className="w-3.5 h-3.5 text-[#0284C7] dark:text-[#56E4FF]" aria-label="Read" />
                        ) : msg.status === 'delivered' ? (
                          <CheckCheck className="w-3.5 h-3.5" aria-label="Delivered" />
                        ) : (
                          <Check className="w-3.5 h-3.5" aria-label="Sent" />
                        ))}
                    </div>
                  </div>

                  {msg.reaction && (
                    <span className="absolute -bottom-2.5 right-2 rounded-full bg-white dark:bg-[#162730] px-1.5 py-0.5 text-xs shadow-sm border border-black/[0.06] dark:border-white/10">
                      {msg.reaction}
                    </span>
                  )}

                  {/* Quick Hover Actions */}
                  <div
                    className={`hidden sm:group-hover:flex items-center gap-0.5 absolute top-1/2 -translate-y-1/2 ${
                      isMine ? '-left-[120px]' : '-right-[120px]'
                    } glass-panel bg-white/95 dark:bg-[#13222B]/95 rounded-full p-0.5 shadow-md border border-black/[0.06] dark:border-white/10`}
                  >
                    <button
                      type="button"
                      onClick={() => setReplyTo(msg)}
                      aria-label="Reply to message"
                      className="p-1.5 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Reply className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setActiveReactionMsgId((id) => (id === msg.id ? null : msg.id))
                      }
                      aria-label="React to message"
                      className="p-1.5 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Smile className="w-3.5 h-3.5" />
                    </button>
                    {msg.type === 'text' && (
                      <button
                        type="button"
                        onClick={() => void handleTranslate(msg)}
                        aria-label="Translate message"
                        title={`Translate to ${languageName}`}
                        className="p-1.5 rounded-full text-[#0284C7] dark:text-[#38BDF8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                      >
                        <Languages
                          className={`w-3.5 h-3.5 ${translatingId === msg.id ? 'animate-pulse' : ''}`}
                        />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onAskAIWithDraft(`Help me reply to this message: "${msg.text}"`)}
                      aria-label="Draft reply with AM CHATS AI"
                      className="p-1.5 rounded-full text-[#008069] dark:text-[#00E5B0] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {activeReactionMsgId === msg.id && (
                    <div
                      className={`mt-1 flex items-center gap-1 rounded-full bg-white dark:bg-[#13222B] px-2 py-1 shadow-md border border-black/[0.06] dark:border-white/10 ${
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
        <div className="glass-panel px-4 py-2 bg-white/90 dark:bg-[#0D1A21]/95 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold am-accent-text">Replying to message</div>
            <div className="text-xs text-[#54656F] dark:text-[#869EA6] truncate">{replyTo.text}</div>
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
        <div className="px-4 py-2.5 bg-white/95 dark:bg-[#0D1A21] border-t border-black/[0.06] dark:border-white/[0.08] flex flex-wrap gap-2">
          {COMPOSER_EMOJIS.map((em) => (
            <button
              key={em}
              type="button"
              onClick={() => setDraft((d) => d + em)}
              className="w-9 h-9 rounded-xl hover:bg-black/5 dark:hover:bg-white/10 text-xl flex items-center justify-center cursor-pointer"
            >
              {em}
            </button>
          ))}
        </div>
      )}

      {/* Floating Glass Composer */}
      <form
        onSubmit={handleSubmit}
        className="glass-panel shrink-0 px-3 sm:px-4 py-2.5 pb-safe bg-white/85 dark:bg-[#0B151B]/85 border-t border-black/[0.06] dark:border-white/[0.08] flex items-center gap-1.5 sm:gap-2"
      >
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*,.pdf,.doc,.docx,.txt,.zip"
          onChange={handleFileAttach}
          className="hidden"
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isBlocked}
          aria-label="Attach photo, video, or document"
          className="min-w-[38px] min-h-[38px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#9BB0B8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0 disabled:opacity-40"
        >
          <Paperclip className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => setShowEmojiPicker((v) => !v)}
          disabled={isBlocked}
          aria-label="Toggle emoji picker"
          className="min-w-[38px] min-h-[38px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#9BB0B8] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer shrink-0 disabled:opacity-40"
        >
          <Smile className="w-5 h-5" />
        </button>

        {isRecording ? (
          <div className="flex-1 min-h-[44px] rounded-full bg-[#F0F2F5] dark:bg-[#13222B] border border-[#00E5B0]/30 px-4 flex items-center justify-between gap-3 text-sm text-[#111B21] dark:text-[#F0F7F5]">
            <div className="flex items-center gap-1 h-5" aria-hidden="true">
              {WAVE_BARS.slice(0, 10).map((h, i) => (
                <span
                  key={i}
                  className="am-wave-bar w-1 rounded-full bg-[#00A884] dark:bg-[#00E5B0]"
                  style={{ height: `${Math.round(h * 18)}px`, animationDelay: `${i * 0.08}s` }}
                />
              ))}
            </div>
            <span className="font-mono text-xs tabular-nums font-medium">
              {formatCallDuration(recordSec)}
            </span>
          </div>
        ) : (
          <input
            type="text"
            value={draft}
            disabled={isBlocked}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={isBlocked ? 'Unblock to send a message' : placeholder}
            aria-label="Message input"
            className="flex-1 min-h-[44px] rounded-full bg-[#F0F2F5] dark:bg-[#13222B] border border-transparent focus:border-[#00A884]/50 dark:focus:border-[#00E5B0]/50 px-4 text-[14.5px] text-[#111B21] dark:text-[#F0F7F5] placeholder:text-[#8696A0] outline-none transition-colors disabled:opacity-50"
          />
        )}

        {draft.trim() ? (
          <button
            type="submit"
            disabled={isBlocked}
            aria-label="Send message"
            className="min-w-[44px] min-h-[44px] rounded-full am-accent-bg hover:brightness-110 text-white flex items-center justify-center transition-all shadow-sm shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            disabled={isBlocked}
            onClick={toggleVoiceRecording}
            aria-label={isRecording ? 'Stop and send voice message' : 'Record voice message'}
            className={`min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center transition-all shadow-sm shrink-0 cursor-pointer ${
              isRecording ? 'bg-[#EF4444] text-white hover:bg-[#DC2626]' : 'am-accent-bg text-white hover:brightness-110'
            }`}
          >
            {isRecording ? <Square className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        )}
      </form>
    </div>
  );
};
