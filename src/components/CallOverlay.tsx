import React, { useEffect, useRef, useState } from 'react';
import {
  Mic,
  MicOff,
  PhoneOff,
  Phone,
  Video,
  VideoOff,
  Volume2,
  VolumeX,
  SwitchCamera,
  Pause,
  Play,
  Grid3x3,
  Minimize2,
  Maximize2,
  Lock,
} from 'lucide-react';
import { Avatar } from './Avatar';
import { formatCallDuration } from '../lib/phone';
import type { CallSession } from '../types/chat';

interface CallOverlayProps {
  activeCall: CallSession | null;
  incomingCall: CallSession | null;
  currentUserId: string;
  localStream: MediaStream | null;
  remoteStream: MediaStream | null;
  isMuted: boolean;
  isVideoEnabled: boolean;
  isSpeakerOn: boolean;
  isOnHold: boolean;
  durationSec: number;
  mediaNotice: string | null;
  isMinimized: boolean;
  onMinimize: (val: boolean) => void;
  onAnswer: () => void;
  onDecline: () => void;
  onEnd: () => void;
  onToggleMute: () => void;
  onToggleVideo: () => void;
  onFlipCamera: () => void;
  onToggleHold: () => void;
  onToggleSpeaker: () => void;
  onKeypadDigit: (digit: string) => void;
}

const KEYPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

