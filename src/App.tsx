/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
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
} from 'lucide-react';
import { auth, db, googleProvider, handleFirestoreError, OperationType } from './lib/firebase';
import { APP_EMBLEM, AVATAR_PRESETS, createPreviewSeed } from './lib/assets';
import {
  formatConversationId,
  formatListTimestamp,
  getLanguageByCode,
  hashPhoneE164,
  maskPhoneNumber,
} from './lib/phone';
import { t } from './lib/i18n';
import { useOnlineStatus } from './hooks/usePWAInstall';
import { useWebRTC } from './hooks/useWebRTC';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Avatar } from './components/Avatar';
import { AuthOnboarding, type OnboardingPayload } from './components/AuthOnboarding';
import { ChatThread } from './components/ChatThread';
import { AIChatPanel } from './components/AIChatPanel';
import { CallOverlay } from './components/CallOverlay';
import { NewChatModal } from './components/NewChatModal';
import { UpdatesView, CallsView } from './components/UpdatesAndCalls';
import { SettingsView } from './components/SettingsView';
import type {
  AIChatMessage,
  AppTab,
  CallSession,
  CallType,
  ChatMessage,
  ConversationItem,
  DirectoryContact,
  StatusStory,
  UserProfile,
} from './types/chat';

const PREVIEW_STORAGE_KEY = 'am_chats_preview_profile_v1';
const THEME_STORAGE_KEY = 'am_chats_theme_v1';
const AI_LOCAL_STORAGE_KEY = 'am_chats_ai_local_v1';

function buildAutostartProfile(): UserProfile {
  return {
    uid: 'preview_user_me',
    displayName: 'Mayank Sharma',
    phoneNumber: '98765 43210',
    phoneE164: '+919876543210',
    countryCode: 'IN',
    dialCode: '+91',
    region: 'India',
    language: 'en',
    about: 'Available on AM CHATS',
    avatarUrl: AVATAR_PRESETS[1].url,
    isOnline: true,
  };
}

