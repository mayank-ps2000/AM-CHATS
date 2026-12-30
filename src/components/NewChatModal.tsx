import React, { useState } from 'react';
import {
  X,
  Search,
  MessageSquare,
  Phone,
  Video,
  PhoneCall,
  Users,
  UserPlus,
  Bookmark,
  Check,
  Trash2,
  AtSign,
} from 'lucide-react';
import { REGIONS, getRegionByCode, validatePhoneNumber } from '../lib/phone';
import { MAX_GROUP_MEMBERS, validateUsername } from '../lib/securityUtils';
import { Avatar } from './Avatar';
import type { CallType, DirectoryContact, SavedContact } from '../types/chat';

interface NewChatModalProps {
  open: boolean;
  defaultCountryCode: string;
  directory: DirectoryContact[];
  savedContacts: SavedContact[];
  onClose: () => void;
  onLookupByPhone: (phoneE164: string) => Promise<DirectoryContact | null>;
  onLookupByUsername: (username: string) => Promise<DirectoryContact | null>;
  onStartChatWith: (contact: DirectoryContact) => void;
  onOpenSelfChat: () => void;
  onCallContact: (contact: DirectoryContact, type: CallType) => void;
  onAddSavedContact: (contact: Omit<SavedContact, 'id' | 'createdAtMs'>) => void;
  onDeleteSavedContact: (id: string) => void;
  onCreateGroup: (payload: {
    groupName: string;
    groupDescription: string;
    members: Array<{ uid: string; name: string; phone: string; avatarUrl: string }>;
  }) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
  open,
  defaultCountryCode,
  directory,
  savedContacts,
  onClose,
  onLookupByPhone,
  onLookupByUsername,
  onStartChatWith,
  onOpenSelfChat,
  onCallContact,
  onAddSavedContact,
  onDeleteSavedContact,
  onCreateGroup,
}) => {
  const [tab, setTab] = useState<'direct' | 'group' | 'contacts'>('direct');
  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [phoneInput, setPhoneInput] = useState('');
  const [usernameInput, setUsernameInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lastCheckedE164, setLastCheckedE164] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<DirectoryContact | null>(null);
  const [searching, setSearching] = useState(false);

  // Add Saved Contact form
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactUsername, setContactUsername] = useState('');
  const [contactError, setContactError] = useState<string | null>(null);

  // Group creation state
  const [groupName, setGroupName] = useState('');
  const [groupDesc, setGroupDesc] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [groupError, setGroupError] = useState<string | null>(null);

  if (!open) return null;

  const region = getRegionByCode(countryCode);

  const handleLookupPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = validatePhoneNumber(countryCode, phoneInput);
    if (!valid.valid) {
      setLookupError(valid.error || 'Enter a valid phone number.');
      setLookupResult(null);
      setLastCheckedE164(null);
      return;
    }
    setLookupError(null);
    setLastCheckedE164(valid.e164);
    setSearching(true);
    try {
      const found = await onLookupByPhone(valid.e164);
      if (!found) {
        setLookupError(`No registered AM CHATS user found for ${valid.e164}. You can still save the number to Contacts or dial via carrier.`);
        setLookupResult(null);
      } else {
        setLookupResult(found);
      }
    } catch {
      setLookupError('Could not look up that number right now.');
    } finally {
      setSearching(false);
    }
  };

  const handleLookupUsername = async (e: React.FormEvent) => {
    e.preventDefault();
    const v = validateUsername(usernameInput);
    if (!v.valid) {
      setLookupError(v.error || 'Enter a valid @username.');
      return;
    }
    setLookupError(null);
    setLastCheckedE164(null);
    setSearching(true);
    try {
      const found = await onLookupByUsername(v.normalized);
      if (!found) {
        setLookupError(`No user found with @${v.normalized}.`);
        setLookupResult(null);
      } else {
        setLookupResult(found);
      }
    } catch {
      setLookupError('Username lookup unavailable right now.');
    } finally {
      setSearching(false);
    }
  };

  const handleSaveContact = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = contactName.trim();
    if (!cleanName) {
      setContactError('Enter a contact name.');
      return;
    }
    const valid = validatePhoneNumber(countryCode, contactPhone);
    if (!valid.valid) {
      setContactError(valid.error || 'Enter a valid phone number.');
      return;
    }
    let cleanUser: string | undefined;
    if (contactUsername.trim()) {
      const uv = validateUsername(contactUsername);
      if (!uv.valid) {
        setContactError(uv.error || 'Invalid username.');
        return;
      }
      cleanUser = uv.normalized;
    }
    onAddSavedContact({
      name: cleanName.slice(0, 80),
      phoneE164: valid.e164,
      username: cleanUser,
      avatarUrl: '',
    });
    setContactName('');
    setContactPhone('');
    setContactUsername('');
    setContactError(null);
  };

  // Merge saved contacts + live directory into selectable members for groups
  const mergedCandidates = [
    ...savedContacts.map((c) => ({
      uid: `saved_${c.id}`,
      name: c.name,
      phone: c.phoneE164,
      avatarUrl: c.avatarUrl || '',
      source: 'Saved Contact',
    })),
    ...directory.map((d) => ({
      uid: d.uid,
      name: d.displayName,
      phone: d.maskedPhone,
      avatarUrl: d.avatarUrl,
      source: 'AM CHATS',
    })),
  ];

  const toggleMember = (uid: string) => {
    setSelectedIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid],
    );
  };

  const handleCreateGroupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = groupName.trim();
    if (!name) {
      setGroupError('Enter a group name.');
      return;
    }
    if (selectedIds.length === 0) {
      setGroupError('Select at least one saved contact or member.');
      return;
    }
    const members = mergedCandidates
      .filter((c) => selectedIds.includes(c.uid))
      .slice(0, MAX_GROUP_MEMBERS - 1)
      .map(({ uid, name: mName, phone, avatarUrl }) => ({ uid, name: mName, phone, avatarUrl }));
    onCreateGroup({
      groupName: name.slice(0, 80),
      groupDescription: groupDesc.trim().slice(0, 200),
      members,
    });
    setGroupName('');
    setGroupDesc('');
    setSelectedIds([]);
    setGroupError(null);
    onClose();
  };

  const savedAsDirectory = (c: SavedContact): DirectoryContact => ({
    uid: `saved_${c.id}`,
    displayName: c.name,
    username: c.username,
    maskedPhone: c.phoneE164,
    region: region.name,
    language: 'en',
    about: 'Saved contact',
    avatarUrl: c.avatarUrl || '',
    isOnline: false,
    isDiscoverable: true,
  });

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="New chat, group, or saved contact"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-lg rounded-3xl bg-white dark:bg-[#0B151B] border border-black/[0.08] dark:border-white/[0.1] shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div className="px-6 py-4 bg-[#F0F2F5] dark:bg-[#0F1E26] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#111B21] dark:text-[#F0F7F5]">
            New Chat, Group & Contacts
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new chat dialog"
            className="p-2 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-6 pt-4">
          <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#F0F2F5] dark:bg-[#122028]">
            <button
              type="button"
              onClick={() => setTab('direct')}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'direct' ? 'bg-white dark:bg-[#1B2F3A] text-[#111B21] dark:text-white shadow-xs' : 'text-[#54656F] dark:text-[#869EA6]'
              }`}
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span>Find / Direct</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('group')}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'group' ? 'bg-white dark:bg-[#1B2F3A] text-[#111B21] dark:text-white shadow-xs' : 'text-[#54656F] dark:text-[#869EA6]'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>New Group</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('contacts')}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'contacts' ? 'bg-white dark:bg-[#1B2F3A] text-[#111B21] dark:text-white shadow-xs' : 'text-[#54656F] dark:text-[#869EA6]'
              }`}
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Contacts ({savedContacts.length})</span>
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {tab === 'direct' && (
            <>
              {/* Self-Messaging Quick Action */}
              <button
                type="button"
                onClick={() => {
                  onOpenSelfChat();
                  onClose();
                }}
                className="w-full flex items-center gap-3 rounded-2xl bg-[#008069]/10 dark:bg-[#00E5B0]/10 border border-[#008069]/20 dark:border-[#00E5B0]/20 p-3 text-left cursor-pointer hover:brightness-105"
              >
                <div className="w-10 h-10 rounded-full am-accent-bg text-white flex items-center justify-center shrink-0">
                  <Bookmark className="w-4 h-4" />
                </div>
                <div>
                  <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                    Message Yourself (Saved Notes & File Transfer)
                  </div>
                  <div className="text-xs text-[#54656F] dark:text-[#869EA6]">
                    Move notes, photos, videos & documents across linked devices
                  </div>
                </div>
              </button>

              {/* Phone Lookup */}
              <form onSubmit={handleLookupPhone} className="space-y-2.5">
                <label htmlFor="lookup-phone" className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6]">
                  Find or call by phone number
                </label>
                <div className="flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    aria-label="Country code"
                    className="min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-2.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
                  >
                    {REGIONS.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code} {r.dialCode}
                      </option>
                    ))}
                  </select>
                  <input
                    id="lookup-phone"
                    type="tel"
                    value={phoneInput}
                    onChange={(e) => setPhoneInput(e.target.value)}
                    placeholder={region.placeholder}
                    className="flex-1 min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm tabular-nums text-[#111B21] dark:text-[#F0F7F5] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={searching}
                    aria-label="Find contact by phone"
                    className="min-w-[42px] min-h-[42px] rounded-xl bg-[#008069] hover:bg-[#017561] text-white flex items-center justify-center cursor-pointer"
                  >
                    <Search className="w-4 h-4" />
                  </button>
                </div>
              </form>

              {/* Username Discovery */}
              <form onSubmit={handleLookupUsername} className="space-y-2.5">
                <label htmlFor="lookup-username" className="block text-xs font-medium text-[#54656F] dark:text-[#869EA6]">
                  Discover by AM CHATS @username (no phone number exposed)
                </label>
                <div className="flex gap-2">
                  <div className="flex-1 flex items-center gap-1.5 min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3">
                    <AtSign className="w-4 h-4 text-[#667781]" />
                    <input
                      id="lookup-username"
                      type="text"
                      value={usernameInput}
                      onChange={(e) => setUsernameInput(e.target.value)}
                      placeholder="username"
                      className="flex-1 bg-transparent text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={searching}
                    className="px-4 min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] text-xs font-semibold text-[#111B21] dark:text-[#F0F7F5] cursor-pointer"
                  >
                    Find
                  </button>
                </div>
              </form>

              {lookupError && (
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/35 border border-amber-200 dark:border-amber-800/50 p-3 text-xs text-amber-900 dark:text-amber-200 space-y-2">
                  <p>{lookupError}</p>
                  {lastCheckedE164 && (
                    <div className="flex flex-wrap gap-3">
                      <a
                        href={`tel:${lastCheckedE164}`}
                        className="inline-flex items-center gap-1.5 font-semibold text-[#008069] dark:text-[#00E5B0] underline"
                      >
                        <PhoneCall className="w-3.5 h-3.5" />
                        <span>Carrier Dial {lastCheckedE164}</span>
                      </a>
                    </div>
                  )}
                </div>
              )}

              {lookupResult && (
                <div className="flex items-center justify-between gap-2 rounded-2xl bg-[#F0F2F5] dark:bg-[#122028] p-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar name={lookupResult.displayName} src={lookupResult.avatarUrl} size="sm" isOnline={lookupResult.isOnline} />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
                        {lookupResult.displayName}
                      </div>
                      <div className="text-xs text-[#667781] dark:text-[#869EA6] truncate">
                        {lookupResult.username ? `@${lookupResult.username} · ` : ''}{lookupResult.maskedPhone}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        onStartChatWith(lookupResult);
                        onClose();
                      }}
                      className="p-2 rounded-full bg-[#008069] text-white cursor-pointer"
                    >
                      <MessageSquare className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCallContact(lookupResult, 'audio');
                        onClose();
                      }}
                      className="p-2 rounded-full bg-[#00A884]/15 text-[#008069] dark:text-[#00E5B0] cursor-pointer"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onCallContact(lookupResult, 'video');
                        onClose();
                      }}
                      className="p-2 rounded-full bg-[#0284C7]/15 text-[#0284C7] dark:text-[#38BDF8] cursor-pointer"
                    >
                      <Video className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              <div>
                <h3 className="text-xs font-medium text-[#54656F] dark:text-[#869EA6] mb-2">
                  People on AM CHATS
                </h3>
                {directory.length === 0 ? (
                  <p className="text-xs text-[#667781] dark:text-[#869EA6] py-4 text-center">
                    No other contacts online yet. Add numbers in Contacts or share your link!
                  </p>
                ) : (
                  <div className="divide-y divide-[#E9EDEF] dark:divide-white/[0.06]">
                    {directory.map((person) => (
                      <div key={person.uid} className="py-2.5 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar name={person.displayName} src={person.avatarUrl} size="sm" isOnline={person.isOnline} />
                          <div className="min-w-0">
                            <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
                              {person.displayName}
                            </div>
                            <div className="text-xs text-[#667781] dark:text-[#869EA6] truncate">
                              {person.username ? `@${person.username} · ` : ''}{person.maskedPhone}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => {
                              onStartChatWith(person);
                              onClose();
                            }}
                            className="p-2 rounded-full text-[#008069] dark:text-[#00E5B0] hover:bg-[#008069]/10 cursor-pointer"
                          >
                            <MessageSquare className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onCallContact(person, 'audio');
                              onClose();
                            }}
                            className="p-2 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <Phone className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              onCallContact(person, 'video');
                              onClose();
                            }}
                            className="p-2 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                          >
                            <Video className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'group' && (
            <form onSubmit={handleCreateGroupSubmit} className="space-y-4">
              <div className="rounded-2xl bg-[#008069]/10 dark:bg-[#00E5B0]/10 px-3.5 py-2.5 text-xs text-[#0B2620] dark:text-[#CCFBF1]">
                Create an AM CHATS group using saved phone contacts or online members. Supports up to <strong>{MAX_GROUP_MEMBERS.toLocaleString()} members</strong> and group calls (up to 32 participants).
              </div>

              <div className="space-y-3">
                <input
                  type="text"
                  maxLength={80}
                  value={groupName}
                  onChange={(e) => setGroupName(e.target.value)}
                  placeholder="Group name (e.g. Family, Weekend Trip)"
                  className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
                <input
                  type="text"
                  maxLength={200}
                  value={groupDesc}
                  onChange={(e) => setGroupDesc(e.target.value)}
                  placeholder="Group description (optional)"
                  className="w-full min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs text-[#54656F] dark:text-[#869EA6] mb-2">
                  <span>Select members from Saved Contacts & Directory</span>
                  <span className="font-semibold text-[#008069] dark:text-[#00E5B0]">
                    {selectedIds.length} selected
                  </span>
                </div>

                {mergedCandidates.length === 0 ? (
                  <p className="text-xs text-[#667781] py-4 text-center">
                    Add people in the Contacts tab first to build a group!
                  </p>
                ) : (
                  <div className="max-h-56 overflow-y-auto divide-y divide-[#E9EDEF] dark:divide-white/[0.06] rounded-2xl bg-[#F5F7F8] dark:bg-[#101E26] px-2">
                    {mergedCandidates.map((c) => {
                      const picked = selectedIds.includes(c.uid);
                      return (
                        <button
                          key={c.uid}
                          type="button"
                          onClick={() => toggleMember(c.uid)}
                          className="w-full py-2.5 px-2 flex items-center justify-between gap-3 text-left cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Avatar name={c.name} src={c.avatarUrl} size="sm" />
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-[#111B21] dark:text-[#F0F7F5] truncate">
                                {c.name}
                              </div>
                              <div className="text-[11px] text-[#667781] dark:text-[#869EA6] truncate">
                                {c.phone} · {c.source}
                              </div>
                            </div>
                          </div>
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center border shrink-0 ${
                              picked
                                ? 'bg-[#008069] border-[#008069] text-white'
                                : 'border-[#8696A0]/50'
                            }`}
                          >
                            {picked && <Check className="w-3.5 h-3.5" />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {groupError && (
                <div className="rounded-xl bg-red-50 dark:bg-red-950/40 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                  {groupError}
                </div>
              )}

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#008069] hover:bg-[#017561] text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Users className="w-4 h-4" />
                <span>Create Group Chat</span>
              </button>
            </form>
          )}

          {tab === 'contacts' && (
            <div className="space-y-5">
              <form onSubmit={handleSaveContact} className="rounded-2xl bg-[#F5F7F8] dark:bg-[#101E26] p-4 space-y-3">
                <h3 className="text-xs font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                  Save a new phone contact
                </h3>
                <input
                  type="text"
                  maxLength={80}
                  value={contactName}
                  onChange={(e) => setContactName(e.target.value)}
                  placeholder="Contact full name"
                  className="w-full min-h-[42px] rounded-xl bg-white dark:bg-[#162730] px-3 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
                <div className="flex gap-2">
                  <select
                    value={countryCode}
                    onChange={(e) => setCountryCode(e.target.value)}
                    aria-label="Contact country code"
                    className="min-h-[42px] rounded-xl bg-white dark:bg-[#162730] px-2 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                  >
                    {REGIONS.map((r) => (
                      <option key={r.code} value={r.code}>
                        {r.code} {r.dialCode}
                      </option>
                    ))}
                  </select>
                  <input
                    type="tel"
                    value={contactPhone}
                    onChange={(e) => setContactPhone(e.target.value)}
                    placeholder={region.placeholder}
                    className="flex-1 min-h-[42px] rounded-xl bg-white dark:bg-[#162730] px-3 text-sm tabular-nums text-[#111B21] dark:text-[#F0F7F5] outline-none"
                  />
                </div>
                <input
                  type="text"
                  value={contactUsername}
                  onChange={(e) => setContactUsername(e.target.value)}
                  placeholder="@username (optional)"
                  className="w-full min-h-[40px] rounded-xl bg-white dark:bg-[#162730] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                />
                {contactError && <p className="text-xs text-red-500">{contactError}</p>}
                <button
                  type="submit"
                  className="w-full min-h-[42px] rounded-xl bg-[#008069] hover:bg-[#017561] text-white text-xs font-semibold cursor-pointer"
                >
                  Save Contact
                </button>
              </form>

              <div className="divide-y divide-[#E9EDEF] dark:divide-white/[0.06]">
                {savedContacts.length === 0 ? (
                  <p className="py-6 text-center text-xs text-[#667781] dark:text-[#869EA6]">
                    No saved phone contacts yet.
                  </p>
                ) : (
                  savedContacts.map((c) => (
                    <div key={c.id} className="py-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-3 min-w-0">
                        <Avatar name={c.name} src={c.avatarUrl} size="sm" />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5] truncate">
                            {c.name}
                          </div>
                          <div className="text-xs text-[#667781] dark:text-[#869EA6] tabular-nums truncate">
                            {c.phoneE164}{c.username ? ` · @${c.username}` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onStartChatWith(savedAsDirectory(c));
                            onClose();
                          }}
                          aria-label={`Message ${c.name}`}
                          className="p-2 rounded-full text-[#008069] dark:text-[#00E5B0] hover:bg-[#008069]/10 cursor-pointer"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onCallContact(savedAsDirectory(c), 'audio');
                            onClose();
                          }}
                          aria-label={`Call ${c.name}`}
                          className="p-2 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                        >
                          <Phone className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSavedContact(c.id)}
                          aria-label={`Delete ${c.name}`}
                          className="p-2 rounded-full text-red-500 hover:bg-red-500/10 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