export const CallOverlay: React.FC<CallOverlayProps> = ({
  activeCall,
  incomingCall,
  currentUserId,
  localStream,
  remoteStream,
  isMuted,
  isVideoEnabled,
  isSpeakerOn,
  isOnHold,
  durationSec,
  mediaNotice,
  isMinimized,
  onMinimize,
  onAnswer,
  onDecline,
  onEnd,
  onToggleMute,
  onToggleVideo,
  onFlipCamera,
  onToggleHold,
  onToggleSpeaker,
  onKeypadDigit,
}) => {
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const [showKeypad, setShowKeypad] = useState(false);
  const [dialedDigits, setDialedDigits] = useState('');

  useEffect(() => {
    if (localVideoRef.current && localStream) {
      localVideoRef.current.srcObject = localStream;
    }
  }, [localStream, isMinimized, isVideoEnabled]);

  useEffect(() => {
    if (remoteVideoRef.current && remoteStream) {
      remoteVideoRef.current.srcObject = remoteStream;
    }
    if (remoteAudioRef.current && remoteStream) {
      remoteAudioRef.current.srcObject = remoteStream;
      remoteAudioRef.current.muted = !isSpeakerOn;
    }
  }, [remoteStream, isSpeakerOn]);

  // Incoming call sheet
  if (incomingCall && !activeCall) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Incoming ${incomingCall.type} call`}
        className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-md p-6"
      >
        <div className="w-full max-w-sm rounded-3xl bg-[#111B21] text-white p-8 text-center shadow-2xl border border-white/10">
          <div className="flex items-center justify-center gap-1.5 text-xs text-[#8696A0]">
            <Lock className="w-3.5 h-3.5" />
            <span>AM CHATS {incomingCall.type === 'video' ? 'Video' : 'Voice'} Call</span>
          </div>
          <div className="mt-6 flex justify-center">
            <Avatar name={incomingCall.callerName} src={incomingCall.callerAvatar} size="xl" />
          </div>
          <h2 className="mt-5 font-display text-2xl font-semibold">{incomingCall.callerName}</h2>
          <p className="mt-1 text-sm text-[#8696A0]">Incoming call...</p>

          <div className="mt-10 flex items-center justify-center gap-10">
            <button
              type="button"
              onClick={onDecline}
              aria-label="Decline call"
              className="flex flex-col items-center gap-2 cursor-pointer group"
            >
              <span className="w-16 h-16 rounded-full bg-[#EF4444] group-hover:bg-[#DC2626] flex items-center justify-center transition-colors">
                <PhoneOff className="w-7 h-7 text-white" />
              </span>
              <span className="text-xs text-[#E9EDEF]">Decline</span>
            </button>
            <button
              type="button"
              onClick={onAnswer}
              aria-label="Accept call"
              className="flex flex-col items-center gap-2 cursor-pointer group"
            >
              <span className="w-16 h-16 rounded-full bg-[#00A884] group-hover:bg-[#008069] flex items-center justify-center transition-colors">
                <Phone className="w-7 h-7 text-white" />
              </span>
              <span className="text-xs text-[#E9EDEF]">Accept</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!activeCall) return null;

  const peerName =
    activeCall.callerId === currentUserId ? activeCall.calleeName : activeCall.callerName;
  const peerAvatar =
    activeCall.callerId === currentUserId ? activeCall.calleeAvatar : activeCall.callerAvatar;

  const statusLabel =
    isOnHold
      ? 'On hold'
      : activeCall.status === 'ringing'
        ? 'Ringing...'
        : formatCallDuration(durationSec);

  // Minimized floating bar
  if (isMinimized) {
    return (
      <div className="fixed top-4 right-4 z-50 flex items-center gap-3 rounded-2xl bg-[#005C4B] text-white px-4 py-2.5 shadow-xl border border-white/15">
        <Avatar name={peerName} src={peerAvatar} size="xs" />
        <div className="min-w-0">
          <div className="text-sm font-semibold truncate max-w-[140px]">{peerName}</div>
          <div className="text-xs text-white/80 tabular-nums">{statusLabel}</div>
        </div>
        <button
          type="button"
          onClick={() => onMinimize(false)}
          aria-label="Expand call"
          className="p-2 rounded-full hover:bg-white/15 cursor-pointer"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={onEnd}
          aria-label="End call"
          className="p-2 rounded-full bg-[#EF4444] hover:bg-[#DC2626] cursor-pointer"
        >
          <PhoneOff className="w-4 h-4" />
        </button>
      </div>
    );
  }

  const hasRemoteVideo = Boolean(remoteStream && remoteStream.getVideoTracks().length > 0);
  const hasLocalVideo = Boolean(isVideoEnabled && localStream && localStream.getVideoTracks().length > 0);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${activeCall.type === 'video' ? 'Video' : 'Voice'} call with ${peerName}`}
      className="fixed inset-0 z-50 bg-[#0B141A] text-white flex flex-col justify-between overflow-hidden"
    >
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Background video or subtle ambient canvas */}
      {activeCall.type === 'video' && (hasRemoteVideo || hasLocalVideo) ? (
        <div className="absolute inset-0 bg-black">
          {hasRemoteVideo ? (
            <video
              ref={remoteVideoRef}
              autoPlay
              playsInline
              className="w-full h-full object-cover"
            />
          ) : (
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80 pointer-events-none" />
        </div>
      ) : (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: 'radial-gradient(ellipse at 50% 30%, #005C4B 0%, #0B141A 72%)',
          }}
        />
      )}

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 pt-safe py-5">
        <div className="flex items-center gap-2 text-xs text-white/80">
          <Lock className="w-3.5 h-3.5" />
          <span>End-to-end WebRTC · AM CHATS</span>
        </div>
        <div className="flex items-center gap-2">
          {activeCall.type === 'video' && hasLocalVideo && (
            <button
              type="button"
              onClick={onFlipCamera}
              aria-label="Flip camera"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
            >
              <SwitchCamera className="w-5 h-5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => onMinimize(true)}
            aria-label="Minimize call"
            className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <Minimize2 className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Center Caller Identity */}
      <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center">
        {(!hasRemoteVideo && !hasLocalVideo) && (
          <div className="relative flex items-center justify-center">
            <span
              className="am-orbit-ring absolute w-28 h-28 rounded-full border border-[#00E5B0]/45 pointer-events-none"
              aria-hidden="true"
            />
            <span
              className="am-orbit-ring-delay absolute w-28 h-28 rounded-full border border-[#38BDF8]/35 pointer-events-none"
              aria-hidden="true"
            />
            <Avatar name={peerName} src={peerAvatar} size="xl" className="relative ring-2 ring-white/25 shadow-2xl" />
          </div>
        )}
        <h2 className="mt-5 font-display text-3xl font-semibold drop-shadow-sm">{peerName}</h2>
        <p className="mt-1.5 text-sm font-medium text-white/85 tabular-nums">{statusLabel}</p>

        {activeCall.isLocalSimulation && (
          <p className="mt-3 max-w-xs text-xs text-white/75">
            Local call preview using your device microphone and camera. Verify your phone number with OTP to call other AM CHATS users live.
          </p>
        )}

        {mediaNotice && (
          <div className="mt-4 max-w-sm rounded-xl bg-black/50 border border-white/15 px-4 py-2 text-xs text-amber-200">
            {mediaNotice}
          </div>
        )}

        {/* Picture-in-picture self view when remote video is live */}
        {hasRemoteVideo && hasLocalVideo && (
          <div className="absolute bottom-4 right-5 w-28 h-40 rounded-2xl overflow-hidden border border-white/25 shadow-xl bg-black">
            <video
              ref={localVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover scale-x-[-1]"
            />
          </div>
        )}

        {/* DTMF Keypad */}
        {showKeypad && (
          <div className="mt-6 w-full max-w-[260px] rounded-2xl bg-[#111B21]/90 backdrop-blur-md p-4 border border-white/10">
            <div className="h-8 mb-3 text-center text-lg font-mono tabular-nums tracking-widest text-white overflow-hidden">
              {dialedDigits || '·'}
            </div>
            <div className="grid grid-cols-3 gap-2">
              {KEYPAD_KEYS.map((key) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => {
                    setDialedDigits((d) => (d + key).slice(-16));
                    onKeypadDigit(key);
                  }}
                  className="h-11 rounded-xl bg-white/10 hover:bg-white/20 text-base font-semibold transition-colors cursor-pointer"
                >
                  {key}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Call Controls Dock */}
      <footer className="relative z-10 px-4 pb-safe pb-8 pt-4">
        <div className="mx-auto max-w-lg rounded-3xl bg-[#1F2C34]/90 backdrop-blur-md px-4 py-4 border border-white/10">
          <div className="flex items-center justify-around gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={isMuted ? 'Unmute microphone' : 'Mute microphone'}
              className={`flex flex-col items-center gap-1.5 min-w-[56px] cursor-pointer`}
            >
              <span
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                  isMuted ? 'bg-white text-[#111B21]' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </span>
              <span className="text-[11px] text-white/85">{isMuted ? 'Unmute' : 'Mute'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleVideo}
              aria-label={isVideoEnabled ? 'Turn off camera' : 'Turn on camera'}
              className="flex flex-col items-center gap-1.5 min-w-[56px] cursor-pointer"
            >
              <span
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                  isVideoEnabled ? 'bg-white text-[#111B21]' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {isVideoEnabled ? <Video className="w-5 h-5" /> : <VideoOff className="w-5 h-5" />}
              </span>
              <span className="text-[11px] text-white/85">Video</span>
            </button>

            <button
              type="button"
              onClick={onToggleSpeaker}
              aria-label={isSpeakerOn ? 'Turn off speaker' : 'Turn on speaker'}
              className="flex flex-col items-center gap-1.5 min-w-[56px] cursor-pointer"
            >
              <span
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                  !isSpeakerOn ? 'bg-white text-[#111B21]' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {isSpeakerOn ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </span>
              <span className="text-[11px] text-white/85">Speaker</span>
            </button>

            <button
              type="button"
              onClick={onToggleHold}
              aria-label={isOnHold ? 'Resume call' : 'Hold call'}
              className="flex flex-col items-center gap-1.5 min-w-[56px] cursor-pointer"
            >
              <span
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                  isOnHold ? 'bg-amber-400 text-[#111B21]' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {isOnHold ? <Play className="w-5 h-5" /> : <Pause className="w-5 h-5" />}
              </span>
              <span className="text-[11px] text-white/85">{isOnHold ? 'Resume' : 'Hold'}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowKeypad((k) => !k)}
              aria-label="Toggle keypad"
              className="flex flex-col items-center gap-1.5 min-w-[56px] cursor-pointer"
            >
              <span
                className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                  showKeypad ? 'bg-white text-[#111B21]' : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                <Grid3x3 className="w-5 h-5" />
              </span>
              <span className="text-[11px] text-white/85">Keypad</span>
            </button>

            <button
              type="button"
              onClick={onEnd}
              aria-label="End call"
              className="flex flex-col items-center gap-1.5 min-w-[56px] cursor-pointer"
            >
              <span className="w-12 h-12 rounded-full bg-[#EF4444] hover:bg-[#DC2626] flex items-center justify-center transition-colors">
                <PhoneOff className="w-5 h-5 text-white" />
              </span>
              <span className="text-[11px] text-white/85">End</span>
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
