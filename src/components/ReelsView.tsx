import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Flag,
  Heart,
  MessageCircle,
  Music2,
  Send,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { musicEngine } from '../lib/audioEngine';
import { looksLikeImageOrGifUrl } from '../lib/gifData';
import { formatCount, getFilterCss, isVideoUrl } from '../lib/mediaData';
import { FeedComment, ReelItem, UserRole } from '../types';
import { GifPicker, SelectedGif } from './GifPicker';
import { Avatar, EqualizerBars, OwnerTag, ResilientImage, resolveAvatarFrame, RoleTag, VerifiedBadge } from './SharedUI';

interface ReelsViewProps {
  reels: ReelItem[];
  currentUid: string;
  ownerUid?: string;
  rolesByUid?: Record<string, UserRole | undefined>;
  followingIds: string[];
  likedIds: Set<string>;
  commentsByReel: Record<string, FeedComment[]>;
  onToggleLike: (reel: ReelItem) => void;
  onToggleFollow: (authorId: string) => void;
  onVisitProfile: (authorId: string, username: string, avatarColor?: string, isVerified?: boolean) => void;
  onShare: (reel: ReelItem) => void;
  onAddComment: (reel: ReelItem, text: string, gif?: SelectedGif) => Promise<void>;
  onLoadComments: (reelId: string) => void;
  onDeleteReel: (reel: ReelItem) => void;
  onReportReel?: (reel: ReelItem) => void;
  onOpenCreateReel: () => void;
}

