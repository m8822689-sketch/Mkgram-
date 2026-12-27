import React, { useEffect, useRef, useState } from 'react';
import { addDoc, collection, doc, increment, serverTimestamp, Timestamp, updateDoc } from 'firebase/firestore';
import {
  ArrowLeft,
  Camera,
  FolderOpen,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Music2,
  RefreshCw,
  Sparkles,
  Square,
  Video,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { musicEngine } from '../lib/audioEngine';
import {
  compressImageFile,
  getFilterCss,
  PHOTO_FILTERS,
} from '../lib/mediaData';
import { FeedPost, MusicTrack, Profile, ReelItem, StoryItem } from '../types';
import { EqualizerBars, MusicPickerList } from './SharedUI';
import filterPreviewSample from '../assets/images/post_jaipur_palace_1798284083412.jpg';

export type CreateMode = 'post' | 'story' | 'reel';

interface CreateStudioModalProps {
  isOpen: boolean;
  initialMode: CreateMode;
  profile: Profile;
  onClose: () => void;
  onPublished: (mode: CreateMode, note?: string) => void;
  onLocalPublished?: (
    mode: CreateMode,
    item: FeedPost | StoryItem | ReelItem
  ) => void;
}

const MAX_VIDEO_BASE64_LEN = 320000;
const MAX_RECORD_SECONDS = 30;

function pickRecorderMime(): string {
  const candidates = [
    'video/webm;codecs=vp8,opus',
    'video/webm',
    'video/mp4',
  ];
  for (const mime of candidates) {
    if (typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read video file'));
    reader.readAsDataURL(blob);
  });
}

export const CreateStudioModal: React.FC<CreateStudioModalProps> = ({
  isOpen,
  initialMode,
  profile,
  onClose,
  onPublished,
  onLocalPublished,
}) => {
  const [mode, setMode] = useState<CreateMode>(initialMode);
  const [step, setStep] = useState<'capture' | 'edit'>('capture');
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraThumbUrl, setCameraThumbUrl] = useState<string>('');
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);

  const [mediaUrl, setMediaUrl] = useState<string>('');
  const [mediaKind, setMediaKind] = useState<'image' | 'video'>('image');
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [filter, setFilter] = useState<string>('normal');

  const [caption, setCaption] = useState<string>('');
  const [overlayText, setOverlayText] = useState<string>('');
  const [location, setLocation] = useState<string>('');
  const [selectedMusic, setSelectedMusic] = useState<MusicTrack | null>(null);
  const [previewTrackId, setPreviewTrackId] = useState<string | null>(null);
  const [showMusicPicker, setShowMusicPicker] = useState(false);

  const [processing, setProcessing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nativeCamPhotoRef = useRef<HTMLInputElement>(null);
  const nativeCamVideoRef = useRef<HTMLInputElement>(null);

  const stopCamera = () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // ignore
      }
    }
    recorderRef.current = null;
    setIsRecording(false);
    setRecordSec(0);
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraReady(false);
  };

  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      musicEngine.stop();
      setPreviewTrackId(null);
      setStep('capture');
      setMediaUrl('');
      setVideoBlob(null);
      setError(null);
      setShowMusicPicker(false);
      return;
    }
    setMode(initialMode);
    setStep('capture');
    setError(null);
  }, [initialMode, isOpen]);

  useEffect(() => {
    const unsub = musicEngine.subscribe((id) => setPreviewTrackId(id));
    return unsub;
  }, []);

  const requestLiveCamera = async (): Promise<MediaStream | null> => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Live camera is not supported in this browser window. Allow camera access or use Gallery separately.');
      return null;
    }
    try {
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: { ideal: facing } },
          audio: true,
        });
      } catch {
        try {
          stream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: { ideal: facing } },
            audio: false,
          });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false,
          });
        }
      }
      streamRef.current = stream;
      const vid = videoRef.current;
      if (vid) {
        vid.srcObject = stream;
        vid.onloadedmetadata = () => {
          vid.play().catch(() => {});
          setCameraReady(true);
        };
        await vid.play().catch(() => {});
      }
      setCameraReady(true);
      setCameraError(null);
      return stream;
    } catch {
      setCameraError('Camera permission is blocked. Tap "Allow / Start Camera" and accept the browser prompt.');
      return null;
    }
  };

  // Start live camera preview whenever modal is open on capture step
  useEffect(() => {
    if (!isOpen || step !== 'capture') {
      stopCamera();
      return;
    }
    let cancelled = false;
    setCameraThumbUrl('');
    requestLiveCamera().then((stream) => {
      if (cancelled && stream) {
        stream.getTracks().forEach((t) => t.stop());
      }
    });
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [isOpen, step, facing]);

  // Capture a live lightweight snapshot from the camera to preview filters directly on the user's face
  useEffect(() => {
    if (!cameraReady) return;
    const timer = window.setTimeout(() => {
      const vid = videoRef.current;
      if (!vid || !vid.videoWidth || !vid.videoHeight) return;
      try {
        const c = document.createElement('canvas');
        c.width = 140;
        c.height = 140;
        const ctx = c.getContext('2d');
        if (!ctx) return;
        const size = Math.min(vid.videoWidth, vid.videoHeight);
        const sx = (vid.videoWidth - size) / 2;
        const sy = (vid.videoHeight - size) / 2;
        if (facing === 'user') {
          ctx.translate(140, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(vid, sx, sy, size, size, 0, 0, 140, 140);
        setCameraThumbUrl(c.toDataURL('image/jpeg', 0.6));
      } catch {
        // fallback stays on sample photo
      }
    }, 600);
    return () => window.clearTimeout(timer);
  }, [cameraReady, facing]);

  if (!isOpen) return null;

  const handleOpenGallery = () => {
    fileInputRef.current?.click();
  };

  const handleOpenNativeCamera = () => {
    if (mode === 'reel') {
      nativeCamVideoRef.current?.click();
    } else {
      nativeCamPhotoRef.current?.click();
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);

    if (file.type.startsWith('video/')) {
      const objUrl = URL.createObjectURL(file);
      setMediaUrl(objUrl);
      setVideoBlob(file);
      setMediaKind('video');
      stopCamera();
      setStep('edit');
      return;
    }

    if (file.type.startsWith('image/')) {
      setProcessing(true);
      try {
        const compressed = await compressImageFile(file, 920, 0.72);
        setMediaUrl(compressed);
        setVideoBlob(null);
        setMediaKind('image');
        stopCamera();
        setStep('edit');
      } catch (err) {
        setError((err as Error).message || 'Could not load image.');
      } finally {
        setProcessing(false);
      }
      return;
    }

    setError('Please pick a Video (MP4/WebM/MOV) or Photo (JPG/PNG/WebP).');
  };

  const handleCapturePhoto = async () => {
    setError(null);
    const video = videoRef.current;
    if (!video || !cameraReady || !streamRef.current) {
      const started = await requestLiveCamera();
      if (!started) {
        setError('Allow camera permission above to take a photo.');
      }
      return;
    }
    const vw = video.videoWidth || 720;
    const vh = video.videoHeight || 1280;
    const scale = Math.min(1, 900 / Math.max(vw, vh));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(vw * scale);
    canvas.height = Math.round(vh * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const filterCss = getFilterCss(filter);
    ctx.filter = filterCss === 'none' ? 'none' : filterCss;
    if (facing === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.76);
    setMediaUrl(dataUrl);
    setVideoBlob(null);
    setMediaKind('image');
    stopCamera();
    setStep('edit');
  };

  const handleToggleRecordVideo = async () => {
    setError(null);
    if (isRecording) {
      if (recorderRef.current && recorderRef.current.state !== 'inactive') {
        recorderRef.current.stop();
      }
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
      setIsRecording(false);
      return;
    }

    let stream = streamRef.current;
    if (!stream) {
      stream = await requestLiveCamera();
      if (!stream) {
        setError('Camera is blocked — allow camera permission to record video (Gallery is separate).');
        return;
      }
    }

    if (typeof MediaRecorder === 'undefined') {
      setError('Live video recording is not supported on this browser. Please use Chrome/Safari.');
      return;
    }

    try {
      const mimeType = pickRecorderMime();
      const recorder = new MediaRecorder(stream, {
        ...(mimeType ? { mimeType } : {}),
        videoBitsPerSecond: 600_000,
      });
      chunksRef.current = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: mimeType || 'video/webm' });
        if (blob.size === 0) {
          setError('Recording was empty. Try again or pick from Gallery.');
          return;
        }
        const objUrl = URL.createObjectURL(blob);
        setMediaUrl(objUrl);
        setVideoBlob(blob);
        setMediaKind('video');
        stopCamera();
        setStep('edit');
      };
      recorderRef.current = recorder;
      recorder.start(250);
      setIsRecording(true);
      setRecordSec(0);
      timerRef.current = window.setInterval(() => {
        setRecordSec((s) => {
          const next = s + 1;
          if (next >= MAX_RECORD_SECONDS && recorderRef.current?.state === 'recording') {
            recorderRef.current.stop();
            setIsRecording(false);
          }
          return next;
        });
      }, 1000);
    } catch {
      setError('Video recording failed on this browser. Tap Gallery to select a video.');
    }
  };

  const handlePublish = async () => {
    if (!mediaUrl) return;
    setError(null);
    setPublishing(true);
    musicEngine.stop();

    try {
      let finalMediaUrl = mediaUrl;
      let localOnly = false;

      if (mediaKind === 'video' && videoBlob) {
        try {
          const dataUrl = await blobToDataUrl(videoBlob);
          if (dataUrl.length <= MAX_VIDEO_BASE64_LEN) {
            finalMediaUrl = dataUrl;
          } else {
            localOnly = true;
          }
        } catch {
          localOnly = true;
        }
      }

      const commonMusic = {
        musicTrackId: selectedMusic?.id || '',
        musicTitle: (selectedMusic?.title || '').slice(0, 80),
        musicArtist: (selectedMusic?.artist || '').slice(0, 80),
        musicPreviewUrl: (selectedMusic?.previewUrl || '').slice(0, 500),
        musicArtworkUrl: (selectedMusic?.artworkUrl || '').slice(0, 500),
      };

      if (localOnly && onLocalPublished) {
        const localId = `local_vid_${Date.now()}`;
        if (mode === 'post') {
          const item: FeedPost = {
            id: localId,
            authorId: profile.uid,
            authorUsername: profile.username,
            authorDisplayName: profile.displayName,
            authorAvatarColor: profile.avatarColor,
            authorIsVerified: profile.isVerified,
            imageUrl: mediaUrl,
            caption: caption.trim().slice(0, 1000),
            location: location.trim().slice(0, 80),
            filter,
            ...commonMusic,
            likesCount: 0,
            commentsCount: 0,
            visibility: 'public',
            createdAt: Timestamp.now(),
          };
          onLocalPublished('post', item);
        } else if (mode === 'story') {
          const item: StoryItem = {
            id: localId,
            authorId: profile.uid,
            authorUsername: profile.username,
            authorAvatarColor: profile.avatarColor,
            authorIsVerified: profile.isVerified,
            mediaUrl,
            bgGradient: 'linear-gradient(145deg, #0f172a, #1e293b)',
            overlayText: overlayText.trim().slice(0, 240),
            ...commonMusic,
            likesCount: 0,
            visibility: 'public',
            createdAt: Timestamp.now(),
          };
          onLocalPublished('story', item);
        } else {
          const item: ReelItem = {
            id: localId,
            authorId: profile.uid,
            authorUsername: profile.username,
            authorAvatarColor: profile.avatarColor,
            authorIsVerified: profile.isVerified,
            mediaUrl,
            caption: caption.trim().slice(0, 500),
            filter,
            ...commonMusic,
            likesCount: 0,
            commentsCount: 0,
            sharesCount: 0,
            visibility: 'public',
            createdAt: Timestamp.now(),
          };
          onLocalPublished('reel', item);
        }
        onPublished(mode, 'Video live in your feed for this session!');
        resetAndClose();
        return;
      }

      if (mode === 'post') {
        await addDoc(collection(db, 'posts'), {
          authorId: profile.uid,
          authorUsername: profile.username,
          authorDisplayName: profile.displayName,
          authorAvatarColor: profile.avatarColor,
          authorIsVerified: profile.isVerified,
          imageUrl: finalMediaUrl,
          caption: caption.trim().slice(0, 1000),
          location: location.trim().slice(0, 80),
          filter,
          ...commonMusic,
          likesCount: 0,
          commentsCount: 0,
          visibility: 'public',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'posts'));

        await updateDoc(doc(db, 'profiles', profile.uid), {
          postsCount: increment(1),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      } else if (mode === 'story') {
        await addDoc(collection(db, 'stories'), {
          authorId: profile.uid,
          authorUsername: profile.username,
          authorAvatarColor: profile.avatarColor,
          authorIsVerified: profile.isVerified,
          mediaUrl: finalMediaUrl,
          bgGradient: 'linear-gradient(145deg, #0f172a, #1e293b)',
          overlayText: overlayText.trim().slice(0, 240),
          ...commonMusic,
          likesCount: 0,
          visibility: 'public',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'stories'));
      } else {
        await addDoc(collection(db, 'reels'), {
          authorId: profile.uid,
          authorUsername: profile.username,
          authorAvatarColor: profile.avatarColor,
          authorIsVerified: profile.isVerified,
          mediaUrl: finalMediaUrl,
          caption: caption.trim().slice(0, 500),
          filter,
          ...commonMusic,
          likesCount: 0,
          commentsCount: 0,
          sharesCount: 0,
          visibility: 'public',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'reels'));
      }

      onPublished(mode);
      resetAndClose();
    } catch {
      setError('Could not publish right now. Please try again.');
    } finally {
      setPublishing(false);
    }
  };

  const resetAndClose = () => {
    stopCamera();
    musicEngine.stop();
    setCaption('');
    setOverlayText('');
    setLocation('');
    setSelectedMusic(null);
    setFilter('normal');
    setMediaUrl('');
    setVideoBlob(null);
    setShowMusicPicker(false);
    setStep('capture');
    onClose();
  };

  const handlePrimaryShutter = () => {
    if (mode === 'reel') {
      handleToggleRecordVideo();
    } else {
      handleCapturePhoto();
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
      <input
        ref={fileInputRef}
        type="file"
        accept="video/*,image/*"
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={nativeCamPhotoRef}
        type="file"
        accept="image/*"
        capture={facing === 'user' ? 'user' : 'environment'}
        onChange={handleFileChange}
        className="hidden"
      />
      <input
        ref={nativeCamVideoRef}
        type="file"
        accept="video/*"
        capture={facing === 'user' ? 'user' : 'environment'}
        onChange={handleFileChange}
        className="hidden"
      />

      {step === 'capture' ? (
        /* STEP 1: FULL-BLEED DIRECT CAMERA + LIVE FILTERS + GALLERY */
        <div className="relative w-full h-full sm:h-[92dvh] sm:max-w-[440px] sm:rounded-3xl overflow-hidden bg-neutral-950 flex flex-col justify-between">
          {/* Live Camera Viewfinder */}
          <video
            ref={videoRef}
            playsInline
            muted
            autoPlay
            style={{
              filter: getFilterCss(filter),
              transform: facing === 'user' ? 'scaleX(-1)' : 'none',
            }}
            className={`absolute inset-0 w-full h-full object-cover transition-opacity ${
              cameraReady ? 'opacity-100' : 'opacity-0'
            }`}
          />

          {/* Top Bar */}
          <div className="relative z-20 flex items-center justify-between px-4 pt-4 pb-3 bg-gradient-to-b from-black/70 to-transparent pt-safe">
            <button
              type="button"
              onClick={resetAndClose}
              aria-label="Close camera"
              className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>

            {isRecording ? (
              <div className="px-3.5 py-1.5 rounded-full bg-red-600 text-white text-xs font-bold flex items-center gap-2 tabular-nums">
                <span className="w-2 h-2 rounded-full bg-white animate-pulse" />
                0:{recordSec < 10 ? `0${recordSec}` : recordSec} / 0:{MAX_RECORD_SECONDS}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleOpenGallery}
                className="px-3.5 py-1.5 rounded-full bg-black/45 backdrop-blur-md text-white text-xs font-semibold flex items-center gap-1.5 hover:bg-black/65"
              >
                <FolderOpen className="w-3.5 h-3.5" />
                Open Gallery
              </button>
            )}

            <button
              type="button"
              onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))}
              aria-label="Switch camera"
              className="w-10 h-10 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center justify-center"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Center fallback if camera unavailable / permission denied */}
          {!cameraReady && (
            <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center gap-4">
              {processing ? (
                <>
                  <Loader2 className="w-8 h-8 text-white animate-spin" />
                  <p className="text-sm text-white/80 font-medium">Opening media...</p>
                </>
              ) : (
                <>
                  <div className="w-16 h-16 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center text-white">
                    <Video className="w-8 h-8" />
                  </div>
                  <div className="space-y-1 max-w-xs">
                    <h3 className="text-lg font-bold text-white">
                      {mode === 'reel' ? 'Start Video Camera' : 'Start Camera'}
                    </h3>
                    <p className="text-xs text-white/75 leading-relaxed">
                      {cameraError || 'Starting live camera...'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setError(null);
                        requestLiveCamera();
                      }}
                      className="h-11 px-5 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] text-white text-xs font-bold flex items-center gap-2 shadow-lg"
                    >
                      <Camera className="w-4 h-4" />
                      Allow / Start Camera
                    </button>
                    <button
                      type="button"
                      onClick={handleOpenNativeCamera}
                      className="h-11 px-4 rounded-xl bg-white/15 hover:bg-white/25 backdrop-blur-md text-white text-xs font-bold flex items-center gap-1.5 border border-white/25"
                    >
                      <Video className="w-3.5 h-3.5" />
                      Phone Camera
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={handleOpenGallery}
                    className="h-9 px-4 rounded-xl bg-white/10 hover:bg-white/20 text-white/90 text-xs font-semibold flex items-center gap-2 border border-white/15"
                  >
                    <FolderOpen className="w-3.5 h-3.5" />
                    Gallery (Upload Existing Video / Photo)
                  </button>
                </>
              )}
            </div>
          )}

          {/* Bottom Filter Carousel + Shutter + Mode Tabs */}
          <div className="relative z-20 px-4 pb-5 pt-6 bg-gradient-to-t from-black/90 via-black/55 to-transparent space-y-4 pb-safe">
            {error && (
              <p className="text-xs text-red-300 text-center bg-black/60 px-3 py-1.5 rounded-xl">
                {error}
              </p>
            )}

            {/* Live Visual Filter Thumbnail Strip */}
            <div className="flex items-start gap-2.5 overflow-x-auto no-scrollbar py-0.5">
              {PHOTO_FILTERS.map((f) => {
                const active = filter === f.id;
                const thumbSrc = cameraThumbUrl || filterPreviewSample;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFilter(f.id)}
                    className="flex flex-col items-center gap-1 shrink-0 active:scale-95 transition-transform"
                  >
                    <span
                      className={`w-14 h-14 rounded-xl overflow-hidden block border-2 transition-all ${
                        active
                          ? 'border-white scale-105 shadow-lg shadow-white/20'
                          : 'border-white/30 opacity-85'
                      }`}
                    >
                      <img
                        src={thumbSrc}
                        alt={f.label}
                        style={{ filter: f.css }}
                        className="w-full h-full object-cover"
                      />
                    </span>
                    <span
                      className={`text-[10px] font-semibold leading-none ${
                        active ? 'text-white' : 'text-white/70'
                      }`}
                    >
                      {f.label}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Shutter / Record Controls Row */}
            <div className="flex items-center justify-around">
              <button
                type="button"
                onClick={handleOpenGallery}
                aria-label="Choose from phone gallery"
                className="flex flex-col items-center gap-1 text-white"
              >
                <span className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/35 flex items-center justify-center active:scale-95 transition-transform">
                  <ImageIcon className="w-5 h-5" />
                </span>
                <span className="text-[10px] font-semibold">Gallery</span>
              </button>

              <button
                type="button"
                onClick={handlePrimaryShutter}
                aria-label={mode === 'reel' ? (isRecording ? 'Stop recording' : 'Record video') : 'Take photo'}
                className={`w-[76px] h-[76px] rounded-full border-4 flex items-center justify-center transition-transform active:scale-95 ${
                  isRecording ? 'border-red-500' : 'border-white'
                }`}
              >
                {mode === 'reel' ? (
                  isRecording ? (
                    <span className="w-7 h-7 rounded-md bg-red-600 flex items-center justify-center">
                      <Square className="w-4 h-4 fill-white text-white" />
                    </span>
                  ) : (
                    <span className="w-14 h-14 rounded-full bg-red-600" />
                  )
                ) : (
                  <span className="w-14 h-14 rounded-full bg-white" />
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  if (mode === 'story' || mode === 'post') setMode('reel');
                  else setMode('post');
                }}
                aria-label="Switch photo or video mode"
                className="flex flex-col items-center gap-1 text-white"
              >
                <span className="w-12 h-12 rounded-2xl bg-white/15 backdrop-blur-md border border-white/35 flex items-center justify-center active:scale-95 transition-transform">
                  {mode === 'reel' ? <Camera className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                </span>
                <span className="text-[10px] font-semibold">
                  {mode === 'reel' ? 'Photo' : 'Video'}
                </span>
              </button>
            </div>

            {/* Clean Mode Selector */}
            <div className="flex items-center justify-center gap-6">
              {(['post', 'story', 'reel'] as CreateMode[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => {
                    if (!isRecording) setMode(tab);
                  }}
                  className={`text-xs uppercase tracking-wider font-bold transition-colors ${
                    mode === tab ? 'text-white' : 'text-white/45 hover:text-white/75'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>
        </div>
      ) : (
        /* STEP 2: PREVIEW, FILTER, REAL-TIME SONG & SHARE */
        <div className="w-full h-full sm:h-[92dvh] sm:max-w-[500px] sm:rounded-3xl bg-white dark:bg-neutral-900 overflow-hidden flex flex-col">
          {/* Top Bar */}
          <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 shrink-0 pt-safe">
            <button
              type="button"
              onClick={() => {
                musicEngine.stop();
                setStep('capture');
              }}
              aria-label="Back to camera and gallery"
              className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-800 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-800"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            <h2 className="text-sm font-bold text-neutral-950 dark:text-white capitalize">
              Share {mode}
            </h2>

            <button
              type="button"
              disabled={publishing}
              onClick={handlePublish}
              className="px-4 py-1.5 rounded-lg bg-[#0095F6] hover:bg-[#0081d6] disabled:opacity-50 text-white text-xs font-bold"
            >
              {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Share'}
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-4">
            {/* Selected Media Preview */}
            <div
              className={`relative mx-auto overflow-hidden rounded-2xl bg-black flex items-center justify-center ${
                mode === 'post' ? 'aspect-square max-w-[300px]' : 'aspect-[9/14] max-w-[235px]'
              }`}
            >
              {mediaKind === 'video' ? (
                <video
                  src={mediaUrl}
                  autoPlay
                  loop
                  controls
                  playsInline
                  style={{ filter: getFilterCss(filter) }}
                  className="w-full h-full object-cover"
                />
              ) : (
                <img
                  src={mediaUrl}
                  alt="Preview"
                  style={{ filter: getFilterCss(filter) }}
                  className="w-full h-full object-cover"
                />
              )}

              {mode === 'story' && overlayText.trim() && (
                <div className="absolute inset-x-4 top-1/2 -translate-y-1/2 text-center pointer-events-none">
                  <p className="inline-block px-3.5 py-2 rounded-xl bg-black/55 backdrop-blur-xs text-white text-sm font-bold leading-snug">
                    {overlayText}
                  </p>
                </div>
              )}

              {selectedMusic && (
                <div className="absolute bottom-3 left-3 right-3 flex items-center gap-2 px-3 py-2 rounded-xl bg-black/65 backdrop-blur-md text-white pointer-events-none">
                  <div
                    className="w-7 h-7 rounded-md flex items-center justify-center shrink-0 overflow-hidden"
                    style={{ background: selectedMusic.coverGradient }}
                  >
                    {selectedMusic.artworkUrl ? (
                      <img
                        src={selectedMusic.artworkUrl}
                        alt={selectedMusic.title}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <Music2 className="w-3.5 h-3.5 text-white" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold truncate leading-tight">{selectedMusic.title}</p>
                    <p className="text-[10px] text-white/75 truncate leading-tight">{selectedMusic.artist}</p>
                  </div>
                  <EqualizerBars active={previewTrackId === selectedMusic.id} />
                </div>
              )}
            </div>

            {/* Visual Filter Photo Preview Strip */}
            <div className="space-y-2">
              <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5 px-1">
                <Sparkles className="w-3.5 h-3.5" />
                Filters Preview
              </span>
              <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
                {PHOTO_FILTERS.map((f) => {
                  const active = filter === f.id;
                  return (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setFilter(f.id)}
                      className="flex flex-col items-center gap-1 shrink-0 active:scale-95 transition-transform"
                    >
                      <span
                        className={`w-16 h-16 rounded-xl overflow-hidden block border-2 bg-neutral-100 dark:bg-neutral-800 ${
                          active
                            ? 'border-[#0095F6] shadow-sm'
                            : 'border-neutral-200 dark:border-neutral-700'
                        }`}
                      >
                        {mediaKind === 'image' && mediaUrl ? (
                          <img
                            src={mediaUrl}
                            alt={f.label}
                            style={{ filter: f.css }}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <img
                            src={filterPreviewSample}
                            alt={f.label}
                            style={{ filter: f.css }}
                            className="w-full h-full object-cover"
                          />
                        )}
                      </span>
                      <span
                        className={`text-[11px] font-semibold leading-none ${
                          active
                            ? 'text-[#0095F6]'
                            : 'text-neutral-600 dark:text-neutral-400'
                        }`}
                      >
                        {f.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Caption / Story Text */}
            {mode === 'story' ? (
              <input
                type="text"
                maxLength={240}
                value={overlayText}
                onChange={(e) => setOverlayText(e.target.value)}
                placeholder="Write text on your story..."
                className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
              />
            ) : (
              <div className="space-y-2.5">
                <textarea
                  rows={2}
                  maxLength={mode === 'reel' ? 500 : 1000}
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  placeholder={mode === 'reel' ? 'Write a reel caption...' : 'Write a caption...'}
                  className="w-full p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6] resize-none"
                />
                {mode === 'post' && (
                  <div className="relative">
                    <MapPin className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      maxLength={80}
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      placeholder="Add location..."
                      className="w-full h-10 pl-10 pr-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
                    />
                  </div>
                )}
              </div>
            )}

            {/* Add Real-Time Music Button / Picker */}
            {!showMusicPicker && !selectedMusic ? (
              <button
                type="button"
                onClick={() => setShowMusicPicker(true)}
                className="w-full h-11 rounded-xl border border-neutral-200 dark:border-neutral-700 bg-neutral-50 dark:bg-neutral-800 text-sm font-semibold text-neutral-900 dark:text-white flex items-center justify-center gap-2"
              >
                <Music2 className="w-4 h-4 text-[#0095F6]" />
                Add Song (Bhojpuri, Hindi, Punjabi &amp; more)
              </button>
            ) : (
              <MusicPickerList
                selectedTrackId={selectedMusic?.id ?? null}
                previewTrackId={previewTrackId}
                onSelect={(track) => {
                  setSelectedMusic(track);
                  if (track) musicEngine.play(track.id, track.previewUrl);
                  else musicEngine.stop();
                }}
                onPreview={(track) => musicEngine.toggle(track.id, track.previewUrl)}
              />
            )}

            <button
              type="button"
              onClick={handleOpenGallery}
              className="w-full h-10 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-600 dark:text-neutral-300 flex items-center justify-center gap-1.5"
            >
              <FolderOpen className="w-3.5 h-3.5" />
              Pick another Video / Photo from Gallery
            </button>

            {error && <p className="text-xs text-red-600 dark:text-red-400 px-1">{error}</p>}
          </div>
        </div>
      )}
    </div>
  );
};
