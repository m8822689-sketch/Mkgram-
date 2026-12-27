import { Timestamp } from 'firebase/firestore';

export type VerifiedPlan = 'none' | 'monthly' | 'annual' | 'creator';
export type UserRole = 'member' | 'manager' | 'admin';
export type PaymentMethod = 'upi' | 'card' | 'netbanking' | 'admin_grant';
export type AppTab = 'home' | 'explore' | 'reels' | 'messages' | 'verify' | 'owner' | 'settings' | 'profile';

export interface Profile {
  uid: string;
  username: string;
  displayName: string;
  bio: string;
  avatarInitials: string;
  avatarColor: string;
  avatarUrl?: string;
  isVerified: boolean;
  verifiedPlan: VerifiedPlan;
  verifiedDays?: number;
  verifiedExpiresAtMs?: number;
  role?: UserRole;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface UserPrivate {
  uid: string;
  email?: string;
  phone?: string;
  authProvider: string;
  savedPostIds: string[];
  followingIds: string[];
  blockedIds?: string[];
  isVerified: boolean;
  verifiedPlan: VerifiedPlan;
  lastPaymentRef?: string;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FeedPost {
  id: string;
  authorId: string;
  authorUsername: string;
  authorDisplayName?: string;
  authorAvatarColor?: string;
  authorIsVerified: boolean;
  imageUrl: string;
  caption: string;
  location?: string;
  filter?: string;
  musicTrackId?: string;
  musicTitle?: string;
  musicArtist?: string;
  musicPreviewUrl?: string;
  musicArtworkUrl?: string;
  likesCount: number;
  commentsCount: number;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface FeedComment {
  id: string;
  parentId: string;
  authorId: string;
  authorUsername: string;
  authorIsVerified: boolean;
  text: string;
  gifUrl?: string;
  gifTitle?: string;
  createdAt?: Timestamp;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatarColor?: string;
  authorIsVerified: boolean;
  mediaUrl?: string;
  bgGradient: string;
  overlayText?: string;
  musicTrackId?: string;
  musicTitle?: string;
  musicArtist?: string;
  musicPreviewUrl?: string;
  musicArtworkUrl?: string;
  likesCount: number;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReelItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorAvatarColor?: string;
  authorIsVerified: boolean;
  mediaUrl: string;
  caption: string;
  filter?: string;
  musicTrackId?: string;
  musicTitle?: string;
  musicArtist?: string;
  musicPreviewUrl?: string;
  musicArtworkUrl?: string;
  likesCount: number;
  commentsCount: number;
  sharesCount: number;
  visibility: 'public';
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface VerificationReceipt {
  id: string;
  userId: string;
  username?: string;
  displayName?: string;
  planId: 'monthly' | 'annual' | 'creator';
  planName: string;
  amountInr: number;
  durationDays?: number;
  expiresAtMs?: number;
  paymentMethod: PaymentMethod;
  paymentDetail?: string;
  referenceId: string;
  grantedByAdmin?: boolean;
  status: 'pending' | 'active' | 'revoked';
  createdAt?: Timestamp;
}

export type ReportTargetType = 'post' | 'reel' | 'story' | 'user' | 'message';
export type ReportReason = 'spam' | 'harassment' | 'nudity' | 'hate' | 'scam' | 'copyright' | 'other';

export interface ReportItem {
  id: string;
  reporterId: string;
  reporterUsername: string;
  targetType: ReportTargetType;
  targetId: string;
  targetLabel?: string;
  reason: ReportReason;
  details?: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt?: Timestamp;
}

export interface DirectMessage {
  id: string;
  senderId: string;
  receiverId: string;
  senderUsername: string;
  text: string;
  createdAt?: Timestamp;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist: string;
  duration: string;
  mood: string;
  bpm: number;
  coverGradient: string;
  previewUrl?: string;
  artworkUrl?: string;
  isLive?: boolean;
}
