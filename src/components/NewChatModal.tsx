import React, { useState } from 'react';
import { X, Search, MessageSquare, Phone, Video } from 'lucide-react';
import { REGIONS, getRegionByCode, hashPhoneE164, validatePhoneNumber } from '../lib/phone';
import { Avatar } from './Avatar';
import type { CallType, DirectoryContact } from '../types/chat';

interface NewChatModalProps {
  open: boolean;
  defaultCountryCode: string;
  directory: DirectoryContact[];
  onClose: () => void;
  onLookupByHash: (phoneHash: string) => Promise<DirectoryContact | null>;
  onStartChatWith: (contact: DirectoryContact) => void;
  onCallContact: (contact: DirectoryContact, type: CallType) => void;
}

export const NewChatModal: React.FC<NewChatModalProps> = ({
  open,
  defaultCountryCode,
  directory,
  onClose,
  onLookupByHash,
  onStartChatWith,
  onCallContact,
}) => {
  const [countryCode, setCountryCode] = useState(defaultCountryCode);
  const [phoneInput, setPhoneInput] = useState('');
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [lookupResult, setLookupResult] = useState<DirectoryContact | null>(null);
  const [searching, setSearching] = useState(false);

  if (!open) return null;

  const region = getRegionByCode(countryCode);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const valid = validatePhoneNumber(countryCode, phoneInput);
    if (!valid.valid) {
      setLookupError(valid.error || 'Enter a valid phone number.');
      setLookupResult(null);
      return;
    }
    setLookupError(null);
    setSearching(true);
    try {
      const hash = await hashPhoneE164(valid.e164);
      const found = await onLookupByHash(hash);
      if (!found) {
        setLookupError(`No registered AM CHATS user found for ${valid.e164}.`);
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

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Start new chat"
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    >
      <div className="w-full max-w-md rounded-3xl bg-white dark:bg-[#111B21] border border-[#E9EDEF] dark:border-[#2A3942] shadow-2xl overflow-hidden max-h-[85vh] flex flex-col">
        <div className="px-6 py-4 bg-[#F0F2F5] dark:bg-[#202C33] flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#111B21] dark:text-[#E9EDEF]">
            New chat
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new chat dialog"
            className="p-2 rounded-full text-[#54656F] hover:bg-black/5 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-6">
          <form onSubmit={handleLookup} className="space-y-3">
            <label htmlFor="lookup-phone" className="block text-xs font-medium text-[#54656F] dark:text-[#8696A0]">
              Find person by authorized phone number
            </label>
            <div className="flex gap-2">
              <select
                value={countryCode}
                onChange={(e) => setCountryCode(e.target.value)}
                aria-label="Country code"
                className="min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] px-2.5 text-sm text-[#111B21] dark:text-[#E9EDEF] outline-none"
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
                className="flex-1 min-h-[42px] rounded-xl bg-[#F0F2F5] dark:bg-[#202C33] px-3.5 text-sm tabular-nums text-[#111B21] dark:text-[#E9EDEF] outline-none"
              />
              <button
                type="submit"
                disabled={searching}
                aria-label="Find contact"
                className="min-w-[42px] min-h-[42px] rounded-xl bg-[#008069] hover:bg-[#017561] text-white flex items-center justify-center cursor-pointer"
              >
                <Search className="w-4 h-4" />
              </button>
            </div>
            {lookupError && (
              <p className="text-xs text-red-600 dark:text-red-400">{lookupError}</p>
            )}
            {lookupResult && (
              <div className="flex items-center justify-between gap-3 rounded-2xl bg-[#F0F2F5] dark:bg-[#202C33] p-3">
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={lookupResult.displayName} src={lookupResult.avatarUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF] truncate">
                      {lookupResult.displayName}
                    </div>
                    <div className="text-xs text-[#667781] dark:text-[#8696A0] tabular-nums">
                      {lookupResult.maskedPhone} · {lookupResult.region}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onStartChatWith(lookupResult);
                    onClose();
                  }}
                  className="px-3.5 py-2 rounded-xl bg-[#008069] text-white text-xs font-medium cursor-pointer"
                >
                  Message
                </button>
              </div>
            )}
          </form>

          <div>
            <h3 className="text-xs font-medium text-[#54656F] dark:text-[#8696A0] mb-3">
              People on AM CHATS
            </h3>
            {directory.length === 0 ? (
              <p className="text-sm text-[#667781] dark:text-[#8696A0] py-4 text-center">
                No other contacts found yet. Search by phone number above once they join.
              </p>
            ) : (
              <div className="divide-y divide-[#E9EDEF] dark:divide-[#202C33]">
                {directory.map((person) => (
                  <div key={person.uid} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <Avatar name={person.displayName} src={person.avatarUrl} size="sm" isOnline={person.isOnline} />
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[#111B21] dark:text-[#E9EDEF] truncate">
                          {person.displayName}
                        </div>
                        <div className="text-xs text-[#667781] dark:text-[#8696A0] truncate">
                          {person.about}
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
                        aria-label={`Message ${person.displayName}`}
                        className="p-2 rounded-full text-[#008069] hover:bg-[#008069]/10 cursor-pointer"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCallContact(person, 'audio');
                          onClose();
                        }}
                        aria-label={`Voice call ${person.displayName}`}
                        className="p-2 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 cursor-pointer"
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onCallContact(person, 'video');
                          onClose();
                        }}
                        aria-label={`Video call ${person.displayName}`}
                        className="p-2 rounded-full text-[#54656F] dark:text-[#AEBAC1] hover:bg-black/5 cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
