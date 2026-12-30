import { useCallback, useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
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
  isFirebaseAuthenticated: boolean;
  onCallLogged?: (session: CallSession) => void;
}

export function useWebRTC({ currentUser, isFirebaseAuthenticated, onCallLogged }: UseWebRTCOptions) {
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
  const callUnsubsRef = useRef<Array<() => void>>([]);
  const simConnectTimerRef = useRef<number | null>(null);
  const activeCallRef = useRef<CallSession | null>(null);

  useEffect(() => {
    activeCallRef.current = activeCall;
  }, [activeCall]);

  useEffect(() => {
    durationRef.current = durationSec;
  }, [durationSec]);

  const clearCallListeners = useCallback(() => {
    callUnsubsRef.current.forEach((unsub) => unsub());
    callUnsubsRef.current = [];
  }, []);

  const cleanupMedia = useCallback(() => {
    toneRef.current.stop();
    if (simConnectTimerRef.current !== null) {
      clearTimeout(simConnectTimerRef.current);
      simConnectTimerRef.current = null;
    }
    clearCallListeners();
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((track) => track.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
    setRemoteStream(null);
    setIsMuted(false);
    setIsOnHold(false);
    setIsMinimized(false);
    setMediaNotice(null);
    setDurationSec(0);
  }, [clearCallListeners]);

  // Listen for incoming Firestore WebRTC calls
  useEffect(() => {
    if (!isFirebaseAuthenticated || !currentUser?.uid) return;
    const uid = currentUser.uid;
    const callsQuery = query(
      collection(db, 'calls'),
      where('participantIds', 'array-contains', uid),
      limit(20),
    );

    const unsub = onSnapshot(
      callsQuery,
      (snapshot) => {
        snapshot.docChanges().forEach((change) => {
          const data = change.doc.data() as Record<string, unknown>;
          const status = String(data.status || '');
          const calleeId = String(data.calleeId || '');
          const session: CallSession = {
            id: change.doc.id,
            callerId: String(data.callerId || ''),
            calleeId,
            participantIds: Array.isArray(data.participantIds) ? (data.participantIds as string[]) : [],
            callerName: String(data.callerName || 'Unknown'),
            callerAvatar: String(data.callerAvatar || ''),
            calleeName: String(data.calleeName || 'Unknown'),
            calleeAvatar: String(data.calleeAvatar || ''),
            type: data.type === 'video' ? 'video' : 'audio',
            status: (status as CallSession['status']) || 'ringing',
            offer: data.offer as CallSession['offer'],
            answer: data.answer as CallSession['answer'],
            durationSec: typeof data.durationSec === 'number' ? data.durationSec : 0,
            createdAtMs:
              (data.createdAt as { toMillis?: () => number } | undefined)?.toMillis?.() || Date.now(),
          };

          if (status === 'ringing' && calleeId === uid && !activeCallRef.current) {
            setIncomingCall(session);
            toneRef.current.start('ringing');
          } else if (['ended', 'declined', 'missed'].includes(status)) {
            setIncomingCall((prev) => {
              if (prev?.id === session.id) {
                toneRef.current.stop();
                return null;
              }
              return prev;
            });
            if (activeCallRef.current?.id === session.id) {
              cleanupMedia();
              setActiveCall(null);
              onCallLogged?.(session);
            }
          }
        });
      },
      (err) => {
        handleFirestoreError(err, OperationType.LIST, 'calls');
      },
    );

    return () => unsub();
  }, [isFirebaseAuthenticated, currentUser?.uid, cleanupMedia, onCallLogged]);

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

  const startCall = useCallback(
    async (callee: { uid: string; displayName: string; avatarUrl: string }, type: CallType, isRealPeer: boolean) => {
      if (!currentUser) return;
      cleanupMedia();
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
        isLocalSimulation: !isRealPeer || !isFirebaseAuthenticated,
      };
      setActiveCall(session);
      setDurationSec(0);
      setIsVideoEnabled(type === 'video');
      toneRef.current.start('dialing');

      const stream = await acquireMedia(type, 'user');

      // Local preview / offline call session using real local media
      if (!isRealPeer || !isFirebaseAuthenticated) {
        simConnectTimerRef.current = window.setTimeout(() => {
          toneRef.current.stop();
          setActiveCall((prev) => (prev && prev.id === callId ? { ...prev, status: 'active' } : prev));
        }, 1600);
        return;
      }

      // Real multi-user WebRTC signaling via Firestore
      try {
        const callDocRef = doc(db, 'calls', callId);
        await setDoc(callDocRef, {
          id: callId,
          callerId: currentUser.uid,
          calleeId: callee.uid,
          participantIds: [currentUser.uid, callee.uid],
          callerName: currentUser.displayName.slice(0, 80),
          callerAvatar: currentUser.avatarUrl.slice(0, 512),
          calleeName: callee.displayName.slice(0, 80),
          calleeAvatar: callee.avatarUrl.slice(0, 512),
          type,
          status: 'ringing',
          durationSec: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });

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

        pc.onicecandidate = async (event) => {
          if (event.candidate) {
            const candId = `cand_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
            await setDoc(doc(db, 'calls', callId, 'callerCandidates', candId), {
              candidate: event.candidate.candidate,
              sdpMid: event.candidate.sdpMid ?? null,
              sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
              senderId: currentUser.uid,
              createdAt: serverTimestamp(),
            }).catch(() => {});
          }
        };

        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: type === 'video',
        });
        await pc.setLocalDescription(offer);

        await updateDoc(callDocRef, {
          offer: { type: offer.type, sdp: offer.sdp || '' },
          updatedAt: serverTimestamp(),
        });

        const unsubCall = onSnapshot(
          callDocRef,
          (snap) => {
            const d = snap.data();
            if (!d) return;
            if (d.answer && !pc.currentRemoteDescription) {
              toneRef.current.stop();
              void pc.setRemoteDescription(new RTCSessionDescription(d.answer));
            }
            if (d.status === 'active') {
              toneRef.current.stop();
              setActiveCall((prev) => (prev && prev.id === callId ? { ...prev, status: 'active' } : prev));
            }
          },
          (err) => handleFirestoreError(err, OperationType.GET, `calls/${callId}`),
        );

        const unsubCalleeCand = onSnapshot(
          collection(db, 'calls', callId, 'calleeCandidates'),
          (snap) => {
            snap.docChanges().forEach((ch) => {
              if (ch.type === 'added') {
                const c = ch.doc.data();
                void pc.addIceCandidate(
                  new RTCIceCandidate({
                    candidate: c.candidate,
                    sdpMid: c.sdpMid,
                    sdpMLineIndex: c.sdpMLineIndex,
                  }),
                ).catch(() => {});
              }
            });
          },
          (err) => handleFirestoreError(err, OperationType.LIST, `calls/${callId}/calleeCandidates`),
        );

        callUnsubsRef.current.push(unsubCall, unsubCalleeCand);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `calls/${callId}`);
      }
    },
    [currentUser, isFirebaseAuthenticated, cleanupMedia, acquireMedia],
  );

  const answerIncomingCall = useCallback(async () => {
    if (!incomingCall || !currentUser) return;
    const call = incomingCall;
    setIncomingCall(null);
    toneRef.current.stop();
    setActiveCall({ ...call, status: 'active' });
    setDurationSec(0);
    setIsVideoEnabled(call.type === 'video');

    const stream = await acquireMedia(call.type, 'user');
    try {
      const callDocRef = doc(db, 'calls', call.id);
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

      pc.onicecandidate = async (event) => {
        if (event.candidate) {
          const candId = `cand_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
          await setDoc(doc(db, 'calls', call.id, 'calleeCandidates', candId), {
            candidate: event.candidate.candidate,
            sdpMid: event.candidate.sdpMid ?? null,
            sdpMLineIndex: event.candidate.sdpMLineIndex ?? null,
            senderId: currentUser.uid,
            createdAt: serverTimestamp(),
          }).catch(() => {});
        }
      };

      if (call.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(call.offer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        await updateDoc(callDocRef, {
          answer: { type: answer.type, sdp: answer.sdp || '' },
          status: 'active',
          updatedAt: serverTimestamp(),
        });
      }

      const unsubCallerCand = onSnapshot(
        collection(db, 'calls', call.id, 'callerCandidates'),
        (snap) => {
          snap.docChanges().forEach((ch) => {
            if (ch.type === 'added') {
              const c = ch.doc.data();
              void pc.addIceCandidate(
                new RTCIceCandidate({
                  candidate: c.candidate,
                  sdpMid: c.sdpMid,
                  sdpMLineIndex: c.sdpMLineIndex,
                }),
              ).catch(() => {});
            }
          });
        },
        (err) => handleFirestoreError(err, OperationType.LIST, `calls/${call.id}/callerCandidates`),
      );
      callUnsubsRef.current.push(unsubCallerCand);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `calls/${call.id}`);
    }
  }, [incomingCall, currentUser, acquireMedia]);

  const declineIncomingCall = useCallback(async () => {
    if (!incomingCall) return;
    const call = incomingCall;
    setIncomingCall(null);
    toneRef.current.stop();
    if (isFirebaseAuthenticated) {
      await updateDoc(doc(db, 'calls', call.id), {
        status: 'declined',
        durationSec: 0,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    onCallLogged?.({ ...call, status: 'declined', durationSec: 0 });
  }, [incomingCall, isFirebaseAuthenticated, onCallLogged]);

  const endCall = useCallback(async () => {
    const call = activeCallRef.current;
    const finalDur = durationRef.current;
    cleanupMedia();
    setActiveCall(null);
    if (!call) return;
    const endedStatus: CallSession['status'] = call.status === 'ringing' ? 'missed' : 'ended';
    if (!call.isLocalSimulation && isFirebaseAuthenticated) {
      await updateDoc(doc(db, 'calls', call.id), {
        status: endedStatus,
        durationSec: finalDur,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    onCallLogged?.({ ...call, status: endedStatus, durationSec: finalDur });
  }, [cleanupMedia, isFirebaseAuthenticated, onCallLogged]);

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

  // Also export addDoc reference usage cleanup so lint stays clean
  void addDoc;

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
    answerIncomingCall,
    declineIncomingCall,
    endCall,
    toggleMute,
    toggleVideo,
    flipCamera,
    toggleHold,
    toggleSpeaker,
    pressKeypadDigit,
  };
}
