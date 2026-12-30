import { useCallback, useEffect, useRef, useState } from 'react';
import type { CallSession, CallType, UserProfile } from '../types/chat';

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  ],
};

function createToneEngine() {
  let ctx: AudioContext | null = null;
  let timer: number | null = null;

  const start = (kind: 'ringing' | 'dialing') => {
    stop();
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      ctx = new AudioCtx();
      const beep = () => {
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = kind === 'ringing' ? 440 : 425;
        gain.gain.value = 0.04;
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        setTimeout(() => {
          try {
            osc.stop();
          } catch {
            // ignored
          }
        }, kind === 'ringing' ? 700 : 450);
      };
      beep();
      timer = window.setInterval(beep, kind === 'ringing' ? 2400 : 2800);
    } catch {
      // Browser autoplay policy blocked tone; safe to ignore
    }
  };

  const playDtmf = (digit: string) => {
    const freqs: Record<string, [number, number]> = {
      '1': [697, 1209], '2': [697, 1336], '3': [697, 1477],
      '4': [770, 1209], '5': [770, 1336], '6': [770, 1477],
      '7': [852, 1209], '8': [852, 1336], '9': [852, 1477],
      '*': [941, 1209], '0': [941, 1336], '#': [941, 1477],
    };
    const pair = freqs[digit];
    if (!pair) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const localCtx = new AudioCtx();
      const gain = localCtx.createGain();
      gain.gain.value = 0.05;
      gain.connect(localCtx.destination);
      for (const f of pair) {
        const osc = localCtx.createOscillator();
        osc.frequency.value = f;
        osc.connect(gain);
        osc.start();
        setTimeout(() => {
          try {
            osc.stop();
          } catch {
            // ignored
          }
        }, 120);
      }
      setTimeout(() => void localCtx.close(), 220);
    } catch {
      // safe ignore
    }
  };

  const stop = () => {
    if (timer !== null) {
      clearInterval(timer);
      timer = null;
    }
    if (ctx) {
      void ctx.close().catch(() => {});
      ctx = null;
    }
  };

  return { start, stop, playDtmf };
}

interface UseWebRTCOptions {
  currentUser: UserProfile | null;
  sessionToken: string | null;
  onCallLogged?: (session: CallSession) => void;
}

