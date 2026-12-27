import React, { useMemo, useState } from 'react';
import { ArrowLeft, Ban, Film, Flag, Grid3X3, MessageCircle, Play, UserCheck, UserPlus } from 'lucide-react';
import { formatCount, getFilterCss, isVideoUrl } from '../lib/mediaData';
import { FeedPost, Profile, ReelItem } from '../types';
import { Avatar, OwnerTag, ResilientImage, resolveAvatarFrame, RoleTag, VerifiedBadge } from './SharedUI';

interface PublicProfileModalProps {
  targetProfile: Profile;
  isOwnProfile: boolean;
  isTargetOwner?: boolean;
  isFollowing: boolean;
  isBlocked?: boolean;
  posts: FeedPost[];
  reels: ReelItem[];
  onClose: () => void;
  onToggleFollow: (uid: string) => void;
  onToggleBlock?: (uid: string) => void;
  onReport?: (target: { type: 'user'; id: string; label: string }) => void;
  onOpenDM: (uid: string) => void;
}

export const PublicProfileModal: React.FC<PublicProfileModalProps> = ({
  targetProfile,
  isOwnProfile,
  isTargetOwner = false,
  isFollowing,
  isBlocked = false,
  posts,
  reels,
  onClose,
  onToggleFollow,
  onToggleBlock,
  onReport,
  onOpenDM,
}) => {
  const [tab, setTab] = useState<'posts' | 'reels'>('posts');

  const userPosts = useMemo(
    () => posts.filter((p) => p.authorId === targetProfile.uid),
    [posts, targetProfile.uid]
  );

  const userReels = useMemo(
    () => reels.filter((r) => r.authorId === targetProfile.uid),
    [reels, targetProfile.uid]
  );

  const postCount = Math.max(targetProfile.postsCount, userPosts.length);

  return (
    <div className="fixed inset-0 z-50 bg-white dark:bg-neutral-950 flex flex-col overflow-y-auto">
      {/* Header */}
      <header className="sticky top-0 z-10 h-[52px] px-3 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-3 pt-safe shrink-0">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <div className="flex items-center gap-1.5 min-w-0">
          <span className="text-base font-bold text-neutral-950 dark:text-white truncate">
            {targetProfile.username}
          </span>
          {targetProfile.isVerified && <VerifiedBadge size={15} />}
          {isTargetOwner ? <OwnerTag compact /> : <RoleTag role={targetProfile.role} compact />}
        </div>
      </header>

      <div className="w-full max-w-[680px] mx-auto px-4 py-6 space-y-6">
        {/* Profile Header Row */}
        <div className="flex items-center gap-6">
          <Avatar
            initials={targetProfile.avatarInitials}
            color={targetProfile.avatarColor}
            imageUrl={targetProfile.avatarUrl}
            size="xl"
            frame={resolveAvatarFrame(isTargetOwner, targetProfile.role)}
            storyRing
          />

          <div className="flex-1 grid grid-cols-3 text-center">
            <div>
              <p className="text-lg font-bold text-neutral-950 dark:text-white tabular-nums">
                {formatCount(postCount)}
              </p>
              <p className="text-xs text-neutral-500">Posts</p>
            </div>
            <div>
              <p className="text-lg font-bold text-neutral-950 dark:text-white tabular-nums">
                {formatCount(targetProfile.followersCount)}
              </p>
              <p className="text-xs text-neutral-500">Followers</p>
            </div>
            <div>
              <p className="text-lg font-bold text-neutral-950 dark:text-white tabular-nums">
                {formatCount(targetProfile.followingCount)}
              </p>
              <p className="text-xs text-neutral-500">Following</p>
            </div>
          </div>
        </div>

        {/* Name & Bio */}
        <div className="space-y-1">
          <div className="flex items-center gap-1.5 flex-wrap">
            <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
              {targetProfile.displayName}
            </h2>
            {isTargetOwner ? <OwnerTag compact /> : <RoleTag role={targetProfile.role} compact />}
          </div>
          {targetProfile.bio && (
            <p className="text-sm text-neutral-700 dark:text-neutral-300 leading-relaxed">
              {targetProfile.bio}
            </p>
          )}
        </div>

        {/* Follow & DM Buttons */}
        {!isOwnProfile && (
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => onToggleFollow(targetProfile.uid)}
              className={`flex-1 h-10 rounded-xl text-sm font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
                isFollowing
                  ? 'bg-neutral-100 dark:bg-neutral-800 text-neutral-950 dark:text-white'
                  : 'bg-[#0095F6] hover:bg-[#0081d6] text-white'
              }`}
            >
              {isFollowing ? (
                <>
                  <UserCheck className="w-4 h-4" />
                  Following
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  Follow
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenDM(targetProfile.uid);
              }}
              className="flex-1 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-neutral-950 dark:text-white text-sm font-bold flex items-center justify-center gap-2 transition-colors active:scale-[0.98]"
            >
              <MessageCircle className="w-4 h-4" />
              Message
            </button>
          </div>
        )}

        {!isOwnProfile && (onReport || onToggleBlock) && (
          <div className="flex items-center gap-2">
            {onReport && (
              <button
                type="button"
                onClick={() =>
                  onReport({
                    type: 'user',
                    id: targetProfile.uid,
                    label: `@${targetProfile.username}`,
                  })
                }
                className="flex-1 h-9 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-600 dark:text-neutral-300 flex items-center justify-center gap-1.5 hover:bg-neutral-50 dark:hover:bg-neutral-900"
              >
                <Flag className="w-3.5 h-3.5" />
                Report
              </button>
            )}
            {onToggleBlock && (
              <button
                type="button"
                onClick={() => onToggleBlock(targetProfile.uid)}
                className={`flex-1 h-9 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                  isBlocked
                    ? 'border-neutral-300 dark:border-neutral-700 bg-neutral-950 dark:bg-white text-white dark:text-neutral-950'
                    : 'border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                {isBlocked ? 'Unblock User' : 'Block User'}
              </button>
            )}
          </div>
        )}

        {/* Posts / Reels Tabs */}
        <div className="grid grid-cols-2 border-t border-neutral-200 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => setTab('posts')}
            className={`h-11 flex items-center justify-center gap-2 text-xs font-bold border-t-2 -mt-[1px] transition-colors ${
              tab === 'posts'
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
                : 'border-transparent text-neutral-400'
            }`}
          >
            <Grid3X3 className="w-4 h-4" />
            Posts
          </button>
          <button
            type="button"
            onClick={() => setTab('reels')}
            className={`h-11 flex items-center justify-center gap-2 text-xs font-bold border-t-2 -mt-[1px] transition-colors ${
              tab === 'reels'
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
                : 'border-transparent text-neutral-400'
            }`}
          >
            <Film className="w-4 h-4" />
            Reels
          </button>
        </div>

        {/* Media Grid */}
        {tab === 'posts' ? (
          userPosts.length === 0 ? (
            <p className="text-xs text-neutral-400 text-center py-12">No posts yet.</p>
          ) : (
            <div className="grid grid-cols-3 gap-1">
              {userPosts.map((p) => (
                <div key={p.id} className="relative aspect-square bg-neutral-100 dark:bg-neutral-900 overflow-hidden">
                  {isVideoUrl(p.imageUrl) ? (
                    <>
                      <video
                        src={p.imageUrl}
                        muted
                        playsInline
                        style={{ filter: getFilterCss(p.filter) }}
                        className="w-full h-full object-cover"
                      />
                      <Play className="w-4 h-4 text-white fill-white absolute top-2 right-2 drop-shadow" />
                    </>
                  ) : (
                    <ResilientImage
                      src={p.imageUrl}
                      alt={p.caption || 'Post'}
                      filterCss={getFilterCss(p.filter)}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
              ))}
            </div>
          )
        ) : userReels.length === 0 ? (
          <p className="text-xs text-neutral-400 text-center py-12">No reels yet.</p>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {userReels.map((r) => (
              <div key={r.id} className="relative aspect-[9/14] bg-neutral-100 dark:bg-neutral-900 overflow-hidden">
                {isVideoUrl(r.mediaUrl) ? (
                  <video
                    src={r.mediaUrl}
                    muted
                    playsInline
                    style={{ filter: getFilterCss(r.filter) }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ResilientImage
                    src={r.mediaUrl}
                    alt={r.caption || 'Reel'}
                    filterCss={getFilterCss(r.filter)}
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-[10px] font-bold text-white drop-shadow">
                  <Play className="w-3 h-3 fill-white" />
                  <span>{formatCount(r.likesCount)}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
