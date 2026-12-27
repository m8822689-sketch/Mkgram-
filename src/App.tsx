import React, { useEffect, useMemo, useState } from 'react';
import { deleteUser, onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  BadgeCheck,
  Compass,
  Download,
  Film,
  Home,
  Loader2,
  LogOut,
  MessageCircle,
  Moon,
  Plus,
  PlusSquare,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sun,
  User as UserIcon,
  UserPlus,
  WifiOff,
} from 'lucide-react';
import { auth, db, handleFirestoreError, OperationType } from './lib/firebase';
import { musicEngine } from './lib/audioEngine';
import {
  APP_IMAGES,
  formatCount,
  getFilterCss,
  getInitials,
  OWNER_EMAIL,
  pickAvatarColor,
  SHOWCASE_CREATORS,
} from './lib/mediaData';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import {
  AppTab,
  DirectMessage,
  FeedComment,
  FeedPost,
  Profile,
  ReelItem,
  ReportItem,
  StoryItem,
  VerificationReceipt,
} from './types';
import { AuthScreen } from './components/AuthScreen';
import { BlueTickView } from './components/BlueTickModal';
import { ActiveCallSession, CallOverlay, CallPeer } from './components/CallOverlay';
import { CreateMode, CreateStudioModal } from './components/CreateStudioModal';
import { InviteSheet } from './components/InviteSheet';
import { MessagesView } from './components/MessagesView';
import { OwnerPanelView } from './components/OwnerPanelView';
import { PostCard } from './components/PostCard';
import { ProfileView } from './components/ProfileView';
import { PublicProfileModal } from './components/PublicProfileModal';
import { ReelsView } from './components/ReelsView';
import { ReportModal, ReportTarget } from './components/ReportModal';
import { SettingsView } from './components/SettingsView';
import { Avatar, OwnerTag, ResilientImage, resolveAvatarFrame, RoleTag, VerifiedBadge } from './components/SharedUI';
import { StoryViewer } from './components/StoryViewer';

const SHOWCASE_POSTS: FeedPost[] = [
  {
    id: 'showcase_post_1',
    authorId: 'showcase_radhika',
    authorUsername: 'radhika_arts',
    authorDisplayName: 'Radhika Sharma',
    authorAvatarColor: 'linear-gradient(135deg, #0f766e, #0ea5e9)',
    authorIsVerified: true,
    imageUrl: APP_IMAGES.vrindavanGhat,
    caption: 'Evening aarti lamps glowing along the quiet ghat steps. Pure peace before sunset.',
    location: 'Vrindavan Ghat',
    filter: 'warm',
    musicTrackId: 'vrindavan-bansuri',
    musicTitle: 'Vrindavan Bansuri',
    musicArtist: 'Aarav Flute Collective',
    likesCount: 4820,
    commentsCount: 142,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 52),
  },
  {
    id: 'showcase_post_2',
    authorId: 'showcase_kabir',
    authorUsername: 'kabir.travels',
    authorDisplayName: 'Kabir Mehta',
    authorAvatarColor: 'linear-gradient(135deg, #ea580c, #eab308)',
    authorIsVerified: true,
    imageUrl: APP_IMAGES.jaipurPalace,
    caption: 'Morning geometry in pink sandstone. First light hits these arches just right.',
    location: 'Jaipur, Rajasthan',
    filter: 'clarendon',
    musicTrackId: 'jaipur-sunset',
    musicTitle: 'Jaipur Sunset',
    musicArtist: 'Meher Acoustic',
    likesCount: 2390,
    commentsCount: 68,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 210),
  },
  {
    id: 'showcase_post_3',
    authorId: 'showcase_ananya',
    authorUsername: 'ananya.sounds',
    authorDisplayName: 'Ananya Verma',
    authorAvatarColor: 'linear-gradient(135deg, #9333ea, #ec4899)',
    authorIsVerified: false,
    imageUrl: APP_IMAGES.masalaChai,
    caption: 'Slow Sunday with fresh cardamom kulhad chai and warm lo-fi beats.',
    location: 'Indiranagar, Bengaluru',
    filter: 'normal',
    musicTrackId: 'yamuna-dusk',
    musicTitle: 'Yamuna Dusk (Lo-Fi)',
    musicArtist: 'Kavi Beats',
    likesCount: 1640,
    commentsCount: 39,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 480),
  },
];

const SHOWCASE_STORIES: StoryItem[] = [
  {
    id: 'showcase_story_1',
    authorId: 'showcase_radhika',
    authorUsername: 'radhika_arts',
    authorAvatarColor: 'linear-gradient(135deg, #0f766e, #0ea5e9)',
    authorIsVerified: true,
    mediaUrl: APP_IMAGES.fluteMusic,
    bgGradient: 'linear-gradient(145deg, #042f2e 0%, #0f766e 48%, #1d4ed8 100%)',
    overlayText: 'Jay Shri Krishna · Morning Flute',
    musicTrackId: 'vrindavan-bansuri',
    musicTitle: 'Vrindavan Bansuri',
    musicArtist: 'Aarav Flute Collective',
    likesCount: 312,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 35),
  },
  {
    id: 'showcase_story_2',
    authorId: 'showcase_kabir',
    authorUsername: 'kabir.travels',
    authorAvatarColor: 'linear-gradient(135deg, #ea580c, #eab308)',
    authorIsVerified: true,
    mediaUrl: APP_IMAGES.himalayanRoad,
    bgGradient: 'linear-gradient(145deg, #0f172a 0%, #1e3a8a 60%, #0284c7 100%)',
    overlayText: '6 AM mountain pass climb',
    musicTrackId: 'mumbai-midnight',
    musicTitle: 'Mumbai Midnight',
    musicArtist: 'Rohan Synth',
    likesCount: 189,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 120),
  },
  {
    id: 'showcase_story_3',
    authorId: 'showcase_ananya',
    authorUsername: 'ananya.sounds',
    authorAvatarColor: 'linear-gradient(135deg, #9333ea, #ec4899)',
    authorIsVerified: false,
    mediaUrl: APP_IMAGES.concertLights,
    bgGradient: 'linear-gradient(145deg, #f58529 0%, #dd2a7b 55%, #8134af 100%)',
    overlayText: 'Soundcheck tonight!',
    musicTrackId: 'radhe-rhythm',
    musicTitle: 'Radhe Rhythm',
    musicArtist: 'Braj Folk Studio',
    likesCount: 244,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 180),
  },
];

