import React, { useRef, useState } from 'react';
import { doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import {
  Bookmark,
  Camera,
  Download,
  Film,
  Grid3X3,
  Loader2,
  LogOut,
  Moon,
  Play,
  Plus,
  Settings,
  ShieldCheck,
  Sun,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { compressImageFile, formatCount, getFilterCss, getInitials, isVideoUrl } from '../lib/mediaData';
import { FeedPost, Profile, ReelItem } from '../types';
import { Avatar, OwnerTag, ResilientImage, resolveAvatarFrame, RoleTag, VerifiedBadge } from './SharedUI';

interface ProfileViewProps {
  profile: Profile;
  posts: FeedPost[];
  reels: ReelItem[];
  savedPostIds: string[];
  darkMode: boolean;
  isOwner: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  onInstallApp: () => void;
  onToggleDarkMode: () => void;
  onOpenVerify: () => void;
  onOpenOwner: () => void;
  onOpenSettings: () => void;
  onOpenCreatePost: () => void;
  onOpenInvite: () => void;
  onSignOut: () => void;
  onProfileUpdated: (updated: Partial<Profile>) => void;
}

async function compressAvatarToLimit(file: File): Promise<string> {
  // Progressively compress to stay safely under the 150,000-char Firestore rule limit
  const attempts: Array<{ maxDim: number; quality: number }> = [
    { maxDim: 360, quality: 0.78 },
    { maxDim: 280, quality: 0.7 },
    { maxDim: 220, quality: 0.62 },
  ];
  for (const { maxDim, quality } of attempts) {
    const dataUrl = await compressImageFile(file, maxDim, quality);
    if (dataUrl.length <= 140000) return dataUrl;
  }
  throw new Error('Photo is too large. Please pick a smaller image.');
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  posts,
  reels,
  savedPostIds,
  darkMode,
  isOwner,
  isInstallable,
  isInstalled,
  isIOS,
  onInstallApp,
  onToggleDarkMode,
  onOpenVerify,
  onOpenOwner,
  onOpenSettings,
  onOpenCreatePost,
  onOpenInvite,
  onSignOut,
  onProfileUpdated,
}) => {
  const [tab, setTab] = useState<'posts' | 'reels' | 'saved'>('posts');
  const [editing, setEditing] = useState(false);
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio || '');
  const [draftAvatarUrl, setDraftAvatarUrl] = useState<string>(profile.avatarUrl || '');
  const [uploadingDp, setUploadingDp] = useState(false);
  const [dpError, setDpError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const quickDpInputRef = useRef<HTMLInputElement>(null);
  const modalDpInputRef = useRef<HTMLInputElement>(null);

  const myPosts = posts.filter((p) => p.authorId === profile.uid);
  const myReels = reels.filter((r) => r.authorId === profile.uid);
  const savedPosts = posts.filter((p) => savedPostIds.includes(p.id));

  const handleOpenEdit = () => {
    setDisplayName(profile.displayName);
    setUsername(profile.username);
    setBio(profile.bio || '');
    setDraftAvatarUrl(profile.avatarUrl || '');
    setDpError(null);
    setEditing(true);
  };

  // Instant 1-tap DP change straight from profile avatar
  const handleQuickDpSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setDpError('Please choose a JPG, PNG, or WebP image.');
      return;
    }
    setDpError(null);
    setUploadingDp(true);
    try {
      const compressed = await compressAvatarToLimit(file);
      await updateDoc(doc(db, 'profiles', profile.uid), {
        avatarUrl: compressed,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `profiles/${profile.uid}`));

      onProfileUpdated({ avatarUrl: compressed });
      setDraftAvatarUrl(compressed);
    } catch (err) {
      setDpError((err as Error).message || 'Could not update profile photo.');
    } finally {
      setUploadingDp(false);
    }
  };

  // Pick DP inside Edit Profile modal (saved on "Save Changes")
  const handleDraftDpSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setDpError('Please choose a JPG, PNG, or WebP image.');
      return;
    }
    setDpError(null);
    setUploadingDp(true);
    try {
      const compressed = await compressAvatarToLimit(file);
      setDraftAvatarUrl(compressed);
    } catch (err) {
      setDpError((err as Error).message || 'Could not load image.');
    } finally {
      setUploadingDp(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = displayName.trim().slice(0, 64) || profile.displayName;
    const cleanUser =
      username.trim().toLowerCase().replace(/[^a-z0-9._]/g, '').slice(0, 36) || profile.username;
    const cleanBio = bio.trim().slice(0, 200);
    setSaving(true);
    setDpError(null);
    try {
      await updateDoc(doc(db, 'profiles', profile.uid), {
        displayName: cleanName,
        username: cleanUser,
        bio: cleanBio,
        avatarUrl: draftAvatarUrl,
        avatarInitials: getInitials(cleanName),
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `profiles/${profile.uid}`));

      onProfileUpdated({
        displayName: cleanName,
        username: cleanUser,
        bio: cleanBio,
        avatarUrl: draftAvatarUrl,
        avatarInitials: getInitials(cleanName),
      });
      setEditing(false);
    } catch {
      setDpError('Could not save profile changes.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-[780px] mx-auto px-4 py-6 pb-24">
      <input
        ref={quickDpInputRef}
        type="file"
        accept="image/*"
        onChange={handleQuickDpSelected}
        className="hidden"
      />

      {/* Top Profile Header */}
      <div className="flex flex-col sm:flex-row sm:items-start gap-6">
        <div className="flex items-center gap-6 sm:block">
          <button
            type="button"
            disabled={uploadingDp}
            onClick={() => quickDpInputRef.current?.click()}
            aria-label="Change profile picture"
            className="relative group shrink-0 block"
          >
            <Avatar
              initials={profile.avatarInitials}
              color={profile.avatarColor}
              imageUrl={profile.avatarUrl}
              size="xl"
              frame={resolveAvatarFrame(isOwner, profile.role)}
              storyRing
            />
            <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#0095F6] border-2 border-white dark:border-neutral-950 text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform">
              {uploadingDp ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Camera className="w-3.5 h-3.5" />
              )}
            </span>
          </button>

          <div className="grid grid-cols-3 gap-5 sm:hidden flex-1 text-center">
            <div>
              <p className="text-base font-bold text-neutral-950 dark:text-white tabular-nums">
                {formatCount(myPosts.length)}
              </p>
              <p className="text-[11px] text-neutral-500">Posts</p>
            </div>
            <div>
              <p className="text-base font-bold text-neutral-950 dark:text-white tabular-nums">
                {formatCount(profile.followersCount)}
              </p>
              <p className="text-[11px] text-neutral-500">Followers</p>
            </div>
            <div>
              <p className="text-base font-bold text-neutral-950 dark:text-white tabular-nums">
                {formatCount(profile.followingCount)}
              </p>
              <p className="text-[11px] text-neutral-500">Following</p>
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-bold text-neutral-950 dark:text-white flex items-center gap-1.5">
              <span>{profile.username}</span>
              {profile.isVerified && <VerifiedBadge size={18} />}
            </h1>
            {isOwner ? (
              <>
                <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
                <OwnerTag />
              </>
            ) : (
              (profile.role === 'admin' || profile.role === 'manager') && (
                <>
                  <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
                  <RoleTag role={profile.role} />
                </>
              )
            )}
          </div>

          <div className="hidden sm:flex items-center gap-7 text-sm">
            <span>
              <strong className="font-bold tabular-nums">{formatCount(myPosts.length)}</strong> posts
            </span>
            <span>
              <strong className="font-bold tabular-nums">{formatCount(profile.followersCount)}</strong> followers
            </span>
            <span>
              <strong className="font-bold tabular-nums">{formatCount(profile.followingCount)}</strong> following
            </span>
          </div>

          <div className="space-y-0.5">
            <p className="text-sm font-semibold text-neutral-950 dark:text-white">{profile.displayName}</p>
            {profile.bio && (
              <p className="text-sm text-neutral-600 dark:text-neutral-400 leading-relaxed">{profile.bio}</p>
            )}
            {dpError && !editing && (
              <p className="text-xs text-red-600 dark:text-red-400 pt-1">{dpError}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleOpenEdit}
              className="px-4 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold text-neutral-950 dark:text-white whitespace-nowrap"
            >
              Edit Profile
            </button>
            <button
              type="button"
              onClick={() => quickDpInputRef.current?.click()}
              disabled={uploadingDp}
              className="px-3.5 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold text-neutral-950 dark:text-white flex items-center gap-1.5 whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>Change DP</span>
            </button>
            <button
              type="button"
              onClick={onOpenVerify}
              className="px-4 h-9 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <VerifiedBadge size={14} className="brightness-110" />
              <span>{profile.isVerified ? 'Verified Plan' : 'Get Blue Tick'}</span>
            </button>
            {isOwner && (
              <button
                type="button"
                onClick={onOpenOwner}
                className="px-3.5 h-9 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Owner Panel</span>
              </button>
            )}
            <button
              type="button"
              onClick={onOpenInvite}
              className="px-3.5 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 hover:bg-neutral-200 dark:hover:bg-neutral-700 text-xs font-semibold text-neutral-950 dark:text-white flex items-center gap-1.5 whitespace-nowrap"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Invite</span>
            </button>
            <button
              type="button"
              onClick={onOpenSettings}
              aria-label="Settings"
              className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 flex items-center justify-center"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              aria-label="Toggle theme"
              className="w-9 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 flex items-center justify-center"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onSignOut}
              aria-label="Sign out"
              className="px-3 h-9 rounded-xl border border-neutral-200 dark:border-neutral-700 text-xs font-semibold text-neutral-700 dark:text-neutral-300 flex items-center gap-1.5 whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log Out
            </button>
          </div>

          {/* Install App PWA button */}
          {!isInstalled && (isInstallable || isIOS) && (
            <button
              type="button"
              onClick={() => (isIOS ? setShowIOSGuide(true) : onInstallApp())}
              className="mt-2 inline-flex items-center gap-2 px-4 h-9 rounded-xl border border-neutral-300 dark:border-neutral-700 text-xs font-semibold text-neutral-900 dark:text-white hover:bg-neutral-50 dark:hover:bg-neutral-900"
            >
              <Download className="w-3.5 h-3.5" />
              Install Mkgram App
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="mt-8 border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-3">
        {[
          { id: 'posts' as const, label: 'Posts', Icon: Grid3X3 },
          { id: 'reels' as const, label: 'Reels', Icon: Film },
          { id: 'saved' as const, label: 'Saved', Icon: Bookmark },
        ].map(({ id, label, Icon }) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`py-3 flex items-center justify-center gap-1.5 text-xs font-semibold border-t-2 transition-colors ${
              tab === id
                ? 'border-neutral-950 dark:border-white text-neutral-950 dark:text-white'
                : 'border-transparent text-neutral-500'
            }`}
          >
            <Icon className="w-4 h-4" />
            <span>{label}</span>
          </button>
        ))}
      </div>

      {/* Grids */}
      {tab === 'posts' && (
        myPosts.length === 0 ? (
          <div className="py-16 text-center space-y-3">
            <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">Share your first photo or video</p>
            <button
              type="button"
              onClick={onOpenCreatePost}
              className="inline-flex items-center gap-1.5 px-4 h-10 rounded-xl bg-[#0095F6] text-white text-xs font-bold"
            >
              <Plus className="w-4 h-4" />
              Create Post
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {myPosts.map((post) => (
              <div key={post.id} className="relative aspect-square bg-neutral-100 dark:bg-neutral-900 overflow-hidden">
                {isVideoUrl(post.imageUrl) ? (
                  <>
                    <video
                      src={post.imageUrl}
                      muted
                      playsInline
                      style={{ filter: getFilterCss(post.filter) }}
                      className="w-full h-full object-cover"
                    />
                    <Play className="w-4 h-4 text-white fill-white absolute top-2 right-2 drop-shadow" />
                  </>
                ) : (
                  <ResilientImage
                    src={post.imageUrl}
                    alt={post.caption || 'Post'}
                    filterCss={getFilterCss(post.filter)}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'reels' && (
        myReels.length === 0 ? (
          <p className="py-16 text-center text-sm text-neutral-500">No reels uploaded yet.</p>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {myReels.map((reel) => (
              <div key={reel.id} className="aspect-[9/14] bg-neutral-100 dark:bg-neutral-900 overflow-hidden relative">
                {isVideoUrl(reel.mediaUrl) ? (
                  <video
                    src={reel.mediaUrl}
                    muted
                    playsInline
                    style={{ filter: getFilterCss(reel.filter) }}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ResilientImage
                    src={reel.mediaUrl}
                    alt={reel.caption || 'Reel'}
                    filterCss={getFilterCss(reel.filter)}
                    className="w-full h-full object-cover"
                  />
                )}
                <div className="absolute bottom-1.5 left-1.5 flex items-center gap-1 text-[10px] font-bold text-white drop-shadow">
                  <Play className="w-3 h-3 fill-white" />
                  <span>{formatCount(reel.likesCount)}</span>
                </div>
              </div>
            ))}
          </div>
        )
      )}

      {tab === 'saved' && (
        savedPosts.length === 0 ? (
          <p className="py-16 text-center text-sm text-neutral-500">Posts you bookmark will show up here.</p>
        ) : (
          <div className="grid grid-cols-3 gap-1">
            {savedPosts.map((post) => (
              <div key={post.id} className="aspect-square bg-neutral-100 dark:bg-neutral-900 overflow-hidden">
                <ResilientImage
                  src={post.imageUrl}
                  alt={post.caption || 'Saved post'}
                  filterCss={getFilterCss(post.filter)}
                  className="w-full h-full object-cover"
                />
              </div>
            ))}
          </div>
        )
      )}

      {/* Edit Profile Modal (with DP Upload & Remove) */}
      {editing && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveProfile}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-neutral-900 p-5 space-y-4 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-neutral-950 dark:text-white">Edit Profile</h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* DP Picker Section */}
            <div className="flex flex-col items-center gap-2.5 py-1">
              <input
                ref={modalDpInputRef}
                type="file"
                accept="image/*"
                onChange={handleDraftDpSelected}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => modalDpInputRef.current?.click()}
                className="relative group"
              >
                <Avatar
                  initials={getInitials(displayName || profile.displayName)}
                  color={profile.avatarColor}
                  imageUrl={draftAvatarUrl}
                  size="xl"
                  storyRing
                />
                <span className="absolute -bottom-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#0095F6] border-2 border-white dark:border-neutral-900 text-white flex items-center justify-center">
                  {uploadingDp ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Camera className="w-3.5 h-3.5" />
                  )}
                </span>
              </button>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => modalDpInputRef.current?.click()}
                  disabled={uploadingDp}
                  className="text-xs font-bold text-[#0095F6] hover:underline"
                >
                  Choose New DP
                </button>
                {draftAvatarUrl && (
                  <button
                    type="button"
                    onClick={() => setDraftAvatarUrl('')}
                    className="text-xs font-semibold text-red-500 hover:underline flex items-center gap-1"
                  >
                    <Trash2 className="w-3 h-3" />
                    Remove
                  </button>
                )}
              </div>
              {dpError && <p className="text-xs text-red-600 dark:text-red-400 text-center">{dpError}</p>}
            </div>

            <div className="space-y-3">
              <input
                type="text"
                maxLength={64}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Display name"
                className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white"
              />
              <input
                type="text"
                maxLength={36}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Username"
                className="w-full h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white"
              />
              <textarea
                rows={3}
                maxLength={200}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Bio"
                className="w-full p-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-sm text-neutral-950 dark:text-white resize-none"
              />
            </div>
            <button
              type="submit"
              disabled={saving || uploadingDp}
              className="w-full h-11 rounded-xl bg-[#0095F6] text-white text-sm font-bold flex items-center justify-center disabled:opacity-50"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
            </button>
          </form>
        </div>
      )}

      {/* iOS install guide */}
      {showIOSGuide && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-neutral-900 p-5 space-y-3">
            <h3 className="text-base font-bold text-neutral-950 dark:text-white">Install Mkgram on iPhone</h3>
            <p className="text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed">
              1. Tap the <strong>Share</strong> icon in Safari.<br />
              2. Scroll down and tap <strong>Add to Home Screen</strong>.
            </p>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="w-full h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-sm font-semibold text-neutral-950 dark:text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