export function useWebRTC({ currentUser, sessionToken, onCallLogged }: UseWebRTCOptions) {
  const [activeCall, setActiveCall] = useState<CallSession | null>(null);
  const [incomingCall, setIncomingCall] = useState<CallSession | null>(null);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStream, setRemoteStream] = useState<MediaStream | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoEnabled, setIsVideoEnabled] = useState(true);
  const [isSpeakerOn, setIsSpeakerOn] = useState(true);
  const [isOnHold, setIsOnHold] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [durationSec, setDurationSec] = useState(0);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);
  const [isMinimized, setIsMinimized] = useState(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const toneRef = useRef(createToneEngine());
  const localStreamRef = useRef<MediaStream | null>(null);
  const durationRef = useRef(0);
  const simConnectTimerRef = useRef<number | null>(null);
  const activeCallRef = useRef<CallSession | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    durationRef.current = durationSec;
  }, [durationSec]);

  const cleanupMedia = useCallback(() => {
    toneRef.current.stop();
    if (simConnectTimerRef.current !== null) {
      clearTimeout(simConnectTimerRef.current);
      simConnectTimerRef.current = null;
    }
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    pendingIceRef.current = [];
    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsOnHold(false);
    setIsMinimized(false);
    setMediaNotice(null);
    setDurationSec(0);
  }, []);

  // Call duration timer while active
  useEffect(() => {
    if (!activeCall || activeCall.status !== 'active' || isOnHold) return;
    const interval = window.setInterval(() => {
      setDurationSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [activeCall, isOnHold]);

  const acquireMedia = useCallback(async (type: CallType, cameraFacing: 'user' | 'environment' = 'user') => {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setMediaNotice('Microphone/camera is unavailable in this browser. Call controls remain active.');
      return null;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
        video: type === 'video' ? { facingMode: cameraFacing } : false,
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      setIsVideoEnabled(type === 'video');
      setMediaNotice(null);
      return stream;
    } catch {
      setMediaNotice('Camera or microphone access was declined. Allow permissions in your browser settings for live audio/video.');
      setIsVideoEnabled(false);
      return null;
    }
  }, []);

  const authHeaders = useCallback(
    () => ({
      'Content-Type': 'application/json',
      ...(sessionToken ? { Authorization: `Bearer ${sessionToken}` } : {}),
    }),
    [sessionToken],
  );

  // Incoming SSE signaling handlers invoked by App.tsx
  const handleIncomingCallEvent = useCallback((call: CallSession) => {
    if (activeCallRef.current) return;
    setIncomingCall(call);
    toneRef.current.start('ringing');
  }, []);

  const handleCallAnsweredEvent = useCallback(
    async (data: { callId: string; answer: RTCSessionDescriptionInit; status: string }) => {
      if (activeCallRef.current?.id !== data.callId) return;
      toneRef.current.stop();
      setActiveCall((prev) => (prev && prev.id === data.callId ? { ...prev, status: 'active' } : prev));
      const pc = pcRef.current;
      if (pc && !pc.currentRemoteDescription && data.answer) {
        try {
          await pc.setRemoteDescription(new RTCSessionDescription(data.answer));
          for (const cand of pendingIceRef.current) {
            await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
          }
          pendingIceRef.current = [];
        } catch {
          // ignored
        }
      }
    },
    [],
  );

  const handleCallIceEvent = useCallback(
    async (data: { callId: string; candidate: string; sdpMid: string | null; sdpMLineIndex: number | null }) => {
      if (activeCallRef.current?.id !== data.callId) return;
      const init: RTCIceCandidateInit = {
        candidate: data.candidate,
        sdpMid: data.sdpMid,
        sdpMLineIndex: data.sdpMLineIndex,
      };
      const pc = pcRef.current;
      if (pc && pc.currentRemoteDescription) {
        await pc.addIceCandidate(new RTCIceCandidate(init)).catch(() => {});
      } else {
        pendingIceRef.current.push(init);
      }
    },
    [],
  );

  const handleCallEndedEvent = useCallback(
    (data: { callId: string; call?: CallSession; status: CallSession['status']; durationSec: number }) => {
      setIncomingCall((prev) => {
        if (prev?.id === data.callId) {
          toneRef.current.stop();
          return null;
        }
        return prev;
      });
      if (activeCallRef.current?.id === data.callId) {
        const current = activeCallRef.current;
        cleanupMedia();
        setActiveCall(null);
        onCallLogged?.(data.call || { ...current, status: data.status, durationSec: data.durationSec });
      }
    },
    [cleanupMedia, onCallLogged],
  );

  const startCall = useCallback(
    async (
      callee: { uid: string; displayName: string; avatarUrl: string; phoneE164?: string },
      type: CallType,
      isRealPeer: boolean,
    ): Promise<{ ok: boolean; error?: string }> => {
      if (!currentUser) return { ok: false, error: 'Sign in first to place a call.' };
      cleanupMedia();

      // Local preview call simulation using real device microphone/camera
      if (!isRealPeer || !sessionToken) {
        const callId = `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const session: CallSession = {
          id: callId,
          callerId: currentUser.uid,
          calleeId: callee.uid,
          participantIds: [currentUser.uid, callee.uid],
          callerName: currentUser.displayName,
          callerAvatar: currentUser.avatarUrl,
          calleeName: callee.displayName,
          calleeAvatar: callee.avatarUrl,
          type,
          status: 'ringing',
          durationSec: 0,
          createdAtMs: Date.now(),
          isLocalSimulation: true,
        };
        setActiveCall(session);
        setDurationSec(0);
        setIsVideoEnabled(type === 'video');
        toneRef.current.start('dialing');
        await acquireMedia(type, 'user');
        simConnectTimerRef.current = window.setTimeout(() => {
          toneRef.current.stop();
          setActiveCall((prev) => (prev && prev.id === callId ? { ...prev, status: 'active' } : prev));
        }, 1600);
        return { ok: true };
      }

      // Real multi-user WebRTC signaling over AM CHATS server
      const stream = await acquireMedia(type, 'user');
      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;
      const incomingRemote = new MediaStream();
      setRemoteStream(incomingRemote);

      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }
      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => incomingRemote.addTrack(track));
        setRemoteStream(new MediaStream(incomingRemote.getTracks()));
      };

      const queuedLocalIce: Array<{ candidate: string; sdpMid: string | null; sdpMLineIndex: number | null }> = [];
      let serverCallId = '';

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        const payload = {
          candidate: event.candidate.candidate,
          sdpMid: event.candidate.sdpMid ?? null,
          sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
        };
        if (serverCallId) {
          void fetch(`/api/calls/${encodeURIComponent(serverCallId)}/ice`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify(payload),
          }).catch(() => {});
        } else {
          queuedLocalIce.push(payload);
        }
      };

      try {
        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: type === 'video',
        });
        await pc.setLocalDescription(offer);

        const res = await fetch('/api/calls', {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            calleeId: callee.phoneE164 ? '' : callee.uid,
            calleePhoneE164: callee.phoneE164 || '',
            type,
            offer: { type: offer.type, sdp: offer.sdp || '' },
          }),
        });
        const json = (await res.json()) as { call?: CallSession; calleeOnline?: boolean; error?: string };
        if (!res.ok || !json.call) {
          cleanupMedia();
          return { ok: false, error: json.error || 'Unable to place call.' };
        }

        serverCallId = json.call.id;
        setActiveCall(json.call);
        setDurationSec(0);
        setIsVideoEnabled(type === 'video');
        toneRef.current.start('dialing');

        if (!json.calleeOnline) {
          setMediaNotice('Ringing — recipient may be offline. They will see the call when they open AM CHATS.');
        }

        for (const ice of queuedLocalIce) {
          void fetch(`/api/calls/${encodeURIComponent(serverCallId)}/ice`, {
            method: 'POST',
            headers: authHeaders(),
            body: JSON.stringify(ice),
          }).catch(() => {});
        }

        return { ok: true };
      } catch {
        cleanupMedia();
        return { ok: false, error: 'Network error while connecting your call.' };
      }
    },
    [currentUser, sessionToken, cleanupMedia, acquireMedia, authHeaders],
  );

  const startCallByPhone = useCallback(
    async (phoneE164: string, type: CallType): Promise<{ ok: boolean; error?: string }> => {
      if (!sessionToken) {
        return startCall(
          {
            uid: `phone_${phoneE164}`,
            displayName: phoneE164,
            avatarUrl: '',
            phoneE164,
          },
          type,
          false,
        );
      }
      return startCall(
        {
          uid: '',
          displayName: phoneE164,
          avatarUrl: '',
          phoneE164,
        },
        type,
        true,
      );
    },
    [sessionToken, startCall],
  );

  const answerIncomingCall = useCallback(async () => {
    if (!incomingCall || !currentUser || !sessionToken) return;
    const call = incomingCall;
    setIncomingCall(null);
    toneRef.current.stop();
    setActiveCall({ ...call, status: 'active' });
    setDurationSec(0);
    setIsVideoEnabled(call.type === 'video');

    const stream = await acquireMedia(call.type, 'user');
    try {
      const pc = new RTCPeerConnection(ICE_SERVERS);
      pcRef.current = pc;
      const incomingRemote = new MediaStream();
      setRemoteStream(incomingRemote);

      if (stream) {
        stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      }

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => incomingRemote.addTrack(track));
        setRemoteStream(new MediaStream(incomingRemote.getTracks()));
      };

      pc.onicecandidate = (event) => {
        if (!event.candidate) return;
        void fetch(`/api/calls/${encodeURIComponent(call.id)}/ice`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid ?? null,
            sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
          }),
        }).catch(() => {});
      };

      if (call.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(call.offer));
        for (const cand of pendingIceRef.current) {
          await pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
        }
        pendingIceRef.current = [];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await fetch(`/api/calls/${encodeURIComponent(call.id)}/answer`, {
          method: 'POST',
          headers: authHeaders(),
          body: JSON.stringify({ answer: { type: answer.type, sdp: answer.sdp || '' } }),
        });
      }
    } catch {
      setMediaNotice('Could not complete the WebRTC handshake.');
    }
  }, [incomingCall, currentUser, sessionToken, acquireMedia, authHeaders]);

  const declineIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    const call = incomingCall;
    setIncomingCall(null);
    toneRef.current.stop();
    if (sessionToken) {
      await fetch(`/api/calls/${encodeURIComponent(call.id)}/end`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ status: 'declined', durationSec: 0 }),
      }).catch(() => {});
    }
    onCallLogged?.({ ...call, status: 'declined', durationSec: 0 });
  }, [incomingCall, sessionToken, authHeaders, onCallLogged]);

  const endCall = useCallback(async () => {
    const call = activeCallRef.current;
    const finalDur = durationRef.current;
    cleanupMedia();
    setActiveCall(null);
    if (!call) return;
    const endedStatus: CallSession['status'] = call.status === 'ringing' ? 'missed' : 'ended';
    if (!call.isLocalSimulation && sessionToken) {
      await fetch(`/api/calls/${encodeURIComponent(call.id)}/end`, {
        method: 'POST',
        headers: authHeaders(),
        body: JSON.stringify({ status: endedStatus, durationSec: finalDur }),
      }).catch(() => {});
    }
    onCallLogged?.({ ...call, status: endedStatus, durationSec: finalDur });
  }, [cleanupMedia, sessionToken, authHeaders, onCallLogged]);

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      localStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = !next && !isOnHold;
      });
      return next;
    });
  }, [isOnHold]);

  const toggleVideo = useCallback(async () => {
    if (!localStreamRef.current) {
      const s = await acquireMedia('video', facingMode);
      if (s) setIsVideoEnabled(true);
      return;
    }
    const existing = localStreamRef.current.getVideoTracks();
    if (existing.length === 0) {
      const s = await acquireMedia('video', facingMode);
      if (s && pcRef.current) {
        s.getVideoTracks().forEach((t) => pcRef.current?.addTrack(t, s));
      }
      return;
    }
    setIsVideoEnabled((prev) => {
      const next = !prev;
      existing.forEach((track) => {
        track.enabled = next;
      });
      return next;
    });
  }, [acquireMedia, facingMode]);

  const flipCamera = useCallback(async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    if (!isVideoEnabled) return;
    try {
      const newStream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { facingMode: nextFacing },
      });
      const newTrack = newStream.getVideoTracks()[0];
      if (newTrack && localStreamRef.current) {
        const oldTrack = localStreamRef.current.getVideoTracks()[0];
        if (oldTrack) {
          localStreamRef.current.removeTrack(oldTrack);
          oldTrack.stop();
        }
        localStreamRef.current.addTrack(newTrack);
        const sender = pcRef.current?.getSenders().find((s) => s.track?.kind === 'video');
        if (sender) await sender.replaceTrack(newTrack);
        setLocalStream(new MediaStream(localStreamRef.current.getTracks()));
      }
    } catch {
      setMediaNotice('Unable to switch camera on this device.');
    }
  }, [facingMode, isVideoEnabled]);

  const toggleHold = useCallback(() => {
    setIsOnHold((prev) => {
      const next = !prev;
      localStreamRef.current?.getAudioTracks().forEach((track) => {
        track.enabled = !next && !isMuted;
      });
      return next;
    });
  }, [isMuted]);

  const toggleSpeaker = useCallback(() => {
    setIsSpeakerOn((prev) => !prev);
  }, []);

  const pressKeypadDigit = useCallback((digit: string) => {
    toneRef.current.playDtmf(digit);
  }, []);

  useEffect(() => {
    return () => {
      cleanupMedia();
    };
  }, [cleanupMedia]);

  return {
    activeCall,
    incomingCall,
    localStream,
    remoteStream,
    isMuted,
    isVideoEnabled,
    isSpeakerOn,
    isOnHold,
    durationSec,
    mediaNotice,
    isMinimized,
    setIsMinimized,
    startCall,
    startCallByPhone,
    answerIncomingCall,
    declineIncomingCall,
    endCall,
    toggleMute,
    toggleVideo,
    flipCamera,
    toggleHold,
    toggleSpeaker,
    pressKeypadDigit,
    handleIncomingCallEvent,
    handleCallAnsweredEvent,
    handleCallIceEvent,
    handleCallEndedEvent,
  };
}
