import React, { useState } from 'react';
import {
  Phone,
  Video,
  Plus,
  X,
  PhoneOutgoing,
  PhoneIncoming,
  PhoneMissed,
  Radio,
  BadgeCheck,
  Users,
  Send,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { formatCallDuration, formatListTimestamp } from '../lib/phone';
import { PhoneDialer } from './PhoneDialer';
import { MAX_GROUP_CALL_PARTICIPANTS } from '../lib/securityUtils';
import type { BroadcastChannel, CallSession, CallType, StatusStory, UserProfile } from '../types/chat';

const STATUS_COLORS = ['#005C4B', '#0F4C81', '#6D28D9', '#9A3412', '#1F2937'];

interface UpdatesViewProps {
  currentUser: UserProfile;
  statuses: StatusStory[];
  channels: BroadcastChannel[];
  onPostStatus: (caption: string, bgColor: string) => void;
  onToggleFollowChannel: (channelId: string) => void;
  onCreateChannel: (name: string, description: string, accentColor: string) => void;
  onPostToChannel: (channelId: string, text: string) => void;
}

export const UpdatesView: React.FC<UpdatesViewProps> = ({
  currentUser,
  statuses,
  channels,
  onPostStatus,
  onToggleFollowChannel,
  onCreateChannel,
  onPostToChannel,
}) => {
  const [composerOpen, setComposerOpen] = useState(false);
  const [channelModalOpen, setChannelModalOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [bgColor, setBgColor] = useState(STATUS_COLORS[0]);
  const [viewing, setViewing] = useState<StatusStory | null>(null);

  const [newChannelName, setNewChannelName] = useState('');
  const [newChannelDesc, setNewChannelDesc] = useState('');
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [channelDraft, setChannelDraft] = useState('');

  const activeChannel = channels.find((c) => c.id === activeChannelId) || null;

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = caption.trim();
    if (!clean) return;
    onPostStatus(clean, bgColor);
    setCaption('');
    setComposerOpen(false);
  };

  const handleCreateChannelSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    onCreateChannel(newChannelName.trim(), newChannelDesc.trim() || 'AM CHATS Broadcast Channel', STATUS_COLORS[1]);
    setNewChannelName('');
    setNewChannelDesc('');
    setChannelModalOpen(false);
  };

  const handleBroadcast = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChannel || !channelDraft.trim()) return;
    onPostToChannel(activeChannel.id, channelDraft.trim());
    setChannelDraft('');
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-white dark:bg-[#070E12]">
      <div className="max-w-2xl mx-auto space-y-8">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#E9EDEF]">
              Updates & Channels
            </h1>
            <p className="text-sm text-[#667781] dark:text-[#8696A0]">
              24-hour Status updates for contacts and one-way broadcast Channels
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setChannelModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#F0F2F5] dark:bg-[#122028] text-[#111B21] dark:text-[#F0F7F5] px-3.5 py-2.5 text-xs font-semibold cursor-pointer"
            >
              <Radio className="w-3.5 h-3.5" />
              <span>New Channel</span>
            </button>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#008069] hover:bg-[#017561] text-white px-4 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>New Status</span>
            </button>
          </div>
        </div>

        {/* Status Section */}
        <div>
          <h2 className="text-xs font-semibold text-[#667781] dark:text-[#8696A0] mb-2">
            Status (disappears after 24h)
          </h2>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="w-full flex items-center gap-4 py-3 text-left border-b border-[#E9EDEF] dark:border-[#202C33] hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]/50 rounded-xl px-2 transition-colors cursor-pointer"
          >
            <div className="relative">
              <Avatar name={currentUser.displayName} src={currentUser.avatarUrl} size="lg" />
              <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#00A884] text-white flex items-center justify-center ring-2 ring-white dark:ring-[#111B21]">
                <Plus className="w-3.5 h-3.5" />
              </span>
            </div>
            <div>
              <div className="font-semibold text-[#111B21] dark:text-[#E9EDEF]">My status</div>
              <div className="text-sm text-[#667781] dark:text-[#8696A0]">Tap to share a 24-hour status update</div>
            </div>
          </button>

          <div className="divide-y divide-[#E9EDEF] dark:divide-[#202C33] mt-2">
            {statuses.length === 0 ? (
              <p className="py-6 text-sm text-[#667781] dark:text-[#8696A0] text-center">
                No recent status updates yet.
              </p>
            ) : (
              statuses.map((story) => (
                <button
                  key={story.id}
                  type="button"
                  onClick={() => setViewing(story)}
                  className="w-full py-3.5 px-2 flex items-center gap-4 text-left hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]/50 rounded-xl transition-colors cursor-pointer"
                >
                  <div className="p-[2px] rounded-full bg-[#00A884]">
                    <div className="p-[2px] rounded-full bg-white dark:bg-[#111B21]">
                      <Avatar name={story.ownerName} src={story.ownerAvatar} size="md" />
                    </div>
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="font-semibold text-[#111B21] dark:text-[#E9EDEF] truncate">
                      {story.ownerName}
                    </div>
                    <div className="text-sm text-[#667781] dark:text-[#8696A0] truncate">
                      {story.caption} · {formatListTimestamp(story.createdAtMs)}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        {/* One-way Broadcast Channels */}
        <div className="pt-2 border-t border-[#E9EDEF] dark:border-white/[0.08]">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold text-[#667781] dark:text-[#8696A0] flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5" />
              <span>AM CHATS Broadcast Channels</span>
            </h2>
          </div>

          <div className="space-y-3">
            {channels.map((ch) => (
              <div
                key={ch.id}
                className="rounded-2xl bg-[#F5F7F8] dark:bg-[#0E1A21] border border-black/[0.05] dark:border-white/[0.08] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveChannelId(activeChannelId === ch.id ? null : ch.id)}
                    className="flex items-center gap-3 min-w-0 text-left cursor-pointer"
                  >
                    <div
                      className="w-11 h-11 rounded-2xl text-white flex items-center justify-center shrink-0"
                      style={{ backgroundColor: ch.accentColor }}
                    >
                      <Radio className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[#111B21] dark:text-[#F0F7F5] flex items-center gap-1 truncate">
                        <span className="truncate">{ch.name}</span>
                        {ch.isVerified && <BadgeCheck className="w-4 h-4 text-[#00E5B0] shrink-0" />}
                      </div>
                      <div className="text-xs text-[#667781] dark:text-[#869EA6] truncate">
                        {ch.followersCount.toLocaleString()} followers · {ch.description}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => onToggleFollowChannel(ch.id)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-semibold shrink-0 cursor-pointer ${
                      ch.isFollowing
                        ? 'bg-[#00A884]/15 text-[#008069] dark:text-[#00E5B0]'
                        : 'bg-[#008069] text-white'
                    }`}
                  >
                    {ch.isFollowing ? 'Following' : 'Follow'}
                  </button>
                </div>

                {ch.posts.length > 0 && (
                  <div className="text-xs text-[#54656F] dark:text-[#A6BBC3] bg-white/80 dark:bg-[#122028] rounded-xl px-3 py-2">
                    <span className="font-semibold text-[#008069] dark:text-[#00E5B0]">Latest: </span>
                    {ch.posts[0].text}
                  </div>
                )}

                {activeChannelId === ch.id && (
                  <div className="space-y-2 pt-2 border-t border-black/[0.06] dark:border-white/[0.08]">
                    {ch.posts.map((p) => (
                      <div key={p.id} className="text-xs text-[#111B21] dark:text-[#E5F0ED] flex justify-between gap-2">
                        <span>{p.text}</span>
                        <span className="text-[10px] text-[#667781] shrink-0">{formatListTimestamp(p.createdAtMs)}</span>
                      </div>
                    ))}
                    {ch.ownerName === currentUser.displayName && (
                      <form onSubmit={handleBroadcast} className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={channelDraft}
                          onChange={(e) => setChannelDraft(e.target.value)}
                          placeholder="Post a one-way broadcast update..."
                          className="flex-1 min-h-[38px] rounded-xl bg-white dark:bg-[#162730] px-3 text-xs text-[#111B21] dark:text-[#F0F7F5] outline-none"
                        />
                        <button
                          type="submit"
                          className="px-3 rounded-xl bg-[#008069] text-white cursor-pointer"
                          aria-label="Send broadcast"
                        >
                          <Send className="w-3.5 h-3.5" />
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Status Composer Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePublish}
            className="w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
            style={{ backgroundColor: bgColor }}
          >
            <div className="flex items-center justify-between p-4 text-white">
              <span className="text-sm font-medium">Post 24h status update</span>
              <button
                type="button"
                onClick={() => setComposerOpen(false)}
                aria-label="Close status composer"
                className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-10">
              <textarea
                rows={4}
                maxLength={300}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Type a status..."
                className="w-full bg-transparent text-white placeholder:text-white/60 text-2xl font-display font-semibold text-center outline-none resize-none"
              />
            </div>
            <div className="px-6 pb-6 flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                {STATUS_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBgColor(c)}
                    className={`w-7 h-7 rounded-full border-2 cursor-pointer ${
                      bgColor === c ? 'border-white scale-110' : 'border-white/40'
                    }`}
                    style={{ backgroundColor: c }}
                  />
                ))}
              </div>
              <button
                type="submit"
                disabled={!caption.trim()}
                className="rounded-xl bg-white text-[#111B21] px-5 py-2.5 text-sm font-semibold disabled:opacity-50 cursor-pointer"
              >
                Post
              </button>
            </div>
          </form>
        </div>
      )}

      {/* New Channel Modal */}
      {channelModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handleCreateChannelSubmit}
            className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0B151B] border border-black/[0.08] dark:border-white/[0.1] p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-semibold text-[#111B21] dark:text-[#F0F7F5]">
                Create Broadcast Channel
              </h3>
              <button
                type="button"
                onClick={() => setChannelModalOpen(false)}
                className="p-1.5 rounded-full text-[#54656F] dark:text-[#AEBAC1] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              maxLength={60}
              value={newChannelName}
              onChange={(e) => setNewChannelName(e.target.value)}
              placeholder="Channel name"
              className="w-full min-h-[44px] rounded-xl bg-[#F0F2F5] dark:bg-[#122028] px-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none"
            />
            <textarea
              rows={3}
              maxLength={160}
              value={newChannelDesc}
              onChange={(e) => setNewChannelDesc(e.target.value)}
              placeholder="What updates will followers receive?"
              className="w-full rounded-xl bg-[#F0F2F5] dark:bg-[#122028] p-3.5 text-sm text-[#111B21] dark:text-[#F0F7F5] outline-none resize-none"
            />
            <button
              type="submit"
              className="w-full min-h-[44px] rounded-xl bg-[#008069] hover:bg-[#017561] text-white text-sm font-semibold cursor-pointer"
            >
              Launch Channel
            </button>
          </form>
        </div>
      )}

      {/* Fullscreen Story Viewer */}
      {viewing && (
        <div
          className="fixed inset-0 z-50 flex flex-col items-center justify-center p-8 text-white"
          style={{ backgroundColor: viewing.bgColor }}
          role="dialog"
          aria-modal="true"
        >
          <div className="absolute top-6 left-6 right-6 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Avatar name={viewing.ownerName} src={viewing.ownerAvatar} size="sm" />
              <div>
                <div className="font-semibold">{viewing.ownerName}</div>
                <div className="text-xs text-white/75">{formatListTimestamp(viewing.createdAtMs)}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setViewing(null)}
              aria-label="Close status viewer"
              className="p-2 rounded-full bg-white/15 hover:bg-white/25 cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
          <p className="max-w-xl text-center font-display text-3xl sm:text-4xl font-semibold leading-snug">
            {viewing.caption}
          </p>
        </div>
      )}
    </div>
  );
};

interface CallsViewProps {
  currentUserId: string;
  defaultCountryCode: string;
  calls: CallSession[];
  onDialNumber: (phoneE164: string, type: CallType) => Promise<{ ok: boolean; error?: string }>;
  onCallBack: (peer: { uid: string; displayName: string; avatarUrl: string }, type: CallType) => void;
}

export const CallsView: React.FC<CallsViewProps> = ({
  currentUserId,
  defaultCountryCode,
  calls,
  onDialNumber,
  onCallBack,
}) => {
  const [filter, setFilter] = useState<'all' | 'missed'>('all');

  const filtered = filter === 'missed' ? calls.filter((c) => c.status === 'missed' || c.status === 'declined') : calls;

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-white dark:bg-[#070E12]">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#F0F7F5]">
              Calls
            </h1>
            <p className="text-sm text-[#667781] dark:text-[#869EA6]">
              Direct & group voice/video calling (up to {MAX_GROUP_CALL_PARTICIPANTS} participants on desktop apps)
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0F2F5] dark:bg-[#0E1A21]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-white dark:bg-[#162933] text-[#111B21] dark:text-[#F0F7F5] shadow-xs'
                  : 'text-[#54656F] dark:text-[#869EA6]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('missed')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filter === 'missed'
                  ? 'bg-white dark:bg-[#162933] text-[#111B21] dark:text-[#F0F7F5] shadow-xs'
                  : 'text-[#54656F] dark:text-[#869EA6]'
              }`}
            >
              Missed
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#008069]/10 dark:bg-[#00E5B0]/10 border border-[#008069]/20 dark:border-[#00E5B0]/20 px-4 py-3 text-xs text-[#0B2620] dark:text-[#CCFBF1] flex items-center gap-2.5">
          <Users className="w-4 h-4 shrink-0" />
          <span>
            Open any group chat to launch a <strong>Group Voice or Video Call</strong> supporting up to <strong>32 people</strong> on AM CHATS Windows/Mac and web apps.
          </span>
        </div>

        {/* Direct Phone & Video Number Dialer */}
        <PhoneDialer defaultCountryCode={defaultCountryCode} onDialNumber={onDialNumber} />

        <div>
          <h2 className="text-xs font-semibold text-[#667781] dark:text-[#869EA6] mb-2">
            Recent call history
          </h2>
          <div className="divide-y divide-[#E9EDEF] dark:divide-white/[0.06]">
            {filtered.length === 0 ? (
              <p className="py-10 text-center text-sm text-[#667781] dark:text-[#869EA6]">
                {filter === 'missed' ? 'No missed calls.' : 'No call history yet. Dial any phone number above to start a voice or video call.'}
              </p>
            ) : (
              filtered.map((call) => {
                const isOutgoing = call.callerId === currentUserId;
                const peerUid = isOutgoing ? call.calleeId : call.callerId;
                const peerName = isOutgoing ? call.calleeName : call.callerName;
                const peerAvatar = isOutgoing ? call.calleeAvatar : call.callerAvatar;
                const isMissed = call.status === 'missed' || call.status === 'declined';

                return (
                  <div key={call.id} className="py-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <Avatar name={peerName} src={peerAvatar} size="md" isGroup={call.isGroupCall} />
                      <div className="min-w-0">
                        <div className={`font-semibold truncate ${isMissed ? 'text-[#EF4444]' : 'text-[#111B21] dark:text-[#F0F7F5]'}`}>
                          {peerName}
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-[#667781] dark:text-[#869EA6] tabular-nums">
                          {isMissed ? (
                            <PhoneMissed className="w-3.5 h-3.5 text-[#EF4444]" />
                          ) : isOutgoing ? (
                            <PhoneOutgoing className="w-3.5 h-3.5 text-[#008069] dark:text-[#00E5B0]" />
                          ) : (
                            <PhoneIncoming className="w-3.5 h-3.5 text-[#008069] dark:text-[#00E5B0]" />
                          )}
                          <span>
                            {call.isGroupCall ? 'Group · ' : ''}
                            {isMissed ? 'Missed' : isOutgoing ? 'Outgoing' : 'Incoming'}
                            {' · '}
                            {call.type === 'video' ? 'Video' : 'Voice'}
                            {call.durationSec > 0 ? ` · ${formatCallDuration(call.durationSec)}` : ''}
                            {' · '}
                            {formatListTimestamp(call.createdAtMs)}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => onCallBack({ uid: peerUid, displayName: peerName, avatarUrl: peerAvatar }, 'audio')}
                        aria-label={`Voice call ${peerName}`}
                        className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#008069] dark:text-[#00E5B0] hover:bg-[#008069]/10 cursor-pointer"
                      >
                        <Phone className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onCallBack({ uid: peerUid, displayName: peerName, avatarUrl: peerAvatar }, 'video')}
                        aria-label={`Video call ${peerName}`}
                        className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#0284C7] dark:text-[#38BDF8] hover:bg-[#0284C7]/10 cursor-pointer"
                      >
                        <Video className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