const SHOWCASE_REELS: ReelItem[] = [
  {
    id: 'showcase_reel_1',
    authorId: 'showcase_kabir',
    authorUsername: 'kabir.travels',
    authorAvatarColor: 'linear-gradient(135deg, #ea580c, #eab308)',
    authorIsVerified: true,
    mediaUrl: APP_IMAGES.himalayanRoad,
    caption: 'Chasing sunrise across the Himalayan hairpins. Turn sound on for the drive mood.',
    filter: 'clarendon',
    musicTrackId: 'mumbai-midnight',
    musicTitle: 'Mumbai Midnight',
    musicArtist: 'Rohan Synth',
    likesCount: 12800,
    commentsCount: 318,
    sharesCount: 940,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 95),
  },
  {
    id: 'showcase_reel_2',
    authorId: 'showcase_radhika',
    authorUsername: 'radhika_arts',
    authorAvatarColor: 'linear-gradient(135deg, #0f766e, #0ea5e9)',
    authorIsVerified: true,
    mediaUrl: APP_IMAGES.fluteMusic,
    caption: 'Bansuri melodies for calm evenings. Tap to listen.',
    filter: 'warm',
    musicTrackId: 'vrindavan-bansuri',
    musicTitle: 'Vrindavan Bansuri',
    musicArtist: 'Aarav Flute Collective',
    likesCount: 9420,
    commentsCount: 204,
    sharesCount: 610,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 240),
  },
  {
    id: 'showcase_reel_3',
    authorId: 'showcase_ananya',
    authorUsername: 'ananya.sounds',
    authorAvatarColor: 'linear-gradient(135deg, #9333ea, #ec4899)',
    authorIsVerified: false,
    mediaUrl: APP_IMAGES.concertLights,
    caption: 'Stage lights hitting right as the beat dropped.',
    filter: 'normal',
    musicTrackId: 'radhe-rhythm',
    musicTitle: 'Radhe Rhythm',
    musicArtist: 'Braj Folk Studio',
    likesCount: 6150,
    commentsCount: 127,
    sharesCount: 412,
    visibility: 'public',
    createdAt: Timestamp.fromMillis(Date.now() - 1000 * 60 * 360),
  },
];

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [savedPostIds, setSavedPostIds] = useState<string[]>([]);
  const [followingIds, setFollowingIds] = useState<string[]>([]);
  const [blockedIds, setBlockedIds] = useState<string[]>([]);

  const [activeTab, setActiveTab] = useState<AppTab>('home');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mkgram_theme') === 'dark';
    } catch {
      return false;
    }
  });

  const [livePosts, setLivePosts] = useState<FeedPost[]>([]);
  const [liveStories, setLiveStories] = useState<StoryItem[]>([]);
  const [liveReels, setLiveReels] = useState<ReelItem[]>([]);
  const [localPosts, setLocalPosts] = useState<FeedPost[]>([]);
  const [localStories, setLocalStories] = useState<StoryItem[]>([]);
  const [localReels, setLocalReels] = useState<ReelItem[]>([]);
  const [peers, setPeers] = useState<Profile[]>([]);
  const [receipts, setReceipts] = useState<VerificationReceipt[]>([]);
  const [allReceipts, setAllReceipts] = useState<VerificationReceipt[]>([]);
  const [allReports, setAllReports] = useState<ReportItem[]>([]);
  const [userEmailsByUid, setUserEmailsByUid] = useState<Record<string, string>>({});
  const [userPhonesByUid, setUserPhonesByUid] = useState<Record<string, string>>({});
  const [messages, setMessages] = useState<DirectMessage[]>([]);

  const isOwner = Boolean(
    user?.email && user.emailVerified && user.email.toLowerCase() === OWNER_EMAIL.toLowerCase()
  );

  const [likedPostIds, setLikedPostIds] = useState<Set<string>>(new Set());
  const [likedReelIds, setLikedReelIds] = useState<Set<string>>(new Set());
  const [showcasePostDeltas, setShowcasePostDeltas] = useState<Record<string, number>>({});
  const [showcaseReelDeltas, setShowcaseReelDeltas] = useState<Record<string, number>>({});
  const [showcaseFollowerDeltas, setShowcaseFollowerDeltas] = useState<Record<string, number>>({});
  const [commentsByPost, setCommentsByPost] = useState<Record<string, FeedComment[]>>({});
  const [commentsByReel, setCommentsByReel] = useState<Record<string, FeedComment[]>>({});

  const [createOpen, setCreateOpen] = useState(false);
  const [createMode, setCreateMode] = useState<CreateMode>('post');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [storyViewerIndex, setStoryViewerIndex] = useState<number | null>(null);
  const [activeDmUid, setActiveDmUid] = useState<string | null>(null);
  const [activeCall, setActiveCall] = useState<ActiveCallSession | null>(null);
  const [viewingProfile, setViewingProfile] = useState<Profile | null>(null);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();

  const showToast = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 2600);
  };

  useEffect(() => {
    const root = document.documentElement;
    if (darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
    try {
      localStorage.setItem('mkgram_theme', darkMode ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [darkMode]);

  useEffect(() => {
    if (activeTab !== 'reels') {
      musicEngine.stop();
    }
  }, [activeTab]);

  useEffect(() => {
    if (authReady && !isOwner && activeTab === 'owner') {
      setActiveTab('home');
    }
  }, [authReady, isOwner, activeTab]);

  // Auth listener & profile bootstrap
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (!currentUser) {
        setProfile(null);
        setLivePosts([]);
        setLiveStories([]);
        setLiveReels([]);
        setSavedPostIds([]);
        setFollowingIds([]);
        setBlockedIds([]);
        setReceipts([]);
        setAllReceipts([]);
        setAllReports([]);
        setUserEmailsByUid({});
        setUserPhonesByUid({});
        setPeers([]);
        setMessages([]);
        setActiveDmUid(null);
        setActiveCall(null);
        setViewingProfile(null);
        setReportTarget(null);
        setLocalPosts([]);
        setLocalStories([]);
        setLocalReels([]);
        setActiveTab('home');
        setAuthReady(true);
        return;
      }

      try {
        const profileRef = doc(db, 'profiles', currentUser.uid);
        const privateRef = doc(db, 'users', currentUser.uid);
        const [profileSnap, privateSnap] = await Promise.all([
          getDoc(profileRef),
          getDoc(privateRef),
        ]);

        const rawName =
          currentUser.displayName ||
          currentUser.email?.split('@')[0] ||
          (currentUser.phoneNumber ? `user_${currentUser.phoneNumber.slice(-4)}` : 'Mkgram User');
        const cleanUsername =
          rawName
            .toLowerCase()
            .replace(/[^a-z0-9._]/g, '_')
            .replace(/_+/g, '_')
            .slice(0, 24) || `user_${currentUser.uid.slice(0, 6)}`;

        if (profileSnap.exists()) {
          setProfile(profileSnap.data() as Profile);
        } else {
          const newProfile: Profile = {
            uid: currentUser.uid,
            username: cleanUsername,
            displayName: rawName.slice(0, 64),
            bio: 'Sharing moments on Mkgram',
            avatarInitials: getInitials(rawName),
            avatarColor: pickAvatarColor(currentUser.uid),
            avatarUrl: currentUser.photoURL || '',
            isVerified: false,
            verifiedPlan: 'none',
            postsCount: 0,
            followersCount: 0,
            followingCount: 0,
            visibility: 'public',
          };
          await setDoc(profileRef, {
            ...newProfile,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch((err) => handleFirestoreError(err, OperationType.CREATE, `profiles/${currentUser.uid}`));
          setProfile(newProfile);
        }

        if (privateSnap.exists()) {
          const priv = privateSnap.data();
          setSavedPostIds(Array.isArray(priv.savedPostIds) ? priv.savedPostIds : []);
          setFollowingIds(Array.isArray(priv.followingIds) ? priv.followingIds : []);
          setBlockedIds(Array.isArray(priv.blockedIds) ? priv.blockedIds : []);
        } else {
          const providerId = currentUser.providerData?.[0]?.providerId || 'password';
          await setDoc(privateRef, {
            uid: currentUser.uid,
            email: currentUser.email || '',
            phone: currentUser.phoneNumber || '',
            authProvider: providerId,
            savedPostIds: [],
            followingIds: [],
            blockedIds: [],
            isVerified: false,
            verifiedPlan: 'none',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          }).catch(() => {});
        }
      } catch (err) {
        console.error('Profile bootstrap failed', err);
      } finally {
        setAuthReady(true);
      }
    });
    return unsub;
  }, []);

  // Live Firestore feed listeners
  useEffect(() => {
    const uid = user?.uid;
    if (!authReady || !uid) return;

    const postsQ = query(
      collection(db, 'posts'),
      where('visibility', '==', 'public'),
      limit(40)
    );
    const unsubPosts = onSnapshot(
      postsQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as FeedPost)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setLivePosts(items);
      },
      (err) => console.warn('Posts stream:', err.message)
    );

    const storiesQ = query(
      collection(db, 'stories'),
      where('visibility', '==', 'public'),
      limit(30)
    );
    const unsubStories = onSnapshot(
      storiesQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as StoryItem)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setLiveStories(items);
      },
      (err) => console.warn('Stories stream:', err.message)
    );

    const reelsQ = query(
      collection(db, 'reels'),
      where('visibility', '==', 'public'),
      limit(30)
    );
    const unsubReels = onSnapshot(
      reelsQ,
      (snap) => {
        const items = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as ReelItem)
          .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0));
        setLiveReels(items);
      },
      (err) => console.warn('Reels stream:', err.message)
    );

    // One-time reads for peers, receipts, and messages
    getDocs(query(collection(db, 'profiles'), where('visibility', '==', 'public'), limit(30)))
      .then((snap) => setPeers(snap.docs.map((d) => d.data() as Profile)))
      .catch(() => {});

    getDocs(query(collection(db, 'verifications'), where('userId', '==', uid), limit(20)))
      .then((snap) =>
        setReceipts(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as VerificationReceipt)
            .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
        )
      )
      .catch(() => {});

    let sentDocs: DirectMessage[] = [];
    let recvDocs: DirectMessage[] = [];
    const syncMessages = () => {
      const map = new Map<string, DirectMessage>();
      [...sentDocs, ...recvDocs].forEach((m) => map.set(m.id, m));
      const sorted = Array.from(map.values()).sort(
        (a, b) => (a.createdAt?.toMillis?.() ?? Date.now()) - (b.createdAt?.toMillis?.() ?? Date.now())
      );
      setMessages(sorted);
    };

    const unsubSentMsgs = onSnapshot(
      query(collection(db, 'messages'), where('senderId', '==', uid), limit(60)),
      (snap) => {
        sentDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DirectMessage);
        syncMessages();
      },
      (err) => console.warn('Sent messages stream:', err.message)
    );

    const unsubRecvMsgs = onSnapshot(
      query(collection(db, 'messages'), where('receiverId', '==', uid), limit(60)),
      (snap) => {
        recvDocs = snap.docs.map((d) => ({ id: d.id, ...d.data() }) as DirectMessage);
        syncMessages();
      },
      (err) => console.warn('Received messages stream:', err.message)
    );

    const unsubIncomingCalls = onSnapshot(
      query(collection(db, 'calls'), where('calleeId', '==', uid), limit(10)),
      (snap) => {
        const ringing = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }) as Record<string, unknown>)
          .find((c) => c.status === 'ringing');
        if (ringing) {
          const callerId = String(ringing.callerId || '');
          const callerUsername = String(ringing.callerUsername || 'user');
          const callerAvatarColor = String(ringing.callerAvatarColor || '');
          const type = ringing.type === 'video' ? 'video' : 'audio';
          setActiveCall((prev) =>
            prev
              ? prev
              : {
                  mode: 'incoming',
                  callType: type,
                  callId: String(ringing.id),
                  offerSdp: ringing.offerSdp ? String(ringing.offerSdp) : undefined,
                  peer: {
                    uid: callerId,
                    username: callerUsername,
                    avatarInitials: callerUsername.slice(0, 2).toUpperCase(),
                    avatarColor: callerAvatarColor || pickAvatarColor(callerId),
                  },
                }
          );
        }
      },
      (err) => console.warn('Incoming calls stream:', err.message)
    );

    const refreshOwnerData = () => {
      getDocs(query(collection(db, 'profiles'), where('visibility', '==', 'public'), limit(100)))
        .then((snap) => setPeers(snap.docs.map((d) => d.data() as Profile)))
        .catch(() => {});

      if (isOwner) {
        getDocs(query(collection(db, 'verifications'), limit(100)))
          .then((snap) =>
            setAllReceipts(
              snap.docs
                .map((d) => ({ id: d.id, ...d.data() }) as VerificationReceipt)
                .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
            )
          )
          .catch(() => {});

        getDocs(query(collection(db, 'reports'), limit(100)))
          .then((snap) =>
            setAllReports(
              snap.docs
                .map((d) => ({ id: d.id, ...d.data() }) as ReportItem)
                .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
            )
          )
          .catch(() => {});

        getDocs(query(collection(db, 'users'), where('uid', '!=', ''), limit(100)))
          .then((snap) => {
            const emailMap: Record<string, string> = {};
            const phoneMap: Record<string, string> = {};
            snap.docs.forEach((d) => {
              const data = d.data();
              if (data.uid && data.email) emailMap[String(data.uid)] = String(data.email);
              if (data.uid && data.phone) phoneMap[String(data.uid)] = String(data.phone);
            });
            setUserEmailsByUid(emailMap);
            setUserPhonesByUid(phoneMap);
          })
          .catch(() => {});
      } else {
        setAllReceipts([]);
        setAllReports([]);
        setUserEmailsByUid({});
        setUserPhonesByUid({});
      }
    };
    refreshOwnerData();

    return () => {
      unsubPosts();
      unsubStories();
      unsubReels();
      unsubSentMsgs();
      unsubRecvMsgs();
      unsubIncomingCalls();
    };
  }, [authReady, user?.uid, isOwner]);

  const handleRefreshOwner = () => {
    if (!isOwner) return;
    getDocs(query(collection(db, 'profiles'), where('visibility', '==', 'public'), limit(100)))
      .then((snap) => setPeers(snap.docs.map((d) => d.data() as Profile)))
      .catch(() => {});
    getDocs(query(collection(db, 'verifications'), limit(100)))
      .then((snap) =>
        setAllReceipts(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as VerificationReceipt)
            .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
        )
      )
      .catch(() => {});
    getDocs(query(collection(db, 'reports'), limit(100)))
      .then((snap) =>
        setAllReports(
          snap.docs
            .map((d) => ({ id: d.id, ...d.data() }) as ReportItem)
            .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))
        )
      )
      .catch(() => {});
    getDocs(query(collection(db, 'users'), where('uid', '!=', ''), limit(100)))
      .then((snap) => {
        const emailMap: Record<string, string> = {};
        const phoneMap: Record<string, string> = {};
        snap.docs.forEach((d) => {
          const data = d.data();
          if (data.uid && data.email) emailMap[String(data.uid)] = String(data.email);
          if (data.uid && data.phone) phoneMap[String(data.uid)] = String(data.phone);
        });
        setUserEmailsByUid(emailMap);
        setUserPhonesByUid(phoneMap);
      })
      .catch(() => {});
  };

  const handleSavePhone = async (nextPhone: string) => {
    if (!user) return;
    const cleaned = nextPhone.trim().slice(0, 32);
    if (!cleaned) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), {
        phone: cleaned,
        updatedAt: serverTimestamp(),
      });
      setUserPhonesByUid((prev) => ({ ...prev, [user.uid]: cleaned }));
      showToast('Mobile number saved!');
    } catch {
      showToast('Could not save mobile number right now.');
    }
  };

  const rolesByUid = useMemo(() => {
    const map: Record<string, Profile['role']> = {};
    if (profile?.uid && profile.role) map[profile.uid] = profile.role;
    peers.forEach((p) => {
      if (p.uid && p.role) map[p.uid] = p.role;
    });
    return map;
  }, [profile?.uid, profile?.role, peers]);

  const blockedSet = useMemo(() => new Set(blockedIds), [blockedIds]);

  const allPosts = useMemo(
    () =>
      [
        ...localPosts,
        ...livePosts,
        ...SHOWCASE_POSTS.map((p) => ({
          ...p,
          likesCount: p.likesCount + (showcasePostDeltas[p.id] || 0),
        })),
      ].filter((p) => !blockedSet.has(p.authorId)),
    [localPosts, livePosts, showcasePostDeltas, blockedSet]
  );

  const allStories = useMemo(
    () => [...localStories, ...liveStories, ...SHOWCASE_STORIES].filter((s) => !blockedSet.has(s.authorId)),
    [localStories, liveStories, blockedSet]
  );

  const allReels = useMemo(
    () =>
      [
        ...localReels,
        ...liveReels,
        ...SHOWCASE_REELS.map((r) => ({
          ...r,
          likesCount: r.likesCount + (showcaseReelDeltas[r.id] || 0),
        })),
      ].filter((r) => !blockedSet.has(r.authorId)),
    [localReels, liveReels, showcaseReelDeltas, blockedSet]
  );

  const visiblePeers = useMemo(
    () => peers.filter((p) => !blockedSet.has(p.uid)),
    [peers, blockedSet]
  );

  const blockedUsersList = useMemo(
    () =>
      blockedIds.map((uid) => {
        const peer = peers.find((p) => p.uid === uid);
        const showcase = SHOWCASE_CREATORS.find((c) => c.uid === uid);
        return {
          uid,
          username: peer?.username || showcase?.username || `user_${uid.slice(0, 6)}`,
        };
      }),
    [blockedIds, peers]
  );

  const filteredExplorePosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allPosts;
    return allPosts.filter(
      (p) =>
        p.caption.toLowerCase().includes(q) ||
        p.authorUsername.toLowerCase().includes(q) ||
        (p.location || '').toLowerCase().includes(q) ||
        (p.musicTitle || '').toLowerCase().includes(q)
    );
  }, [allPosts, searchQuery]);

  const openStudio = (mode: CreateMode) => {
    setCreateMode(mode);
    setCreateOpen(true);
  };

  const handleTogglePostLike = async (post: FeedPost) => {
    if (!profile) return;
    const isLiked = likedPostIds.has(post.id);
    setLikedPostIds((prev) => {
      const next = new Set(prev);
      if (isLiked) next.delete(post.id);
      else next.add(post.id);
      return next;
    });

    if (post.id.startsWith('showcase_')) {
      setShowcasePostDeltas((prev) => ({
        ...prev,
        [post.id]: (prev[post.id] || 0) + (isLiked ? -1 : 1),
      }));
      return;
    }

    try {
      const likeRef = doc(db, 'posts', post.id, 'likes', profile.uid);
      if (isLiked) {
        await deleteDoc(likeRef);
        await updateDoc(doc(db, 'posts', post.id), {
          likesCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(likeRef, { userId: profile.uid, createdAt: serverTimestamp() });
        await updateDoc(doc(db, 'posts', post.id), {
          likesCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // revert on error
      setLikedPostIds((prev) => {
        const next = new Set(prev);
        if (isLiked) next.add(post.id);
        else next.delete(post.id);
        return next;
      });
    }
  };

  const handleToggleSavePost = async (postId: string) => {
    if (!profile) return;
    const exists = savedPostIds.includes(postId);
    const next = exists ? savedPostIds.filter((id) => id !== postId) : [...savedPostIds, postId].slice(-100);
    setSavedPostIds(next);
    showToast(exists ? 'Removed from saved' : 'Post saved');
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        savedPostIds: next,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // local state kept for showcase responsiveness
    }
  };

  const handleLoadPostComments = async (postId: string) => {
    if (postId.startsWith('showcase_')) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'posts', postId, 'comments'), where('parentId', '==', postId), limit(40))
      );
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }) as FeedComment)
        .sort((a, b) => (a.createdAt?.toMillis?.() ?? 0) - (b.createdAt?.toMillis?.() ?? 0));
      setCommentsByPost((prev) => ({ ...prev, [postId]: list }));
    } catch {
      // ignore read errors
    }
  };

  const handleAddPostComment = async (post: FeedPost, text: string, gif?: { url: string; title: string }) => {
    if (!profile) return;
    const cleanText = text.slice(0, 500);
    const gifUrl = gif?.url ? gif.url.trim().slice(0, 500) : '';
    const gifTitle = gif?.title ? gif.title.trim().slice(0, 60) : '';
    if (!cleanText && !gifUrl) return;

    if (post.id.startsWith('showcase_')) {
      setCommentsByPost((prev) => ({
        ...prev,
        [post.id]: [
          ...(prev[post.id] || []),
          {
            id: `local_${Date.now()}`,
            parentId: post.id,
            authorId: profile.uid,
            authorUsername: profile.username,
            authorIsVerified: profile.isVerified,
            text: cleanText,
            ...(gifUrl ? { gifUrl, gifTitle: gifTitle || 'GIF' } : {}),
          },
        ],
      }));
      return;
    }

    const payload: Record<string, unknown> = {
      parentId: post.id,
      authorId: profile.uid,
      authorUsername: profile.username,
      authorIsVerified: profile.isVerified,
      text: cleanText,
      createdAt: serverTimestamp(),
    };
    if (gifUrl) {
      payload.gifUrl = gifUrl;
      payload.gifTitle = gifTitle || 'GIF';
    }

    const ref = await addDoc(collection(db, 'posts', post.id, 'comments'), payload).catch((err) =>
      handleFirestoreError(err, OperationType.CREATE, `posts/${post.id}/comments`)
    );

    await updateDoc(doc(db, 'posts', post.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});

    setCommentsByPost((prev) => ({
      ...prev,
      [post.id]: [
        ...(prev[post.id] || []),
        {
          id: ref.id,
          parentId: post.id,
          authorId: profile.uid,
          authorUsername: profile.username,
          authorIsVerified: profile.isVerified,
          text: cleanText,
          ...(gifUrl ? { gifUrl, gifTitle: gifTitle || 'GIF' } : {}),
        },
      ],
    }));
  };

  const handleDeletePost = async (post: FeedPost) => {
    if (!profile || (post.authorId !== profile.uid && !isOwner)) return;
    try {
      await deleteDoc(doc(db, 'posts', post.id)).catch((err) =>
        handleFirestoreError(err, OperationType.DELETE, `posts/${post.id}`)
      );
      if (post.authorId === profile.uid) {
        await updateDoc(doc(db, 'profiles', profile.uid), {
          postsCount: increment(-1),
          updatedAt: serverTimestamp(),
        }).catch(() => {});
      }
      showToast('Post deleted');
    } catch {
      showToast('Could not delete post');
    }
  };

  const handleLikeStory = async (story: StoryItem) => {
    if (story.id.startsWith('showcase_')) return;
    try {
      await updateDoc(doc(db, 'stories', story.id), {
        likesCount: increment(1),
        updatedAt: serverTimestamp(),
      });
    } catch {
      // ignore
    }
  };

  const handleDeleteStory = async (story: StoryItem) => {
    if (!profile || (story.authorId !== profile.uid && !isOwner)) return;
    try {
      await deleteDoc(doc(db, 'stories', story.id));
      setStoryViewerIndex(null);
      showToast('Story deleted');
    } catch {
      showToast('Could not delete story');
    }
  };

  const handleReplyStoryDM = async (story: StoryItem, text: string) => {
    if (!profile || !text.trim()) return;
    const cleanText = `Replied to story: ${text.trim()}`.slice(0, 800);
    await addDoc(collection(db, 'messages'), {
      senderId: profile.uid,
      receiverId: story.authorId,
      senderUsername: profile.username,
      text: cleanText,
      createdAt: serverTimestamp(),
    }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'messages'));
  };

  const handleOpenStoryDM = (authorUid: string) => {
    if (authorUid && authorUid !== profile?.uid) {
      setActiveDmUid(authorUid);
    }
    setActiveTab('messages');
  };

  const handleToggleReelLike = async (reel: ReelItem) => {
    if (!profile) return;
    const isLiked = likedReelIds.has(reel.id);
    setLikedReelIds((prev) => {
      const next = new Set(prev);
      if (isLiked) next.delete(reel.id);
      else next.add(reel.id);
      return next;
    });
    if (reel.id.startsWith('showcase_')) {
      setShowcaseReelDeltas((prev) => ({
        ...prev,
        [reel.id]: (prev[reel.id] || 0) + (isLiked ? -1 : 1),
      }));
      return;
    }
    try {
      const likeRef = doc(db, 'reels', reel.id, 'likes', profile.uid);
      if (isLiked) {
        await deleteDoc(likeRef);
        await updateDoc(doc(db, 'reels', reel.id), {
          likesCount: increment(-1),
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(likeRef, { userId: profile.uid, createdAt: serverTimestamp() });
        await updateDoc(doc(db, 'reels', reel.id), {
          likesCount: increment(1),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // ignore
    }
  };

  const handleShareReel = async (reel: ReelItem) => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(`${reel.authorUsername} on Mkgram: ${reel.caption}`).catch(() => {});
    }
    showToast('Reel link copied');
    if (!reel.id.startsWith('showcase_')) {
      updateDoc(doc(db, 'reels', reel.id), {
        sharesCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleLoadReelComments = async (reelId: string) => {
    if (reelId.startsWith('showcase_')) return;
    try {
      const snap = await getDocs(
        query(collection(db, 'reels', reelId, 'comments'), where('parentId', '==', reelId), limit(40))
      );
      setCommentsByReel((prev) => ({
        ...prev,
        [reelId]: snap.docs.map((d) => ({ id: d.id, ...d.data() }) as FeedComment),
      }));
    } catch {
      // ignore
    }
  };

  const handleAddReelComment = async (reel: ReelItem, text: string, gif?: { url: string; title: string }) => {
    if (!profile) return;
    const cleanText = text.slice(0, 500);
    const gifUrl = gif?.url ? gif.url.trim().slice(0, 500) : '';
    const gifTitle = gif?.title ? gif.title.trim().slice(0, 60) : '';
    if (!cleanText && !gifUrl) return;

    if (reel.id.startsWith('showcase_')) {
      setCommentsByReel((prev) => ({
        ...prev,
        [reel.id]: [
          ...(prev[reel.id] || []),
          {
            id: `local_${Date.now()}`,
            parentId: reel.id,
            authorId: profile.uid,
            authorUsername: profile.username,
            authorIsVerified: profile.isVerified,
            text: cleanText,
            ...(gifUrl ? { gifUrl, gifTitle: gifTitle || 'GIF' } : {}),
          },
        ],
      }));
      return;
    }

    const payload: Record<string, unknown> = {
      parentId: reel.id,
      authorId: profile.uid,
      authorUsername: profile.username,
      authorIsVerified: profile.isVerified,
      text: cleanText,
      createdAt: serverTimestamp(),
    };
    if (gifUrl) {
      payload.gifUrl = gifUrl;
      payload.gifTitle = gifTitle || 'GIF';
    }

    const ref = await addDoc(collection(db, 'reels', reel.id, 'comments'), payload);
    updateDoc(doc(db, 'reels', reel.id), {
      commentsCount: increment(1),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    setCommentsByReel((prev) => ({
      ...prev,
      [reel.id]: [
        ...(prev[reel.id] || []),
        {
          id: ref.id,
          parentId: reel.id,
          authorId: profile.uid,
          authorUsername: profile.username,
          authorIsVerified: profile.isVerified,
          text: cleanText,
          ...(gifUrl ? { gifUrl, gifTitle: gifTitle || 'GIF' } : {}),
        },
      ],
    }));
  };

  const handleDeleteReel = async (reel: ReelItem) => {
    if (!profile || (reel.authorId !== profile.uid && !isOwner)) return;
    try {
      await deleteDoc(doc(db, 'reels', reel.id));
      showToast('Reel deleted');
    } catch {
      showToast('Could not delete reel');
    }
  };

  const handleToggleBlock = async (targetUid: string) => {
    if (!profile || targetUid === profile.uid) return;
    const isBlocked = blockedIds.includes(targetUid);
    const next = isBlocked
      ? blockedIds.filter((id) => id !== targetUid)
      : [...blockedIds, targetUid].slice(-200);
    setBlockedIds(next);
    if (!isBlocked && activeDmUid === targetUid) {
      setActiveDmUid(null);
    }
    showToast(isBlocked ? 'User unblocked' : 'User blocked — their content is now hidden');
    try {
      await updateDoc(doc(db, 'users', profile.uid), {
        blockedIds: next,
        updatedAt: serverTimestamp(),
      });
    } catch {
      // local state kept for responsiveness
    }
  };

  const handleDeleteReportedContent = async (report: ReportItem) => {
    if (!isOwner) return;
    if (report.targetType === 'post') {
      await deleteDoc(doc(db, 'posts', report.targetId));
      setLivePosts((prev) => prev.filter((p) => p.id !== report.targetId));
    } else if (report.targetType === 'reel') {
      await deleteDoc(doc(db, 'reels', report.targetId));
      setLiveReels((prev) => prev.filter((r) => r.id !== report.targetId));
    } else if (report.targetType === 'story') {
      await deleteDoc(doc(db, 'stories', report.targetId));
      setLiveStories((prev) => prev.filter((s) => s.id !== report.targetId));
    }
  };

  const handleDeleteAccount = async (): Promise<{ ok: boolean; message: string }> => {
    const currentUser = auth.currentUser;
    if (!currentUser || !profile) {
      return { ok: false, message: 'No active signed-in account found.' };
    }
    const uid = currentUser.uid;
    try {
      // Delete user's Firestore authored content first while authenticated
      const [postSnap, storySnap, reelSnap] = await Promise.all([
        getDocs(query(collection(db, 'posts'), where('authorId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'stories'), where('authorId', '==', uid), limit(100))),
        getDocs(query(collection(db, 'reels'), where('authorId', '==', uid), limit(100))),
      ]);
      await Promise.all([
        ...postSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})),
        ...storySnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})),
        ...reelSnap.docs.map((d) => deleteDoc(d.ref).catch(() => {})),
      ]);
      await Promise.all([
        deleteDoc(doc(db, 'profiles', uid)).catch(() => {}),
        deleteDoc(doc(db, 'users', uid)).catch(() => {}),
      ]);

      // Remove Firebase Auth user
      await deleteUser(currentUser);
      musicEngine.stop();
      return { ok: true, message: 'Your account has been permanently deleted.' };
    } catch (err) {
      const code = (err as { code?: string })?.code || '';
      if (code === 'auth/requires-recent-login') {
        return {
          ok: false,
          message: 'Security check: Please log out, sign back in, and tap Delete Account again to confirm.',
        };
      }
      return {
        ok: false,
        message: 'Could not complete account deletion right now. Please try again after logging back in.',
      };
    }
  };

  const handleFollowToggle = async (targetUid: string) => {
    if (!profile || targetUid === profile.uid) return;
    const isFollowing = followingIds.includes(targetUid);
    const delta = isFollowing ? -1 : 1;
    const next = isFollowing
      ? followingIds.filter((id) => id !== targetUid)
      : [...followingIds, targetUid].slice(-200);
    setFollowingIds(next);
    setProfile((prev) =>
      prev ? { ...prev, followingCount: Math.max(0, prev.followingCount + delta) } : prev
    );
    setPeers((prev) =>
      prev.map((p) =>
        p.uid === targetUid
          ? { ...p, followersCount: Math.max(0, p.followersCount + delta) }
          : p
      )
    );
    setViewingProfile((prev) =>
      prev && prev.uid === targetUid
        ? { ...prev, followersCount: Math.max(0, prev.followersCount + delta) }
        : prev
    );
    if (targetUid.startsWith('showcase_')) {
      setShowcaseFollowerDeltas((prev) => ({
        ...prev,
        [targetUid]: (prev[targetUid] || 0) + delta,
      }));
    }
    showToast(isFollowing ? 'Unfollowed' : 'Following');
    updateDoc(doc(db, 'users', profile.uid), {
      followingIds: next,
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    updateDoc(doc(db, 'profiles', profile.uid), {
      followingCount: increment(delta),
      updatedAt: serverTimestamp(),
    }).catch(() => {});
    if (!targetUid.startsWith('showcase_')) {
      updateDoc(doc(db, 'profiles', targetUid), {
        followersCount: increment(delta),
        updatedAt: serverTimestamp(),
      }).catch(() => {});
    }
  };

  const handleVisitProfile = (
    authorId: string,
    username: string,
    avatarColor?: string,
    isVerified?: boolean
  ) => {
    if (profile && authorId === profile.uid) {
      setActiveTab('profile');
      return;
    }
    const existingPeer = peers.find((p) => p.uid === authorId);
    if (existingPeer) {
      setViewingProfile(existingPeer);
      return;
    }
    const showcase = SHOWCASE_CREATORS.find((c) => c.uid === authorId);
    if (showcase) {
      setViewingProfile({
        uid: showcase.uid,
        username: showcase.username,
        displayName: showcase.displayName,
        bio: 'Featured creator on Mkgram',
        avatarInitials: showcase.avatarInitials,
        avatarColor: showcase.avatarColor,
        isVerified: showcase.isVerified,
        verifiedPlan: showcase.isVerified ? 'monthly' : 'none',
        postsCount: allPosts.filter((p) => p.authorId === showcase.uid).length,
        followersCount: showcase.followersCount + (showcaseFollowerDeltas[showcase.uid] || 0),
        followingCount: 120,
        visibility: 'public',
      });
      return;
    }
    // Lightweight fallback while fetching live profile
    setViewingProfile({
      uid: authorId,
      username,
      displayName: username,
      bio: '',
      avatarInitials: username.slice(0, 2).toUpperCase(),
      avatarColor: avatarColor || pickAvatarColor(authorId),
      isVerified: Boolean(isVerified),
      verifiedPlan: isVerified ? 'monthly' : 'none',
      postsCount: allPosts.filter((p) => p.authorId === authorId).length,
      followersCount: 0,
      followingCount: 0,
      visibility: 'public',
    });
    getDoc(doc(db, 'profiles', authorId))
      .then((snap) => {
        if (snap.exists()) {
          setViewingProfile(snap.data() as Profile);
        }
      })
      .catch(() => {});
  };

  const handleSignOut = async () => {
    musicEngine.stop();
    await signOut(auth);
  };

  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-white dark:bg-neutral-950 gap-3">
        <div className="w-14 h-14 rounded-2xl story-ring flex items-center justify-center">
          <Loader2 className="w-6 h-6 text-white animate-spin" />
        </div>
        <span className="wordmark text-2xl font-bold text-neutral-950 dark:text-white">Mkgram</span>
      </div>
    );
  }

  // First screen: Login / Sign Up (Google/Gmail, Facebook, Phone Number OTP, Email)
  if (!user || !profile) {
    return <AuthScreen />;
  }

  const navItems = [
    { id: 'home' as const, label: 'Home', Icon: Home },
    { id: 'explore' as const, label: 'Explore', Icon: Compass },
    { id: 'reels' as const, label: 'Reels', Icon: Film },
    { id: 'messages' as const, label: 'Messages', Icon: MessageCircle },
    { id: 'verify' as const, label: 'Blue Tick', Icon: BadgeCheck },
    ...(isOwner ? [{ id: 'owner' as const, label: 'Owner Panel', Icon: ShieldCheck }] : []),
    { id: 'settings' as const, label: 'Settings', Icon: Settings },
    { id: 'profile' as const, label: 'Profile', Icon: UserIcon },
  ];

  return (
    <div className="min-h-dvh bg-white dark:bg-neutral-950 text-neutral-950 dark:text-neutral-50 flex flex-col md:flex-row">
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex flex-col justify-between w-[76px] xl:w-[244px] h-dvh sticky top-0 border-r border-neutral-200 dark:border-neutral-800 px-3 xl:px-4 py-6 shrink-0 bg-white dark:bg-neutral-950">
        <div className="space-y-6">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="flex items-center gap-2.5 px-2.5 text-left"
          >
            <div className="w-8 h-8 rounded-lg story-ring flex items-center justify-center shrink-0">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <rect x="3" y="3" width="18" height="18" rx="5.5" stroke="#FFFFFF" strokeWidth="2.2" />
                <circle cx="12" cy="12" r="4" stroke="#FFFFFF" strokeWidth="2.2" />
                <circle cx="17.3" cy="6.7" r="1.3" fill="#FFFFFF" />
              </svg>
            </div>
            <span className="wordmark text-2xl font-bold hidden xl:inline text-neutral-950 dark:text-white">
              Mkgram
            </span>
          </button>

          <nav className="space-y-1">
            {navItems.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`w-full h-11 px-3 rounded-xl flex items-center gap-3.5 transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-neutral-100 dark:bg-neutral-900 font-bold text-neutral-950 dark:text-white'
                      : 'text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900/60 font-medium'
                  }`}
                >
                  <Icon
                    className={`w-[22px] h-[22px] shrink-0 ${
                      id === 'verify' ? 'text-[#0095F6]' : ''
                    }`}
                  />
                  <span className="hidden xl:inline text-sm">{label}</span>
                </button>
              );
            })}

            {/* Prominent Dedicated Post Button */}
            <button
              type="button"
              onClick={() => openStudio('post')}
              className="w-full h-11 mt-3 px-3 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] text-white font-bold flex items-center justify-center xl:justify-start gap-3 transition-colors active:scale-[0.98]"
            >
              <PlusSquare className="w-[21px] h-[21px] shrink-0" />
              <span className="hidden xl:inline text-sm whitespace-nowrap">Create Post</span>
            </button>

            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="w-full h-10 px-3 rounded-xl flex items-center gap-3.5 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-900/60 font-medium transition-colors whitespace-nowrap"
            >
              <UserPlus className="w-[21px] h-[21px] shrink-0" />
              <span className="hidden xl:inline text-sm">Invite Friends</span>
            </button>
          </nav>
        </div>

        <div className="space-y-1">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={install}
              className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 text-xs font-semibold"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span className="hidden xl:inline whitespace-nowrap">Install App</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDarkMode((d) => !d)}
            className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 text-xs font-semibold"
          >
            {darkMode ? <Sun className="w-4 h-4 shrink-0" /> : <Moon className="w-4 h-4 shrink-0" />}
            <span className="hidden xl:inline whitespace-nowrap">{darkMode ? 'Light Mode' : 'Dark Mode'}</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full h-10 px-3 rounded-xl flex items-center gap-3 text-neutral-700 dark:text-neutral-300 hover:bg-neutral-100 dark:hover:bg-neutral-900 text-xs font-semibold"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden xl:inline whitespace-nowrap">Log Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Compact Sticky Top App Bar (52px high) */}
      {activeTab !== 'reels' && activeTab !== 'messages' && (
        <header className="md:hidden sticky top-0 z-30 h-[52px] px-4 bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between pt-safe">
          <button
            type="button"
            onClick={() => setActiveTab('home')}
            className="wordmark text-2xl font-bold text-neutral-950 dark:text-white whitespace-nowrap shrink-0"
          >
            Mkgram
          </button>

          <div className="flex items-center gap-0.5 shrink-0">
            {isOwner && (
              <button
                type="button"
                onClick={() => setActiveTab('owner')}
                aria-label="Owner Panel"
                className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-950 dark:text-white bg-neutral-100 dark:bg-neutral-900"
              >
                <ShieldCheck className="w-[19px] h-[19px]" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setActiveTab('explore')}
              aria-label="Explore and search"
              className={`w-9 h-9 rounded-full flex items-center justify-center ${
                activeTab === 'explore'
                  ? 'text-[#0095F6]'
                  : 'text-neutral-900 dark:text-white'
              }`}
            >
              <Search className="w-[19px] h-[19px]" />
            </button>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              aria-label="Invite friends"
              className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-900 dark:text-white"
            >
              <UserPlus className="w-[19px] h-[19px]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('verify')}
              aria-label="Blue Tick verification"
              className="w-9 h-9 rounded-full flex items-center justify-center text-[#0095F6]"
            >
              <BadgeCheck className="w-[20px] h-[20px]" />
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('settings')}
              aria-label="Settings"
              className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-900 dark:text-white"
            >
              <Settings className="w-[19px] h-[19px]" />
            </button>
          </div>
        </header>
      )}

      {/* Main Content Area */}
      <main className={`flex-1 min-w-0 ${activeTab === 'messages' ? 'pb-0' : 'pb-16 md:pb-0'}`}>
        {activeTab === 'home' && (
          <div className="max-w-[960px] mx-auto flex justify-center gap-8 md:py-5">
            <div className="w-full max-w-[490px] min-w-0">
              {/* Stories Row */}
              <section className="flex items-center gap-3.5 px-3.5 py-3 overflow-x-auto no-scrollbar border-b border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => openStudio('story')}
                  className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]"
                >
                  <div className="relative">
                    <Avatar
                      initials={profile.avatarInitials}
                      color={profile.avatarColor}
                      imageUrl={profile.avatarUrl}
                      size="lg"
                      frame={resolveAvatarFrame(isOwner, profile.role)}
                    />
                    <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#0095F6] border-2 border-white dark:border-neutral-950 text-white flex items-center justify-center z-20">
                      <Plus className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </div>
                  <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300 truncate w-full text-center">
                    Add Story
                  </span>
                </button>

                {allStories.map((story, idx) => (
                  <button
                    key={story.id}
                    type="button"
                    onClick={() => setStoryViewerIndex(idx)}
                    className="flex flex-col items-center gap-1.5 shrink-0 w-[68px]"
                  >
                    <Avatar
                      initials={story.authorUsername}
                      color={story.authorAvatarColor}
                      size="lg"
                      frame={resolveAvatarFrame(isOwner && story.authorId === profile.uid, rolesByUid[story.authorId])}
                      storyRing
                    />
                    <span className="text-[11px] font-medium text-neutral-700 dark:text-neutral-300 truncate w-full text-center">
                      {story.authorUsername}
                    </span>
                  </button>
                ))}
              </section>

              {/* Quick Create Post / Story / Reel Bar */}
              <div className="flex items-center gap-2 px-3.5 py-2.5 border-b border-neutral-200 dark:border-neutral-800">
                <button
                  type="button"
                  onClick={() => openStudio('post')}
                  className="flex-1 h-9 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-transform"
                >
                  <Plus className="w-4 h-4" />
                  New Post
                </button>
                <button
                  type="button"
                  onClick={() => openStudio('story')}
                  className="flex-1 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  Story + Music
                </button>
                <button
                  type="button"
                  onClick={() => openStudio('reel')}
                  className="flex-1 h-9 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-neutral-900 dark:text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                >
                  Reel
                </button>
              </div>

              {/* Feed Posts */}
              <div>
                {allPosts.map((post) => (
                  <PostCard
                    key={post.id}
                    post={post}
                    currentUid={profile.uid}
                    authorIsOwner={isOwner && post.authorId === profile.uid}
                    authorRole={
                      post.authorId === profile.uid
                        ? profile.role
                        : peers.find((p) => p.uid === post.authorId)?.role
                    }
                    isOwnerViewer={isOwner}
                    isFollowing={followingIds.includes(post.authorId)}
                    liked={likedPostIds.has(post.id)}
                    saved={savedPostIds.includes(post.id)}
                    comments={commentsByPost[post.id] || []}
                    onToggleLike={handleTogglePostLike}
                    onToggleSave={handleToggleSavePost}
                    onToggleFollow={handleFollowToggle}
                    onVisitProfile={handleVisitProfile}
                    onReportPost={(p) =>
                      setReportTarget({
                        type: 'post',
                        id: p.id,
                        label: `Post by @${p.authorUsername}`,
                      })
                    }
                    onAddComment={handleAddPostComment}
                    onDeletePost={handleDeletePost}
                    onSharePost={() => showToast('Post link copied')}
                    onLoadComments={handleLoadPostComments}
                  />
                ))}
              </div>
            </div>

            {/* Right Column Suggestions (Desktop XL) */}
            <aside className="hidden lg:block w-[290px] shrink-0 pt-2 space-y-6">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="flex items-center gap-3 min-w-0 text-left"
                >
                  <Avatar
                    initials={profile.avatarInitials}
                    color={profile.avatarColor}
                    imageUrl={profile.avatarUrl}
                    size="md"
                    frame={resolveAvatarFrame(isOwner, profile.role)}
                  />
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-1 flex-wrap">
                      <span className="truncate">{profile.username}</span>
                      {profile.isVerified && <VerifiedBadge size={14} />}
                      {isOwner ? <OwnerTag compact /> : <RoleTag role={profile.role} compact />}
                    </p>
                    <p className="text-xs text-neutral-500 truncate">{profile.displayName}</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('verify')}
                  className="text-xs font-bold text-[#0095F6] hover:underline whitespace-nowrap shrink-0"
                >
                  {profile.isVerified ? 'Verified' : 'Blue Tick'}
                </button>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-bold text-neutral-500">Suggested for you</p>
                {SHOWCASE_CREATORS.map((creator) => {
                  const following = followingIds.includes(creator.uid);
                  const liveFollowers = creator.followersCount + (showcaseFollowerDeltas[creator.uid] || 0);
                  return (
                    <div key={creator.uid} className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          handleVisitProfile(creator.uid, creator.username, creator.avatarColor, creator.isVerified)
                        }
                        className="flex items-center gap-2.5 min-w-0 text-left"
                      >
                        <Avatar
                          initials={creator.avatarInitials}
                          color={creator.avatarColor}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-neutral-950 dark:text-white flex items-center gap-1 truncate">
                            {creator.username}
                            {creator.isVerified && <VerifiedBadge size={12} />}
                          </p>
                          <p className="text-[11px] text-neutral-500 truncate">
                            {formatCount(liveFollowers)} followers
                          </p>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleFollowToggle(creator.uid)}
                        className={`text-xs font-bold whitespace-nowrap ${
                          following ? 'text-neutral-500' : 'text-[#0095F6]'
                        }`}
                      >
                        {following ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  );
                })}
              </div>

              <div className="pt-2 border-t border-neutral-200 dark:border-neutral-800 space-y-2.5">
                <button
                  type="button"
                  onClick={() => setInviteOpen(true)}
                  className="w-full h-9 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-900 dark:text-white hover:bg-neutral-50 dark:hover:bg-neutral-900 flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Invite via WhatsApp, Gmail &amp; more
                </button>
                <p className="text-[11px] text-neutral-400">
                  Mkgram · Photos, Stories, Reels with Music &amp; Blue Tick
                </p>
              </div>
            </aside>
          </div>
        )}

        {activeTab === 'explore' && (
          <div className="max-w-[920px] mx-auto px-3 py-4 pb-20 space-y-4">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search creators, locations, music..."
                className="w-full h-11 pl-10 pr-4 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-sm text-neutral-950 dark:text-white focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-1">
              {filteredExplorePosts.map((post) => (
                <button
                  key={post.id}
                  type="button"
                  onClick={() => setActiveTab('home')}
                  className="relative aspect-square overflow-hidden bg-neutral-100 dark:bg-neutral-900 group"
                >
                  <ResilientImage
                    src={post.imageUrl}
                    alt={post.caption || 'Explore post'}
                    filterCss={getFilterCss(post.filter)}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black/0 group-hover:bg-black/35 transition-colors flex items-end p-2 opacity-0 group-hover:opacity-100">
                    <span className="text-[11px] font-bold text-white tabular-nums">
                      {formatCount(post.likesCount)} likes
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'reels' && (
          <ReelsView
            reels={allReels}
            currentUid={profile.uid}
            ownerUid={isOwner ? profile.uid : undefined}
            rolesByUid={rolesByUid}
            followingIds={followingIds}
            likedIds={likedReelIds}
            commentsByReel={commentsByReel}
            onToggleLike={handleToggleReelLike}
            onToggleFollow={handleFollowToggle}
            onVisitProfile={handleVisitProfile}
            onShare={handleShareReel}
            onAddComment={handleAddReelComment}
            onLoadComments={handleLoadReelComments}
            onDeleteReel={handleDeleteReel}
            onReportReel={(r) =>
              setReportTarget({
                type: 'reel',
                id: r.id,
                label: `Reel by @${r.authorUsername}`,
              })
            }
            onOpenCreateReel={() => openStudio('reel')}
          />
        )}

        {activeTab === 'messages' && (
          <MessagesView
            profile={profile}
            isOwner={isOwner}
            peers={visiblePeers}
            messages={messages.filter(
              (m) => !blockedSet.has(m.senderId) && !blockedSet.has(m.receiverId)
            )}
            initialSelectedUid={activeDmUid}
            onBackHome={() => setActiveTab('home')}
            onVisitProfile={handleVisitProfile}
            onStartCall={(peer: CallPeer, callType: 'audio' | 'video') => {
              setActiveCall({ mode: 'outgoing', callType, peer });
            }}
          />
        )}

        {activeTab === 'verify' && (
          <BlueTickView
            profile={profile}
            receipts={receipts}
            onRequestSubmitted={(receipt) => {
              setReceipts((prev) => [receipt, ...prev]);
              setAllReceipts((prev) => [receipt, ...prev]);
              showToast('Blue Tick request submitted for owner verification!');
            }}
          />
        )}

        {activeTab === 'owner' && isOwner && (
          <OwnerPanelView
            ownerProfile={profile}
            allProfiles={peers}
            userEmailsByUid={userEmailsByUid}
            userPhonesByUid={userPhonesByUid}
            allReceipts={allReceipts}
            allReports={allReports}
            onRefresh={handleRefreshOwner}
            onToast={showToast}
            onDataUpdated={(updatedProfile, newReceipt) => {
              if (updatedProfile.uid === profile.uid) {
                setProfile((prev) => (prev ? { ...prev, ...updatedProfile } : prev));
              }
              setPeers((prev) =>
                prev.map((p) => (p.uid === updatedProfile.uid ? { ...p, ...updatedProfile } : p))
              );
              if (newReceipt) {
                setAllReceipts((prev) => [newReceipt, ...prev]);
                if (newReceipt.userId === profile.uid) {
                  setReceipts((prev) => [newReceipt, ...prev]);
                }
              }
            }}
            onReceiptStatusUpdated={(id, status, expiresAtMs) => {
              setAllReceipts((prev) =>
                prev.map((r) =>
                  r.id === id ? { ...r, status, ...(expiresAtMs ? { expiresAtMs } : {}) } : r
                )
              );
              setReceipts((prev) =>
                prev.map((r) =>
                  r.id === id ? { ...r, status, ...(expiresAtMs ? { expiresAtMs } : {}) } : r
                )
              );
            }}
            onReportStatusUpdated={(id, status) => {
              setAllReports((prev) => prev.map((rep) => (rep.id === id ? { ...rep, status } : rep)));
            }}
            onDeleteReportedContent={handleDeleteReportedContent}
          />
        )}

        {activeTab === 'settings' && (
          <SettingsView
            profile={profile}
            userEmail={user.email}
            userPhone={userPhonesByUid[user.uid] || user.phoneNumber}
            isOwner={isOwner}
            darkMode={darkMode}
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onInstallApp={install}
            onOpenVerify={() => setActiveTab('verify')}
            onOpenOwner={() => setActiveTab('owner')}
            onOpenProfile={() => setActiveTab('profile')}
            onOpenInvite={() => setInviteOpen(true)}
            onSignOut={handleSignOut}
            onSavePhone={handleSavePhone}
            blockedUsers={blockedUsersList}
            onUnblockUser={handleToggleBlock}
            onDeleteAccount={handleDeleteAccount}
            onToast={showToast}
          />
        )}

        {activeTab === 'profile' && (
          <ProfileView
            profile={profile}
            posts={allPosts}
            reels={allReels}
            savedPostIds={savedPostIds}
            darkMode={darkMode}
            isOwner={isOwner}
            isInstallable={isInstallable}
            isInstalled={isInstalled}
            isIOS={isIOS}
            onInstallApp={install}
            onToggleDarkMode={() => setDarkMode((d) => !d)}
            onOpenVerify={() => setActiveTab('verify')}
            onOpenOwner={() => setActiveTab('owner')}
            onOpenSettings={() => setActiveTab('settings')}
            onOpenCreatePost={() => openStudio('post')}
            onOpenInvite={() => setInviteOpen(true)}
            onSignOut={handleSignOut}
            onProfileUpdated={(updated) => setProfile((prev) => (prev ? { ...prev, ...updated } : prev))}
          />
        )}
      </main>

      {/* Mobile Native Bottom Navigation Bar (hidden inside Story & DM screens) */}
      {storyViewerIndex === null && activeTab !== 'messages' && (
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 h-[56px] bg-white/95 dark:bg-neutral-950/95 backdrop-blur-md border-t border-neutral-200 dark:border-neutral-800 grid grid-cols-5 items-center pb-safe">
        <button
          type="button"
          onClick={() => setActiveTab('home')}
          aria-label="Home"
          className={`flex flex-col items-center justify-center h-full ${
            activeTab === 'home' ? 'text-neutral-950 dark:text-white' : 'text-neutral-500'
          }`}
        >
          <Home className={`w-[23px] h-[23px] ${activeTab === 'home' ? 'stroke-[2.5]' : ''}`} />
          <span className="text-[10px] font-medium mt-0.5">Home</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('reels')}
          aria-label="Reels"
          className={`flex flex-col items-center justify-center h-full ${
            activeTab === 'reels' ? 'text-neutral-950 dark:text-white' : 'text-neutral-500'
          }`}
        >
          <Film className={`w-[23px] h-[23px] ${activeTab === 'reels' ? 'stroke-[2.5]' : ''}`} />
          <span className="text-[10px] font-medium mt-0.5">Reels</span>
        </button>

        {/* Dedicated Center Post Button */}
        <button
          type="button"
          onClick={() => openStudio('post')}
          aria-label="Create Post"
          className="flex flex-col items-center justify-center h-full"
        >
          <span className="w-10 h-10 rounded-xl bg-[#0095F6] text-white flex items-center justify-center shadow-sm active:scale-95 transition-transform">
            <Plus className="w-6 h-6 stroke-[2.5]" />
          </span>
        </button>

        {/* Dedicated DM / Messages Button */}
        <button
          type="button"
          onClick={() => {
            setActiveDmUid(null);
            setActiveTab('messages');
          }}
          aria-label="DM Messages"
          className="flex flex-col items-center justify-center h-full text-neutral-500"
        >
          <MessageCircle className="w-[23px] h-[23px]" />
          <span className="text-[10px] font-medium mt-0.5">DM</span>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          aria-label="Profile"
          className={`flex flex-col items-center justify-center h-full ${
            activeTab === 'profile' ? 'text-neutral-950 dark:text-white' : 'text-neutral-500'
          }`}
        >
          <Avatar
            initials={profile.avatarInitials}
            color={profile.avatarColor}
            imageUrl={profile.avatarUrl}
            size="xs"
            storyRing={activeTab === 'profile'}
          />
          <span className="text-[10px] font-medium mt-0.5">Profile</span>
        </button>
      </nav>
      )}

      {/* Modals */}
      <CreateStudioModal
        isOpen={createOpen}
        initialMode={createMode}
        profile={profile}
        onClose={() => setCreateOpen(false)}
        onLocalPublished={(mode, item) => {
          if (mode === 'post') setLocalPosts((prev) => [item as FeedPost, ...prev]);
          else if (mode === 'story') setLocalStories((prev) => [item as StoryItem, ...prev]);
          else setLocalReels((prev) => [item as ReelItem, ...prev]);
        }}
        onPublished={(mode, note) => {
          showToast(
            note ||
              (mode === 'post'
                ? 'Post published!'
                : mode === 'story'
                ? 'Story added!'
                : 'Reel shared!')
          );
          if (mode === 'reel') setActiveTab('reels');
          else setActiveTab('home');
        }}
      />

      <InviteSheet
        isOpen={inviteOpen}
        profile={profile}
        onClose={() => setInviteOpen(false)}
        onCopied={(msg) => showToast(msg)}
      />

      {storyViewerIndex !== null && (
        <StoryViewer
          stories={allStories}
          initialIndex={storyViewerIndex}
          currentUid={profile.uid}
          ownerUid={isOwner ? profile.uid : undefined}
          rolesByUid={rolesByUid}
          onClose={() => setStoryViewerIndex(null)}
          onLike={handleLikeStory}
          onDelete={handleDeleteStory}
          onReplyDM={handleReplyStoryDM}
          onOpenDM={handleOpenStoryDM}
          onVisitProfile={handleVisitProfile}
        />
      )}

      {viewingProfile && (
        <PublicProfileModal
          targetProfile={viewingProfile}
          isOwnProfile={viewingProfile.uid === profile.uid}
          isTargetOwner={isOwner && viewingProfile.uid === profile.uid}
          isFollowing={followingIds.includes(viewingProfile.uid)}
          isBlocked={blockedIds.includes(viewingProfile.uid)}
          posts={allPosts}
          reels={allReels}
          onClose={() => setViewingProfile(null)}
          onToggleFollow={handleFollowToggle}
          onToggleBlock={handleToggleBlock}
          onReport={(target) => setReportTarget(target)}
          onOpenDM={(uid) => {
            setActiveDmUid(uid);
            setActiveTab('messages');
          }}
        />
      )}

      <ReportModal
        target={reportTarget}
        reporterUid={profile.uid}
        reporterUsername={profile.username}
        onClose={() => setReportTarget(null)}
        onSubmitted={(msg) => showToast(msg)}
      />

      {activeCall && (
        <CallOverlay
          currentUid={profile.uid}
          currentUsername={profile.username}
          currentAvatarColor={profile.avatarColor}
          session={activeCall}
          onClose={() => setActiveCall(null)}
          onToast={showToast}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-950 text-xs font-semibold shadow-lg whitespace-nowrap animate-slide-up">
          {toast}
        </div>
      )}

      {/* Offline banner */}
      {!isOnline && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 z-50 flex items-center gap-2 rounded-full bg-amber-600 px-3.5 py-1.5 text-[11px] font-semibold text-white shadow-md whitespace-nowrap">
          <WifiOff className="w-3.5 h-3.5" />
          Offline Mode — Showing cached view
        </div>
      )}
    </div>
  );
}
