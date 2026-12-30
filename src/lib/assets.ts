import type { ChatMessage, ConversationItem, StatusStory, CallSession } from '../types/chat';

export const APP_EMBLEM = '/src/assets/images/am_chats_emblem_1798650908548.jpg';

export const AVATAR_PRESETS = [
  { id: 'priya', label: 'Portrait 1', url: '/src/assets/images/avatar_priya_1798650908689.jpg' },
  { id: 'arjun', label: 'Portrait 2', url: '/src/assets/images/avatar_arjun_1798650909063.jpg' },
  { id: 'sofia', label: 'Portrait 3', url: '/src/assets/images/avatar_sofia_1798650909649.jpg' },
  { id: 'kenji', label: 'Portrait 4', url: '/src/assets/images/avatar_kenji_1798650909529.jpg' },
];

export const AI_AVATAR = APP_EMBLEM;

export function createPreviewSeed(currentUserId: string, currentUserName: string, currentUserAvatar: string, currentUserPhone: string) {
  const now = Date.now();
  const conversations: ConversationItem[] = [
    {
      id: 'preview_priya',
      participantIds: [currentUserId, 'contact_priya'],
      participantNames: { [currentUserId]: currentUserName, contact_priya: 'Priya Nair' },
      participantAvatars: { [currentUserId]: currentUserAvatar, contact_priya: AVATAR_PRESETS[0].url },
      participantPhones: { [currentUserId]: currentUserPhone, contact_priya: '+91 •••••• 4812' },
      lastMessage: 'Are we still on for the call at 7 PM?',
      lastMessageSenderId: 'contact_priya',
      lastMessageType: 'text',
      lastMessageAtMs: now - 4 * 60 * 1000,
      unreadCount: 2,
      isLocalDemo: true,
    },
    {
      id: 'preview_arjun',
      participantIds: [currentUserId, 'contact_arjun'],
      participantNames: { [currentUserId]: currentUserName, contact_arjun: 'Arjun Mehta' },
      participantAvatars: { [currentUserId]: currentUserAvatar, contact_arjun: AVATAR_PRESETS[1].url },
      participantPhones: { [currentUserId]: currentUserPhone, contact_arjun: '+91 •••••• 9034' },
      lastMessage: 'Sent over the weekend itinerary notes.',
      lastMessageSenderId: 'contact_arjun',
      lastMessageType: 'text',
      lastMessageAtMs: now - 52 * 60 * 1000,
      unreadCount: 0,
      isLocalDemo: true,
    },
    {
      id: 'preview_sofia',
      participantIds: [currentUserId, 'contact_sofia'],
      participantNames: { [currentUserId]: currentUserName, contact_sofia: 'Sofia Morales' },
      participantAvatars: { [currentUserId]: currentUserAvatar, contact_sofia: AVATAR_PRESETS[2].url },
      participantPhones: { [currentUserId]: currentUserPhone, contact_sofia: '+1 •••••• 7741' },
      lastMessage: 'Voice call · 04:18',
      lastMessageSenderId: currentUserId,
      lastMessageType: 'call_log',
      lastMessageAtMs: now - 3 * 60 * 60 * 1000,
      unreadCount: 0,
      isLocalDemo: true,
    },
    {
      id: 'preview_kenji',
      participantIds: [currentUserId, 'contact_kenji'],
      participantNames: { [currentUserId]: currentUserName, contact_kenji: 'Kenji Sato' },
      participantAvatars: { [currentUserId]: currentUserAvatar, contact_kenji: AVATAR_PRESETS[3].url },
      participantPhones: { [currentUserId]: currentUserPhone, contact_kenji: '+81 •••••• 2190' },
      lastMessage: 'Let me know when you add AM CHATS to your home screen.',
      lastMessageSenderId: 'contact_kenji',
      lastMessageType: 'text',
      lastMessageAtMs: now - 26 * 60 * 60 * 1000,
      unreadCount: 0,
      isLocalDemo: true,
    },
  ];

  const messagesByConv: Record<string, ChatMessage[]> = {
    preview_priya: [
      {
        id: 'm1',
        conversationId: 'preview_priya',
        senderId: 'contact_priya',
        text: 'Hey! Just switched over to AM CHATS. The audio calls sound super clear.',
        type: 'text',
        status: 'read',
        createdAtMs: now - 25 * 60 * 1000,
      },
      {
        id: 'm2',
        conversationId: 'preview_priya',
        senderId: currentUserId,
        text: 'Nice! I also tried the AM CHATS personal AI for drafting quick replies.',
        type: 'text',
        status: 'read',
        createdAtMs: now - 16 * 60 * 1000,
      },
      {
        id: 'm3',
        conversationId: 'preview_priya',
        senderId: 'contact_priya',
        text: 'Are we still on for the call at 7 PM?',
        type: 'text',
        status: 'delivered',
        createdAtMs: now - 4 * 60 * 1000,
      },
    ],
    preview_arjun: [
      {
        id: 'a1',
        conversationId: 'preview_arjun',
        senderId: 'contact_arjun',
        text: 'Sent over the weekend itinerary notes.',
        type: 'text',
        status: 'read',
        createdAtMs: now - 52 * 60 * 1000,
      },
    ],
    preview_sofia: [
      {
        id: 's1',
        conversationId: 'preview_sofia',
        senderId: currentUserId,
        text: 'Voice call · 04:18',
        type: 'call_log',
        durationSec: 258,
        status: 'read',
        createdAtMs: now - 3 * 60 * 60 * 1000,
      },
    ],
    preview_kenji: [
      {
        id: 'k1',
        conversationId: 'preview_kenji',
        senderId: 'contact_kenji',
        text: 'Let me know when you add AM CHATS to your home screen.',
        type: 'text',
        status: 'read',
        createdAtMs: now - 26 * 60 * 60 * 1000,
      },
    ],
  };

  const statuses: StatusStory[] = [
    {
      id: 'st_1',
      ownerId: 'contact_priya',
      ownerName: 'Priya Nair',
      ownerAvatar: AVATAR_PRESETS[0].url,
      caption: 'Morning coffee before sprint review',
      bgColor: '#005C4B',
      createdAtMs: now - 45 * 60 * 1000,
    },
    {
      id: 'st_2',
      ownerId: 'contact_arjun',
      ownerName: 'Arjun Mehta',
      ownerAvatar: AVATAR_PRESETS[1].url,
      caption: 'Testing real-time video calls from Goa',
      bgColor: '#0F4C81',
      createdAtMs: now - 2 * 60 * 60 * 1000,
    },
    {
      id: 'st_3',
      ownerId: 'contact_sofia',
      ownerName: 'Sofia Morales',
      ownerAvatar: AVATAR_PRESETS[2].url,
      caption: 'Golden hour walk in the park',
      bgColor: '#7C2D12',
      createdAtMs: now - 5 * 60 * 60 * 1000,
    },
  ];

  const callHistory: CallSession[] = [
    {
      id: 'call_hist_1',
      callerId: currentUserId,
      calleeId: 'contact_sofia',
      participantIds: [currentUserId, 'contact_sofia'],
      callerName: currentUserName,
      callerAvatar: currentUserAvatar,
      calleeName: 'Sofia Morales',
      calleeAvatar: AVATAR_PRESETS[2].url,
      type: 'audio',
      status: 'ended',
      durationSec: 258,
      createdAtMs: now - 3 * 60 * 60 * 1000,
      isLocalSimulation: true,
    },
    {
      id: 'call_hist_2',
      callerId: 'contact_priya',
      calleeId: currentUserId,
      participantIds: ['contact_priya', currentUserId],
      callerName: 'Priya Nair',
      callerAvatar: AVATAR_PRESETS[0].url,
      calleeName: currentUserName,
      calleeAvatar: currentUserAvatar,
      type: 'video',
      status: 'missed',
      durationSec: 0,
      createdAtMs: now - 9 * 60 * 60 * 1000,
      isLocalSimulation: true,
    },
  ];

  return { conversations, messagesByConv, statuses, callHistory };
}
