import React, { useState } from 'react';
import { Phone, Video, Plus, X, PhoneOutgoing, PhoneIncoming, PhoneMissed } from 'lucide-react';
import { Avatar } from './Avatar';
import { formatCallDuration, formatListTimestamp } from '../lib/phone';
import type { CallSession, CallType, StatusStory, UserProfile } from '../types/chat';

const STATUS_COLORS = ['#005C4B', '#0F4C81', '#6D28D9', '#9A3412', '#1F2937'];

interface UpdatesViewProps {
  currentUser: UserProfile;
  statuses: StatusStory[];
  onPostStatus: (caption: string, bgColor: string) => void;
}

export const UpdatesView: React.FC<UpdatesViewProps> = ({
  currentUser,
  statuses,
  onPostStatus,
}) => {
  const [composerOpen, setComposerOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [bgColor, setBgColor] = useState(STATUS_COLORS[0]);
  const [viewing, setViewing] = useState<StatusStory | null>(null);

  const handlePublish = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = caption.trim();
    if (!clean) return;
    onPostStatus(clean, bgColor);
    setCaption('');
    setComposerOpen(false);
  };

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-white dark:bg-[#111B21]">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#E9EDEF]">
              Updates
            </h1>
            <p className="text-sm text-[#667781] dark:text-[#8696A0]">
              Share a quick status note with your AM CHATS contacts
            </p>
          </div>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-[#008069] hover:bg-[#017561] text-white px-4 py-2.5 text-sm font-medium transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>New status</span>
          </button>
        </div>

        {/* My Status Row */}
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="mt-6 w-full flex items-center gap-4 py-3 text-left border-b border-[#E9EDEF] dark:border-[#202C33] hover:bg-[#F5F6F6] dark:hover:bg-[#202C33]/50 rounded-xl px-2 transition-colors cursor-pointer"
        >
          <div className="relative">
            <Avatar name={currentUser.displayName} src={currentUser.avatarUrl} size="lg" />
            <span className="absolute -bottom-0.5 -right-0.5 w-6 h-6 rounded-full bg-[#00A884] text-white flex items-center justify-center ring-2 ring-white dark:ring-[#111B21]">
              <Plus className="w-3.5 h-3.5" />
            </span>
          </div>
          <div>
            <div className="font-semibold text-[#111B21] dark:text-[#E9EDEF]">My status</div>
            <div className="text-sm text-[#667781] dark:text-[#8696A0]">Tap to share a status update</div>
          </div>
        </button>

        {/* Recent Updates */}
        <h2 className="mt-7 mb-2 text-xs font-semibold text-[#667781] dark:text-[#8696A0]">
          Recent updates
        </h2>
        <div className="divide-y divide-[#E9EDEF] dark:divide-[#202C33]">
          {statuses.length === 0 ? (
            <p className="py-8 text-sm text-[#667781] dark:text-[#8696A0] text-center">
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

      {/* Status Composer Modal */}
      {composerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <form
            onSubmit={handlePublish}
            className="w-full max-w-md rounded-3xl overflow-hidden shadow-2xl"
            style={{ backgroundColor: bgColor }}
          >
            <div className="flex items-center justify-between p-4 text-white">
              <span className="text-sm font-medium">Post status update</span>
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
                    aria-label={`Choose color ${c}`}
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
  calls: CallSession[];
  onCallBack: (peer: { uid: string; displayName: string; avatarUrl: string }, type: CallType) => void;
}

export const CallsView: React.FC<CallsViewProps> = ({ currentUserId, calls, onCallBack }) => {
  const [filter, setFilter] = useState<'all' | 'missed'>('all');

  const filtered = filter === 'missed' ? calls.filter((c) => c.status === 'missed' || c.status === 'declined') : calls;

  return (
    <div className="flex-1 overflow-y-auto p-5 sm:p-8 bg-white dark:bg-[#111B21]">
      <div className="max-w-2xl mx-auto">
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <h1 className="font-display text-2xl font-semibold text-[#111B21] dark:text-[#E9EDEF]">
              Calls
            </h1>
            <p className="text-sm text-[#667781] dark:text-[#8696A0]">
              Voice and video calls powered by WebRTC
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[#F0F2F5] dark:bg-[#202C33]">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filter === 'all'
                  ? 'bg-white dark:bg-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] shadow-xs'
                  : 'text-[#54656F] dark:text-[#8696A0]'
              }`}
            >
              All
            </button>
            <button
              type="button"
              onClick={() => setFilter('missed')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                filter === 'missed'
                  ? 'bg-white dark:bg-[#2A3942] text-[#111B21] dark:text-[#E9EDEF] shadow-xs'
                  : 'text-[#54656F] dark:text-[#8696A0]'
              }`}
            >
              Missed
            </button>
          </div>
        </div>

        <div className="mt-6 divide-y divide-[#E9EDEF] dark:divide-[#202C33]">
          {filtered.length === 0 ? (
            <p className="py-12 text-center text-sm text-[#667781] dark:text-[#8696A0]">
              {filter === 'missed' ? 'No missed calls.' : 'No call history yet. Open any chat to start a voice or video call.'}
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
                    <Avatar name={peerName} src={peerAvatar} size="md" />
                    <div className="min-w-0">
                      <div className={`font-semibold truncate ${isMissed ? 'text-[#EF4444]' : 'text-[#111B21] dark:text-[#E9EDEF]'}`}>
                        {peerName}
                      </div>
                      <div className="flex items-center gap-1.5 text-xs text-[#667781] dark:text-[#8696A0] tabular-nums">
                        {isMissed ? (
                          <PhoneMissed className="w-3.5 h-3.5 text-[#EF4444]" />
                        ) : isOutgoing ? (
                          <PhoneOutgoing className="w-3.5 h-3.5 text-[#008069] dark:text-[#00A884]" />
                        ) : (
                          <PhoneIncoming className="w-3.5 h-3.5 text-[#008069] dark:text-[#00A884]" />
                        )}
                        <span>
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
                      className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#008069] dark:text-[#00A884] hover:bg-[#008069]/10 cursor-pointer"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onCallBack({ uid: peerUid, displayName: peerName, avatarUrl: peerAvatar }, 'video')}
                      aria-label={`Video call ${peerName}`}
                      className="min-w-[40px] min-h-[40px] rounded-full flex items-center justify-center text-[#008069] dark:text-[#00A884] hover:bg-[#008069]/10 cursor-pointer"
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
  );
};