export const ReelsView: React.FC<ReelsViewProps> = ({
  reels,
  currentUid,
  ownerUid,
  rolesByUid,
  followingIds,
  likedIds,
  commentsByReel,
  onToggleLike,
  onToggleFollow,
  onVisitProfile,
  onShare,
  onAddComment,
  onLoadComments,
  onDeleteReel,
  onReportReel,
  onOpenCreateReel,
}) => {
  const [muted, setMuted] = useState(true);
  const [activeIndex, setActiveIndex] = useState(0);
  const [burstReelId, setBurstReelId] = useState<string | null>(null);
  const [commentReel, setCommentReel] = useState<ReelItem | null>(null);
  const [commentText, setCommentText] = useState('');
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [selectedGif, setSelectedGif] = useState<SelectedGif | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const lastTapRef = useRef<number>(0);

  const activeReel = reels[activeIndex];

  useEffect(() => {
    if (!activeReel?.musicTrackId || muted) {
      musicEngine.stop();
      return;
    }
    musicEngine.play(activeReel.musicTrackId, activeReel.musicPreviewUrl);
    return () => {
      musicEngine.stop();
    };
  }, [activeReel?.id, activeReel?.musicTrackId, activeReel?.musicPreviewUrl, muted]);

  const handleScroll = () => {
    const el = containerRef.current;
    if (!el || el.clientHeight === 0) return;
    const idx = Math.round(el.scrollTop / el.clientHeight);
    if (idx !== activeIndex && idx >= 0 && idx < reels.length) {
      setActiveIndex(idx);
    }
  };

  const handleTap = (reel: ReelItem) => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      setBurstReelId(reel.id);
      if (!likedIds.has(reel.id)) onToggleLike(reel);
      window.setTimeout(() => setBurstReelId(null), 780);
    } else if (reel.musicTrackId) {
      setMuted((m) => !m);
    }
    lastTapRef.current = now;
  };

  const handleOpenComments = (reel: ReelItem) => {
    setCommentReel(reel);
    setShowGifPicker(false);
    setSelectedGif(null);
    onLoadComments(reel.id);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentReel || (!commentText.trim() && !selectedGif) || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(commentReel, commentText.trim(), selectedGif || undefined);
      setCommentText('');
      setSelectedGif(null);
      setShowGifPicker(false);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCommentPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    const pasted = e.clipboardData?.getData('text')?.trim() || '';
    if (looksLikeImageOrGifUrl(pasted)) {
      e.preventDefault();
      setSelectedGif({ url: pasted, title: 'GIF' });
      setShowGifPicker(false);
    }
  };

  return (
    <div className="relative h-[calc(100dvh-108px)] md:h-[calc(100dvh-24px)] md:my-3 w-full max-w-[440px] mx-auto bg-black md:rounded-2xl overflow-hidden">
      {/* Top floating header */}
      <div className="absolute top-0 inset-x-0 z-20 flex items-center justify-between px-4 py-3 bg-gradient-to-b from-black/65 to-transparent pointer-events-none">
        <span className="text-base font-bold text-white tracking-tight">Reels</span>
        <div className="flex items-center gap-2 pointer-events-auto">
          <button
            type="button"
            onClick={() => setMuted((m) => !m)}
            aria-label={muted ? 'Unmute reels music' : 'Mute reels music'}
            className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-sm text-white flex items-center justify-center"
          >
            {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenCreateReel}
            className="h-9 px-3 rounded-full bg-white text-neutral-950 text-xs font-bold flex items-center gap-1.5 shadow-sm active:scale-95 transition-transform whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5" />
            New Reel
          </button>
        </div>
      </div>

      {/* Vertical snap feed */}
      {reels.length === 0 ? (
        <div className="h-full flex flex-col items-center justify-center text-white/80 p-8 text-center gap-3">
          <p className="text-sm font-semibold">No reels yet</p>
          <button
            type="button"
            onClick={onOpenCreateReel}
            className="px-4 py-2 rounded-xl bg-[#0095F6] text-white text-xs font-bold"
          >
            Create First Reel
          </button>
        </div>
      ) : (
        <div
          ref={containerRef}
          onScroll={handleScroll}
          className="h-full w-full overflow-y-scroll snap-y snap-mandatory no-scrollbar"
        >
          {reels.map((reel, idx) => {
            const liked = likedIds.has(reel.id);
            const canDelete = reel.authorId === currentUid;
            return (
              <section
                key={reel.id}
                onClick={() => handleTap(reel)}
                className="relative h-full w-full snap-start shrink-0 overflow-hidden bg-neutral-950 select-none cursor-pointer"
              >
                {isVideoUrl(reel.mediaUrl) ? (
                  <video
                    src={reel.mediaUrl}
                    autoPlay
                    loop
                    muted={muted || idx !== activeIndex}
                    playsInline
                    style={{ filter: getFilterCss(reel.filter) }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ResilientImage
                    src={reel.mediaUrl}
                    alt={reel.caption || `Reel by ${reel.authorUsername}`}
                    filterCss={getFilterCss(reel.filter)}
                    className={`w-full h-full object-cover ${idx === activeIndex ? 'animate-ken-burns' : ''}`}
                  />
                )}

                {/* Bottom contrast scrim */}
                <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-black/85 via-black/40 to-transparent pointer-events-none" />

                {burstReelId === reel.id && (
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <Heart className="w-24 h-24 fill-white text-white drop-shadow-xl animate-heart-pop" />
                  </div>
                )}

                {/* Right action rail */}
                <div
                  className="absolute right-3 bottom-6 flex flex-col items-center gap-4 z-10"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => onToggleLike(reel)}
                    aria-label={liked ? 'Unlike reel' : 'Like reel'}
                    className="flex flex-col items-center gap-1 text-white active:scale-90 transition-transform"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center">
                      <Heart
                        className={`w-6 h-6 ${liked ? 'fill-[#FF3040] text-[#FF3040]' : 'text-white'}`}
                      />
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums">
                      {formatCount(reel.likesCount)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenComments(reel)}
                    aria-label="Reel comments"
                    className="flex flex-col items-center gap-1 text-white active:scale-90 transition-transform"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center">
                      <MessageCircle className="w-6 h-6" />
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums">
                      {formatCount(reel.commentsCount)}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onShare(reel)}
                    aria-label="Share reel"
                    className="flex flex-col items-center gap-1 text-white active:scale-90 transition-transform"
                  >
                    <span className="w-11 h-11 rounded-full bg-black/35 backdrop-blur-xs flex items-center justify-center">
                      <Send className="w-5 h-5" />
                    </span>
                    <span className="text-[11px] font-semibold tabular-nums">
                      {formatCount(reel.sharesCount)}
                    </span>
                  </button>

                  {!canDelete && onReportReel && (
                    <button
                      type="button"
                      onClick={() => onReportReel(reel)}
                      aria-label="Report reel"
                      className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-xs text-white/85 hover:text-amber-400 flex items-center justify-center"
                    >
                      <Flag className="w-4 h-4" />
                    </button>
                  )}

                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => onDeleteReel(reel)}
                      aria-label="Delete reel"
                      className="w-10 h-10 rounded-full bg-black/35 backdrop-blur-xs text-white/85 hover:text-red-400 flex items-center justify-center"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}

                  {reel.musicTitle && (
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      aria-label="Toggle reel audio"
                      className="relative w-9 h-9 rounded-lg border-2 border-white/80 overflow-hidden bg-gradient-to-br from-[#f58529] to-[#8134af] flex items-center justify-center"
                    >
                      {reel.musicArtworkUrl && (
                        <img
                          src={reel.musicArtworkUrl}
                          alt={reel.musicTitle}
                          className="absolute inset-0 w-full h-full object-cover opacity-80"
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center">
                        <EqualizerBars active={!muted && idx === activeIndex} />
                      </span>
                    </button>
                  )}
                </div>

                {/* Bottom left creator info & music */}
                <div
                  className="absolute left-4 right-16 bottom-6 z-10 text-white space-y-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onVisitProfile(reel.authorId, reel.authorUsername, reel.authorAvatarColor, reel.authorIsVerified)
                      }
                      className="flex items-center gap-2 min-w-0 text-left"
                    >
                      <Avatar
                        initials={reel.authorUsername}
                        color={reel.authorAvatarColor}
                        size="sm"
                        frame={resolveAvatarFrame(Boolean(ownerUid && reel.authorId === ownerUid), rolesByUid?.[reel.authorId])}
                      />
                      <span className="text-sm font-bold truncate">{reel.authorUsername}</span>
                      {reel.authorIsVerified && <VerifiedBadge size={14} />}
                      {ownerUid && reel.authorId === ownerUid ? (
                        <OwnerTag compact className="text-amber-300 dark:text-amber-300" />
                      ) : (
                        <RoleTag role={rolesByUid?.[reel.authorId]} compact className={rolesByUid?.[reel.authorId] === 'admin' ? 'text-sky-300' : 'text-emerald-300'} />
                      )}
                    </button>
                    {!canDelete && (
                      <button
                        type="button"
                        onClick={() => onToggleFollow(reel.authorId)}
                        className={`px-2.5 py-0.5 rounded-lg text-[11px] font-bold border transition-colors shrink-0 ${
                          followingIds.includes(reel.authorId)
                            ? 'border-white/50 bg-white/15 text-white'
                            : 'border-white bg-transparent text-white hover:bg-white/20'
                        }`}
                      >
                        {followingIds.includes(reel.authorId) ? 'Following' : 'Follow'}
                      </button>
                    )}
                  </div>

                  {reel.caption && (
                    <p className="text-xs text-white/95 line-clamp-2 leading-relaxed">
                      {reel.caption}
                    </p>
                  )}

                  {reel.musicTitle && (
                    <button
                      type="button"
                      onClick={() => setMuted((m) => !m)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur-sm text-[11px] font-medium text-white max-w-full"
                    >
                      <Music2 className="w-3 h-3 shrink-0" />
                      <span className="truncate">
                        {reel.musicTitle} · {reel.musicArtist}
                      </span>
                    </button>
                  )}
                </div>
              </section>
            );
          })}
        </div>
      )}

      {/* Comments Bottom Sheet */}
      {commentReel && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-end justify-center"
          onClick={() => setCommentReel(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] max-h-[65dvh] bg-white dark:bg-neutral-900 rounded-t-3xl flex flex-col overflow-hidden animate-slide-up"
          >
            <div className="flex items-center justify-between px-4 py-3 border-b border-neutral-200 dark:border-neutral-800">
              <span className="text-sm font-bold text-neutral-950 dark:text-white">Comments</span>
              <button
                type="button"
                onClick={() => setCommentReel(null)}
                aria-label="Close comments"
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
              {(commentsByReel[commentReel.id] || []).length === 0 ? (
                <p className="text-xs text-neutral-400 text-center py-6">
                  No comments yet. Be the first to comment.
                </p>
              ) : (
                (commentsByReel[commentReel.id] || []).map((c) => (
                  <div key={c.id} className="text-xs text-neutral-800 dark:text-neutral-200 space-y-1.5">
                    <div>
                      <span className="font-bold mr-1 inline-flex items-center gap-1">
                        {c.authorUsername}
                        {c.authorIsVerified && <VerifiedBadge size={11} />}
                      </span>
                      {c.text && <span>{c.text}</span>}
                    </div>
                    {c.gifUrl && (
                      <div className="w-36 h-36 rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
                        <img
                          src={c.gifUrl}
                          alt={c.gifTitle || 'GIF comment'}
                          loading="lazy"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>

            {showGifPicker && (
              <div className="px-3 pb-2 border-t border-neutral-100 dark:border-neutral-800">
                <GifPicker
                  onSelect={(gif) => {
                    setSelectedGif(gif);
                    setShowGifPicker(false);
                  }}
                  onClose={() => setShowGifPicker(false)}
                />
              </div>
            )}

            {selectedGif && (
              <div className="px-4 pt-2 flex items-center gap-2 border-t border-neutral-100 dark:border-neutral-800">
                <div className="relative w-14 h-14 rounded-lg overflow-hidden border border-neutral-200 dark:border-neutral-700 shrink-0">
                  <img
                    src={selectedGif.url}
                    alt={selectedGif.title}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => setSelectedGif(null)}
                    aria-label="Remove GIF"
                    className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/75 text-white flex items-center justify-center"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </div>
                <span className="text-[11px] text-neutral-500">
                  {selectedGif.title} attached · Tap Send
                </span>
              </div>
            )}

            <form
              onSubmit={handleSubmitComment}
              className="flex items-center gap-2 px-4 py-3 border-t border-neutral-200 dark:border-neutral-800 pb-safe"
            >
              <button
                type="button"
                onClick={() => setShowGifPicker((v) => !v)}
                aria-label="Open GIF picker"
                className={`h-10 px-2.5 rounded-full text-[11px] font-extrabold tracking-wide border transition-colors shrink-0 ${
                  showGifPicker
                    ? 'bg-[#0095F6] text-white border-[#0095F6]'
                    : 'bg-neutral-100 dark:bg-neutral-800 border-neutral-200 dark:border-neutral-700 text-neutral-800 dark:text-neutral-200'
                }`}
              >
                GIF
              </button>
              <input
                type="text"
                maxLength={500}
                value={commentText}
                onChange={(e) => setCommentText(e.target.value)}
                onPaste={handleCommentPaste}
                placeholder={selectedGif ? 'Add a caption...' : 'Add a comment...'}
                className="flex-1 h-10 px-3.5 rounded-full bg-neutral-100 dark:bg-neutral-800 text-xs text-neutral-950 dark:text-white focus:outline-none"
              />
              <button
                type="submit"
                disabled={(!commentText.trim() && !selectedGif) || submitting}
                className="px-3.5 h-10 rounded-full bg-[#0095F6] disabled:opacity-50 text-white text-xs font-bold shrink-0"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
