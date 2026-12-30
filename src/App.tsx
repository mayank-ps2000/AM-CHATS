/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MessageSquare,
  Phone,
  CircleDashed,
  Settings,
  Search,
  SquarePen,
  Moon,
  Sun,
  CheckCheck,
  WifiOff,
  Pin,
  ShieldCheck,
  Lock,
  Bookmark,
  Users,
} from 'lucide-react';
import { APP_EMBLEM, createPreviewSeed } from './lib/assets';
import {
  formatListTimestamp,
  getLanguageByCode,
  maskPhoneNumber,
} from './lib/phone';
import { t } from './lib/i18n';
import { applyThemeToDocument } from './lib/themes';
import {
  buildWallpaperCss,
  getEffectiveWallpaperConfig,
  type ChatWallpaperConfig,
} from './lib/wallpapers';
import type { WallpaperChatTarget } from './components/WallpaperStudioSection';
import { generateOfflineAIReply } from './lib/offlineAi';
import { MAX_GROUP_CALL_PARTICIPANTS, MAX_GROUP_MEMBERS, pruneExpiredLinkedDevices } from './lib/securityUtils';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { useWebRTC } from './hooks/useWebRTC';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Avatar } from './components/Avatar';
import { AuthOnboarding, type OnboardingPayload } from './components/AuthOnboarding';
import { ChatThread, type DisappearTimer } from './components/ChatThread';
import { AIChatPanel } from './components/AIChatPanel';
import { CallOverlay } from './components/CallOverlay';
import { NewChatModal } from './components/NewChatModal';
import { UpdatesView, CallsView } from './components/UpdatesAndCalls';
import { SettingsView } from './components/SettingsView';
import { PrivacyPolicyModal } from './components/PrivacyPolicyModal';
import { LinkedDevicesModal } from './components/LinkedDevicesModal';
import { ChatLockModal } from './components/ChatLockModal';
import type {
  AIChatMessage,
  AccountMode,
  AppTab,
  BroadcastChannel,
  BusinessProfile,
  CallSession,
  CallType,
  ChatMessage,
  ConversationItem,
  DirectoryContact,
  LinkedDevice,
  ParentManagedConfig,
  SafetyReport,
  SavedContact,
  StatusStory,
  StorageSettings,
  ThemeId,
  UserProfile,
} from './types/chat';

const PREVIEW_STORAGE_KEY = 'am_chats_preview_profile_v1';
const THEME_STORAGE_KEY = 'am_chats_theme_id_v3';
const WALLPAPERS_STORAGE_KEY = 'am_chats_wallpapers_v1';
const AI_LOCAL_STORAGE_KEY = 'am_chats_ai_local_v1';
const PINNED_STORAGE_KEY = 'am_chats_pinned_v1';
const TIMERS_STORAGE_KEY = 'am_chats_timers_v1';
const CONTACTS_STORAGE_KEY = 'am_chats_saved_contacts_v1';
const LOCKED_IDS_KEY = 'am_chats_locked_ids_v1';
const CHAT_LOCK_HASH_KEY = 'am_chats_chat_lock_hash_v1';
const TWO_STEP_HASH_KEY = 'am_chats_two_step_hash_v1';
const LINKED_DEVICES_KEY = 'am_chats_linked_devices_v1';
const BLOCKED_IDS_KEY = 'am_chats_blocked_ids_v1';
const REPORTS_KEY = 'am_chats_safety_reports_v1';
const STORAGE_SETTINGS_KEY = 'am_chats_storage_settings_v1';
const CHANNELS_KEY = 'am_chats_channels_v1';

const DEFAULT_SAVED_CONTACTS: SavedContact[] = [
  { id: 'sc_priya', name: 'Priya Nair', phoneE164: '+919820048120', username: 'priya_nair', createdAtMs: Date.now() - 86_400_000 },
  { id: 'sc_arjun', name: 'Arjun Mehta', phoneE164: '+919811190340', username: 'arjun_m', createdAtMs: Date.now() - 80_000_000 },
  { id: 'sc_sofia', name: 'Sofia Morales', phoneE164: '+14155557741', username: 'sofia_design', createdAtMs: Date.now() - 70_000_000 },
];

const DEFAULT_CHANNELS: BroadcastChannel[] = [
  {
    id: 'ch_am_official',
    name: 'AM CHATS Official',
    description: 'Release updates, privacy tips & new features',
    ownerName: 'AM CHATS Team',
    accentColor: '#008069',
    followersCount: 184200,
    isFollowing: true,
    isVerified: true,
    posts: [
      {
        id: 'cp_1',
        text: 'Offline AI, customizable DP & Avatar Studio, upgraded Themes, Linked Devices & Groups up to 1,024 members are now live on AM CHATS!',
        createdAtMs: Date.now() - 3 * 60 * 60 * 1000,
      },
    ],
  },
  {
    id: 'ch_tech_pulse',
    name: 'Global Tech & AI Pulse',
    description: 'Daily bite-sized updates on AI, security & mobile',
    ownerName: 'Tech Pulse',
    accentColor: '#0F4C81',
    followersCount: 62910,
    isFollowing: false,
    isVerified: true,
    posts: [
      {
        id: 'cp_2',
        text: 'Tip: Enable Two-Step Verification PIN and Chat Lock under Settings to keep private threads extra safe.',
        createdAtMs: Date.now() - 8 * 60 * 60 * 1000,
      },
    ],
  },
];

const DEFAULT_STORAGE_SETTINGS: StorageSettings = {
  autoDownloadPhotosWifi: true,
  autoDownloadVideosWifi: true,
  autoDownloadDocsWifi: true,
  autoDownloadPhotosMobile: false,
  autoDownloadVideosMobile: false,
  autoDownloadDocsMobile: false,
  encryptedBackupsEnabled: true,
  lastBackupAtMs: Date.now() - 12 * 60 * 60 * 1000,
};

