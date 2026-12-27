import React, { useEffect, useRef, useState } from 'react';
import {
  Bookmark,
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
import { formatCount, formatTimeAgo, getFilterCss, isVideoUrl } from '../lib/mediaData';
import { FeedComment, FeedPost, UserRole } from '../types';
import { GifPicker, SelectedGif } from './GifPicker';
import { Avatar, EqualizerBars, OwnerTag, ResilientImage, resolveAvatarFrame, RoleTag, VerifiedBadge } from './SharedUI';

interface PostCardProps {
  post: FeedPost;
  currentUid: string;
  authorIsOwner?: boolean;
  authorRole?: UserRole;
  isOwnerViewer?: boolean;
  isFollowing?: boolean;
  liked: boolean;
  saved: boolean;
  comments: FeedComment[];
  onToggleLike: (post: FeedPost) => void;
  onToggleSave: (postId: string) => void;
  onToggleFollow?: (authorId: string) => void;
  onVisitProfile?: (authorId: string, username: string, avatarColor?: string, isVerified?: boolean) => void;
  onReportPost?: (post: FeedPost) => void;
  onAddComment: (post: FeedPost, text: string, gif?: SelectedGif) => Promise<void>;
  onDeletePost: (post: FeedPost) => void;
  onSharePost: (post: FeedPost) => void;
  onLoadComments: (postId: string) => void;
}

export const PostCard: React.FC<PostCardProps> = ({
  post,
  currentUid,
  authorIsOwner = false,
  authorRole,
  isOwnerViewer = false,
  isFollowing = false,
  liked,
  saved,
  comments,
  onToggleLike,
  onToggleSave,
  onToggleFollow,
  onVisitProfile,
  onReportPost,
  onAddComment,
  onDeletePost,
  onSharePost,
  onLoadComments,
}) => {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [selectedGif, setSelectedGif] = useState<SelectedGif | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [heartBurst, setHeartBurst] = useState(false);
  const [activeTrackId, setActiveTrackId] = useState<string | null>(musicEngine.getActiveTrack());
  const lastTapRef = useRef<number>(0);

  useEffect(() => {
    const unsub = musicEngine.subscribe((id) => setActiveTrackId(id));
    return unsub;
  }, []);

  const isPlayingMusic = Boolean(post.musicTrackId && activeTrackId === post.musicTrackId);

  const handleMediaTap = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      setHeartBurst(true);
      if (!liked) onToggleLike(post);
      window.setTimeout(() => setHeartBurst(false), 780);
    }
    lastTapRef.current = now;
  };

  const handleOpenComments = () => {
    const next = !showComments;
    setShowComments(next);
    if (next) onLoadComments(post.id);
  };

  const handleSubmitComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!commentText.trim() && !selectedGif) || submitting) return;
    setSubmitting(true);
    try {
      await onAddComment(post, commentText.trim(), selectedGif || undefined);
      setCommentText('');
      setSelectedGif(null);
      setShowGifPicker(false);
      setShowComments(true);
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

  const canDelete = post.authorId === currentUid || isOwnerViewer;
  const isOwnPost = post.authorId === currentUid;

  return (
    <article className="bg-white dark:bg-neutral-950 border-b border-neutral-200 dark:border-neutral-800 pb-4">
      {/* Author header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 gap-3">
        <button
          type="button"
          onClick={() =>
            onVisitProfile?.(post.authorId, post.authorUsername, post.authorAvatarColor, post.authorIsVerified)
          }
          className="flex items-center gap-2.5 min-w-0 text-left"
        >
          <Avatar
            initials={post.authorUsername}
            color={post.authorAvatarColor}
            size="sm"
            frame={resolveAvatarFrame(authorIsOwner, authorRole)}
            storyRing
          />
          <div className="min-w-0">
            <div className="flex items-center gap-1 flex-wrap">
              <span className="text-sm font-bold text-neutral-950 dark:text-white truncate">
                {post.authorUsername}
              </span>
              {post.authorIsVerified && <VerifiedBadge size={14} />}
              {authorIsOwner ? <OwnerTag compact /> : <RoleTag role={authorRole} compact />}
              <span className="text-xs text-neutral-400 shrink-0">
                · {formatTimeAgo(post.createdAt?.toDate?.())}
              </span>
            </div>
            {(post.location || post.musicTitle) && (
              <p className="text-[11px] text-neutral-500 dark:text-neutral-400 truncate flex items-center gap-1">
                {post.musicTitle ? (
                  <>
                    <Music2 className="w-3 h-3 shrink-0" />
                    <span>{post.musicTitle}</span>
                  </>
                ) : (
                  <span>{post.location}</span>
                )}
              </p>
            )}
          </div>
        </button>

        <div className="flex items-center gap-1.5 shrink-0">
          {!isOwnPost && onToggleFollow && (
            <button
              type="button"
              onClick={() => onToggleFollow(post.authorId)}
              className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors ${
                isFollowing
                  ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300'
                  : 'text-[#0095F6] hover:bg-[#0095F6]/10'
              }`}
            >
              {isFollowing ? 'Following' : 'Follow'}
            </button>
          )}
          {!isOwnPost && onReportPost && (
            <button
              type="button"
              onClick={() => onReportPost(post)}
              aria-label="Report post"
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-amber-600 hover:bg-neutral-100 dark:hover:bg-neutral-900 shrink-0"
            >
              <Flag className="w-3.5 h-3.5" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={() => onDeletePost(post)}
              aria-label="Delete post"
              className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-400 hover:text-red-500 hover:bg-neutral-100 dark:hover:bg-neutral-900 shrink-0"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Media surface */}
      <div
        onClick={handleMediaTap}
        className="relative aspect-square w-full bg-neutral-100 dark:bg-neutral-900 overflow-hidden cursor-pointer select-none"
      >
        {isVideoUrl(post.imageUrl) ? (
          <video
            src={post.imageUrl}
            autoPlay
            loop
            muted
            playsInline
            style={{ filter: getFilterCss(post.filter) }}
            className="w-full h-full object-cover"
          />
        ) : (
          <ResilientImage
            src={post.imageUrl}
            alt={post.caption || `Post by ${post.authorUsername}`}
            filterCss={getFilterCss(post.filter)}
            className="w-full h-full object-cover"
          />
        )}

        {heartBurst && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <Heart className="w-24 h-24 fill-white text-white drop-shadow-xl animate-heart-pop" />
          </div>
        )}

        {post.musicTrackId && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              musicEngine.toggle(post.musicTrackId!, post.musicPreviewUrl);
            }}
            aria-label={isPlayingMusic ? 'Pause music' : 'Play music'}
            className="absolute bottom-3 right-3 h-8 px-2.5 rounded-full bg-black/65 backdrop-blur-sm text-white flex items-center gap-1.5 text-[11px] font-semibold"
          >
            {isPlayingMusic ? (
              <>
                <EqualizerBars active />
                <Volume2 className="w-3.5 h-3.5" />
              </>
            ) : (
              <VolumeX className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Action row */}
      <div className="flex items-center justify-between px-3 pt-2.5 pb-1.5">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onToggleLike(post)}
            aria-label={liked ? 'Unlike post' : 'Like post'}
            className="w-10 h-10 -ml-1.5 flex items-center justify-center rounded-full active:scale-90 transition-transform"
          >
            <Heart
              className={`w-[25px] h-[25px] transition-colors ${
                liked ? 'fill-[#FF3040] text-[#FF3040]' : 'text-neutral-900 dark:text-neutral-100'
              }`}
            />
          </button>
          <button
            type="button"
            onClick={handleOpenComments}
            aria-label="Comments"
            className="w-10 h-10 flex items-center justify-center rounded-full text-neutral-900 dark:text-neutral-100 active:scale-90 transition-transform"
          >
            <MessageCircle className="w-[24px] h-[24px]" />
          </button>
          <button
            type="button"
            onClick={() => onSharePost(post)}
            aria-label="Share post"
            className="w-10 h-10 flex items-center justify-center rounded-full text-neutral-900 dark:text-neutral-100 active:scale-90 transition-transform"
          >
            <Send className="w-[22px] h-[22px]" />
          </button>
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(post.id)}
          aria-label={saved ? 'Remove bookmark' : 'Save post'}
          className="w-10 h-10 -mr-1.5 flex items-center justify-center rounded-full text-neutral-900 dark:text-neutral-100 active:scale-90 transition-transform"
        >
          <Bookmark className={`w-[23px] h-[23px] ${saved ? 'fill-current' : ''}`} />
        </button>
      </div>

      {/* Counts & Caption */}
      <div className="px-3.5 space-y-1.5">
        <p className="text-sm font-bold text-neutral-950 dark:text-white tabular-nums">
          {formatCount(post.likesCount)} likes
        </p>

        {post.caption && (
          <p className="text-sm text-neutral-900 dark:text-neutral-100 leading-snug">
            <span className="font-bold mr-1 inline-flex items-center gap-1">
              {post.authorUsername}
              {post.authorIsVerified && <VerifiedBadge size={13} />}
            </span>
            {post.caption}
          </p>
        )}

        {(post.commentsCount > 0 || comments.length > 0) && (
          <button
            type="button"
            onClick={handleOpenComments}
            className="text-xs font-medium text-neutral-500 dark:text-neutral-400 hover:text-neutral-800 dark:hover:text-neutral-200"
          >
            {showComments ? 'Hide comments' : `View all ${Math.max(post.commentsCount, comments.length)} comments`}
          </button>
        )}

        {showComments && (
          <div className="pt-2 space-y-2 border-t border-neutral-100 dark:border-neutral-800/80">
            {comments.length === 0 ? (
              <p className="text-xs text-neutral-400">No comments yet. Say something nice.</p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="text-xs text-neutral-800 dark:text-neutral-200 leading-snug space-y-1.5">
                  <div>
                    <span className="font-bold mr-1 inline-flex items-center gap-1">
                      {c.authorUsername}
                      {c.authorIsVerified && <VerifiedBadge size={11} />}
                    </span>
                    {c.text && <span>{c.text}</span>}
                  </div>
                  {c.gifUrl && (
                    <div className="w-36 h-36 rounded-xl overflow-hidden bg-neutral-100 dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800">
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
        )}

        {/* Attached GIF preview above input */}
        {selectedGif && (
          <div className="pt-1.5 flex items-start gap-2">
            <div className="relative w-20 h-20 rounded-xl overflow-hidden border border-neutral-200 dark:border-neutral-700 bg-neutral-100 dark:bg-neutral-900 shrink-0">
              <img
                src={selectedGif.url}
                alt={selectedGif.title}
                className="w-full h-full object-cover"
              />
              <button
                type="button"
                onClick={() => setSelectedGif(null)}
                aria-label="Remove GIF"
                className="absolute top-1 right-1 w-5 h-5 rounded-full bg-black/70 text-white flex items-center justify-center"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <span className="text-[11px] text-neutral-500 pt-1">
              {selectedGif.title} attached · Tap Post to send
            </span>
          </div>
        )}

        {/* Quick inline comment input with GIF button */}
        <form onSubmit={handleSubmitComment} className="flex items-center gap-2 pt-1.5">
          <input
            type="text"
            maxLength={500}
            value={commentText}
            onChange={(e) => setCommentText(e.target.value)}
            onPaste={handleCommentPaste}
            placeholder={selectedGif ? 'Add a caption (optional)...' : 'Add a comment...'}
            className="flex-1 text-xs bg-transparent text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none py-1.5"
          />
          <button
            type="button"
            onClick={() => setShowGifPicker((v) => !v)}
            aria-label="Open GIF picker"
            className={`px-2 py-1 rounded-md text-[10px] font-extrabold tracking-wide border transition-colors shrink-0 ${
              showGifPicker
                ? 'bg-[#0095F6] text-white border-[#0095F6]'
                : 'border-neutral-300 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300 hover:border-[#0095F6] hover:text-[#0095F6]'
            }`}
          >
            GIF
          </button>
          {(commentText.trim() || selectedGif) && (
            <button
              type="submit"
              disabled={submitting}
              className="text-xs font-bold text-[#0095F6] hover:text-[#0077c9] disabled:opacity-50 shrink-0"
            >
              Post
            </button>
          )}
        </form>

        {showGifPicker && (
          <GifPicker
            onSelect={(gif) => {
              setSelectedGif(gif);
              setShowGifPicker(false);
            }}
            onClose={() => setShowGifPicker(false)}
          />
        )}
      </div>
    </article>
  );
};
