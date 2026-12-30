export type AppTab = 'chats' | 'updates' | 'calls' | 'ai' | 'settings';

export type MessageType = 'text' | 'image' | 'audio' | 'call_log' | 'system';
export type MessageStatus = 'sent' | 'delivered' | 'read';
export type CallType = 'audio' | 'video';
export type CallStatus = 'ringing' | 'active' | 'declined' | 'missed' | 'ended';

export interface UserProfile {
  uid: string;
  displayName: string;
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
  lastSeen?: string | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export interface DirectoryContact {
  uid: string;
  displayName: string;
  maskedPhone: string;
  region: string;
  language: string;
  about: string;
  avatarUrl: string;
  isOnline: boolean;
  isDiscoverable: boolean;
  lastSeen?: string | null;
}

export interface ChatMessage {
  id: string;
  conversationId: string;
  senderId: string;
  text: string;
  type: MessageType;
  mediaUrl?: string;
  durationSec?: number;
  status: MessageStatus;
  replyToId?: string;
  replyToText?: string;
  reaction?: string;
  createdAtMs: number;
}

export interface ConversationItem {
  id: string;
  participantIds: string[];
  participantNames: Record<string, string>;
  participantAvatars: Record<string, string>;
  participantPhones: Record<string, string>;
  lastMessage: string;
  lastMessageSenderId: string;
  lastMessageType: MessageType;
  lastMessageAtMs: number;
  unreadCount?: number;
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