function buildAutostartProfile(): UserProfile {
  return {
    uid: 'preview_user_me',
    displayName: 'Mayank Sharma',
    username: 'mayank_sharma',
    phoneNumber: '98765 43210',
    phoneE164: '+919876543210',
    countryCode: 'IN',
    dialCode: '+91',
    region: 'India',
    language: 'en',
    about: 'Available on AM CHATS',
    avatarUrl: '',
    accountMode: 'personal',
    isOnline: true,
  };
}

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function AMChatsApp() {
  const isOnline = useOnlineStatus();

  const [themeId, setThemeId] = useState<ThemeId>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY) as ThemeId | null;
      if (saved) return saved;
    } catch {
      // ignore
    }
    return 'obsidian-emerald';
  });

  const activeTheme = useMemo(() => applyThemeToDocument(themeId), [themeId]);
  const isDark = activeTheme.isDark;

  useEffect(() => {
    applyThemeToDocument(themeId);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, themeId);
    } catch {
      // ignore
    }
  }, [themeId]);

  const [chatWallpapers, setChatWallpapers] = useState<Record<string, ChatWallpaperConfig>>(() =>
    readJson(WALLPAPERS_STORAGE_KEY, {}),
  );

  useEffect(() => {
    try {
      localStorage.setItem(WALLPAPERS_STORAGE_KEY, JSON.stringify(chatWallpapers));
    } catch {
      // ignore
    }
  }, [chatWallpapers]);

  // Phone-OTP Auth & Profile state (Bearer session token held strictly in memory)
  const [authReady, setAuthReady] = useState(false);
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [previewLang, setPreviewLang] = useState('en');

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<AppTab>('chats');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState<'all' | 'unread' | 'online' | 'groups' | 'pinned' | 'locked'>('all');
  const [pinnedIds, setPinnedIds] = useState<string[]>(() => readJson(PINNED_STORAGE_KEY, ['preview_priya']));
  const [lockedIds, setLockedIds] = useState<string[]>(() => readJson(LOCKED_IDS_KEY, []));
  const [lockedFolderUnlocked, setLockedFolderUnlocked] = useState(false);
  const [lockPromptOpen, setLockPromptOpen] = useState(false);
  const [pendingUnlockConvId, setPendingUnlockConvId] = useState<string | null>(null);
  const [chatLockPinHash, setChatLockPinHash] = useState<string | null>(() => {
    try {
      return localStorage.getItem(CHAT_LOCK_HASH_KEY);
    } catch {
      return null;
    }
  });
  const [twoStepPinHash, setTwoStepPinHash] = useState<string | null>(() => {
    try {
      return localStorage.getItem(TWO_STEP_HASH_KEY);
    } catch {
      return null;
    }
  });
  const [blockedIds, setBlockedIds] = useState<string[]>(() => readJson(BLOCKED_IDS_KEY, []));
  const [reports, setReports] = useState<SafetyReport[]>(() => readJson(REPORTS_KEY, []));
  const [storageSettings, setStorageSettings] = useState<StorageSettings>(() =>
    readJson(STORAGE_SETTINGS_KEY, DEFAULT_STORAGE_SETTINGS),
  );
  const [savedContacts, setSavedContacts] = useState<SavedContact[]>(() =>
    readJson(CONTACTS_STORAGE_KEY, DEFAULT_SAVED_CONTACTS),
  );
  const [channels, setChannels] = useState<BroadcastChannel[]>(() =>
    readJson(CHANNELS_KEY, DEFAULT_CHANNELS),
  );
  const [linkedDevices, setLinkedDevices] = useState<LinkedDevice[]>(() => {
    const saved = readJson<LinkedDevice[]>(LINKED_DEVICES_KEY, [
      {
        id: 'primary_phone',
        name: 'Primary Phone',
        kind: 'companion_phone',
        platform: 'Android / iOS Primary',
        linkedAtMs: Date.now() - 10 * 24 * 60 * 60 * 1000,
        lastActiveAtMs: Date.now(),
        isPrimary: true,
        syncStatus: 'independent',
      },
    ]);
    return pruneExpiredLinkedDevices(saved).active;
  });
  const [disappearTimers, setDisappearTimers] = useState<Record<string, DisappearTimer>>(() =>
    readJson(TIMERS_STORAGE_KEY, {}),
  );

  const [newChatOpen, setNewChatOpen] = useState(false);
  const [privacyOpen, setPrivacyOpen] = useState(false);
  const [linkedDevicesOpen, setLinkedDevicesOpen] = useState(false);
  const [aiPrefillPrompt, setAiPrefillPrompt] = useState<string | undefined>(undefined);
  const [forceOfflineAI, setForceOfflineAI] = useState(false);
  const [lockNotice, setLockNotice] = useState<string | null>(null);

  // Data collections
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [directory, setDirectory] = useState<DirectoryContact[]>([]);
  const [statuses, setStatuses] = useState<StatusStory[]>([]);
  const [callHistory, setCallHistory] = useState<CallSession[]>([]);
  const [aiMessages, setAiMessages] = useState<AIChatMessage[]>([]);
  const [aiBusy, setAiBusy] = useState(false);

  const isOtpVerified = Boolean(sessionToken && profile && !isPreviewMode);

  const currentLang = profile?.language || previewLang;
  const langObj = getLanguageByCode(currentLang);
  const strings = t(currentLang);

  useEffect(() => {
    document.documentElement.dir = langObj.dir;
    document.documentElement.lang = langObj.code;
  }, [langObj.dir, langObj.code]);

  // Persist local collections
  useEffect(() => {
    try { localStorage.setItem(CONTACTS_STORAGE_KEY, JSON.stringify(savedContacts)); } catch {}
  }, [savedContacts]);
  useEffect(() => {
    try { localStorage.setItem(LOCKED_IDS_KEY, JSON.stringify(lockedIds)); } catch {}
  }, [lockedIds]);
  useEffect(() => {
    try { localStorage.setItem(BLOCKED_IDS_KEY, JSON.stringify(blockedIds)); } catch {}
  }, [blockedIds]);
  useEffect(() => {
    try { localStorage.setItem(REPORTS_KEY, JSON.stringify(reports)); } catch {}
  }, [reports]);
  useEffect(() => {
    try { localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(storageSettings)); } catch {}
  }, [storageSettings]);
  useEffect(() => {
    try { localStorage.setItem(CHANNELS_KEY, JSON.stringify(channels)); } catch {}
  }, [channels]);
  useEffect(() => {
    try { localStorage.setItem(LINKED_DEVICES_KEY, JSON.stringify(linkedDevices)); } catch {}
  }, [linkedDevices]);

  const enterPreviewWithProfile = useCallback((p: UserProfile) => {
    setSessionToken(null);
    setProfile(p);
    setPreviewLang(p.language);
    setIsPreviewMode(true);
    const seed = createPreviewSeed(p.uid, p.displayName, p.avatarUrl, p.phoneE164);

    // Prepend Self-Chat & a sample Group Chat so users immediately see both features
    const selfChat: ConversationItem = {
      id: `self_${p.uid}`,
      kind: 'self',
      participantIds: [p.uid],
      participantNames: { [p.uid]: p.displayName },
      participantAvatars: { [p.uid]: p.avatarUrl },
      participantPhones: { [p.uid]: p.phoneE164 },
      lastMessage: 'Drop notes, photos, videos & documents to sync across linked devices',
      lastMessageSenderId: p.uid,
      lastMessageType: 'system',
      lastMessageAtMs: Date.now() - 2 * 60 * 1000,
      unreadCount: 0,
      isLocalDemo: true,
    };

    const sampleGroup: ConversationItem = {
      id: 'preview_group_friends',
      kind: 'group',
      groupName: 'Weekend Crew',
      groupDescription: 'Plans, voice notes, photos & HD videos',
      maxMembers: MAX_GROUP_MEMBERS,
      participantIds: [p.uid, 'contact_priya', 'contact_arjun', 'contact_sofia'],
      participantNames: {
        [p.uid]: p.displayName,
        contact_priya: 'Priya Nair',
        contact_arjun: 'Arjun Mehta',
        contact_sofia: 'Sofia Morales',
      },
      participantAvatars: { [p.uid]: p.avatarUrl, contact_priya: '', contact_arjun: '', contact_sofia: '' },
      participantPhones: {
        [p.uid]: p.phoneE164,
        contact_priya: '+91 •••••• 4812',
        contact_arjun: '+91 •••••• 9034',
        contact_sofia: '+1 •••••• 7741',
      },
      lastMessage: 'Priya: Ready for the Saturday group call?',
      lastMessageSenderId: 'contact_priya',
      lastMessageType: 'text',
      lastMessageAtMs: Date.now() - 12 * 60 * 1000,
      unreadCount: 1,
      isLocalDemo: true,
    };

    setConversations([selfChat, sampleGroup, ...seed.conversations]);
    setMessagesByConv({
      ...seed.messagesByConv,
      [selfChat.id]: [
        {
          id: 'self_welcome',
          conversationId: selfChat.id,
          senderId: p.uid,
          text: 'Welcome to your personal AM CHATS space! Send notes, voice memos, photos, or documents to transfer them across linked devices.',
          type: 'text',
          status: 'read',
          createdAtMs: Date.now() - 5 * 60 * 1000,
        },
      ],
      preview_group_friends: [
        {
          id: 'g_m1',
          conversationId: 'preview_group_friends',
          senderId: 'contact_priya',
          senderName: 'Priya Nair',
          text: 'Ready for the Saturday group call? Up to 32 can join on desktop!',
          type: 'text',
          status: 'read',
          createdAtMs: Date.now() - 12 * 60 * 1000,
        },
      ],
    });
    setStatuses(seed.statuses);
    setCallHistory(seed.callHistory);
    setDirectory(
      seed.conversations.map((c) => {
        const otherId = c.participantIds.find((id) => id !== p.uid) || '';
        return {
          uid: otherId,
          displayName: c.participantNames[otherId] || 'Contact',
          maskedPhone: c.participantPhones[otherId] || '',
          region: otherId === 'contact_sofia' ? 'United States' : otherId === 'contact_kenji' ? 'Japan' : 'India',
          language: otherId === 'contact_kenji' ? 'ja' : otherId === 'contact_sofia' ? 'es' : 'en',
          about: 'Available on AM CHATS',
          avatarUrl: c.participantAvatars[otherId] || '',
          isOnline: otherId === 'contact_priya' || otherId === 'contact_sofia',
          isDiscoverable: true,
        };
      }),
    );
    try {
      localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(p));
      const savedAi = localStorage.getItem(AI_LOCAL_STORAGE_KEY);
      if (savedAi) {
        setAiMessages(JSON.parse(savedAi) as AIChatMessage[]);
      }
    } catch {
      // ignore
    }
    setActiveConversationId(seed.conversations[0]?.id || selfChat.id);
  }, []);

  // Boot check: ?autostart=1 or cached local preview (OTP sessions stay in memory only)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('autostart') === '1') {
      enterPreviewWithProfile(buildAutostartProfile());
    } else {
      try {
        const cached = localStorage.getItem(PREVIEW_STORAGE_KEY);
        if (cached) {
          enterPreviewWithProfile(JSON.parse(cached) as UserProfile);
        }
      } catch {
        // ignore
      }
    }
    try {
      const savedAi = localStorage.getItem(AI_LOCAL_STORAGE_KEY);
      if (savedAi) {
        setAiMessages(JSON.parse(savedAi) as AIChatMessage[]);
      }
    } catch {
      // ignore
    }
    setAuthReady(true);
  }, [enterPreviewWithProfile]);

  const handleCallLogged = useCallback((session: CallSession) => {
    setCallHistory((prev) => [session, ...prev.filter((c) => c.id !== session.id)].slice(0, 50));
  }, []);

  const webrtc = useWebRTC({
    currentUser: profile,
    sessionToken: isOtpVerified ? sessionToken : null,
    onCallLogged: handleCallLogged,
  });

  const webrtcRef = useRef(webrtc);
  useEffect(() => {
    webrtcRef.current = webrtc;
  }, [webrtc]);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
    }),
    [sessionToken],
  );

  // Sync live directory, conversations, calls, statuses + real-time SSE stream for OTP users
  useEffect(() => {
    if (!isOtpVerified || !sessionToken || !profile) return;
    let cancelled = false;
    const abortCtrl = new AbortController();

    const loadInitial = async () => {
      try {
        const [dirRes, convRes, callRes, stRes] = await Promise.all([
          fetch('/api/directory', { headers: { Authorization: `Bearer ${sessionToken}` } }),
          fetch('/api/conversations', { headers: { Authorization: `Bearer ${sessionToken}` } }),
          fetch('/api/calls', { headers: { Authorization: `Bearer ${sessionToken}` } }),
          fetch('/api/statuses', { headers: { Authorization: `Bearer ${sessionToken}` } }),
        ]);
        if (cancelled) return;
        if (dirRes.ok) {
          const d = (await dirRes.json()) as { contacts?: DirectoryContact[] };
          setDirectory(d.contacts || []);
        }
        if (convRes.ok) {
          const c = (await convRes.json()) as { conversations?: ConversationItem[] };
          const list = c.conversations || [];
          setConversations(list);
          if (list.length > 0) {
            setActiveConversationId((prev) => prev || list[0].id);
          }
        }
        if (callRes.ok) {
          const k = (await callRes.json()) as { calls?: CallSession[] };
          setCallHistory(k.calls || []);
        }
        if (stRes.ok) {
          const s = (await stRes.json()) as { statuses?: StatusStory[] };
          setStatuses(s.statuses || []);
        }
      } catch {
        // safe ignore
      }
    };

    const connectSse = async () => {
      try {
        const res = await fetch('/api/events', {
          headers: { Authorization: `Bearer ${sessionToken}` },
          signal: abortCtrl.signal,
        });
        if (!res.ok || !res.body) return;
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';

        while (!cancelled) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const blocks = buffer.split(/\r?\n\r?\n/);
          buffer = blocks.pop() || '';
          for (const block of blocks) {
            const lines = block.split(/\r?\n/);
            let eventName = 'message';
            let dataRaw = '';
            for (const line of lines) {
              if (line.startsWith('event:')) eventName = line.slice(6).trim();
              else if (line.startsWith('data:')) dataRaw += line.slice(5).trim();
            }
            if (!dataRaw) continue;
            try {
              const payload = JSON.parse(dataRaw) as unknown;
              if (eventName === 'presence') {
                const p = payload as { uid: string; isOnline: boolean };
                setDirectory((prev) =>
                  prev.map((c) => (c.uid === p.uid ? { ...c, isOnline: p.isOnline } : c)),
                );
              } else if (eventName === 'conversation.updated') {
                const conv = payload as ConversationItem;
                setConversations((prev) =>
                  [conv, ...prev.filter((c) => c.id !== conv.id)].sort(
                    (a, b) => b.lastMessageAtMs - a.lastMessageAtMs,
                  ),
                );
              } else if (eventName === 'message.new') {
                const m = payload as {
                  conversationId: string;
                  message: ChatMessage;
                  conversation: ConversationItem;
                };
                setMessagesByConv((prev) => {
                  const list = prev[m.conversationId] || [];
                  if (list.some((x) => x.id === m.message.id)) return prev;
                  return { ...prev, [m.conversationId]: [...list, m.message] };
                });
                setConversations((prev) =>
                  [m.conversation, ...prev.filter((c) => c.id !== m.conversation.id)].sort(
                    (a, b) => b.lastMessageAtMs - a.lastMessageAtMs,
                  ),
                );
              } else if (eventName === 'message.reaction') {
                const r = payload as { conversationId: string; messageId: string; reaction: string };
                setMessagesByConv((prev) => ({
                  ...prev,
                  [r.conversationId]: (prev[r.conversationId] || []).map((msg) =>
                    msg.id === r.messageId ? { ...msg, reaction: r.reaction } : msg,
                  ),
                }));
              } else if (eventName === 'status.new') {
                const st = payload as StatusStory;
                setStatuses((prev) => [st, ...prev.filter((x) => x.id !== st.id)]);
              } else if (eventName === 'call.incoming') {
                webrtcRef.current.handleIncomingCallEvent(payload as CallSession);
              } else if (eventName === 'call.answered') {
                void webrtcRef.current.handleCallAnsweredEvent(
                  payload as { callId: string; answer: RTCSessionDescriptionInit; status: string },
                );
              } else if (eventName === 'call.ice') {
                void webrtcRef.current.handleCallIceEvent(
                  payload as { callId: string; candidate: string; sdpMid: string | null; sdpMLineIndex: number | null },
                );
              } else if (eventName === 'call.ended') {
                webrtcRef.current.handleCallEndedEvent(
                  payload as { callId: string; call?: CallSession; status: CallSession['status']; durationSec: number },
                );
              }
            } catch {
              // ignore malformed SSE chunk
            }
          }
        }
      } catch {
        // aborted on unmount/signout
      }
    };

    void loadInitial();
    void connectSse();

    return () => {
      cancelled = true;
      abortCtrl.abort();
    };
  }, [isOtpVerified, sessionToken, profile]);

  // Fetch messages when selecting a server-backed conversation
  useEffect(() => {
    if (!isOtpVerified || !sessionToken || !activeConversationId) return;
    if (activeConversationId.startsWith('self_') || activeConversationId.startsWith('preview_')) return;
    let cancelled = false;
    fetch(`/api/conversations/${encodeURIComponent(activeConversationId)}/messages`, {
      headers: { Authorization: `Bearer ${sessionToken}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { messages?: ChatMessage[] } | null) => {
        if (!cancelled && json?.messages) {
          setMessagesByConv((prev) => ({ ...prev, [activeConversationId]: json.messages || [] }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isOtpVerified, sessionToken, activeConversationId]);

  const handleVerifiedOtp = (token: string, user: UserProfile) => {
    try {
      localStorage.removeItem(PREVIEW_STORAGE_KEY);
    } catch {
      // ignore
    }
    setIsPreviewMode(false);
    setSessionToken(token);
    setProfile(user);
    setPreviewLang(user.language);
    setConversations([]);
    setMessagesByConv({});
    setCallHistory([]);
    setStatuses([]);
    setActiveConversationId(null);
  };

  const handleContinuePreview = (payload: OnboardingPayload) => {
    const previewProfile: UserProfile = {
      uid: 'preview_user_me',
      displayName: payload.displayName,
      phoneNumber: payload.phoneNumber,
      phoneE164: payload.phoneE164,
      countryCode: payload.countryCode,
      dialCode: payload.dialCode,
      region: payload.region,
      language: payload.language,
      about: payload.about,
      avatarUrl: payload.avatarUrl,
      accountMode: payload.accountMode,
      parentManaged: payload.guardianPhone
        ? {
            guardianName: 'Parent / Guardian',
            guardianPhoneE164: payload.guardianPhone,
            approvedContactsOnly: true,
            blockUnknownCalls: true,
            verifiedAgeUnder13: true,
          }
        : undefined,
      isOnline: true,
    };
    enterPreviewWithProfile(previewProfile);
  };

  const handleLookupByPhone = async (phoneE164: string): Promise<DirectoryContact | null> => {
    if (!isOtpVerified || !sessionToken) return null;
    const res = await fetch(`/api/lookup?phoneE164=${encodeURIComponent(phoneE164)}`, {
      headers: { Authorization: `Bearer ${sessionToken}` },
    });
    if (!res.ok) return null;
    const json = (await res.json()) as { found?: boolean; contact?: DirectoryContact };
    return json.found && json.contact ? json.contact : null;
  };

  const handleLookupByUsername = async (username: string): Promise<DirectoryContact | null> => {
    if (isOtpVerified && sessionToken) {
      const res = await fetch(`/api/lookup-username?username=${encodeURIComponent(username)}`, {
        headers: { Authorization: `Bearer ${sessionToken}` },
      });
      if (!res.ok) return null;
      const json = (await res.json()) as { found?: boolean; contact?: DirectoryContact };
      return json.found && json.contact ? json.contact : null;
    }
    const localHit = savedContacts.find((c) => c.username?.toLowerCase() === username.toLowerCase());
    if (!localHit) return null;
    return {
      uid: `saved_${localHit.id}`,
      displayName: localHit.name,
      username: localHit.username,
      maskedPhone: maskPhoneNumber(localHit.phoneE164),
      region: profile?.region || 'Global',
      language: 'en',
      about: 'Saved contact',
      avatarUrl: localHit.avatarUrl || '',
      isOnline: false,
      isDiscoverable: true,
    };
  };

  const handleOpenSelfChat = () => {
    if (!profile) return;
    const selfId = `self_${profile.uid}`;
    const existing = conversations.find((c) => c.id === selfId || c.kind === 'self');
    if (existing) {
      setActiveConversationId(existing.id);
      setActiveTab('chats');
      setMobileShowDetail(true);
      return;
    }
    const conv: ConversationItem = {
      id: selfId,
      kind: 'self',
      participantIds: [profile.uid],
      participantNames: { [profile.uid]: profile.displayName },
      participantAvatars: { [profile.uid]: profile.avatarUrl },
      participantPhones: { [profile.uid]: profile.phoneE164 },
      lastMessage: 'Saved notes & file transfer across linked devices',
      lastMessageSenderId: profile.uid,
      lastMessageType: 'system',
      lastMessageAtMs: Date.now(),
      isLocalDemo: true,
    };
    setConversations((prev) => [conv, ...prev]);
    setActiveConversationId(selfId);
    setActiveTab('chats');
    setMobileShowDetail(true);
  };

  const handleCreateGroup = async (payload: {
    groupName: string;
    groupDescription: string;
    members: Array<{ uid: string; name: string; phone: string; avatarUrl: string }>;
  }) => {
    if (!profile) return;
    if (isOtpVerified && sessionToken) {
      try {
        const res = await fetch('/api/conversations', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            kind: 'group',
            groupName: payload.groupName,
            groupDescription: payload.groupDescription,
            memberIds: payload.members.map((m) => m.uid),
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { conversation: ConversationItem };
          setConversations((prev) => [json.conversation, ...prev]);
          setActiveConversationId(json.conversation.id);
          setActiveTab('chats');
          setMobileShowDetail(true);
          return;
        }
      } catch {
        // fallback locally
      }
    }

    const groupId = `grp_local_${Date.now()}`;
    const names: Record<string, string> = { [profile.uid]: profile.displayName };
    const avatars: Record<string, string> = { [profile.uid]: profile.avatarUrl };
    const phones: Record<string, string> = { [profile.uid]: profile.phoneE164 };
    payload.members.forEach((m) => {
      names[m.uid] = m.name;
      avatars[m.uid] = m.avatarUrl;
      phones[m.uid] = m.phone;
    });
    const newGroup: ConversationItem = {
      id: groupId,
      kind: 'group',
      groupName: payload.groupName,
      groupDescription: payload.groupDescription,
      maxMembers: MAX_GROUP_MEMBERS,
      adminIds: [profile.uid],
      participantIds: [profile.uid, ...payload.members.map((m) => m.uid)],
      participantNames: names,
      participantAvatars: avatars,
      participantPhones: phones,
      lastMessage: `${profile.displayName} created "${payload.groupName}"`,
      lastMessageSenderId: profile.uid,
      lastMessageType: 'system',
      lastMessageAtMs: Date.now(),
      isLocalDemo: true,
    };
    setConversations((prev) => [newGroup, ...prev]);
    setMessagesByConv((prev) => ({
      ...prev,
      [groupId]: [
        {
          id: `sys_${Date.now()}`,
          conversationId: groupId,
          senderId: profile.uid,
          text: `Group created with ${newGroup.participantIds.length} members (capacity up to ${MAX_GROUP_MEMBERS.toLocaleString()} members, group calls up to ${MAX_GROUP_CALL_PARTICIPANTS}).`,
          type: 'system',
          status: 'read',
          createdAtMs: Date.now(),
        },
      ],
    }));
    setActiveConversationId(groupId);
    setActiveTab('chats');
    setMobileShowDetail(true);
  };

  const handleStartChatWith = async (contact: DirectoryContact) => {
    if (!profile) return;
    if (isOtpVerified && sessionToken && !contact.uid.startsWith('saved_')) {
      try {
        const res = await fetch('/api/conversations', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ peerUid: contact.uid }),
        });
        if (res.ok) {
          const json = (await res.json()) as { conversation: ConversationItem };
          setConversations((prev) =>
            [json.conversation, ...prev.filter((c) => c.id !== json.conversation.id)].sort(
              (a, b) => b.lastMessageAtMs - a.lastMessageAtMs,
            ),
          );
          setActiveConversationId(json.conversation.id);
          setActiveTab('chats');
          setMobileShowDetail(true);
        }
      } catch {
        // ignored
      }
      return;
    }

    const existing = conversations.find((c) => c.kind !== 'group' && c.participantIds.includes(contact.uid));
    if (existing) {
      setActiveConversationId(existing.id);
      setActiveTab('chats');
      setMobileShowDetail(true);
      return;
    }

    const newConv: ConversationItem = {
      id: `preview_${contact.uid}`,
      kind: 'direct',
      participantIds: [profile.uid, contact.uid],
      participantNames: { [profile.uid]: profile.displayName, [contact.uid]: contact.displayName },
      participantAvatars: { [profile.uid]: profile.avatarUrl, [contact.uid]: contact.avatarUrl },
      participantPhones: { [profile.uid]: maskPhoneNumber(profile.phoneE164), [contact.uid]: contact.maskedPhone },
      lastMessage: 'Start a conversation',
      lastMessageSenderId: profile.uid,
      lastMessageType: 'system',
      lastMessageAtMs: Date.now(),
      isLocalDemo: true,
    };
    setConversations((prev) => [newConv, ...prev]);
    setActiveConversationId(newConv.id);
    setActiveTab('chats');
    setMobileShowDetail(true);
  };

  const handleSendMessage = async (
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
  ) => {
    if (!profile || !activeConversationId) return;
    const convId = activeConversationId;
    const type = opts?.type || 'text';
    const isLocalConv =
      !isOtpVerified ||
      !sessionToken ||
      convId.startsWith('preview_') ||
      convId.startsWith('self_') ||
      convId.startsWith('grp_local_');

    if (!isLocalConv) {
      try {
        const res = await fetch(`/api/conversations/${encodeURIComponent(convId)}/messages`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            text: text.slice(0, 4000),
            type,
            fileName: opts?.fileName,
            fileSizeBytes: opts?.fileSizeBytes,
            durationSec: opts?.durationSec,
            replyToId: opts?.replyTo?.id,
            replyToText: opts?.replyTo?.text?.slice(0, 300),
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as { message: ChatMessage; conversation: ConversationItem };
          setMessagesByConv((prev) => {
            const list = prev[convId] || [];
            if (list.some((m) => m.id === json.message.id)) return prev;
            return { ...prev, [convId]: [...list, { ...json.message, mediaUrl: opts?.mediaUrl, downloaded: opts?.downloaded }] };
          });
          setConversations((prev) =>
            [json.conversation, ...prev.filter((c) => c.id !== json.conversation.id)].sort(
              (a, b) => b.lastMessageAtMs - a.lastMessageAtMs,
            ),
          );
        }
      } catch {
        // safe ignore
      }
      return;
    }

    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const newMsg: ChatMessage = {
      id: msgId,
      conversationId: convId,
      senderId: profile.uid,
      senderName: profile.displayName,
      text: text.slice(0, 4000),
      type,
      mediaUrl: opts?.mediaUrl,
      fileName: opts?.fileName,
      fileSizeBytes: opts?.fileSizeBytes,
      downloaded: opts?.downloaded,
      durationSec: opts?.durationSec,
      status: 'read',
      replyToId: opts?.replyTo?.id,
      replyToText: opts?.replyTo?.text?.slice(0, 300),
      createdAtMs: Date.now(),
    };
    setMessagesByConv((prev) => ({
      ...prev,
      [convId]: [...(prev[convId] || []), newMsg],
    }));
    setConversations((prev) =>
      prev
        .map((c) =>
          c.id === convId
            ? {
                ...c,
                lastMessage: newMsg.text,
                lastMessageSenderId: profile.uid,
                lastMessageType: type,
                lastMessageAtMs: Date.now(),
                unreadCount: 0,
              }
            : c,
        )
        .sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs),
    );
  };

  const handleReact = async (messageId: string, emoji: string) => {
    if (!activeConversationId) return;
    const convId = activeConversationId;
    if (isOtpVerified && sessionToken && !convId.startsWith('preview_') && !convId.startsWith('self_') && !convId.startsWith('grp_local_')) {
      await fetch(
        `/api/conversations/${encodeURIComponent(convId)}/messages/${encodeURIComponent(messageId)}`,
        {
          method: 'PATCH',
          headers: authHeaders(),
          body: JSON.stringify({ reaction: emoji }),
        },
      ).catch(() => {});
      return;
    }
    setMessagesByConv((prev) => ({
      ...prev,
      [convId]: (prev[convId] || []).map((m) => (m.id === messageId ? { ...m, reaction: emoji } : m)),
    }));
  };

  // AM CHATS Personal AI — Online streaming + Seamless On-Device Offline AI
  const handleSendAIPrompt = async (prompt: string) => {
    if (!profile || aiBusy) return;
    const userMsg: AIChatMessage = {
      id: `ai_u_${Date.now()}`,
      role: 'user',
      text: prompt,
      createdAtMs: Date.now(),
    };

    const appendOfflineReply = () => {
      const offlineText = generateOfflineAIReply({
        prompt,
        language: profile.language,
        region: profile.region,
        userName: profile.displayName,
      });
      const replyMsg: AIChatMessage = {
        id: `ai_off_${Date.now() + 1}`,
        role: 'assistant',
        text: offlineText,
        createdAtMs: Date.now(),
        isOfflineReply: true,
        isStreaming: false,
      };
      setAiMessages((prev) => {
        const updated = [...prev, userMsg, replyMsg];
        try {
          localStorage.setItem(AI_LOCAL_STORAGE_KEY, JSON.stringify(updated.slice(-40)));
        } catch {}
        return updated;
      });
    };

    // Offline immediately when no internet OR user toggled Offline AI
    if (!isOnline || forceOfflineAI) {
      appendOfflineReply();
      return;
    }

    const assistantId = `ai_a_${Date.now() + 1}`;
    const placeholderMsg: AIChatMessage = {
      id: assistantId,
      role: 'assistant',
      text: '',
      createdAtMs: Date.now(),
      isStreaming: true,
    };

    const historyPayload = aiMessages
      .filter((m) => !m.error && m.text.trim())
      .slice(-12)
      .map((m) => ({ role: m.role, text: m.text }));

    setAiMessages((prev) => [...prev, userMsg, placeholderMsg]);
    setAiBusy(true);

    let finalReply = '';
    try {
      const response = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: prompt,
          history: historyPayload,
          language: profile.language,
          region: profile.region,
          userName: profile.displayName,
          stream: true,
        }),
      });

      if (!response.ok || !response.body) {
        throw new Error('FALLBACK_OFFLINE');
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split(/\r?\n\r?\n/);
        buffer = lines.pop() || '';
        for (const block of lines) {
          const line = block.trim();
          if (!line.startsWith('data:')) continue;
          const payload = JSON.parse(line.slice(5).trim()) as {
            delta?: string;
            done?: boolean;
            error?: string;
          };
          if (payload.error) throw new Error('FALLBACK_OFFLINE');
          if (payload.delta) {
            finalReply += payload.delta;
            setAiMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: finalReply, isStreaming: true } : m,
              ),
            );
          }
        }
      }

      setAiMessages((prev) => {
        const updated = prev.map((m) =>
          m.id === assistantId
            ? { ...m, text: finalReply || 'No response generated.', isStreaming: false }
            : m,
        );
        try {
          localStorage.setItem(AI_LOCAL_STORAGE_KEY, JSON.stringify(updated.slice(-40)));
        } catch {}
        return updated;
      });
    } catch {
      // Seamless fallback to On-Device Offline AI whenever server/internet is unreachable
      const offlineText = generateOfflineAIReply({
        prompt,
        language: profile.language,
        region: profile.region,
        userName: profile.displayName,
      });
      setAiMessages((prev) => {
        const updated = prev.map((m) =>
          m.id === assistantId
            ? { ...m, text: offlineText, isStreaming: false, isOfflineReply: true }
            : m,
        );
        try {
          localStorage.setItem(AI_LOCAL_STORAGE_KEY, JSON.stringify(updated.slice(-40)));
        } catch {}
        return updated;
      });
    } finally {
      setAiBusy(false);
    }
  };

  const handleClearAI = () => {
    setAiMessages([]);
    try {
      localStorage.removeItem(AI_LOCAL_STORAGE_KEY);
    } catch {}
  };

  const handlePostStatus = async (caption: string, bgColor: string) => {
    if (!profile) return;
    if (isOtpVerified && sessionToken) {
      try {
        const res = await fetch('/api/statuses', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ caption: caption.slice(0, 300), bgColor }),
        });
        if (res.ok) {
          const json = (await res.json()) as { status: StatusStory };
          setStatuses((prev) => [json.status, ...prev.filter((s) => s.id !== json.status.id)]);
        }
      } catch {}
      return;
    }
    const story: StatusStory = {
      id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      ownerId: profile.uid,
      ownerName: profile.displayName,
      ownerAvatar: profile.avatarUrl,
      caption: caption.slice(0, 300),
      bgColor,
      createdAtMs: Date.now(),
    };
    setStatuses((prev) => [story, ...prev]);
  };

  const handleUpdateProfile = async (patch: {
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
  }) => {
    if (!profile) return;
    const next: UserProfile = { ...profile, ...patch };
    setProfile(next);
    setPreviewLang(next.language);
    if (isOtpVerified && sessionToken) {
      await fetch('/api/users/me', {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify(patch),
      }).catch(() => {});
    } else {
      try {
        localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(next));
      } catch {}
    }
  };

  const handleSignOut = () => {
    try {
      localStorage.removeItem(PREVIEW_STORAGE_KEY);
    } catch {}
    setSessionToken(null);
    setProfile(null);
    setIsPreviewMode(false);
    setConversations([]);
    setMessagesByConv({});
    setActiveConversationId(null);
    setMobileShowDetail(false);
    setActiveTab('chats');
    setLockedFolderUnlocked(false);
  };

  const handleTogglePin = (convId: string) => {
    setPinnedIds((prev) => {
      const next = prev.includes(convId) ? prev.filter((id) => id !== convId) : [convId, ...prev];
      try {
        localStorage.setItem(PINNED_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleToggleLock = (convId: string) => {
    if (!chatLockPinHash) {
      setLockNotice('Set a Chat Lock passcode in Settings > Two-Step Verification & Chat Lock first.');
      setTimeout(() => setLockNotice(null), 3500);
      return;
    }
    setLockedIds((prev) =>
      prev.includes(convId) ? prev.filter((id) => id !== convId) : [...prev, convId],
    );
  };

  const handleCycleDisappearTimer = (convId: string) => {
    setDisappearTimers((prev) => {
      const current = prev[convId] || 'off';
      const nextVal: DisappearTimer = current === 'off' ? '24h' : current === '24h' ? '7d' : 'off';
      const next = { ...prev, [convId]: nextVal };
      try {
        localStorage.setItem(TIMERS_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleTranslateMessage = async (text: string): Promise<string> => {
    if (!isOnline || forceOfflineAI) {
      return generateOfflineAIReply({ prompt: `Translate "${text}"`, language: langObj.code });
    }
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: `Translate the following message into ${langObj.name}. Return ONLY the translated text without quotes or commentary:\n${text}`,
          language: langObj.code,
          region: profile?.region || 'Global',
          userName: profile?.displayName || '',
          stream: false,
        }),
      });
      if (!res.ok) return '';
      const json = (await res.json()) as { reply?: string };
      return json.reply?.trim() || '';
    } catch {
      return '';
    }
  };

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations
      .filter((c) => {
        const isLocked = lockedIds.includes(c.id);
        if (chatFilter === 'locked') {
          if (!isLocked) return false;
        } else if (isLocked) {
          return false;
        }
        const peerId = c.participantIds.find((id) => id !== profile?.uid) || '';
        const peerOnline = directory.some((d) => d.uid === peerId && d.isOnline);
        if (chatFilter === 'unread' && !c.unreadCount) return false;
        if (chatFilter === 'online' && !peerOnline) return false;
        if (chatFilter === 'groups' && c.kind !== 'group') return false;
        if (chatFilter === 'pinned' && !pinnedIds.includes(c.id)) return false;
        if (!q) return true;
        const label = (c.kind === 'group' ? c.groupName || '' : c.kind === 'self' ? 'you saved notes' : c.participantNames[peerId] || '').toLowerCase();
        return label.includes(q) || c.lastMessage.toLowerCase().includes(q);
      })
      .sort((a, b) => {
        const aPin = pinnedIds.includes(a.id) ? 1 : 0;
        const bPin = pinnedIds.includes(b.id) ? 1 : 0;
        if (aPin !== bPin) return bPin - aPin;
        return b.lastMessageAtMs - a.lastMessageAtMs;
      });
  }, [conversations, searchQuery, chatFilter, profile?.uid, directory, pinnedIds, lockedIds]);

  const storageUsageBytes = useMemo(() => {
    const chats = JSON.stringify(messagesByConv).length;
    const ai = JSON.stringify(aiMessages).length;
    const contacts = JSON.stringify(savedContacts).length;
    return { chats, ai, contacts, total: chats + ai + contacts };
  }, [messagesByConv, aiMessages, savedContacts]);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) || null;
  const activeMessages = activeConversationId ? messagesByConv[activeConversationId] || [] : [];
  const activePeerId = activeConversation?.participantIds.find((id) => id !== profile?.uid) || '';

  const handleStartCallFromChat = (type: CallType) => {
    if (!activeConversation || !profile) return;
    if (activeConversation.kind === 'group') {
      void webrtc.startCall(
        { uid: activeConversation.id, displayName: activeConversation.groupName || 'Group Call', avatarUrl: activeConversation.groupAvatar || '' },
        type,
        false,
      );
      return;
    }
    const peerId = activeConversation.participantIds.find((id) => id !== profile.uid) || '';
    const peerName = activeConversation.participantNames[peerId] || 'Contact';
    const peerAvatar = activeConversation.participantAvatars[peerId] || '';
    void webrtc.startCall(
      { uid: peerId, displayName: peerName, avatarUrl: peerAvatar },
      type,
      isOtpVerified && !activeConversation.isLocalDemo,
    );
  };

  const handleStartCallFromDirectory = (
    contact: { uid: string; displayName: string; avatarUrl: string },
    type: CallType,
  ) => {
    void webrtc.startCall(
      contact,
      type,
      isOtpVerified && !contact.uid.startsWith('contact_') && !contact.uid.startsWith('saved_'),
    );
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#EDF2F1] dark:bg-[#070E12] gap-4">
        <img src={APP_EMBLEM} alt="AM CHATS" className="w-16 h-16 rounded-2xl object-cover shadow-md" referrerPolicy="no-referrer" />
        <span className="font-display text-lg font-semibold text-[#111B21] dark:text-[#F0F7F5]">AM CHATS</span>
      </div>
    );
  }

  if (!profile) {
    return (
      <AuthOnboarding
        initialLanguage={previewLang}
        onLanguageChange={setPreviewLang}
        onVerifiedOtp={handleVerifiedOtp}
        onContinuePreview={handleContinuePreview}
      />
    );
  }

  const lastAiMsg = aiMessages[aiMessages.length - 1];

  const selectConversation = (convId: string) => {
    if (lockedIds.includes(convId) && !lockedFolderUnlocked && chatLockPinHash) {
      setPendingUnlockConvId(convId);
      setLockPromptOpen(true);
      return;
    }
    setActiveConversationId(convId);
    setActiveTab('chats');
    setMobileShowDetail(true);
    setConversations((prev) => prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)));
  };

  const openAITab = () => {
    setActiveTab('ai');
    setMobileShowDetail(true);
  };

  const handleFilterClick = (id: typeof chatFilter) => {
    if (id === 'locked' && chatLockPinHash && !lockedFolderUnlocked) {
      setPendingUnlockConvId(null);
      setLockPromptOpen(true);
      return;
    }
    setChatFilter(id);
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col lg:flex-row overflow-hidden bg-white dark:bg-[#070E12]">
      {!isOnline && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-amber-600 text-white px-4 py-1.5 text-xs font-medium shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline mode — AM CHATS AI stays active on-device</span>
        </div>
      )}

      {lockNotice && (
        <div className="fixed top-12 left-1/2 -translate-x-1/2 z-50 rounded-full bg-[#111B21] text-white px-4 py-2 text-xs shadow-xl">
          {lockNotice}
        </div>
      )}

      {/* Desktop Left Navigation Rail */}
      <nav
        aria-label="Primary navigation"
        className="hidden lg:flex w-[68px] shrink-0 flex-col items-center justify-between py-4 bg-[#F0F2F5] dark:bg-[#0B151B] border-r border-black/[0.06] dark:border-white/[0.08]"
      >
        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            aria-label={strings.chats}
            title={strings.chats}
            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'chats'
                ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#008069] dark:text-[#6EE7B7]'
                : 'text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calls')}
            aria-label={strings.calls}
            title={strings.calls}
            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'calls'
                ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#008069] dark:text-[#6EE7B7]'
                : 'text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Phone className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('updates')}
            aria-label={strings.updates}
            title="Updates & Channels"
            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'updates'
                ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#008069] dark:text-[#6EE7B7]'
                : 'text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <CircleDashed className="w-5 h-5" />
          </button>

          <div className="w-6 h-px bg-[#D1D7DB] dark:bg-white/[0.1] my-1" aria-hidden="true" />

          <button
            type="button"
            onClick={openAITab}
            aria-label="AM CHATS AI"
            title="AM CHATS AI (Online & Offline)"
            className={`p-0.5 rounded-full transition-transform hover:scale-105 cursor-pointer ${
              activeTab === 'ai' ? 'ring-2 ring-[#00E5B0] ring-offset-2 ring-offset-[#F0F2F5] dark:ring-offset-[#0B151B]' : ''
            }`}
          >
            <Avatar name="AM CHATS" isAI size="xs" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setPrivacyOpen(true)}
            aria-label={strings.privacyPolicy}
            title={strings.privacyPolicy}
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <ShieldCheck className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setThemeId(isDark ? 'daylight-mint' : 'obsidian-emerald')}
            aria-label="Toggle light/dark theme"
            title="Switch theme"
            className="w-10 h-10 rounded-xl flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-label={strings.settings}
            title={strings.settings}
            className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#008069] dark:text-[#6EE7B7]'
                : 'text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            aria-label="Open profile settings"
            className="cursor-pointer mt-1"
          >
            <Avatar name={profile.displayName} src={profile.avatarUrl} size="xs" />
          </button>
        </div>
      </nav>

      {/* Chats Sidebar Column */}
      <aside
        className={`${
          mobileShowDetail && (activeTab === 'chats' || activeTab === 'ai')
            ? 'hidden lg:flex'
            : activeTab === 'updates' || activeTab === 'calls' || activeTab === 'settings'
              ? 'hidden lg:flex'
              : 'flex'
        } w-full lg:w-[368px] shrink-0 flex-col bg-white dark:bg-[#091217] border-r border-black/[0.06] dark:border-white/[0.08] min-h-0 flex-1 lg:flex-none`}
      >
        <header className="h-[62px] shrink-0 px-4 pt-safe flex items-center justify-between gap-3">
          <h1 className="font-display text-xl font-bold tracking-tight am-accent-text whitespace-nowrap">
            AM CHATS
          </h1>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setThemeId(isDark ? 'daylight-mint' : 'obsidian-emerald')}
              aria-label="Toggle theme"
              className="lg:hidden min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-[#F0F2F5] dark:hover:bg-[#122028] cursor-pointer"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setNewChatOpen(true)}
              aria-label={strings.newChat}
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-[#F0F2F5] dark:hover:bg-[#122028] cursor-pointer"
            >
              <SquarePen className="w-5 h-5" />
            </button>
          </div>
        </header>

        <div className="px-3 pb-2 space-y-2 shrink-0">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 h-[38px]">
            <Search className="w-4 h-4 text-[#667781] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={strings.searchPlaceholder}
              aria-label="Search chats"
              className="flex-1 bg-transparent text-sm text-[#111B21] dark:text-[#F0F7F5] placeholder:text-[#8696A0] outline-none"
            />
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            {([
              { id: 'all', label: strings.all },
              { id: 'unread', label: strings.unread },
              { id: 'groups', label: 'Groups' },
              { id: 'online', label: strings.online },
              { id: 'pinned', label: 'Pinned' },
              ...(lockedIds.length > 0 ? [{ id: 'locked', label: `Locked (${lockedIds.length})` }] : []),
            ] as Array<{ id: typeof chatFilter; label: string }>).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleFilterClick(tab.id)}
                className={`px-3 py-1 rounded-full text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1 ${
                  chatFilter === tab.id
                    ? 'bg-[#D3F9E4] text-[#005C4B] dark:bg-[#00E5B0]/18 dark:text-[#00E5B0]'
                    : 'bg-[#F0F2F5] text-[#54656F] dark:bg-[#122028] dark:text-[#869EA6] hover:text-[#111B21] dark:hover:text-white'
                }`}
              >
                {tab.id === 'locked' && <Lock className="w-3 h-3" />}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-2 pb-24 lg:pb-4 divide-y divide-[#F0F2F5] dark:divide-white/[0.05]">
          <button
            type="button"
            onClick={openAITab}
            className={`w-full px-2.5 py-3 flex items-center gap-3 text-left rounded-xl transition-colors cursor-pointer ${
              activeTab === 'ai'
                ? 'bg-[#F0F2F5] dark:bg-[#13232D]'
                : 'hover:bg-[#F5F6F6] dark:hover:bg-[#0E1A21]/80'
            }`}
          >
            <Avatar name="AM CHATS" isAI size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[15px] text-[#111B21] dark:text-[#F0F7F5] truncate">
                  AM CHATS
                </span>
                <span className="text-[11px] font-medium am-accent-text shrink-0">
                  {!isOnline || forceOfflineAI ? 'Offline AI' : 'AI'}
                </span>
              </div>
              <p className="text-[13px] text-[#667781] dark:text-[#869EA6] truncate">
                {lastAiMsg?.text ? lastAiMsg.text.replace(/\*\*/g, '') : 'Online & Offline AI · Ask anything'}
              </p>
            </div>
          </button>

          {filteredConversations.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm text-[#667781] dark:text-[#869EA6]">
                {chatFilter === 'locked'
                  ? 'No locked chats.'
                  : searchQuery.trim()
                    ? 'No matching conversations.'
                    : 'No chats yet. Create a group, save contacts, or message by phone number.'}
              </p>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                className="mt-3 rounded-xl bg-[#008069] px-4 py-2 text-xs font-medium text-white hover:bg-[#017561] cursor-pointer"
              >
                {strings.newChat}
              </button>
            </div>
          ) : (
            filteredConversations.map((conv) => {
              const isGroup = conv.kind === 'group';
              const isSelf = conv.kind === 'self';
              const isLocked = lockedIds.includes(conv.id);
              const peerId = conv.participantIds.find((id) => id !== profile.uid) || '';
              const title = isSelf
                ? 'You (Saved Notes)'
                : isGroup
                  ? conv.groupName || 'Group'
                  : conv.participantNames[peerId] || 'Contact';
              const avatar = isGroup ? conv.groupAvatar || '' : conv.participantAvatars[peerId] || '';
              const peerOnline = !isGroup && !isSelf && directory.some((d) => d.uid === peerId && d.isOnline);
              const isSelected = activeTab === 'chats' && activeConversationId === conv.id;
              const mine = conv.lastMessageSenderId === profile.uid;

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className={`w-full px-2.5 py-3 flex items-center gap-3 text-left rounded-xl transition-colors cursor-pointer ${
                    isSelected
                      ? 'lg:bg-[#F0F2F5] lg:dark:bg-[#13232D] hover:bg-[#F5F6F6] dark:hover:bg-[#0E1A21]/80'
                      : 'hover:bg-[#F5F6F6] dark:hover:bg-[#0E1A21]/80'
                  }`}
                >
                  <Avatar name={title} src={avatar} size="md" isGroup={isGroup} isOnline={peerOnline} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[15px] text-[#111B21] dark:text-[#F0F7F5] truncate flex items-center gap-1">
                        {isSelf && <Bookmark className="w-3.5 h-3.5 am-accent-text shrink-0" />}
                        {isGroup && <Users className="w-3.5 h-3.5 am-accent-text shrink-0" />}
                        <span className="truncate">{title}</span>
                      </span>
                      <span
                        className={`text-[11px] tabular-nums shrink-0 flex items-center gap-1 ${
                          conv.unreadCount ? 'am-accent-text font-semibold' : 'text-[#667781] dark:text-[#869EA6]'
                        }`}
                      >
                        {pinnedIds.includes(conv.id) && <Pin className="w-3 h-3 opacity-70" />}
                        {formatListTimestamp(conv.lastMessageAtMs)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <div className="flex items-center gap-1 min-w-0 text-[13px] text-[#667781] dark:text-[#869EA6]">
                        {mine && !isLocked && <CheckCheck className="w-3.5 h-3.5 shrink-0 text-[#38BDF8]" />}
                        <span className="truncate">
                          {isLocked && !lockedFolderUnlocked ? 'Locked chat · preview hidden' : conv.lastMessage || 'New conversation'}
                        </span>
                      </div>
                      {conv.unreadCount ? (
                        <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#00A884] text-white text-[11px] font-semibold flex items-center justify-center shrink-0 tabular-nums">
                          {conv.unreadCount}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        className={`${
          !mobileShowDetail && activeTab === 'chats' ? 'hidden lg:flex' : 'flex'
        } flex-1 min-w-0 min-h-0 flex-col bg-[#EDF2F1] dark:bg-[#070E12] ${
          mobileShowDetail && (activeTab === 'chats' || activeTab === 'ai')
            ? 'pb-0'
            : 'pb-[84px] lg:pb-0'
        }`}
      >
        {activeTab === 'ai' ? (
          <AIChatPanel
            messages={aiMessages}
            languageName={langObj.name}
            regionName={profile.region}
            placeholder={strings.askAiPlaceholder}
            subtitle={strings.aiSubtitle}
            isDark={isDark}
            wallpaperStyle={buildWallpaperCss(getEffectiveWallpaperConfig(chatWallpapers, 'ai'))}
            isOnline={isOnline}
            forceOfflineAI={forceOfflineAI}
            onToggleForceOfflineAI={() => setForceOfflineAI((v) => !v)}
            isBusy={aiBusy}
            prefillPrompt={aiPrefillPrompt}
            onPrefillConsumed={() => setAiPrefillPrompt(undefined)}
            onBack={() => {
              setActiveTab('chats');
              setMobileShowDetail(false);
            }}
            onSend={(p) => void handleSendAIPrompt(p)}
            onClear={handleClearAI}
          />
        ) : activeTab === 'updates' ? (
          <UpdatesView
            currentUser={profile}
            statuses={statuses}
            channels={channels}
            onPostStatus={(caption, color) => void handlePostStatus(caption, color)}
            onToggleFollowChannel={(id) =>
              setChannels((prev) =>
                prev.map((ch) =>
                  ch.id === id
                    ? {
                        ...ch,
                        isFollowing: !ch.isFollowing,
                        followersCount: ch.followersCount + (ch.isFollowing ? -1 : 1),
                      }
                    : ch,
                ),
              )
            }
            onCreateChannel={(name, description, accentColor) =>
              setChannels((prev) => [
                {
                  id: `ch_${Date.now()}`,
                  name,
                  description,
                  ownerName: profile.displayName,
                  accentColor,
                  followersCount: 1,
                  isFollowing: true,
                  posts: [],
                },
                ...prev,
              ])
            }
            onPostToChannel={(chId, text) =>
              setChannels((prev) =>
                prev.map((ch) =>
                  ch.id === chId
                    ? { ...ch, posts: [{ id: `cp_${Date.now()}`, text, createdAtMs: Date.now() }, ...ch.posts] }
                    : ch,
                ),
              )
            }
          />
        ) : activeTab === 'calls' ? (
          <CallsView
            currentUserId={profile.uid}
            defaultCountryCode={profile.countryCode}
            calls={callHistory}
            onDialNumber={webrtc.startCallByPhone}
            onCallBack={(peer, type) => handleStartCallFromDirectory(peer, type)}
          />
        ) : activeTab === 'settings' ? (
          <SettingsView
            profile={profile}
            themeId={themeId}
            isOtpVerified={isOtpVerified}
            linkedDevicesCount={linkedDevices.filter((d) => !d.isPrimary).length}
            hasTwoStepPin={Boolean(twoStepPinHash)}
            hasChatLockPin={Boolean(chatLockPinHash)}
            storageSettings={storageSettings}
            storageUsageBytes={storageUsageBytes}
            blockedIds={blockedIds}
            reports={reports}
            wallpaperTargets={[
              { id: 'default', label: 'All chats (Default)', kind: 'default' },
              { id: 'ai', label: 'AM CHATS AI', kind: 'ai' },
              ...conversations.map((c): WallpaperChatTarget => {
                const peerId = c.participantIds.find((id) => id !== profile.uid) || '';
                const label =
                  c.kind === 'self'
                    ? 'You (Saved Notes)'
                    : c.kind === 'group'
                      ? c.groupName || 'Group Chat'
                      : c.participantNames[peerId] || 'Contact';
                return { id: c.id, label, kind: c.kind || 'direct' };
              }),
            ]}
            chatWallpapers={chatWallpapers}
            onChangeChatWallpaper={(targetId, config) =>
              setChatWallpapers((prev) => {
                const next = { ...prev };
                if (!config || config.presetId === 'default') delete next[targetId];
                else next[targetId] = config;
                return next;
              })
            }
            onSelectTheme={setThemeId}
            onOpenPrivacy={() => setPrivacyOpen(true)}
            onOpenLinkedDevices={() => setLinkedDevicesOpen(true)}
            onSetTwoStepPin={(h) => {
              setTwoStepPinHash(h);
              try {
                if (h) localStorage.setItem(TWO_STEP_HASH_KEY, h);
                else localStorage.removeItem(TWO_STEP_HASH_KEY);
              } catch {}
            }}
            onSetChatLockPin={(h) => {
              setChatLockPinHash(h);
              setLockedFolderUnlocked(false);
              try {
                if (h) localStorage.setItem(CHAT_LOCK_HASH_KEY, h);
                else localStorage.removeItem(CHAT_LOCK_HASH_KEY);
              } catch {}
            }}
            onUpdateStorageSettings={(patch) => setStorageSettings((p) => ({ ...p, ...patch }))}
            onClearCachedMedia={() => {
              setMessagesByConv((prev) => {
                const next: Record<string, ChatMessage[]> = {};
                for (const [k, list] of Object.entries(prev)) {
                  next[k] = list.map((m) => (m.mediaUrl ? { ...m, downloaded: false } : m));
                }
                return next;
              });
            }}
            onClearAiHistory={handleClearAI}
            onUnblockAll={() => setBlockedIds([])}
            onUpdateProfile={handleUpdateProfile}
            onSignOut={handleSignOut}
          />
        ) : activeConversation ? (
          <ChatThread
            conversation={activeConversation}
            messages={activeMessages}
            currentUserId={profile.uid}
            isDark={isDark}
            wallpaperStyle={buildWallpaperCss(
              getEffectiveWallpaperConfig(chatWallpapers, activeConversation.id),
            )}
            isPeerOnline={directory.some((d) => d.uid === activePeerId && d.isOnline)}
            isPinned={pinnedIds.includes(activeConversation.id)}
            isLocked={lockedIds.includes(activeConversation.id)}
            isBlocked={Boolean(activePeerId && blockedIds.includes(activePeerId))}
            disappearTimer={disappearTimers[activeConversation.id] || 'off'}
            languageName={langObj.name}
            placeholder={strings.typeMessage}
            onBack={() => setMobileShowDetail(false)}
            onTogglePin={() => handleTogglePin(activeConversation.id)}
            onToggleLock={() => handleToggleLock(activeConversation.id)}
            onToggleBlock={() => {
              if (!activePeerId) return;
              setBlockedIds((prev) =>
                prev.includes(activePeerId) ? prev.filter((id) => id !== activePeerId) : [...prev, activePeerId],
              );
            }}
            onReportTarget={(reason) => {
              setReports((prev) => [
                {
                  id: `rep_${Date.now()}`,
                  targetId: activePeerId || activeConversation.id,
                  targetName: activeConversation.groupName || activeConversation.participantNames[activePeerId] || 'Contact',
                  reason,
                  silent: true,
                  createdAtMs: Date.now(),
                },
                ...prev,
              ]);
            }}
            onCycleDisappearTimer={() => handleCycleDisappearTimer(activeConversation.id)}
            onSendMessage={(txt, opts) => void handleSendMessage(txt, opts)}
            onReact={(id, emoji) => void handleReact(id, emoji)}
            onStartCall={handleStartCallFromChat}
            onAskAIWithDraft={(ctx) => {
              setAiPrefillPrompt(ctx);
              openAITab();
            }}
            onTranslateMessage={handleTranslateMessage}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center bg-[#EDF2F1] dark:bg-[#0B151B] border-b-[4px] am-accent-ring">
            <img src={APP_EMBLEM} alt="AM CHATS" className="w-20 h-20 rounded-3xl object-cover shadow-md" referrerPolicy="no-referrer" />
            <h2 className="mt-6 font-display text-2xl font-semibold text-[#111B21] dark:text-[#F0F7F5]">
              AM CHATS
            </h2>
            <p className="mt-2 max-w-sm text-sm text-[#54656F] dark:text-[#869EA6]">
              {strings.startChatHint}. Groups up to 1,024 members, direct & group calls, Linked Devices, and Online/Offline AI.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('calls')}
                className="rounded-xl bg-[#008069] hover:bg-[#017561] text-white px-5 py-2.5 text-sm font-medium cursor-pointer"
              >
                Open Phone Dialer
              </button>
              <button
                type="button"
                onClick={openAITab}
                className="rounded-xl bg-white dark:bg-[#13232D] border border-black/[0.08] dark:border-white/[0.1] text-[#111B21] dark:text-[#F0F7F5] px-5 py-2.5 text-sm font-medium cursor-pointer"
              >
                AM CHATS AI
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Floating Glass Android & iOS Bottom Dock */}
      {!(mobileShowDetail && (activeTab === 'chats' || activeTab === 'ai')) && (
        <div className="lg:hidden fixed bottom-0 left-0 right-0 z-40 px-3 pb-[calc(0.75rem+env(safe-area-inset-bottom,0px))] pointer-events-none">
          <nav
            aria-label="Mobile tabs"
            className="pointer-events-auto glass-panel h-[64px] rounded-3xl bg-white/90 dark:bg-[#0D1A21]/90 border border-black/[0.08] dark:border-white/[0.12] shadow-2xl grid grid-cols-5 items-center px-1"
          >
            <button
              type="button"
              onClick={() => setActiveTab('updates')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer ${
                activeTab === 'updates' ? 'am-accent-text' : 'text-[#667781] dark:text-[#869EA6]'
              }`}
            >
              <CircleDashed className="w-5 h-5" />
              <span className="text-[10px] font-medium">{strings.updates}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('calls')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer ${
                activeTab === 'calls' ? 'am-accent-text' : 'text-[#667781] dark:text-[#869EA6]'
              }`}
            >
              <Phone className="w-5 h-5" />
              <span className="text-[10px] font-medium">{strings.calls}</span>
            </button>

            <button
              type="button"
              onClick={openAITab}
              aria-label="Open AM CHATS AI"
              className="min-h-[44px] flex flex-col items-center justify-center cursor-pointer"
            >
              <Avatar name="AM CHATS" isAI size="sm" />
            </button>

            <button
              type="button"
              onClick={() => {
                setActiveTab('chats');
                setMobileShowDetail(false);
              }}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer ${
                activeTab === 'chats' ? 'am-accent-text' : 'text-[#667781] dark:text-[#869EA6]'
              }`}
            >
              <MessageSquare className="w-5 h-5" />
              <span className="text-[10px] font-medium">{strings.chats}</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors cursor-pointer ${
                activeTab === 'settings' ? 'am-accent-text' : 'text-[#667781] dark:text-[#869EA6]'
              }`}
            >
              <Settings className="w-5 h-5" />
              <span className="text-[10px] font-medium">{strings.settings}</span>
            </button>
          </nav>
        </div>
      )}

      <NewChatModal
        open={newChatOpen}
        defaultCountryCode={profile.countryCode}
        directory={directory}
        savedContacts={savedContacts}
        onClose={() => setNewChatOpen(false)}
        onLookupByPhone={handleLookupByPhone}
        onLookupByUsername={handleLookupByUsername}
        onStartChatWith={(c) => void handleStartChatWith(c)}
        onOpenSelfChat={handleOpenSelfChat}
        onCallContact={(c, type) => handleStartCallFromDirectory(c, type)}
        onAddSavedContact={(c) =>
          setSavedContacts((prev) => [{ ...c, id: `sc_${Date.now()}`, createdAtMs: Date.now() }, ...prev])
        }
        onDeleteSavedContact={(id) => setSavedContacts((prev) => prev.filter((c) => c.id !== id))}
        onCreateGroup={(p) => void handleCreateGroup(p)}
      />

      <LinkedDevicesModal
        open={linkedDevicesOpen}
        phoneE164={profile.phoneE164}
        devices={linkedDevices}
        onClose={() => setLinkedDevicesOpen(false)}
        onAddDevice={(dev) => setLinkedDevices((prev) => [...prev, dev])}
        onRemoveDevice={(id) => setLinkedDevices((prev) => prev.filter((d) => d.id !== id))}
      />

      {chatLockPinHash && (
        <ChatLockModal
          open={lockPromptOpen}
          title="Unlock Locked Chats"
          subtitle="Enter your Chat Lock passcode to reveal hidden chats"
          storedHash={chatLockPinHash}
          onClose={() => setLockPromptOpen(false)}
          onUnlocked={() => {
            setLockedFolderUnlocked(true);
            if (pendingUnlockConvId) {
              setActiveConversationId(pendingUnlockConvId);
              setActiveTab('chats');
              setMobileShowDetail(true);
              setPendingUnlockConvId(null);
            } else {
              setChatFilter('locked');
            }
          }}
        />
      )}

      <PrivacyPolicyModal open={privacyOpen} onClose={() => setPrivacyOpen(false)} />

      <CallOverlay
        activeCall={webrtc.activeCall}
        incomingCall={webrtc.incomingCall}
        currentUserId={profile.uid}
        localStream={webrtc.localStream}
        remoteStream={webrtc.remoteStream}
        isMuted={webrtc.isMuted}
        isVideoEnabled={webrtc.isVideoEnabled}
        isSpeakerOn={webrtc.isSpeakerOn}
        isOnHold={webrtc.isOnHold}
        durationSec={webrtc.durationSec}
        mediaNotice={webrtc.mediaNotice}
        isMinimized={webrtc.isMinimized}
        onMinimize={webrtc.setIsMinimized}
        onAnswer={() => void webrtc.answerIncomingCall()}
        onDecline={() => void webrtc.declineIncomingCall()}
        onEnd={() => void webrtc.endCall()}
        onToggleMute={webrtc.toggleMute}
        onToggleVideo={() => void webrtc.toggleVideo()}
        onFlipCamera={() => void webrtc.flipCamera()}
        onToggleHold={webrtc.toggleHold}
        onToggleSpeaker={webrtc.toggleSpeaker}
        onKeypadDigit={webrtc.pressKeypadDigit}
      />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AMChatsApp />
    </ErrorBoundary>
  );
}