function AMChatsApp() {
  const isOnline = useOnlineStatus();

  const [isDark, setIsDark] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'dark') return true;
      if (saved === 'light') return false;
    } catch {
      // ignore
    }
    return false;
  });

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  // Auth & Profile state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isPreviewMode, setIsPreviewMode] = useState(false);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [previewLang, setPreviewLang] = useState('en');

  // Navigation & UI state
  const [activeTab, setActiveTab] = useState<AppTab>('chats');
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [chatFilter, setChatFilter] = useState<'all' | 'unread'>('all');
  const [newChatOpen, setNewChatOpen] = useState(false);
  const [aiPrefillPrompt, setAiPrefillPrompt] = useState<string | undefined>(undefined);

  // Data collections
  const [conversations, setConversations] = useState<ConversationItem[]>([]);
  const [messagesByConv, setMessagesByConv] = useState<Record<string, ChatMessage[]>>({});
  const [directory, setDirectory] = useState<DirectoryContact[]>([]);
  const [statuses, setStatuses] = useState<StatusStory[]>([]);
  const [callHistory, setCallHistory] = useState<CallSession[]>([]);
  const [aiMessages, setAiMessages] = useState<AIChatMessage[]>([]);
  const [aiBusy, setAiBusy] = useState(false);

  const isFirebaseAuthenticated = Boolean(firebaseUser && profile && !isPreviewMode);

  // Apply RTL when Arabic is chosen
  const currentLang = profile?.language || previewLang;
  const langObj = getLanguageByCode(currentLang);
  const strings = t(currentLang);

  useEffect(() => {
    document.documentElement.dir = langObj.dir;
    document.documentElement.lang = langObj.code;
  }, [langObj.dir, langObj.code]);

  // Seed preview workspace
  const enterPreviewWithProfile = useCallback((p: UserProfile) => {
    setProfile(p);
    setPreviewLang(p.language);
    setIsPreviewMode(true);
    const seed = createPreviewSeed(p.uid, p.displayName, p.avatarUrl, p.phoneE164);
    setConversations(seed.conversations);
    setMessagesByConv(seed.messagesByConv);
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
    setActiveConversationId(seed.conversations[0]?.id || null);
  }, []);

  // Auth listener & ?autostart=1 support
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const autostart = params.get('autostart') === '1';

    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (user) {
        setIsPreviewMode(false);
        try {
          const snap = await getDoc(doc(db, 'users', user.uid));
          if (snap.exists()) {
            const d = snap.data();
            const loaded: UserProfile = {
              uid: user.uid,
              displayName: String(d.displayName || user.displayName || 'AM CHATS User'),
              email: String(d.email || user.email || ''),
              phoneNumber: String(d.phoneNumber || ''),
              phoneE164: String(d.phoneE164 || ''),
              countryCode: String(d.countryCode || 'IN'),
              dialCode: String(d.dialCode || '+91'),
              region: String(d.region || 'India'),
              language: String(d.language || 'en'),
              about: String(d.about || 'Hey there! I am using AM CHATS.'),
              avatarUrl: String(d.avatarUrl || user.photoURL || AVATAR_PRESETS[0].url),
              isOnline: true,
            };
            setProfile(loaded);
            setPreviewLang(loaded.language);
          } else {
            setProfile(null);
          }
        } catch (err) {
          console.warn('Could not read profile yet:', err);
          setProfile(null);
        }
      } else if (autostart) {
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
      setAuthReady(true);
    });

    return () => unsub();
  }, [enterPreviewWithProfile]);

  // Live Firestore subscriptions when signed in
  useEffect(() => {
    if (!authReady || !isFirebaseAuthenticated || !profile) return;
    const uid = profile.uid;

    const convQuery = query(
      collection(db, 'conversations'),
      where('participantIds', 'array-contains', uid),
      limit(50),
    );
    const unsubConvs = onSnapshot(
      convQuery,
      (snap) => {
        const items: ConversationItem[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              participantIds: (data.participantIds as string[]) || [],
              participantNames: (data.participantNames as Record<string, string>) || {},
              participantAvatars: (data.participantAvatars as Record<string, string>) || {},
              participantPhones: (data.participantPhones as Record<string, string>) || {},
              lastMessage: String(data.lastMessage || ''),
              lastMessageSenderId: String(data.lastMessageSenderId || ''),
              lastMessageType: (data.lastMessageType as ConversationItem['lastMessageType']) || 'text',
              lastMessageAtMs:
                (data.lastMessageAt as { toMillis?: () => number } | undefined)?.toMillis?.() ||
                Date.now(),
            };
          })
          .sort((a, b) => b.lastMessageAtMs - a.lastMessageAtMs);
        setConversations(items);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'conversations'),
    );

    const dirQuery = query(
      collection(db, 'directory'),
      where('isDiscoverable', '==', true),
      limit(50),
    );
    const unsubDir = onSnapshot(
      dirQuery,
      (snap) => {
        const list: DirectoryContact[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              uid: d.id,
              displayName: String(data.displayName || 'Contact'),
              maskedPhone: String(data.maskedPhone || ''),
              region: String(data.region || ''),
              language: String(data.language || 'en'),
              about: String(data.about || ''),
              avatarUrl: String(data.avatarUrl || ''),
              isOnline: Boolean(data.isOnline),
              isDiscoverable: Boolean(data.isDiscoverable),
            };
          })
          .filter((p) => p.uid !== uid);
        setDirectory(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'directory'),
    );

    const statusQuery = query(
      collection(db, 'statuses'),
      where('isPublic', '==', true),
      limit(30),
    );
    const unsubStatuses = onSnapshot(
      statusQuery,
      (snap) => {
        const list: StatusStory[] = snap.docs
          .map((d) => {
            const data = d.data();
            return {
              id: d.id,
              ownerId: String(data.ownerId || ''),
              ownerName: String(data.ownerName || 'Contact'),
              ownerAvatar: String(data.ownerAvatar || ''),
              caption: String(data.caption || ''),
              bgColor: String(data.bgColor || '#005C4B'),
              createdAtMs:
                (data.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() ||
                Date.now(),
            };
          })
          .sort((a, b) => b.createdAtMs - a.createdAtMs);
        setStatuses(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'statuses'),
    );

    const aiQuery = query(
      collection(db, 'aiMessages', uid, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(80),
    );
    const unsubAi = onSnapshot(
      aiQuery,
      (snap) => {
        const list: AIChatMessage[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            role: data.role === 'user' ? 'user' : 'assistant',
            text: String(data.text || ''),
            createdAtMs:
              (data.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() || Date.now(),
          };
        });
        setAiMessages(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `aiMessages/${uid}/messages`),
    );

    return () => {
      unsubConvs();
      unsubDir();
      unsubStatuses();
      unsubAi();
    };
  }, [authReady, isFirebaseAuthenticated, profile]);

  // Active conversation messages listener in Firestore
  useEffect(() => {
    if (!authReady || !isFirebaseAuthenticated || !activeConversationId) return;
    const convId = activeConversationId;
    const msgQuery = query(
      collection(db, 'conversations', convId, 'messages'),
      orderBy('createdAt', 'asc'),
      limit(100),
    );
    const unsub = onSnapshot(
      msgQuery,
      (snap) => {
        const msgs: ChatMessage[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            conversationId: convId,
            senderId: String(data.senderId || ''),
            text: String(data.text || ''),
            type: (data.type as ChatMessage['type']) || 'text',
            mediaUrl: data.mediaUrl ? String(data.mediaUrl) : undefined,
            durationSec: typeof data.durationSec === 'number' ? data.durationSec : undefined,
            status: (data.status as ChatMessage['status']) || 'sent',
            replyToId: data.replyToId ? String(data.replyToId) : undefined,
            replyToText: data.replyToText ? String(data.replyToText) : undefined,
            reaction: data.reaction ? String(data.reaction) : undefined,
            createdAtMs:
              (data.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() || Date.now(),
          };
        });
        setMessagesByConv((prev) => ({ ...prev, [convId]: msgs }));
      },
      (err) => handleFirestoreError(err, OperationType.LIST, `conversations/${convId}/messages`),
    );
    return () => unsub();
  }, [authReady, isFirebaseAuthenticated, activeConversationId]);

  const handleCallLogged = useCallback((session: CallSession) => {
    setCallHistory((prev) => [session, ...prev.filter((c) => c.id !== session.id)].slice(0, 50));
  }, []);

  const webrtc = useWebRTC({
    currentUser: profile,
    isFirebaseAuthenticated,
    onCallLogged: handleCallLogged,
  });

  // Save/update profile via Google Auth
  const handleCompleteWithGoogle = async (payload: OnboardingPayload) => {
    setOnboardingBusy(true);
    setOnboardingError(null);
    try {
      let activeUser = firebaseUser;
      if (!activeUser) {
        const cred = await signInWithPopup(auth, googleProvider);
        activeUser = cred.user;
        setFirebaseUser(activeUser);
      }
      const uid = activeUser.uid;
      const phoneHash = await hashPhoneE164(payload.phoneE164);
      const maskedPhone = maskPhoneNumber(payload.phoneE164);

      const profileDoc = {
        uid,
        displayName: payload.displayName,
        email: activeUser.email || '',
        phoneNumber: payload.phoneNumber,
        phoneE164: payload.phoneE164,
        countryCode: payload.countryCode,
        dialCode: payload.dialCode,
        region: payload.region,
        language: payload.language,
        about: payload.about,
        avatarUrl: payload.avatarUrl || activeUser.photoURL || AVATAR_PRESETS[0].url,
        isOnline: true,
        lastSeen: serverTimestamp(),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      const existingUser = await getDoc(doc(db, 'users', uid));
      if (existingUser.exists()) {
        await updateDoc(doc(db, 'users', uid), {
          displayName: payload.displayName,
          phoneNumber: payload.phoneNumber,
          phoneE164: payload.phoneE164,
          countryCode: payload.countryCode,
          dialCode: payload.dialCode,
          region: payload.region,
          language: payload.language,
          about: payload.about,
          avatarUrl: profileDoc.avatarUrl,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'users', uid), profileDoc);
      }

      const dirRef = doc(db, 'directory', uid);
      const existingDir = await getDoc(dirRef);
      if (existingDir.exists()) {
        await updateDoc(dirRef, {
          displayName: payload.displayName,
          maskedPhone,
          region: payload.region,
          language: payload.language,
          about: payload.about,
          avatarUrl: profileDoc.avatarUrl,
          isDiscoverable: true,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(dirRef, {
          uid,
          displayName: payload.displayName,
          maskedPhone,
          region: payload.region,
          language: payload.language,
          about: payload.about,
          avatarUrl: profileDoc.avatarUrl,
          isOnline: true,
          isDiscoverable: true,
          lastSeen: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      await setDoc(doc(db, 'phoneLookup', phoneHash), {
        uid,
        displayName: payload.displayName,
        maskedPhone,
        region: payload.region,
        about: payload.about,
        avatarUrl: profileDoc.avatarUrl,
        updatedAt: serverTimestamp(),
      });

      const savedProfile: UserProfile = {
        uid,
        displayName: payload.displayName,
        email: activeUser.email || '',
        phoneNumber: payload.phoneNumber,
        phoneE164: payload.phoneE164,
        countryCode: payload.countryCode,
        dialCode: payload.dialCode,
        region: payload.region,
        language: payload.language,
        about: payload.about,
        avatarUrl: profileDoc.avatarUrl,
        isOnline: true,
      };
      setIsPreviewMode(false);
      localStorage.removeItem(PREVIEW_STORAGE_KEY);
      setProfile(savedProfile);
      setPreviewLang(savedProfile.language);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (/popup-closed-by-user/i.test(msg)) {
        setOnboardingError('Sign-in window closed. Try again or explore in local preview.');
      } else {
        setOnboardingError(msg);
      }
    } finally {
      setOnboardingBusy(false);
    }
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
      isOnline: true,
    };
    enterPreviewWithProfile(previewProfile);
  };

  const handleLookupByHash = async (phoneHash: string): Promise<DirectoryContact | null> => {
    if (!isFirebaseAuthenticated) {
      return null;
    }
    try {
      const snap = await getDoc(doc(db, 'phoneLookup', phoneHash));
      if (!snap.exists()) return null;
      const d = snap.data();
      return {
        uid: String(d.uid || ''),
        displayName: String(d.displayName || 'Contact'),
        maskedPhone: String(d.maskedPhone || ''),
        region: String(d.region || ''),
        language: 'en',
        about: String(d.about || ''),
        avatarUrl: String(d.avatarUrl || ''),
        isOnline: false,
        isDiscoverable: true,
      };
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `phoneLookup/${phoneHash}`);
    }
  };

  const handleStartChatWith = async (contact: DirectoryContact) => {
    if (!profile) return;
    const convId = isFirebaseAuthenticated
      ? formatConversationId(profile.uid, contact.uid)
      : `preview_${contact.uid}`;

    const existing = conversations.find(
      (c) => c.id === convId || c.participantIds.includes(contact.uid),
    );
    if (existing) {
      setActiveConversationId(existing.id);
      setActiveTab('chats');
      setMobileShowDetail(true);
      return;
    }

    const newConv: ConversationItem = {
      id: convId,
      participantIds: [profile.uid, contact.uid],
      participantNames: { [profile.uid]: profile.displayName, [contact.uid]: contact.displayName },
      participantAvatars: { [profile.uid]: profile.avatarUrl, [contact.uid]: contact.avatarUrl },
      participantPhones: { [profile.uid]: maskPhoneNumber(profile.phoneE164), [contact.uid]: contact.maskedPhone },
      lastMessage: 'Start a conversation',
      lastMessageSenderId: profile.uid,
      lastMessageType: 'system',
      lastMessageAtMs: Date.now(),
      isLocalDemo: !isFirebaseAuthenticated,
    };

    if (isFirebaseAuthenticated) {
      try {
        await setDoc(doc(db, 'conversations', convId), {
          id: convId,
          participantIds: [profile.uid, contact.uid].sort(),
          participantNames: newConv.participantNames,
          participantAvatars: newConv.participantAvatars,
          participantPhones: newConv.participantPhones,
          lastMessage: '',
          lastMessageSenderId: profile.uid,
          lastMessageType: 'system',
          lastMessageAt: serverTimestamp(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `conversations/${convId}`);
      }
    } else {
      setConversations((prev) => [newConv, ...prev]);
    }
    setActiveConversationId(convId);
    setActiveTab('chats');
    setMobileShowDetail(true);
  };

  const handleSendMessage = async (
    text: string,
    opts?: { type?: ChatMessage['type']; durationSec?: number; mediaUrl?: string; replyTo?: ChatMessage },
  ) => {
    if (!profile || !activeConversationId) return;
    const convId = activeConversationId;
    const msgId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const type = opts?.type || 'text';
    const newMsg: ChatMessage = {
      id: msgId,
      conversationId: convId,
      senderId: profile.uid,
      text: text.slice(0, 4000),
      type,
      mediaUrl: opts?.mediaUrl,
      durationSec: opts?.durationSec,
      status: isFirebaseAuthenticated ? 'sent' : 'read',
      replyToId: opts?.replyTo?.id,
      replyToText: opts?.replyTo?.text?.slice(0, 300),
      createdAtMs: Date.now(),
    };

    if (isFirebaseAuthenticated) {
      try {
        const msgPayload: Record<string, unknown> = {
          id: msgId,
          conversationId: convId,
          senderId: profile.uid,
          text: newMsg.text,
          type,
          status: 'sent',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        if (opts?.durationSec !== undefined) msgPayload.durationSec = opts.durationSec;
        if (opts?.replyTo) {
          msgPayload.replyToId = opts.replyTo.id;
          msgPayload.replyToText = opts.replyTo.text.slice(0, 300);
        }
        await setDoc(doc(db, 'conversations', convId, 'messages', msgId), msgPayload);
        await updateDoc(doc(db, 'conversations', convId), {
          lastMessage: newMsg.text.slice(0, 500),
          lastMessageSenderId: profile.uid,
          lastMessageType: type,
          lastMessageAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `conversations/${convId}/messages/${msgId}`);
      }
      return;
    }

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
    if (isFirebaseAuthenticated) {
      try {
        await updateDoc(doc(db, 'conversations', convId, 'messages', messageId), {
          reaction: emoji,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `conversations/${convId}/messages/${messageId}`);
      }
      return;
    }
    setMessagesByConv((prev) => ({
      ...prev,
      [convId]: (prev[convId] || []).map((m) => (m.id === messageId ? { ...m, reaction: emoji } : m)),
    }));
  };

  // AM CHATS Personal AI streaming call
  const handleSendAIPrompt = async (prompt: string) => {
    if (!profile || aiBusy) return;
    const userMsg: AIChatMessage = {
      id: `ai_u_${Date.now()}`,
      role: 'user',
      text: prompt,
      createdAtMs: Date.now(),
    };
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

    if (isFirebaseAuthenticated) {
      void setDoc(doc(db, 'aiMessages', profile.uid, 'messages', userMsg.id), {
        id: userMsg.id,
        ownerId: profile.uid,
        role: 'user',
        text: prompt.slice(0, 12000),
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }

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
        const errJson = (await response.json().catch(() => ({}))) as { error?: string };
        throw new Error(errJson.error || 'AM CHATS AI could not respond right now.');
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
          if (payload.error) throw new Error(payload.error);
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
        if (!isFirebaseAuthenticated) {
          try {
            localStorage.setItem(AI_LOCAL_STORAGE_KEY, JSON.stringify(updated.slice(-40)));
          } catch {
            // ignore
          }
        }
        return updated;
      });

      if (isFirebaseAuthenticated && finalReply.trim()) {
        void setDoc(doc(db, 'aiMessages', profile.uid, 'messages', assistantId), {
          id: assistantId,
          ownerId: profile.uid,
          role: 'assistant',
          text: finalReply.slice(0, 12000),
          createdAt: serverTimestamp(),
        }).catch(() => {});
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to reach AM CHATS AI.';
      setAiMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId ? { ...m, text: message, isStreaming: false, error: true } : m,
        ),
      );
    } finally {
      setAiBusy(false);
    }
  };

  const handleClearAI = async () => {
    setAiMessages([]);
    if (!profile) return;
    if (isFirebaseAuthenticated) {
      try {
        const snap = await getDocs(query(collection(db, 'aiMessages', profile.uid, 'messages'), limit(80)));
        await Promise.all(snap.docs.map((d) => deleteDoc(d.ref)));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `aiMessages/${profile.uid}/messages`);
      }
    } else {
      try {
        localStorage.removeItem(AI_LOCAL_STORAGE_KEY);
      } catch {
        // ignore
      }
    }
  };

  const handlePostStatus = async (caption: string, bgColor: string) => {
    if (!profile) return;
    const statusId = `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const story: StatusStory = {
      id: statusId,
      ownerId: profile.uid,
      ownerName: profile.displayName,
      ownerAvatar: profile.avatarUrl,
      caption: caption.slice(0, 300),
      bgColor,
      createdAtMs: Date.now(),
    };
    if (isFirebaseAuthenticated) {
      try {
        await setDoc(doc(db, 'statuses', statusId), {
          id: statusId,
          ownerId: profile.uid,
          ownerName: profile.displayName.slice(0, 80),
          ownerAvatar: profile.avatarUrl.slice(0, 512),
          caption: story.caption,
          bgColor,
          isPublic: true,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `statuses/${statusId}`);
      }
    } else {
      setStatuses((prev) => [story, ...prev]);
    }
  };

  const handleUpdateProfile = async (patch: {
    displayName: string;
    about: string;
    language: string;
    countryCode: string;
    region: string;
    dialCode: string;
    avatarUrl: string;
  }) => {
    if (!profile) return;
    const next: UserProfile = { ...profile, ...patch };
    setProfile(next);
    setPreviewLang(next.language);
    if (isFirebaseAuthenticated) {
      try {
        await updateDoc(doc(db, 'users', profile.uid), {
          displayName: patch.displayName,
          about: patch.about,
          language: patch.language,
          countryCode: patch.countryCode,
          region: patch.region,
          dialCode: patch.dialCode,
          avatarUrl: patch.avatarUrl,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(doc(db, 'directory', profile.uid), {
          displayName: patch.displayName,
          about: patch.about,
          language: patch.language,
          region: patch.region,
          avatarUrl: patch.avatarUrl,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${profile.uid}`);
      }
    } else {
      try {
        localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
    }
  };

  const handleSignOut = async () => {
    try {
      if (firebaseUser) await signOut(auth);
    } catch {
      // ignore
    }
    try {
      localStorage.removeItem(PREVIEW_STORAGE_KEY);
    } catch {
      // ignore
    }
    setProfile(null);
    setIsPreviewMode(false);
    setConversations([]);
    setMessagesByConv({});
    setActiveConversationId(null);
    setMobileShowDetail(false);
    setActiveTab('chats');
  };

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return conversations.filter((c) => {
      if (chatFilter === 'unread' && !c.unreadCount) return false;
      if (!q) return true;
      const peerId = c.participantIds.find((id) => id !== profile?.uid) || '';
      const peerName = (c.participantNames[peerId] || '').toLowerCase();
      return peerName.includes(q) || c.lastMessage.toLowerCase().includes(q);
    });
  }, [conversations, searchQuery, chatFilter, profile?.uid]);

  const activeConversation = conversations.find((c) => c.id === activeConversationId) || null;
  const activeMessages = activeConversationId ? messagesByConv[activeConversationId] || [] : [];

  const handleStartCallFromChat = (type: CallType) => {
    if (!activeConversation || !profile) return;
    const peerId = activeConversation.participantIds.find((id) => id !== profile.uid) || '';
    const peerName = activeConversation.participantNames[peerId] || 'Contact';
    const peerAvatar = activeConversation.participantAvatars[peerId] || '';
    void webrtc.startCall(
      { uid: peerId, displayName: peerName, avatarUrl: peerAvatar },
      type,
      isFirebaseAuthenticated && !activeConversation.isLocalDemo,
    );
  };

  const handleStartCallFromDirectory = (contact: { uid: string; displayName: string; avatarUrl: string }, type: CallType) => {
    void webrtc.startCall(contact, type, isFirebaseAuthenticated && !contact.uid.startsWith('contact_'));
  };

  // Loading state
  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F0F2F5] dark:bg-[#0B141A] gap-4">
        <img
          src={APP_EMBLEM}
          alt="AM CHATS"
          className="w-16 h-16 rounded-2xl object-cover shadow-md"
          referrerPolicy="no-referrer"
        />
        <span className="font-display text-lg font-semibold text-[#111B21] dark:text-[#E9EDEF]">
          AM CHATS
        </span>
      </div>
    );
  }

  // Onboarding / Login Gate
  if (!profile) {
    return (
      <AuthOnboarding
        initialLanguage={previewLang}
        initialName={firebaseUser?.displayName || ''}
        initialAvatar={firebaseUser?.photoURL || AVATAR_PRESETS[0].url}
        isGoogleAuthenticated={Boolean(firebaseUser)}
        googleEmail={firebaseUser?.email}
        busy={onboardingBusy}
        error={onboardingError}
        onLanguageChange={setPreviewLang}
        onCompleteWithGoogle={handleCompleteWithGoogle}
        onContinuePreview={handleContinuePreview}
      />
    );
  }

  const lastAiMsg = aiMessages[aiMessages.length - 1];

  const selectConversation = (convId: string) => {
    setActiveConversationId(convId);
    setActiveTab('chats');
    setMobileShowDetail(true);
    setConversations((prev) =>
      prev.map((c) => (c.id === convId ? { ...c, unreadCount: 0 } : c)),
    );
  };

  const openAITab = () => {
    setActiveTab('ai');
    setMobileShowDetail(true);
  };

  return (
    <div className="h-[100dvh] w-full flex flex-col lg:flex-row overflow-hidden bg-white dark:bg-[#111B21]">
      {/* Offline Indicator */}
      {!isOnline && (
        <div className="fixed top-3 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-amber-600 text-white px-4 py-1.5 text-xs font-medium shadow-lg">
          <WifiOff className="w-3.5 h-3.5" />
          <span>Offline mode — showing cached chats</span>
        </div>
      )}

      {/* Desktop Left Navigation Rail */}
      <nav
        aria-label="Primary navigation"
        className="hidden lg:flex w-[64px] shrink-0 flex-col items-center justify-between py-4 bg-[#F0F2F5] dark:bg-[#202C33] border-r border-[#E9EDEF] dark:border-[#2A3942]"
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
            title={strings.updates}
            className={`w-11 h-11 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
              activeTab === 'updates'
                ? 'bg-[#D9FDD3] dark:bg-[#005C4B] text-[#008069] dark:text-[#6EE7B7]'
                : 'text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10'
            }`}
          >
            <CircleDashed className="w-5 h-5" />
          </button>

          <div className="w-6 h-px bg-[#D1D7DB] dark:bg-[#2A3942] my-1" aria-hidden="true" />

          <button
            type="button"
            onClick={openAITab}
            aria-label="AM CHATS AI"
            title="AM CHATS AI"
            className={`p-0.5 rounded-full transition-transform hover:scale-105 cursor-pointer ${
              activeTab === 'ai' ? 'ring-2 ring-[#00A884] ring-offset-2 ring-offset-[#F0F2F5] dark:ring-offset-[#202C33]' : ''
            }`}
          >
            <Avatar name="AM CHATS" isAI size="xs" />
          </button>
        </div>

        <div className="flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={() => setIsDark((d) => !d)}
            aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
            title={isDark ? 'Light mode' : 'Dark mode'}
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

      {/* Chats Sidebar Column (always visible on desktop when Chats/AI active, or on mobile list view) */}
      <aside
        className={`${
          mobileShowDetail && (activeTab === 'chats' || activeTab === 'ai')
            ? 'hidden lg:flex'
            : activeTab === 'updates' || activeTab === 'calls' || activeTab === 'settings'
              ? 'hidden lg:flex'
              : 'flex'
        } w-full lg:w-[360px] shrink-0 flex-col bg-white dark:bg-[#111B21] border-r border-[#E9EDEF] dark:border-[#202C33] min-h-0 flex-1 lg:flex-none`}
      >
        {/* Top Header */}
        <header className="h-[60px] shrink-0 px-4 pt-safe flex items-center justify-between gap-3">
          <h1 className="font-display text-xl font-bold tracking-tight text-[#008069] dark:text-[#E9EDEF] whitespace-nowrap">
            AM CHATS
          </h1>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setIsDark((d) => !d)}
              aria-label="Toggle theme"
              className="lg:hidden min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-[#F0F2F5] dark:hover:bg-[#202C33] cursor-pointer"
            >
              {isDark ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
            </button>
            <button
              type="button"
              onClick={() => setNewChatOpen(true)}
              aria-label={strings.newChat}
              className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#54656F] dark:text-[#AEBAC1] hover:bg-[#F0F2F5] dark:hover:bg-[#202C33] cursor-pointer"
            >
              <SquarePen className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* Search & Filters */}
        <div className="px-3 pb-2 space-y-2 shrink-0">
          <div className="flex items-center gap-2.5 rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] px-3.5 h-[38px]">
            <Search className="w-4 h-4 text-[#667781] shrink-0" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={strings.searchPlaceholder}
              aria-label="Search chats"
              className="flex-1 text-sm bg-transparent text-[#111B21] dark:text-[#E9EDEF] placeholder:text-[#8696A0] outline-none min-w-0"
            />
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setChatFilter('all')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                chatFilter === 'all'
                  ? 'bg-[#D9FDD3] text-[#005C4B] dark:bg-[#005C4B] dark:text-[#E9EDEF]'
                  : 'bg-[#F0F2F5] text-[#54656F] dark:bg-[#202C33] dark:text-[#8696A0]'
              }`}
            >
              {strings.all}
            </button>
            <button
              type="button"
              onClick={() => setChatFilter('unread')}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors cursor-pointer ${
                chatFilter === 'unread'
                  ? 'bg-[#D9FDD3] text-[#005C4B] dark:bg-[#005C4B] dark:text-[#E9EDEF]'
                  : 'bg-[#F0F2F5] text-[#54656F] dark:bg-[#202C33] dark:text-[#8696A0]'
              }`}
            >
              {strings.unread}
            </button>
          </div>
        </div>

        {/* Scrollable Chat List */}
        <div className="flex-1 overflow-y-auto px-2 pb-20 lg:pb-4 divide-y divide-[#F0F2F5] dark:divide-[#202C33]/70">
          {/* Pinned AM CHATS AI Row */}
          <button
            type="button"
            onClick={openAITab}
            className={`w-full px-2.5 py-3 flex items-center gap-3 text-left rounded-xl transition-colors cursor-pointer ${
              activeTab === 'ai'
                ? 'bg-[#F0F2F5] dark:bg-[#2A3942]'
                : 'hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]/60'
            }`}
          >
            <Avatar name="AM CHATS" isAI size="md" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-[15px] text-[#111B21] dark:text-[#E9EDEF] truncate">
                  AM CHATS
                </span>
                <span className="text-[11px] font-medium text-[#008069] dark:text-[#00A884] shrink-0">
                  AI
                </span>
              </div>
              <p className="text-[13px] text-[#667781] dark:text-[#8696A0] truncate">
                {lastAiMsg?.text || `${strings.aiSubtitle} · Ask anything`}
              </p>
            </div>
          </button>

          {/* Direct Conversations */}
          {filteredConversations.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm text-[#667781] dark:text-[#8696A0]">
                {searchQuery.trim()
                  ? 'No matching conversations.'
                  : 'No chats yet. Start a conversation using a phone number.'}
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
              const peerId = conv.participantIds.find((id) => id !== profile.uid) || '';
              const peerName = conv.participantNames[peerId] || 'Contact';
              const peerAvatar = conv.participantAvatars[peerId] || '';
              const peerOnline = directory.some((d) => d.uid === peerId && d.isOnline);
              const isSelected = activeTab === 'chats' && activeConversationId === conv.id;
              const mine = conv.lastMessageSenderId === profile.uid;

              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => selectConversation(conv.id)}
                  className={`w-full px-2.5 py-3 flex items-center gap-3 text-left rounded-xl transition-colors cursor-pointer ${
                    isSelected
                      ? 'lg:bg-[#F0F2F5] lg:dark:bg-[#2A3942] hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]/60'
                      : 'hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]/60'
                  }`}
                >
                  <Avatar name={peerName} src={peerAvatar} size="md" isOnline={peerOnline} />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-[15px] text-[#111B21] dark:text-[#E9EDEF] truncate">
                        {peerName}
                      </span>
                      <span
                        className={`text-[11px] tabular-nums shrink-0 ${
                          conv.unreadCount ? 'text-[#008069] dark:text-[#00A884] font-semibold' : 'text-[#667781] dark:text-[#8696A0]'
                        }`}
                      >
                        {formatListTimestamp(conv.lastMessageAtMs)}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 mt-0.5">
                      <div className="flex items-center gap-1 min-w-0 text-[13px] text-[#667781] dark:text-[#8696A0]">
                        {mine && <CheckCheck className="w-3.5 h-3.5 shrink-0 text-[#53BDEB]" />}
                        <span className="truncate">{conv.lastMessage || 'New conversation'}</span>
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
        } flex-1 min-w-0 min-h-0 flex-col bg-[#F0F2F5] dark:bg-[#0B141A] pb-[64px] lg:pb-0`}
      >
        {activeTab === 'ai' ? (
          <AIChatPanel
            messages={aiMessages}
            languageName={langObj.name}
            regionName={profile.region}
            placeholder={strings.askAiPlaceholder}
            subtitle={strings.aiSubtitle}
            isDark={isDark}
            isBusy={aiBusy}
            prefillPrompt={aiPrefillPrompt}
            onPrefillConsumed={() => setAiPrefillPrompt(undefined)}
            onBack={() => {
              setActiveTab('chats');
              setMobileShowDetail(false);
            }}
            onSend={(p) => void handleSendAIPrompt(p)}
            onClear={() => void handleClearAI()}
          />
        ) : activeTab === 'updates' ? (
          <UpdatesView
            currentUser={profile}
            statuses={statuses}
            onPostStatus={(caption, color) => void handlePostStatus(caption, color)}
          />
        ) : activeTab === 'calls' ? (
          <CallsView
            currentUserId={profile.uid}
            calls={callHistory}
            onCallBack={(peer, type) => handleStartCallFromDirectory(peer, type)}
          />
        ) : activeTab === 'settings' ? (
          <SettingsView
            profile={profile}
            isDark={isDark}
            isFirebaseAuthenticated={isFirebaseAuthenticated}
            onToggleTheme={() => setIsDark((d) => !d)}
            onUpdateProfile={handleUpdateProfile}
            onSignOut={() => void handleSignOut()}
          />
        ) : activeConversation ? (
          <ChatThread
            conversation={activeConversation}
            messages={activeMessages}
            currentUserId={profile.uid}
            isDark={isDark}
            isPeerOnline={directory.some(
              (d) =>
                d.uid === activeConversation.participantIds.find((id) => id !== profile.uid) &&
                d.isOnline,
            )}
            placeholder={strings.typeMessage}
            onBack={() => setMobileShowDetail(false)}
            onSendMessage={(txt, opts) => void handleSendMessage(txt, opts)}
            onReact={(id, emoji) => void handleReact(id, emoji)}
            onStartCall={handleStartCallFromChat}
            onAskAIWithDraft={(ctx) => {
              setAiPrefillPrompt(ctx);
              openAITab();
            }}
          />
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center p-10 text-center bg-[#F0F2F5] dark:bg-[#222E35] border-b-[6px] border-[#00A884]">
            <img
              src={APP_EMBLEM}
              alt="AM CHATS"
              className="w-20 h-20 rounded-3xl object-cover shadow-md"
              referrerPolicy="no-referrer"
            />
            <h2 className="mt-6 font-display text-2xl font-semibold text-[#111B21] dark:text-[#E9EDEF]">
              AM CHATS
            </h2>
            <p className="mt-2 max-w-sm text-sm text-[#54656F] dark:text-[#8696A0]">
              {strings.startChatHint}. Voice and video calls use peer-to-peer WebRTC directly in your browser.
            </p>
            <div className="mt-6 flex items-center gap-3">
              <button
                type="button"
                onClick={openAITab}
                className="rounded-xl bg-[#008069] hover:bg-[#017561] text-white px-5 py-2.5 text-sm font-medium cursor-pointer"
              >
                Open AM CHATS AI
              </button>
              <button
                type="button"
                onClick={() => setNewChatOpen(true)}
                className="rounded-xl bg-white dark:bg-[#2A3942] border border-[#E9EDEF] dark:border-[#3B4A54] text-[#111B21] dark:text-[#E9EDEF] px-5 py-2.5 text-sm font-medium cursor-pointer"
              >
                {strings.newChat}
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Mobile iOS-Style Bottom Tab Bar */}
      {!(mobileShowDetail && (activeTab === 'chats' || activeTab === 'ai')) && (
        <nav
          aria-label="Mobile tabs"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 h-[64px] pb-safe bg-white/95 dark:bg-[#111B21]/95 backdrop-blur-md border-t border-[#E9EDEF] dark:border-[#202C33] grid grid-cols-5 items-center"
        >
          <button
            type="button"
            onClick={() => setActiveTab('updates')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeTab === 'updates' ? 'text-[#008069] dark:text-[#00A884]' : 'text-[#667781]'
            }`}
          >
            <CircleDashed className="w-5 h-5" />
            <span className="text-[10px] font-medium">{strings.updates}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('calls')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeTab === 'calls' ? 'text-[#008069] dark:text-[#00A884]' : 'text-[#667781]'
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
            <Avatar name="AM CHATS" isAI size="xs" />
          </button>

          <button
            type="button"
            onClick={() => {
              setActiveTab('chats');
              setMobileShowDetail(false);
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeTab === 'chats' ? 'text-[#008069] dark:text-[#00A884]' : 'text-[#667781]'
            }`}
          >
            <MessageSquare className="w-5 h-5" />
            <span className="text-[10px] font-medium">{strings.chats}</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 cursor-pointer ${
              activeTab === 'settings' ? 'text-[#008069] dark:text-[#00A884]' : 'text-[#667781]'
            }`}
          >
            <Settings className="w-5 h-5" />
            <span className="text-[10px] font-medium">{strings.settings}</span>
          </button>
        </nav>
      )}

      {/* New Chat & Phone Lookup Modal */}
      <NewChatModal
        open={newChatOpen}
        defaultCountryCode={profile.countryCode}
        directory={directory}
        onClose={() => setNewChatOpen(false)}
        onLookupByHash={handleLookupByHash}
        onStartChatWith={(c) => void handleStartChatWith(c)}
        onCallContact={(c, type) => handleStartCallFromDirectory(c, type)}
      />

      {/* Fullscreen / Minimized Real WebRTC Call Overlay */}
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
