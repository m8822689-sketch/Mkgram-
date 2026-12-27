import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Heart,
  Loader2,
  MessageCircle,
  Music2,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { musicEngine } from '../lib/audioEngine';
import { formatTimeAgo, isVideoUrl } from '../lib/mediaData';
import { StoryItem, UserRole } from '../types';
import { Avatar, EqualizerBars, OwnerTag, resolveAvatarFrame, RoleTag, VerifiedBadge } from './SharedUI';

interface StoryViewerProps {
  stories: StoryItem[];
  initialIndex: number;
  currentUid: string;
  ownerUid?: string;
  rolesByUid?: Record<string, UserRole | undefined>;
  onClose: () => void;
  onLike: (story: StoryItem) => void;
  onDelete: (story: StoryItem) => void;
  onReplyDM: (story: StoryItem, text: string) => Promise<void>;
  onOpenDM: (authorUid: string, authorUsername: string) => void;
  onVisitProfile?: (authorId: string, username: string, avatarColor?: string, isVerified?: boolean) => void;
}

const STORY_DURATION_MS = 6500;
const QUICK_REACTIONS = ['❤️', '🔥', '😍', '😂', '👏', '🙌'];

export const StoryViewer: React.FC<StoryViewerProps> = ({
  stories,
  initialIndex,
  currentUid,
  ownerUid,
  rolesByUid,
  onClose,
  onLike,
  onDelete,
  onReplyDM,
  onOpenDM,
  onVisitProfile,
}) => {
  const [index, setIndex] = useState(initialIndex);
  const [progress, setProgress] = useState(0);
  const [muted, setMuted] = useState(false);
  const [likedIds, setLikedIds] = useState<Set<string>>(new Set());
  const [replyText, setReplyText] = useState('');
  const [replyFocused, setReplyFocused] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentNotice, setSentNotice] = useState<string | null>(null);
  const [heartBurst, setHeartBurst] = useState(false);
  const [emojiBurst, setEmojiBurst] = useState<string | null>(null);

  const elapsedRef = useRef(0);
  const lastTapRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const story = stories[index];
  const isOwnStory = story ? story.authorId === currentUid : false;
  const isPaused = replyFocused || sending;

  useEffect(() => {
    elapsedRef.current = 0;
    setProgress(0);
    setReplyText('');
    setReplyFocused(false);
    setSentNotice(null);
  }, [index, story?.id]);

  useEffect(() => {
    if (!story) {
      onClose();
      return;
    }
    if (story.musicTrackId && !muted) {
      musicEngine.play(story.musicTrackId, story.musicPreviewUrl);
    } else {
      musicEngine.stop();
    }
  }, [index, story?.id, story?.musicTrackId, story?.musicPreviewUrl, muted, onClose]);

  useEffect(() => {
    if (!story || isPaused) return;
    let lastTick = Date.now();
    const timer = window.setInterval(() => {
      const now = Date.now();
      elapsedRef.current += now - lastTick;
      lastTick = now;
      const pct = Math.min(100, (elapsedRef.current / STORY_DURATION_MS) * 100);
      setProgress(pct);
      if (elapsedRef.current >= STORY_DURATION_MS) {
        if (index < stories.length - 1) {
          setIndex((i) => i + 1);
        } else {
          onClose();
        }
      }
    }, 60);
    return () => {
      window.clearInterval(timer);
    };
  }, [index, story?.id, isPaused, stories.length, onClose]);

  useEffect(() => {
    return () => {
      musicEngine.stop();
    };
  }, []);

  if (!story) return null;

  const isLiked = likedIds.has(story.id);

  const handleLikeTap = () => {
    setLikedIds((prev) => {
      const next = new Set(prev);
      if (next.has(story.id)) return prev;
      next.add(story.id);
      return next;
    });
    if (!isLiked) onLike(story);
    setHeartBurst(true);
    window.setTimeout(() => setHeartBurst(false), 720);
  };

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      handleLikeTap();
    }
    lastTapRef.current = now;
  };

  const sendReply = async (message: string, emoji?: string) => {
    const clean = message.trim();
    if (!clean || sending || isOwnStory) return;
    setSending(true);
    try {
      await onReplyDM(story, clean);
      setReplyText('');
      setReplyFocused(false);
      inputRef.current?.blur();
      if (emoji) {
        setEmojiBurst(emoji);
        window.setTimeout(() => setEmojiBurst(null), 900);
      }
      setSentNotice(`Message sent to @${story.authorUsername}`);
      window.setTimeout(() => setSentNotice(null), 2200);
    } catch {
      setSentNotice('Could not send message right now');
      window.setTimeout(() => setSentNotice(null), 2200);
    } finally {
      setSending(false);
    }
  };

  const handleSubmitReply = (e: React.FormEvent) => {
    e.preventDefault();
    sendReply(replyText);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex items-center justify-center">
      <div
        className="relative w-full h-full sm:h-[92vh] sm:max-w-[420px] sm:rounded-2xl overflow-hidden bg-neutral-950 flex flex-col"
        style={!story.mediaUrl ? { background: story.bgGradient } : undefined}
      >
        {/* Background Media */}
        {story.mediaUrl && (
          isVideoUrl(story.mediaUrl) ? (
            <video
              src={story.mediaUrl}
              autoPlay
              loop
              muted={muted}
              playsInline
              onClick={handleMediaTap}
              className="absolute inset-0 w-full h-full object-cover"
            />
          ) : (
            <img
              src={story.mediaUrl}
              alt={story.overlayText || story.authorUsername}
              onClick={handleMediaTap}
              className="absolute inset-0 w-full h-full object-cover animate-ken-burns"
            />
          )
        )}

        {/* Top & bottom scrims */}
        <div className="absolute inset-x-0 top-0 h-32 bg-gradient-to-b from-black/75 to-transparent pointer-events-none" />
        <div className="absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-black/85 via-black/45 to-transparent pointer-events-none" />

        {/* Progress bars */}
        <div className="absolute top-3 inset-x-3 flex gap-1 z-20 pt-safe">
          {stories.map((s, i) => (
            <div key={s.id} className="h-[3px] flex-1 rounded-full bg-white/30 overflow-hidden">
              <div
                className="h-full bg-white rounded-full transition-all duration-75"
                style={{
                  width: i < index ? '100%' : i === index ? `${progress}%` : '0%',
                }}
              />
            </div>
          ))}
        </div>

        {/* Header */}
        <div className="absolute top-6 inset-x-3 flex items-center justify-between gap-3 z-20 pt-safe">
          <button
            type="button"
            onClick={() => {
              if (onVisitProfile) {
                onClose();
                onVisitProfile(story.authorId, story.authorUsername, story.authorAvatarColor, story.authorIsVerified);
              }
            }}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <Avatar
              initials={story.authorUsername}
              color={story.authorAvatarColor}
              size="sm"
              frame={resolveAvatarFrame(Boolean(ownerUid && story.authorId === ownerUid), rolesByUid?.[story.authorId])}
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1 flex-wrap">
                <span className="text-sm font-bold text-white truncate">{story.authorUsername}</span>
                {story.authorIsVerified && <VerifiedBadge size={14} />}
                {ownerUid && story.authorId === ownerUid ? (
                  <OwnerTag compact className="text-amber-300 dark:text-amber-300" />
                ) : (
                  <RoleTag role={rolesByUid?.[story.authorId]} compact className={rolesByUid?.[story.authorId] === 'admin' ? 'text-sky-300' : 'text-emerald-300'} />
                )}
                <span className="text-xs text-white/75 ml-1">
                  {formatTimeAgo(story.createdAt?.toDate?.())}
                </span>
              </div>
              {story.musicTitle && (
                <div className="flex items-center gap-1.5 text-[11px] text-white/90 mt-0.5">
                  <Music2 className="w-3 h-3 shrink-0" />
                  <span className="truncate max-w-[175px]">
                    {story.musicTitle} · {story.musicArtist}
                  </span>
                </div>
              )}
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {story.musicTrackId && (
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                aria-label={muted ? 'Unmute story music' : 'Mute story music'}
                className="w-9 h-9 rounded-full bg-black/35 text-white flex items-center justify-center"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
            )}
            {isOwnStory && (
              <button
                type="button"
                onClick={() => onDelete(story)}
                aria-label="Delete story"
                className="w-9 h-9 rounded-full bg-black/35 text-white flex items-center justify-center"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close story"
              className="w-9 h-9 rounded-full bg-black/35 text-white flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Left / Right tap zones */}
        <button
          type="button"
          onClick={() => setIndex((i) => Math.max(0, i - 1))}
          aria-label="Previous story"
          className="absolute inset-y-24 left-0 w-1/4 z-10 cursor-pointer flex items-center justify-start pl-2 opacity-0 hover:opacity-100 transition-opacity"
        >
          <span className="w-8 h-8 rounded-full bg-black/40 text-white hidden sm:flex items-center justify-center">
            <ChevronLeft className="w-5 h-5" />
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            if (index < stories.length - 1) setIndex((i) => i + 1);
            else onClose();
          }}
          aria-label="Next story"
          className="absolute inset-y-24 right-0 w-1/4 z-10 cursor-pointer flex items-center justify-end pr-2 opacity-0 hover:opacity-100 transition-opacity"
        >
          <span className="w-8 h-8 rounded-full bg-black/40 text-white hidden sm:flex items-center justify-center">
            <ChevronRight className="w-5 h-5" />
          </span>
        </button>

        {/* Center Text Overlay */}
        {story.overlayText && (
          <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 text-center z-10 pointer-events-none">
            <p className="inline-block px-4 py-2.5 rounded-2xl bg-black/50 backdrop-blur-xs text-white text-lg font-bold leading-snug">
              {story.overlayText}
            </p>
          </div>
        )}

        {/* Double-tap heart burst / emoji burst */}
        {heartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <Heart className="w-24 h-24 fill-[#FF3040] text-[#FF3040] drop-shadow-2xl animate-heart-pop" />
          </div>
        )}
        {emojiBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-20">
            <span className="text-7xl drop-shadow-2xl animate-heart-pop">{emojiBurst}</span>
          </div>
        )}

        {/* Sent Confirmation Toast */}
        {sentNotice && (
          <div className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/80 backdrop-blur-md text-white text-xs font-semibold whitespace-nowrap animate-slide-up">
            <Check className="w-3.5 h-3.5 text-emerald-400" />
            <span>{sentNotice}</span>
          </div>
        )}

        {/* Bottom Music + Quick Reactions + Like + Real-Time DM Bar */}
        <div className="absolute bottom-4 inset-x-3 z-20 space-y-2.5 pb-safe">
          {/* Music tag row */}
          {story.musicTitle && !replyFocused && (
            <div className="flex items-center">
              <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-md text-white min-w-0">
                <EqualizerBars active={!muted} />
                <span className="text-[11px] font-semibold truncate max-w-[220px]">
                  {story.musicTitle}
                </span>
              </div>
            </div>
          )}

          {/* Quick Emoji Reactions when replying */}
          {!isOwnStory && replyFocused && (
            <div className="flex items-center justify-between px-3 py-2 rounded-2xl bg-black/70 backdrop-blur-md animate-slide-up">
              {QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => sendReply(emoji, emoji)}
                  className="w-10 h-10 rounded-full hover:bg-white/15 flex items-center justify-center text-2xl active:scale-125 transition-transform"
                  aria-label={`React ${emoji}`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          )}

          {/* Main Action Bar: Reply DM input + Like + Standalone DM button */}
          {isOwnStory ? (
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-1.5 px-3.5 h-11 rounded-full bg-black/45 backdrop-blur-md text-white">
                <Heart className={`w-5 h-5 ${isLiked ? 'fill-[#FF3040] text-[#FF3040]' : 'text-white'}`} />
                <span className="text-xs font-semibold tabular-nums">
                  {story.likesCount + (isLiked ? 1 : 0)} likes
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenDM(story.authorId, story.authorUsername);
                }}
                className="flex items-center gap-1.5 px-4 h-11 rounded-full bg-[#0095F6] text-white text-xs font-bold shadow-sm"
              >
                <MessageCircle className="w-4 h-4" />
                DM
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <form
                onSubmit={handleSubmitReply}
                className="flex-1 flex items-center gap-1.5 h-11 pl-4 pr-1.5 rounded-full border border-white/45 bg-black/40 backdrop-blur-md focus-within:border-white"
              >
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={500}
                  value={replyText}
                  onFocus={() => setReplyFocused(true)}
                  onBlur={() => setReplyFocused(false)}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Message @${story.authorUsername}...`}
                  className="flex-1 min-w-0 bg-transparent text-xs text-white placeholder:text-white/75 focus:outline-none"
                />
                {replyText.trim() && (
                  <button
                    type="submit"
                    disabled={sending}
                    aria-label="Send story reply"
                    className="w-8 h-8 rounded-full bg-[#0095F6] text-white flex items-center justify-center shrink-0 active:scale-95 transition-transform"
                  >
                    {sending ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Send className="w-3.5 h-3.5" />
                    )}
                  </button>
                )}
              </form>

              <button
                type="button"
                onClick={handleLikeTap}
                aria-label="Like story"
                className="h-11 px-3 rounded-full bg-black/45 backdrop-blur-md text-white flex items-center gap-1 active:scale-90 transition-transform shrink-0"
              >
                <Heart
                  className={`w-5 h-5 ${
                    isLiked ? 'fill-[#FF3040] text-[#FF3040]' : 'text-white'
                  }`}
                />
                <span className="text-xs font-semibold tabular-nums">
                  {story.likesCount + (isLiked ? 1 : 0)}
                </span>
              </button>

              {!replyFocused && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDM(story.authorId, story.authorUsername);
                  }}
                  aria-label="Open DM chat"
                  className="h-11 px-3.5 rounded-full bg-[#0095F6] text-white text-xs font-bold flex items-center gap-1.5 active:scale-90 transition-transform shrink-0"
                >
                  <MessageCircle className="w-4 h-4" />
                  DM
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
