import React, { useEffect, useRef, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  Mic,
  MicOff,
  Phone,
  PhoneOff,
  Video,
  VideoOff,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { Avatar } from './SharedUI';

export interface CallPeer {
  uid: string;
  username: string;
  displayName?: string;
  avatarInitials: string;
  avatarColor?: string;
}

export interface ActiveCallSession {
  mode: 'outgoing' | 'incoming';
  callType: 'audio' | 'video';
  peer: CallPeer;
  callId?: string;
  offerSdp?: string;
}

interface CallOverlayProps {
  currentUid: string;
  currentUsername: string;
  currentAvatarColor?: string;
  session: ActiveCallSession;
  onClose: () => void;
  onToast: (msg: string) => void;
}

const ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function formatCallDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m < 10 ? '0' : ''}${m}:${s < 10 ? '0' : ''}${s}`;
}

export const CallOverlay: React.FC<CallOverlayProps> = ({
  currentUid,
  currentUsername,
  currentAvatarColor,
  session,
  onClose,
  onToast,
}) => {
  const [status, setStatus] = useState<'ringing' | 'connecting' | 'connected' | 'ended'>(
    'ringing'
  );
  const [muted, setMuted] = useState(false);
  const [videoEnabled, setVideoEnabled] = useState(session.callType === 'video');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [mediaNotice, setMediaNotice] = useState<string | null>(null);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const callIdRef = useRef<string | null>(session.callId || null);
  const closedRef = useRef(false);
  const ringTimerRef = useRef<number | null>(null);
  const calleeCandUnsubRef = useRef<(() => void) | null>(null);

  const cleanupMedia = () => {
    if (ringTimerRef.current !== null) {
      window.clearInterval(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    if (calleeCandUnsubRef.current) {
      calleeCandUnsubRef.current();
      calleeCandUnsubRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.close();
      } catch {
        // ignore
      }
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
  };

  const endCall = async (finalStatus: 'ended' | 'declined' = 'ended') => {
    if (closedRef.current) return;
    closedRef.current = true;
    setStatus('ended');
    cleanupMedia();
    if (callIdRef.current) {
      await updateDoc(doc(db, 'calls', callIdRef.current), {
        status: finalStatus,
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
    window.setTimeout(onClose, 500);
  };

  const playSoftRingtone = () => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const beep = () => {
        if (closedRef.current || status !== 'ringing') return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 440;
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.6);
      };
      beep();
      ringTimerRef.current = window.setInterval(beep, 2200);
    } catch {
      // autoplay blocked — silent visual ring
    }
  };

  const setupPeerConnection = async (callId: string, role: 'caller' | 'callee') => {
    const pc = new RTCPeerConnection(ICE_SERVERS);
    pcRef.current = pc;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: session.callType === 'video',
      });
      localStreamRef.current = stream;
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      if (localVideoRef.current && session.callType === 'video') {
        localVideoRef.current.srcObject = stream;
      }
    } catch {
      setMediaNotice('Microphone/Camera permission blocked — allow access to speak.');
    }

    pc.ontrack = (event) => {
      const [remoteStream] = event.streams;
      if (remoteVideoRef.current && remoteStream) {
        remoteVideoRef.current.srcObject = remoteStream;
      }
    };

    pc.onicecandidate = (event) => {
      if (!event.candidate) return;
      addDoc(collection(db, 'calls', callId, 'candidates'), {
        senderId: currentUid,
        role,
        candidate: JSON.stringify(event.candidate.toJSON()),
        sdpMid: event.candidate.sdpMid || '',
        sdpMLineIndex: event.candidate.sdpMLineIndex ?? 0,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'connected') {
        setStatus('connected');
      } else if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        endCall('ended');
      }
    };

    return pc;
  };

  // Start outgoing call automatically
  useEffect(() => {
    if (session.mode !== 'outgoing') {
      playSoftRingtone();
      return () => cleanupMedia();
    }

    let unsubCall: (() => void) | null = null;
    let unsubCand: (() => void) | null = null;

    const startOutgoing = async () => {
      try {
        const callDocRef = await addDoc(collection(db, 'calls'), {
          callerId: currentUid,
          calleeId: session.peer.uid,
          callerUsername: currentUsername.slice(0, 40),
          calleeUsername: session.peer.username.slice(0, 40),
          callerAvatarColor: currentAvatarColor || '',
          type: session.callType,
          status: 'ringing',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        callIdRef.current = callDocRef.id;
        playSoftRingtone();

        const pc = await setupPeerConnection(callDocRef.id, 'caller');
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);

        await updateDoc(callDocRef, {
          offerSdp: (offer.sdp || '').slice(0, 20000),
          updatedAt: serverTimestamp(),
        });

        unsubCall = onSnapshot(callDocRef, async (snap) => {
          const data = snap.data();
          if (!data || closedRef.current) return;
          if (data.status === 'declined' || data.status === 'ended') {
            onToast(data.status === 'declined' ? 'Call declined' : 'Call ended');
            closedRef.current = true;
            setStatus('ended');
            cleanupMedia();
            window.setTimeout(onClose, 500);
            return;
          }
          if (data.answerSdp && pc.currentRemoteDescription === null) {
            if (ringTimerRef.current !== null) {
              window.clearInterval(ringTimerRef.current);
              ringTimerRef.current = null;
            }
            setStatus('connecting');
            await pc.setRemoteDescription({ type: 'answer', sdp: String(data.answerSdp) }).catch(() => {});
          }
        });

        unsubCand = onSnapshot(
          query(collection(db, 'calls', callDocRef.id, 'candidates'), where('role', '==', 'callee')),
          (snap) => {
            snap.docChanges().forEach((change) => {
              if (change.type === 'added') {
                try {
                  const cand = JSON.parse(change.doc.data().candidate);
                  pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
                } catch {
                  // ignore malformed candidate
                }
              }
            });
          }
        );
      } catch {
        setMediaNotice('Could not place call right now. Check connection.');
      }
    };

    startOutgoing();
    return () => {
      unsubCall?.();
      unsubCand?.();
      cleanupMedia();
    };
  }, []);

  // Listen for caller ending incoming call before answer
  useEffect(() => {
    if (session.mode !== 'incoming' || !session.callId) return;
    const unsub = onSnapshot(doc(db, 'calls', session.callId), (snap) => {
      const data = snap.data();
      if (!data || closedRef.current) return;
      if (data.status === 'ended' || data.status === 'declined') {
        closedRef.current = true;
        setStatus('ended');
        cleanupMedia();
        window.setTimeout(onClose, 400);
      }
    });
    return unsub;
  }, [session.mode, session.callId, onClose]);

  // Call duration timer
  useEffect(() => {
    if (status !== 'connected') return;
    const t = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(t);
  }, [status]);

  const handleAnswerIncoming = async () => {
    if (!session.callId) return;
    if (ringTimerRef.current !== null) {
      window.clearInterval(ringTimerRef.current);
      ringTimerRef.current = null;
    }
    setStatus('connecting');
    try {
      const pc = await setupPeerConnection(session.callId, 'callee');
      if (session.offerSdp) {
        await pc.setRemoteDescription({ type: 'offer', sdp: session.offerSdp });
      }
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      await updateDoc(doc(db, 'calls', session.callId), {
        status: 'accepted',
        answerSdp: (answer.sdp || '').slice(0, 20000),
        updatedAt: serverTimestamp(),
      });

      calleeCandUnsubRef.current = onSnapshot(
        query(collection(db, 'calls', session.callId, 'candidates'), where('role', '==', 'caller')),
        (snap) => {
          snap.docChanges().forEach((change) => {
            if (change.type === 'added') {
              try {
                const cand = JSON.parse(change.doc.data().candidate);
                pc.addIceCandidate(new RTCIceCandidate(cand)).catch(() => {});
              } catch {
                // ignore
              }
            }
          });
        }
      );
      setStatus('connected');
    } catch {
      onToast('Could not connect call');
      endCall('ended');
    }
  };

  const toggleMute = () => {
    const next = !muted;
    setMuted(next);
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
  };

  const toggleVideo = () => {
    const next = !videoEnabled;
    setVideoEnabled(next);
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = next;
    });
  };

  const statusText =
    status === 'connected'
      ? formatCallDuration(elapsedSec)
      : status === 'connecting'
      ? 'Connecting...'
      : status === 'ended'
      ? 'Call ended'
      : session.mode === 'incoming'
      ? `Incoming ${session.callType === 'video' ? 'video' : 'voice'} call...`
      : 'Ringing...';

  return (
    <div className="fixed inset-0 z-[60] bg-gradient-to-b from-neutral-900 via-neutral-950 to-black text-white flex flex-col items-center justify-between p-6 pt-safe pb-safe">
      {/* Remote video stream */}
      <video
        ref={remoteVideoRef}
        autoPlay
        playsInline
        className={`absolute inset-0 w-full h-full object-cover ${
          session.callType === 'video' && status === 'connected' ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />
      <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75 pointer-events-none" />

      {/* Local PiP video */}
      {session.callType === 'video' && (
        <video
          ref={localVideoRef}
          autoPlay
          muted
          playsInline
          className={`absolute top-14 right-4 z-20 w-24 h-36 rounded-2xl object-cover border border-white/30 shadow-xl bg-neutral-900 ${
            videoEnabled ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}

      {/* Top Info */}
      <div className="relative z-10 flex flex-col items-center text-center mt-10 space-y-3">
        <div className={status === 'ringing' ? 'animate-pulse' : ''}>
          <Avatar
            initials={session.peer.avatarInitials}
            color={session.peer.avatarColor}
            size="xl"
          />
        </div>
        <div>
          <h2 className="text-2xl font-bold tracking-tight">@{session.peer.username}</h2>
          <p className="text-sm text-white/75 mt-1">{statusText}</p>
        </div>
        {mediaNotice && (
          <p className="text-xs text-amber-300 max-w-xs bg-black/50 px-3 py-1.5 rounded-xl">
            {mediaNotice}
          </p>
        )}
      </div>

      {/* Bottom Controls */}
      <div className="relative z-10 mb-8 flex items-center justify-center gap-5">
        {session.mode === 'incoming' && status === 'ringing' ? (
          <>
            <button
              type="button"
              onClick={() => endCall('declined')}
              aria-label="Decline call"
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
            <button
              type="button"
              onClick={handleAnswerIncoming}
              aria-label="Answer call"
              className="w-16 h-16 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform"
            >
              {session.callType === 'video' ? (
                <Video className="w-7 h-7" />
              ) : (
                <Phone className="w-7 h-7" />
              )}
            </button>
          </>
        ) : (
          <>
            <button
              type="button"
              onClick={toggleMute}
              aria-label={muted ? 'Unmute microphone' : 'Mute microphone'}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                muted ? 'bg-white text-neutral-950' : 'bg-white/20 text-white backdrop-blur-md'
              }`}
            >
              {muted ? <MicOff className="w-6 h-6" /> : <Mic className="w-6 h-6" />}
            </button>

            {session.callType === 'video' && (
              <button
                type="button"
                onClick={toggleVideo}
                aria-label={videoEnabled ? 'Turn camera off' : 'Turn camera on'}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-colors ${
                  !videoEnabled ? 'bg-white text-neutral-950' : 'bg-white/20 text-white backdrop-blur-md'
                }`}
              >
                {videoEnabled ? <Video className="w-6 h-6" /> : <VideoOff className="w-6 h-6" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => endCall('ended')}
              aria-label="End call"
              className="w-16 h-16 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-lg active:scale-95 transition-transform"
            >
              <PhoneOff className="w-7 h-7" />
            </button>
          </>
        )}
      </div>
    </div>
  );
};
