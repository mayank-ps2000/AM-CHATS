export type AppTab = 'chats' | 'updates' | 'calls' | 'ai' | 'settings';

export type MessageType = 'text' | 'image' | 'video' | 'document' | 'audio' | 'call_log' | 'system';
export type MessageStatus = 'sent' | 'delivered' | 'read';
export type CallType = 'audio' | 'video';
export type CallStatus = 'ringing' | 'active' | 'declined' | 'missed' | 'ended';
export type AccountMode = 'personal' | 'business' | 'parent_managed';
export type ThemeId =
  | 'obsidian-emerald'
  | 'daylight-mint'
  | 'cyber-sapphire'
  | 'aurora-violet'
  | 'solar-amber';

export type LinkedDeviceKind =
  | 'web'
  | 'desktop_win'
  | 'desktop_mac'
  | 'tablet'
  | 'companion_phone'
  | 'watch'
  | 'xr_glasses'
  | 'car_display';

export interface LinkedDevice {
  id: string;
  name: string;
  kind: LinkedDeviceKind;
  platform: string;
  linkedAtMs: number;
  lastActiveAtMs: number;
  isPrimary?: boolean;
  syncStatus: 'independent' | 'syncing';
}

export interface BusinessProfile {
  businessName: string;
  category: string;
  hours: string;
  greetingMessage: string;
  awayMessage: string;
  quickReplies: string[];
}

export interface ParentManagedConfig {
  guardianName: string;
  guardianPhoneE164: string;
  approvedContactsOnly: boolean;
  blockUnknownCalls: boolean;
  verifiedAgeUnder13: boolean;
}

export interface StorageSettings {
  autoDownloadPhotosWifi: boolean;
  autoDownloadVideosWifi: boolean;
  autoDownloadDocsWifi: boolean;
  autoDownloadPhotosMobile: boolean;
  autoDownloadVideosMobile: boolean;
  autoDownloadDocsMobile: boolean;
  encryptedBackupsEnabled: boolean;
  lastBackupAtMs: number | null;
}

export interface SavedContact {
  id: string;
  name: string;
  phoneE164: string;
  username?: string;
  avatarUrl?: string;
  notes?: string;
  createdAtMs: number;
}

export interface BroadcastChannel {
  id: string;
  name: string;
  description: string;
  ownerName: string;
  avatarUrl?: string;
  accentColor: string;
  followersCount: number;
  isFollowing: boolean;
  isVerified?: boolean;
  posts: Array<{
    id: string;
    text: string;
    createdAtMs: number;
  }>;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  username?: string;
  email?: string;
  phoneNumber: string;
  phoneE164: string;
  countryCode: string;
  dialCode: string;
  region: string;
  language: string;
  about: string;
  avatarUrl: string;
  isOnline: boolean;
  accountMode?: AccountMode;
  businessProfile?: BusinessProfile;
  parentManaged?: ParentManagedConfig;
  lastSeen?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface DirectoryContact {
  uid: string;
  displayName: string;
  username?: string;
  maskedPhone: string;
  region: string;
  language: string;
  about: string;
  avatarUrl: string;
  isOnline: boolean;
  isDiscoverable: boolean;
  accountMode?: AccountMode;
  lastSeen?: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  senderName?: string;
  text: string;
  type: MessageType;
  mediaUrl?: string;
  fileName?: string;
  fileSizeBytes?: number;
  downloaded?: boolean;
  durationSec?: number;
  status: MessageStatus;
  replyToId?: string;
  replyToText?: string;
  reaction?: string;
  isSpamWarning?: boolean;
  createdAtMs: number;
}

export interface ConversationItem {
  id: string;
  kind?: 'direct' | 'group' | 'self';
  groupName?: string;
  groupDescription?: string;
  groupAvatar?: string;
  maxMembers?: number;
  adminIds?: string[];
  participantIds: string[];
  participantNames: Record<string, string>;
  participantAvatars: Record<string, string>;
  participantPhones: Record<string, string>;
  lastMessage: string;
  lastMessageSenderId: string;
  lastMessageType: MessageType;
  lastMessageAtMs: number;
  unreadCount?: number;
  isLocked?: boolean;
  isLocalDemo?: boolean;
}

export interface CallSession {
  id: string;
  callerId: string;
  calleeId: string;
  participantIds: string[];
  callerName: string;
  callerAvatar: string;
  calleeName: string;
  calleeAvatar: string;
  type: CallType;
  status: CallStatus;
  isGroupCall?: boolean;
  maxParticipants?: number;
  offer?: { type: RTCSdpType; sdp: string };
  answer?: { type: RTCSdpType; sdp: string };
  durationSec: number;
  createdAtMs: number;
  isLocalSimulation?: boolean;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  createdAtMs: number;
  isStreaming?: boolean;
  isOfflineReply?: boolean;
  error?: boolean;
}

export interface StatusStory {
  id: string;
  ownerId: string;
  ownerName: string;
  ownerAvatar: string;
  caption: string;
  bgColor: string;
  createdAtMs: number;
}

export interface SafetyReport {
  id: string;
  targetId: string;
  targetName: string;
  reason: string;
  silent: boolean;
  createdAtMs: number;
}
