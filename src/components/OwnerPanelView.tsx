import React, { useMemo, useState } from 'react';
import {
  addDoc,
  collection,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  AlertTriangle,
  Briefcase,
  CalendarClock,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  ImagePlus,
  IndianRupee,
  Loader2,
  Mail,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserMinus,
  Users,
} from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatTimeAgo, PRESET_GALLERY, VERIFICATION_PLANS } from '../lib/mediaData';
import { Profile, ReportItem, UserRole, VerificationReceipt } from '../types';
import { Avatar, OwnerTag, resolveAvatarFrame, RoleTag, VerifiedBadge } from './SharedUI';

interface OwnerPanelViewProps {
  ownerProfile: Profile;
  allProfiles: Profile[];
  userEmailsByUid: Record<string, string>;
  userPhonesByUid: Record<string, string>;
  allReceipts: VerificationReceipt[];
  allReports?: ReportItem[];
  onRefresh: () => void;
  onDataUpdated: (
    updatedProfile: Partial<Profile> & { uid: string },
    newReceipt?: VerificationReceipt
  ) => void;
  onReceiptStatusUpdated?: (id: string, status: 'pending' | 'active' | 'revoked', expiresAtMs?: number) => void;
  onReportStatusUpdated?: (id: string, status: 'open' | 'resolved' | 'dismissed') => void;
  onDeleteReportedContent?: (report: ReportItem) => Promise<void>;
  onToast: (msg: string) => void;
}

function getDaysRemaining(expiresAtMs?: number, createdAtMs?: number, durationDays?: number): number | null {
  const now = Date.now();
  if (expiresAtMs && expiresAtMs > 0) {
    return Math.max(0, Math.ceil((expiresAtMs - now) / (1000 * 60 * 60 * 24)));
  }
  if (createdAtMs && durationDays) {
    const end = createdAtMs + durationDays * 24 * 60 * 60 * 1000;
    return Math.max(0, Math.ceil((end - now) / (1000 * 60 * 60 * 24)));
  }
  return null;
}

function formatExpiryDate(expiresAtMs?: number): string {
  if (!expiresAtMs) return 'Active';
  return new Date(expiresAtMs).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export const OwnerPanelView: React.FC<OwnerPanelViewProps> = ({
  ownerProfile,
  allProfiles,
  userEmailsByUid,
  userPhonesByUid,
  allReceipts,
  allReports = [],
  onRefresh,
  onDataUpdated,
  onReceiptStatusUpdated,
  onReportStatusUpdated,
  onDeleteReportedContent,
  onToast,
}) => {
  const [actionMode, setActionMode] = useState<'role' | 'bluetick' | 'post'>('role');
  const [lookupInput, setLookupInput] = useState('');
  const [selectedUid, setSelectedUid] = useState<string>(ownerProfile.uid);

  // Assign Role (Manager / Admin / Member) state
  const [selectedRole, setSelectedRole] = useState<UserRole>('manager');

  // Simple Blue Tick state
  const [blueTickIdInput, setBlueTickIdInput] = useState('');
  const [showMoreBlueTick, setShowMoreBlueTick] = useState(false);
  const [planId, setPlanId] = useState<'monthly' | 'annual' | 'creator'>('monthly');
  const [customDays, setCustomDays] = useState<number>(30);
  const [grantAmount, setGrantAmount] = useState<number>(0);
  const [paymentRefNote, setPaymentRefNote] = useState('');
  const [ledgerFilter, setLedgerFilter] = useState<'all' | 'paid' | 'grant'>('all');

  // Feed Post publisher state
  const [postImage, setPostImage] = useState<string>(PRESET_GALLERY[0].url);
  const [postCaption, setPostCaption] = useState('');
  const [postLocation, setPostLocation] = useState('');

  const [working, setWorking] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const profilesWithOwner = useMemo(() => {
    const map = new Map<string, Profile>();
    map.set(ownerProfile.uid, ownerProfile);
    allProfiles.forEach((p) => map.set(p.uid, p));
    return Array.from(map.values());
  }, [allProfiles, ownerProfile]);

  // Match by UID, Gmail, Phone Number, @username, or Display Name
  const matchedProfiles = useMemo(() => {
    const q = lookupInput.trim().toLowerCase();
    if (!q) return profilesWithOwner;
    const digitsOnly = q.replace(/\D/g, '');
    return profilesWithOwner.filter((p) => {
      const email = (userEmailsByUid[p.uid] || '').toLowerCase();
      const phone = (userPhonesByUid[p.uid] || '').toLowerCase();
      const phoneDigits = phone.replace(/\D/g, '');
      return (
        p.uid.toLowerCase().includes(q) ||
        p.username.toLowerCase().includes(q) ||
        p.displayName.toLowerCase().includes(q) ||
        email.includes(q) ||
        phone.includes(q) ||
        (digitsOnly.length >= 3 && phoneDigits.includes(digitsOnly))
      );
    });
  }, [profilesWithOwner, userEmailsByUid, userPhonesByUid, lookupInput]);

  const targetProfile = useMemo(
    () => profilesWithOwner.find((p) => p.uid === selectedUid) ?? ownerProfile,
    [profilesWithOwner, selectedUid, ownerProfile]
  );

  const staffUsers = useMemo(
    () => profilesWithOwner.filter((p) => p.role === 'admin' || p.role === 'manager'),
    [profilesWithOwner]
  );

  const verifiedUsers = useMemo(
    () => profilesWithOwner.filter((p) => p.isVerified),
    [profilesWithOwner]
  );

  const pendingRequests = useMemo(
    () => allReceipts.filter((r) => r.status === 'pending'),
    [allReceipts]
  );

  const openReports = useMemo(
    () => allReports.filter((r) => r.status === 'open'),
    [allReports]
  );

  const paidReceipts = useMemo(
    () => allReceipts.filter((r) => r.status === 'active' && r.paymentMethod !== 'admin_grant' && r.amountInr > 0),
    [allReceipts]
  );

  const totalRevenue = useMemo(
    () => paidReceipts.reduce((sum, r) => sum + (Number(r.amountInr) || 0), 0),
    [paidReceipts]
  );

  const filteredLedger = useMemo(() => {
    if (ledgerFilter === 'paid') {
      return allReceipts.filter((r) => r.paymentMethod !== 'admin_grant' && r.amountInr > 0);
    }
    if (ledgerFilter === 'grant') {
      return allReceipts.filter((r) => r.paymentMethod === 'admin_grant' || r.grantedByAdmin);
    }
    return allReceipts;
  }, [allReceipts, ledgerFilter]);

  const handlePlanChange = (nextPlan: 'monthly' | 'annual' | 'creator') => {
    setPlanId(nextPlan);
    const plan = VERIFICATION_PLANS.find((p) => p.id === nextPlan);
    if (plan) {
      setCustomDays(plan.durationDays);
    }
  };

  const handleCopyUid = (uid: string) => {
    navigator.clipboard?.writeText(uid).catch(() => {});
    setCopiedUid(uid);
    onToast('UID copied');
    window.setTimeout(() => setCopiedUid(null), 1500);
  };

  const resolveUserFromQuery = async (rawQuery: string): Promise<Profile | null> => {
    const raw = rawQuery.trim();
    if (!raw) return targetProfile;

    const lower = raw.toLowerCase();
    const digitsOnly = raw.replace(/\D/g, '');
    const exact = profilesWithOwner.find((p) => {
      const email = (userEmailsByUid[p.uid] || '').toLowerCase();
      const phone = (userPhonesByUid[p.uid] || '').toLowerCase();
      const phoneDigits = phone.replace(/\D/g, '');
      return (
        p.uid === raw ||
        email === lower ||
        (digitsOnly.length >= 6 && phoneDigits.endsWith(digitsOnly)) ||
        p.username.toLowerCase() === lower.replace(/^@/, '')
      );
    });
    if (exact) return exact;

    if (/^[a-zA-Z0-9_-]{4,128}$/.test(raw)) {
      const snap = await getDoc(doc(db, 'profiles', raw)).catch(() => null);
      if (snap?.exists()) return snap.data() as Profile;
    }

    const partial = profilesWithOwner.filter((p) => {
      const email = (userEmailsByUid[p.uid] || '').toLowerCase();
      const phone = (userPhonesByUid[p.uid] || '').toLowerCase();
      return (
        p.uid.toLowerCase().includes(lower) ||
        p.username.toLowerCase().includes(lower) ||
        p.displayName.toLowerCase().includes(lower) ||
        email.includes(lower) ||
        phone.includes(lower)
      );
    });
    if (partial.length === 1) return partial[0];

    return targetProfile || null;
  };

  const syncContentBadge = async (uid: string, verified: boolean) => {
    const cols: Array<'posts' | 'stories' | 'reels'> = ['posts', 'stories', 'reels'];
    await Promise.all(
      cols.map(async (col) => {
        try {
          const snap = await getDocs(
            query(collection(db, col), where('visibility', '==', 'public'), where('authorId', '==', uid), limit(25))
          );
          await Promise.all(
            snap.docs.map((d) =>
              updateDoc(doc(db, col, d.id), {
                authorIsVerified: verified,
                updatedAt: serverTimestamp(),
              }).catch(() => {})
            )
          );
        } catch {
          // ignore sync errors
        }
      })
    );
  };

  const handleAssignRole = async (target: Profile, role: UserRole) => {
    setWorking(`role:${target.uid}`);
    try {
      await updateDoc(doc(db, 'profiles', target.uid), {
        role,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `profiles/${target.uid}`));

      onDataUpdated({ uid: target.uid, role });
      const label = role === 'admin' ? 'Admin' : role === 'manager' ? 'Manager' : 'Member';
      onToast(
        role === 'member'
          ? `Removed post from @${target.username}`
          : `@${target.username} is now ${label}!`
      );
    } catch {
      onToast('Could not update post/role right now.');
    } finally {
      setWorking(null);
    }
  };

  const handleSubmitRole = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = await resolveUserFromQuery(lookupInput);
    if (!target) {
      onToast('No matching account found for that UID / Gmail / Number');
      return;
    }
    await handleAssignRole(target, selectedRole);
  };

  const handleGrantBlueTick = async (e: React.FormEvent) => {
    e.preventDefault();
    setWorking('grant');
    try {
      const target = await resolveUserFromQuery(blueTickIdInput || lookupInput);
      if (!target) {
        onToast('Enter a valid UID, Gmail, Phone Number, or @username');
        return;
      }
      const plan = VERIFICATION_PLANS.find((p) => p.id === planId)!;
      const days = Math.max(1, Math.min(3650, Number(customDays) || plan.durationDays));
      const amt = Math.max(0, Math.min(50000, Number(grantAmount) || 0));
      const baseMs =
        target.verifiedExpiresAtMs && target.verifiedExpiresAtMs > Date.now()
          ? target.verifiedExpiresAtMs
          : Date.now();
      const expiresAtMs = baseMs + days * 24 * 60 * 60 * 1000;
      const rawRef = paymentRefNote.trim();
      const refId =
        rawRef.length >= 4
          ? rawRef.slice(0, 64)
          : rawRef.length > 0
          ? `PAY-${rawRef}-${Date.now().toString(36).toUpperCase()}`.slice(0, 64)
          : `OWN-${Date.now().toString(36).toUpperCase()}`;
      const planLabel = `${plan.name} (${days}d)`.slice(0, 60);
      const paymentDetail = (
        amt > 0
          ? `Paid · ${userEmailsByUid[target.uid] || userPhonesByUid[target.uid] || target.uid}`
          : `Granted by @${ownerProfile.username}`
      ).slice(0, 64);

      await updateDoc(doc(db, 'profiles', target.uid), {
        isVerified: true,
        verifiedPlan: plan.id,
        verifiedDays: days,
        verifiedExpiresAtMs: expiresAtMs,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `profiles/${target.uid}`));

      const docRef = await addDoc(collection(db, 'verifications'), {
        userId: target.uid,
        username: target.username,
        displayName: target.displayName,
        planId: plan.id,
        planName: planLabel,
        amountInr: amt,
        durationDays: days,
        expiresAtMs,
        paymentMethod: amt > 0 ? 'upi' : 'admin_grant',
        paymentDetail,
        referenceId: refId,
        grantedByAdmin: true,
        status: 'active',
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'verifications'));

      await syncContentBadge(target.uid, true);

      onDataUpdated(
        {
          uid: target.uid,
          isVerified: true,
          verifiedPlan: plan.id,
          verifiedDays: days,
          verifiedExpiresAtMs: expiresAtMs,
        },
        {
          id: docRef.id,
          userId: target.uid,
          username: target.username,
          displayName: target.displayName,
          planId: plan.id,
          planName: planLabel,
          amountInr: amt,
          durationDays: days,
          expiresAtMs,
          paymentMethod: amt > 0 ? 'upi' : 'admin_grant',
          paymentDetail,
          referenceId: refId,
          grantedByAdmin: true,
          status: 'active',
        }
      );
      onToast(`Blue Tick activated for @${target.username} (${days} days)`);
      setPaymentRefNote('');
      setBlueTickIdInput('');
    } catch {
      onToast('Could not grant Blue Tick. Check the ID / Gmail.');
    } finally {
      setWorking(null);
    }
  };

  const handleAssignPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postCaption.trim()) {
      onToast('Write a caption for the post');
      return;
    }
    setWorking('post');
    try {
      const target = await resolveUserFromQuery(lookupInput);
      if (!target) {
        onToast('No matching account found for that UID / Gmail / Number');
        return;
      }
      await addDoc(collection(db, 'posts'), {
        authorId: target.uid,
        authorUsername: target.username,
        authorDisplayName: target.displayName,
        authorAvatarColor: target.avatarColor,
        authorIsVerified: target.isVerified,
        imageUrl: postImage,
        caption: postCaption.trim().slice(0, 1000),
        location: postLocation.trim().slice(0, 80),
        filter: 'normal',
        musicTrackId: '',
        musicTitle: '',
        musicArtist: '',
        likesCount: 0,
        commentsCount: 0,
        visibility: 'public',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'posts'));

      await updateDoc(doc(db, 'profiles', target.uid), {
        postsCount: increment(1),
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      setPostCaption('');
      setPostLocation('');
      onToast(`Post published for @${target.username}!`);
    } catch {
      onToast('Could not publish post right now');
    } finally {
      setWorking(null);
    }
  };

  const handleRevoke = async (target: Profile) => {
    setWorking(target.uid);
    try {
      await updateDoc(doc(db, 'profiles', target.uid), {
        isVerified: false,
        verifiedPlan: 'none',
        verifiedDays: 0,
        verifiedExpiresAtMs: 0,
        updatedAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.UPDATE, `profiles/${target.uid}`));

      await syncContentBadge(target.uid, false);
      onDataUpdated({
        uid: target.uid,
        isVerified: false,
        verifiedPlan: 'none',
        verifiedDays: 0,
        verifiedExpiresAtMs: 0,
      });
      onToast(`Blue Tick removed from @${target.username}`);
    } catch {
      onToast('Could not remove Blue Tick');
    } finally {
      setWorking(null);
    }
  };

  const handleRefresh = () => {
    setRefreshing(true);
    onRefresh();
    window.setTimeout(() => setRefreshing(false), 600);
  };

  const targetEmail = userEmailsByUid[targetProfile.uid];
  const targetPhone = userPhonesByUid[targetProfile.uid];

  return (
    <div className="max-w-[920px] mx-auto px-4 py-6 pb-24 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <span className="w-11 h-11 rounded-2xl bg-[#0095F6]/12 text-[#0095F6] flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </span>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl font-bold text-neutral-950 dark:text-white truncate">
                Owner Panel
              </h1>
              <span className="text-neutral-300 dark:text-neutral-700" aria-hidden="true">·</span>
              <OwnerTag />
            </div>
            <p className="text-xs text-neutral-500 truncate">
              Give Manager / Admin Post &amp; Blue Tick by UID, Gmail, or Number
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          className="h-9 px-3 rounded-xl border border-neutral-200 dark:border-neutral-800 text-xs font-semibold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5 shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <IndianRupee className="w-3.5 h-3.5" />
            <span>Total Revenue</span>
          </div>
          <p className="text-2xl font-extrabold text-neutral-950 dark:text-white mt-1.5 tabular-nums">
            ₹{totalRevenue.toLocaleString('en-IN')}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <Briefcase className="w-3.5 h-3.5" />
            <span>Manager &amp; Admin</span>
          </div>
          <p className="text-2xl font-extrabold text-neutral-950 dark:text-white mt-1.5 tabular-nums">
            {staffUsers.length}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <VerifiedBadge size={14} />
            <span>Blue Tick Users</span>
          </div>
          <p className="text-2xl font-extrabold text-neutral-950 dark:text-white mt-1.5 tabular-nums">
            {verifiedUsers.length}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-4">
          <div className="flex items-center gap-1.5 text-xs text-neutral-500">
            <Users className="w-3.5 h-3.5" />
            <span>Total Accounts</span>
          </div>
          <p className="text-2xl font-extrabold text-neutral-950 dark:text-white mt-1.5 tabular-nums">
            {profilesWithOwner.length}
          </p>
        </div>
      </div>

      {/* Main Action Card */}
      <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
              Owner Controls
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">
              Give Manager/Admin post with Gmail &amp; Number visible, or enter ID for instant Blue Tick.
            </p>
          </div>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800 overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActionMode('role')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                actionMode === 'role'
                  ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-500'
              }`}
            >
              <Briefcase className="w-3.5 h-3.5" />
              Give Post
            </button>
            <button
              type="button"
              onClick={() => setActionMode('bluetick')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                actionMode === 'bluetick'
                  ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-500'
              }`}
            >
              <VerifiedBadge size={13} />
              Give Blue Tick
            </button>
            <button
              type="button"
              onClick={() => setActionMode('post')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap ${
                actionMode === 'post'
                  ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-500'
              }`}
            >
              <ImagePlus className="w-3.5 h-3.5" />
              Feed Post
            </button>
          </div>
        </div>

        {/* SIMPLE DIRECT BLUE TICK MODE: Just enter ID and grant */}
        {actionMode === 'bluetick' ? (
          <form onSubmit={handleGrantBlueTick} className="space-y-4 pt-2 border-t border-neutral-100 dark:border-neutral-800">
            <div className="space-y-2">
              <label className="text-xs font-bold text-neutral-800 dark:text-neutral-200 flex items-center gap-1.5">
                <VerifiedBadge size={14} />
                User ID / UID / Gmail / Number
              </label>
              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  value={blueTickIdInput}
                  onChange={(e) => setBlueTickIdInput(e.target.value)}
                  placeholder="Paste user UID, Gmail, Phone Number, or @username..."
                  className="flex-1 h-11 px-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
                />
                <button
                  type="submit"
                  disabled={working === 'grant'}
                  className="h-11 px-5 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 shrink-0"
                >
                  {working === 'grant' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <VerifiedBadge size={14} className="brightness-110" />
                      <span>Give Blue Tick</span>
                    </>
                  )}
                </button>
              </div>
              <p className="text-[11px] text-neutral-500">
                Or tap any account below to fill its ID automatically. Default: 30 days Verified Blue Tick.
              </p>
            </div>

            {/* Quick user list showing Gmail + Number + UID */}
            <div className="max-h-40 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800">
              {profilesWithOwner.map((p) => {
                const email = userEmailsByUid[p.uid];
                const phone = userPhonesByUid[p.uid];
                const isActive = blueTickIdInput.trim() === p.uid;
                return (
                  <button
                    key={p.uid}
                    type="button"
                    onClick={() => {
                      setBlueTickIdInput(p.uid);
                      setSelectedUid(p.uid);
                    }}
                    className={`w-full px-3 py-2 flex items-center justify-between gap-2 text-left transition-colors ${
                      isActive
                        ? 'bg-[#0095F6]/10 dark:bg-[#0095F6]/15'
                        : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Avatar
                        initials={p.avatarInitials}
                        color={p.avatarColor}
                        imageUrl={p.avatarUrl}
                        size="xs"
                        frame={resolveAvatarFrame(p.uid === ownerProfile.uid, p.role)}
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-neutral-950 dark:text-white flex items-center gap-1 truncate">
                          @{p.username}
                          {p.isVerified && <VerifiedBadge size={12} />}
                          {p.uid === ownerProfile.uid ? (
                            <OwnerTag compact />
                          ) : (
                            <RoleTag role={p.role} compact />
                          )}
                        </p>
                        <p className="text-[10px] text-neutral-500 truncate">
                          {email ? `Gmail: ${email} · ` : ''}
                          {phone ? `No: ${phone} · ` : ''}
                          ID: {p.uid}
                        </p>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-[#0095F6] shrink-0">
                      {p.isVerified ? 'Verified' : 'Select'}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Optional collapsible extra fields */}
            <button
              type="button"
              onClick={() => setShowMoreBlueTick((v) => !v)}
              className="text-xs font-semibold text-neutral-500 hover:text-neutral-900 dark:hover:text-white flex items-center gap-1"
            >
              {showMoreBlueTick ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              {showMoreBlueTick ? 'Hide optional settings' : 'Optional: Days, Plan & Payment Note'}
            </button>

            {showMoreBlueTick && (
              <div className="space-y-3 pt-1">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-neutral-500">Plan Tier</label>
                    <select
                      value={planId}
                      onChange={(e) => handlePlanChange(e.target.value as 'monthly' | 'annual' | 'creator')}
                      className="w-full h-10 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-950 dark:text-white"
                    >
                      <option value="monthly">Verified Blue Tick</option>
                      <option value="annual">Verified Annual</option>
                      <option value="creator">Creator Pro Tick</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-neutral-500">Days</label>
                    <input
                      type="number"
                      min={1}
                      max={3650}
                      value={customDays}
                      onChange={(e) => setCustomDays(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-950 dark:text-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-neutral-500">Amount (₹)</label>
                    <input
                      type="number"
                      min={0}
                      max={50000}
                      value={grantAmount}
                      onChange={(e) => setGrantAmount(Number(e.target.value))}
                      className="w-full h-10 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs font-medium text-neutral-950 dark:text-white tabular-nums"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[11px] font-semibold text-neutral-500">UTR / Ref ID</label>
                    <input
                      type="text"
                      maxLength={64}
                      value={paymentRefNote}
                      onChange={(e) => setPaymentRefNote(e.target.value)}
                      placeholder="Optional"
                      className="w-full h-10 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-950 dark:text-white"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {[7, 30, 90, 180, 365].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setCustomDays(d)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-colors tabular-nums ${
                        customDays === d
                          ? 'bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 border-transparent'
                          : 'border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300'
                      }`}
                    >
                      {d} days
                    </button>
                  ))}
                </div>
              </div>
            )}
          </form>
        ) : (
          /* UNIVERSAL SEARCH (Gmail, Phone Number, UID, @username) for Give Post (Manager/Admin) & Feed Post */
          <>
            {actionMode === 'role' && (
              <div className="grid grid-cols-3 gap-2 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <div className="rounded-xl bg-amber-500/8 border border-amber-500/25 px-2 py-3 flex flex-col items-center gap-2 text-center">
                  <Avatar
                    initials={ownerProfile.avatarInitials}
                    color={ownerProfile.avatarColor}
                    imageUrl={ownerProfile.avatarUrl}
                    size="md"
                    frame="owner"
                  />
                  <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 mt-0.5">
                    MKGRAM Owner
                  </span>
                </div>
                <div className="rounded-xl bg-[#0095F6]/8 border border-[#0095F6]/25 px-2 py-3 flex flex-col items-center gap-2 text-center">
                  <Avatar
                    initials="AD"
                    color="linear-gradient(135deg, #0095F6, #4f46e5)"
                    size="md"
                    frame="admin"
                  />
                  <span className="text-[10px] font-bold text-[#0095F6] mt-0.5">
                    Admin Frame
                  </span>
                </div>
                <div className="rounded-xl bg-emerald-500/8 border border-emerald-500/25 px-2 py-3 flex flex-col items-center gap-2 text-center">
                  <Avatar
                    initials="MG"
                    color="linear-gradient(135deg, #10b981, #0f766e)"
                    size="md"
                    frame="manager"
                  />
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-300 mt-0.5">
                    Manager Frame
                  </span>
                </div>
              </div>
            )}

            <div className="space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={lookupInput}
                  onChange={(e) => {
                    setLookupInput(e.target.value);
                    const val = e.target.value.trim().toLowerCase();
                    if (val) {
                      const digits = val.replace(/\D/g, '');
                      const found = profilesWithOwner.find((p) => {
                        const email = (userEmailsByUid[p.uid] || '').toLowerCase();
                        const phone = (userPhonesByUid[p.uid] || '').toLowerCase();
                        return (
                          p.uid.toLowerCase() === val ||
                          email === val ||
                          (digits.length >= 6 && phone.replace(/\D/g, '').endsWith(digits)) ||
                          p.username.toLowerCase() === val.replace(/^@/, '')
                        );
                      });
                      if (found) setSelectedUid(found.uid);
                    }
                  }}
                  placeholder="Search by Gmail, Mobile Number, UID, or @username..."
                  className="w-full h-11 pl-10 pr-3.5 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-950 dark:text-white focus:outline-none focus:border-[#0095F6]"
                />
              </div>

              {/* Matching users list showing Gmail + Phone Number + UID + direct 1-tap role assign */}
              <div className="max-h-60 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800">
                {matchedProfiles.length === 0 ? (
                  <p className="px-3 py-2.5 text-xs text-neutral-500">
                    No matching account found locally — if you pasted an exact UID, submitting will check Firestore directly.
                  </p>
                ) : (
                  matchedProfiles.map((p) => {
                    const email = userEmailsByUid[p.uid];
                    const phone = userPhonesByUid[p.uid];
                    const isSelected = p.uid === selectedUid;
                    const isThisOwner = p.uid === ownerProfile.uid;
                    return (
                      <div
                        key={p.uid}
                        onClick={() => setSelectedUid(p.uid)}
                        className={`px-3 py-2.5 flex flex-wrap items-center justify-between gap-2 cursor-pointer transition-colors ${
                          isSelected
                            ? 'bg-[#0095F6]/10 dark:bg-[#0095F6]/15'
                            : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Avatar
                            initials={p.avatarInitials}
                            color={p.avatarColor}
                            imageUrl={p.avatarUrl}
                            size="sm"
                            frame={resolveAvatarFrame(isThisOwner, p.role)}
                          />
                          <div className="min-w-0 space-y-0.5">
                            <p className="text-xs font-bold text-neutral-950 dark:text-white flex items-center gap-1.5 flex-wrap">
                              <span className="truncate">@{p.username}</span>
                              {p.isVerified && <VerifiedBadge size={12} />}
                              {isThisOwner ? (
                                <OwnerTag compact />
                              ) : (
                                <RoleTag role={p.role} compact />
                              )}
                            </p>
                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[10px] text-neutral-500">
                              <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                                <Mail className="w-3 h-3 shrink-0" />
                                {email || 'No Gmail'}
                              </span>
                              <span className="inline-flex items-center gap-1 truncate">
                                <Phone className="w-3 h-3 shrink-0" />
                                {phone || 'No Number'}
                              </span>
                              <span className="font-mono truncate max-w-[120px]">
                                UID: {p.uid}
                              </span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {actionMode === 'role' && (
                            <>
                              <button
                                type="button"
                                disabled={working === `role:${p.uid}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedUid(p.uid);
                                  handleAssignRole(p, 'manager');
                                }}
                                className={`h-7 px-2 rounded-lg text-[10px] font-bold border transition-colors ${
                                  p.role === 'manager'
                                    ? 'bg-emerald-600 text-white border-transparent'
                                    : 'border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/10'
                                }`}
                              >
                                Manager
                              </button>
                              <button
                                type="button"
                                disabled={working === `role:${p.uid}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setSelectedUid(p.uid);
                                  handleAssignRole(p, 'admin');
                                }}
                                className={`h-7 px-2 rounded-lg text-[10px] font-bold border transition-colors ${
                                  p.role === 'admin'
                                    ? 'bg-[#0095F6] text-white border-transparent'
                                    : 'border-[#0095F6]/40 text-[#0095F6] hover:bg-[#0095F6]/10'
                                }`}
                              >
                                Admin
                              </button>
                            </>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyUid(p.uid);
                            }}
                            className="h-7 px-2 rounded-lg border border-neutral-200 dark:border-neutral-700 text-[10px] font-semibold text-neutral-600 dark:text-neutral-300 flex items-center gap-1 shrink-0"
                          >
                            {copiedUid === p.uid ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                            UID
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Selected target summary showing Avatar Frame + Gmail + Phone + UID */}
            <div className="rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 px-3.5 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-3 min-w-0">
                <Avatar
                  initials={targetProfile.avatarInitials}
                  color={targetProfile.avatarColor}
                  imageUrl={targetProfile.avatarUrl}
                  size="md"
                  frame={resolveAvatarFrame(targetProfile.uid === ownerProfile.uid, targetProfile.role)}
                />
                <div className="space-y-0.5 min-w-0">
                  <p className="font-bold text-neutral-950 dark:text-white flex items-center gap-1.5 flex-wrap">
                    <span>@{targetProfile.username}</span>
                    {targetProfile.isVerified && <VerifiedBadge size={13} />}
                    {targetProfile.uid === ownerProfile.uid ? (
                      <OwnerTag compact />
                    ) : (
                      <RoleTag role={targetProfile.role} compact />
                    )}
                  </p>
                  <p className="text-[11px] text-neutral-500 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                    <span className="inline-flex items-center gap-1">
                      <Mail className="w-3 h-3" />
                      {targetEmail || 'No Gmail linked'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Phone className="w-3 h-3" />
                      {targetPhone || 'No Number linked'}
                    </span>
                  </p>
                </div>
              </div>
              <span className="text-[10px] font-mono text-neutral-500 break-all">
                ID: {targetProfile.uid}
              </span>
            </div>

            {actionMode === 'role' ? (
              <form onSubmit={handleSubmitRole} className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <p className="text-xs font-bold text-neutral-700 dark:text-neutral-300">
                  Choose Post (Role) to Assign
                </p>
                <div className="grid grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={() => setSelectedRole('manager')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedRole === 'manager'
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    <Briefcase className="w-4 h-4 mb-1" />
                    <p className="text-xs font-bold">Manager</p>
                    <p className="text-[10px] opacity-75">Team Manager post</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRole('admin')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedRole === 'admin'
                        ? 'border-[#0095F6] bg-[#0095F6]/10 text-[#0095F6]'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    <ShieldCheck className="w-4 h-4 mb-1" />
                    <p className="text-xs font-bold">Admin</p>
                    <p className="text-[10px] opacity-75">Admin post badge</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSelectedRole('member')}
                    className={`p-3 rounded-xl border text-left transition-all ${
                      selectedRole === 'member'
                        ? 'border-red-500 bg-red-500/10 text-red-600 dark:text-red-400'
                        : 'border-neutral-200 dark:border-neutral-800 text-neutral-700 dark:text-neutral-300'
                    }`}
                  >
                    <UserMinus className="w-4 h-4 mb-1" />
                    <p className="text-xs font-bold">Member</p>
                    <p className="text-[10px] opacity-75">Remove post</p>
                  </button>
                </div>

                <button
                  type="submit"
                  disabled={working === `role:${targetProfile.uid}`}
                  className="h-10 px-5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  {working === `role:${targetProfile.uid}` ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : selectedRole === 'admin' ? (
                    <>
                      <ShieldCheck className="w-4 h-4 text-[#0095F6]" />
                      <span>Give Admin Post to @{targetProfile.username}</span>
                    </>
                  ) : selectedRole === 'manager' ? (
                    <>
                      <Briefcase className="w-4 h-4 text-emerald-500" />
                      <span>Give Manager Post to @{targetProfile.username}</span>
                    </>
                  ) : (
                    <>
                      <UserMinus className="w-4 h-4" />
                      <span>Set @{targetProfile.username} to Member</span>
                    </>
                  )}
                </button>
              </form>
            ) : (
              <form onSubmit={handleAssignPost} className="space-y-3 pt-2 border-t border-neutral-100 dark:border-neutral-800">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                  {PRESET_GALLERY.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setPostImage(item.url)}
                      className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 ${
                        postImage === item.url ? 'border-[#0095F6]' : 'border-transparent'
                      }`}
                    >
                      <img src={item.url} alt={item.label} className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
                <textarea
                  rows={2}
                  maxLength={1000}
                  value={postCaption}
                  onChange={(e) => setPostCaption(e.target.value)}
                  placeholder={`Write post caption for @${targetProfile.username}...`}
                  className="w-full p-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-950 dark:text-white resize-none"
                />
                <input
                  type="text"
                  maxLength={80}
                  value={postLocation}
                  onChange={(e) => setPostLocation(e.target.value)}
                  placeholder="Location (optional)"
                  className="w-full h-10 px-3 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-950 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={working === 'post'}
                  className="h-10 px-5 rounded-xl bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-bold flex items-center gap-2 disabled:opacity-60"
                >
                  {working === 'post' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <ImagePlus className="w-4 h-4" />
                      <span>Publish Feed Post on @{targetProfile.username}</span>
                    </>
                  )}
                </button>
              </form>
            )}
          </>
        )}
      </div>

      {/* Pending Blue Tick Requests (Owner Approval Queue) */}
      {pendingRequests.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-2">
            <Clock className="w-4 h-4 text-amber-500" />
            Pending Blue Tick Requests ({pendingRequests.length})
          </h2>
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-2xl border border-amber-300 dark:border-amber-800/70 bg-amber-50/40 dark:bg-amber-950/20 overflow-hidden">
            {pendingRequests.map((req) => {
              const targetProf = profilesWithOwner.find((p) => p.uid === req.userId);
              const days = req.durationDays || 30;
              return (
                <div key={req.id} className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <p className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-1.5 flex-wrap">
                      <span>@{req.username || targetProf?.username || req.userId.slice(0, 8)}</span>
                      <span className="text-xs font-semibold text-[#0095F6]">
                        · {req.planName} ({days}d)
                      </span>
                    </p>
                    <p className="text-[11px] text-neutral-600 dark:text-neutral-300">
                      ₹{req.amountInr.toLocaleString('en-IN')} · {req.paymentMethod.toUpperCase()} · Ref:{' '}
                      <span className="font-mono font-semibold">{req.referenceId}</span>
                      {req.paymentDetail ? ` (${req.paymentDetail})` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={working === `req:${req.id}`}
                      onClick={async () => {
                        setWorking(`req:${req.id}`);
                        try {
                          const baseMs =
                            targetProf?.verifiedExpiresAtMs && targetProf.verifiedExpiresAtMs > Date.now()
                              ? targetProf.verifiedExpiresAtMs
                              : Date.now();
                          const expiresAtMs = baseMs + days * 24 * 60 * 60 * 1000;
                          await updateDoc(doc(db, 'profiles', req.userId), {
                            isVerified: true,
                            verifiedPlan: req.planId,
                            verifiedDays: days,
                            verifiedExpiresAtMs: expiresAtMs,
                            updatedAt: serverTimestamp(),
                          });
                          await updateDoc(doc(db, 'users', req.userId), {
                            isVerified: true,
                            verifiedPlan: req.planId,
                            updatedAt: serverTimestamp(),
                          }).catch(() => {});
                          await updateDoc(doc(db, 'verifications', req.id), {
                            status: 'active',
                            expiresAtMs,
                            grantedByAdmin: true,
                          });
                          await syncContentBadge(req.userId, true);
                          onDataUpdated({
                            uid: req.userId,
                            isVerified: true,
                            verifiedPlan: req.planId,
                            verifiedDays: days,
                            verifiedExpiresAtMs: expiresAtMs,
                          });
                          onReceiptStatusUpdated?.(req.id, 'active', expiresAtMs);
                          onToast(`Approved Blue Tick for @${req.username || req.userId}!`);
                        } catch {
                          onToast('Could not approve request.');
                        } finally {
                          setWorking(null);
                        }
                      }}
                      className="h-8 px-3 rounded-lg bg-[#0095F6] hover:bg-[#0081d6] text-white text-xs font-bold disabled:opacity-60"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={working === `req:${req.id}`}
                      onClick={async () => {
                        setWorking(`req:${req.id}`);
                        try {
                          await updateDoc(doc(db, 'verifications', req.id), {
                            status: 'revoked',
                          });
                          onReceiptStatusUpdated?.(req.id, 'revoked');
                          onToast('Request rejected.');
                        } catch {
                          onToast('Could not reject request.');
                        } finally {
                          setWorking(null);
                        }
                      }}
                      className="h-8 px-3 rounded-lg border border-red-300 dark:border-red-800 text-red-600 dark:text-red-400 text-xs font-semibold disabled:opacity-60"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Safety Reports Queue (Play Store UGC Moderation) */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 text-red-500" />
          Safety Reports ({openReports.length} open)
        </h2>
        {openReports.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 text-center text-xs text-neutral-500">
            No open safety reports. Community is clean!
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-2xl border border-red-200 dark:border-red-900/60 bg-white dark:bg-neutral-900 overflow-hidden">
            {openReports.map((rep) => (
              <div key={rep.id} className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-neutral-950 dark:text-white flex items-center gap-1.5 flex-wrap">
                    <span className="uppercase text-red-600 dark:text-red-400">{rep.targetType}</span>
                    <span>· {rep.targetLabel || rep.targetId.slice(0, 10)}</span>
                    <span className="text-neutral-400 font-normal">({rep.reason})</span>
                  </p>
                  <p className="text-[11px] text-neutral-500">
                    Reported by @{rep.reporterUsername}
                    {rep.details ? ` — "${rep.details}"` : ''}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  {onDeleteReportedContent && (rep.targetType === 'post' || rep.targetType === 'reel' || rep.targetType === 'story') && (
                    <button
                      type="button"
                      disabled={working === `rep:${rep.id}`}
                      onClick={async () => {
                        setWorking(`rep:${rep.id}`);
                        try {
                          await onDeleteReportedContent(rep);
                          await updateDoc(doc(db, 'reports', rep.id), { status: 'resolved' });
                          onReportStatusUpdated?.(rep.id, 'resolved');
                          onToast('Reported content removed.');
                        } catch {
                          onToast('Could not remove content.');
                        } finally {
                          setWorking(null);
                        }
                      }}
                      className="h-8 px-2.5 rounded-lg bg-red-600 text-white text-[11px] font-bold flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Delete
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={working === `rep:${rep.id}`}
                    onClick={async () => {
                      setWorking(`rep:${rep.id}`);
                      try {
                        await updateDoc(doc(db, 'reports', rep.id), { status: 'resolved' });
                        onReportStatusUpdated?.(rep.id, 'resolved');
                        onToast('Report marked resolved.');
                      } catch {
                        onToast('Could not update report.');
                      } finally {
                        setWorking(null);
                      }
                    }}
                    className="h-8 px-2.5 rounded-lg border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[11px] font-semibold"
                  >
                    Resolve
                  </button>
                  <button
                    type="button"
                    disabled={working === `rep:${rep.id}`}
                    onClick={async () => {
                      setWorking(`rep:${rep.id}`);
                      try {
                        await updateDoc(doc(db, 'reports', rep.id), { status: 'dismissed' });
                        onReportStatusUpdated?.(rep.id, 'dismissed');
                        onToast('Report dismissed.');
                      } catch {
                        onToast('Could not dismiss report.');
                      } finally {
                        setWorking(null);
                      }
                    }}
                    className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-neutral-600 dark:text-neutral-300 text-[11px] font-semibold"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Assigned Posts: Managers & Admins */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
          Managers &amp; Admins ({staffUsers.length})
        </h2>

        {staffUsers.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-6 text-center text-xs text-neutral-500">
            No Manager or Admin assigned yet. Select any user above to give a post.
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
            {staffUsers.map((u) => {
              const email = userEmailsByUid[u.uid];
              const phone = userPhonesByUid[u.uid];
              return (
                <div
                  key={u.uid}
                  className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      initials={u.avatarInitials}
                      color={u.avatarColor}
                      imageUrl={u.avatarUrl}
                      size="md"
                      frame={resolveAvatarFrame(u.uid === ownerProfile.uid, u.role)}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-1.5 flex-wrap">
                        <span>@{u.username}</span>
                        {u.isVerified && <VerifiedBadge size={14} />}
                        <RoleTag role={u.role} compact />
                      </p>
                      <p className="text-[11px] text-neutral-500 truncate">
                        {email || 'No Gmail'} {phone ? `· ${phone}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={working === `role:${u.uid}`}
                      onClick={() => handleAssignRole(u, u.role === 'admin' ? 'manager' : 'admin')}
                      className="h-8 px-2.5 rounded-lg border border-neutral-200 dark:border-neutral-700 text-[11px] font-semibold text-neutral-700 dark:text-neutral-200"
                    >
                      Make {u.role === 'admin' ? 'Manager' : 'Admin'}
                    </button>
                    <button
                      type="button"
                      disabled={working === `role:${u.uid}`}
                      onClick={() => handleAssignRole(u, 'member')}
                      className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-[11px] font-semibold"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Active Blue Tick Holders */}
      <section className="space-y-3">
        <h2 className="text-sm font-bold text-neutral-950 dark:text-white">
          Active Blue Tick Holders ({verifiedUsers.length})
        </h2>

        {verifiedUsers.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 text-center text-xs text-neutral-500">
            No accounts have Blue Tick yet.
          </div>
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
            {verifiedUsers.map((u) => {
              const latestReceipt = allReceipts.find((r) => r.userId === u.uid);
              const daysLeft = getDaysRemaining(
                u.verifiedExpiresAtMs || latestReceipt?.expiresAtMs,
                latestReceipt?.createdAt?.toMillis?.(),
                u.verifiedDays || latestReceipt?.durationDays || (u.verifiedPlan === 'annual' ? 365 : 30)
              );
              const planLabel = u.verifiedDays
                ? `${u.verifiedPlan} · ${u.verifiedDays} days`
                : latestReceipt?.durationDays
                ? `${u.verifiedPlan} · ${latestReceipt.durationDays} days`
                : u.verifiedPlan;

              return (
                <div
                  key={u.uid}
                  className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <Avatar
                      initials={u.avatarInitials}
                      color={u.avatarColor}
                      imageUrl={u.avatarUrl}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-1 truncate">
                        <span>@{u.username}</span>
                        <VerifiedBadge size={14} />
                      </p>
                      <p className="text-xs text-neutral-500 truncate capitalize">
                        {planLabel}
                        {u.verifiedExpiresAtMs ? ` · Ends ${formatExpiryDate(u.verifiedExpiresAtMs)}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-xs font-bold text-[#0095F6] tabular-nums">
                      {daysLeft !== null ? `${daysLeft} days left` : 'Active'}
                    </span>
                    <button
                      type="button"
                      disabled={working === u.uid}
                      onClick={() => handleRevoke(u)}
                      className="h-8 px-2.5 rounded-lg border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-[11px] font-semibold flex items-center gap-1 hover:bg-red-50 dark:hover:bg-red-950/40"
                    >
                      {working === u.uid ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <>
                          <UserMinus className="w-3.5 h-3.5" />
                          Remove
                        </>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Payments & Verification History Ledger */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-neutral-950 dark:text-white flex items-center gap-1.5">
            <CalendarClock className="w-4 h-4 text-neutral-400" />
            Payment &amp; Blue Tick History
          </h2>
          <div className="flex items-center gap-1 p-1 rounded-xl bg-neutral-100 dark:bg-neutral-800">
            {([
              { id: 'all', label: 'All' },
              { id: 'paid', label: 'Paid' },
              { id: 'grant', label: 'Owner Grant' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setLedgerFilter(tab.id)}
                className={`px-3 py-1 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  ledgerFilter === tab.id
                    ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-xs'
                    : 'text-neutral-500'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {filteredLedger.length === 0 ? (
          <div className="rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 p-8 text-center text-xs text-neutral-500">
            No payment records yet.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
            <table className="w-full text-left border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-neutral-200 dark:border-neutral-800 text-[11px] font-semibold text-neutral-500">
                  <th className="py-3 px-4">User</th>
                  <th className="py-3 px-3">Plan &amp; Days</th>
                  <th className="py-3 px-3">Method</th>
                  <th className="py-3 px-3">Reference</th>
                  <th className="py-3 px-3">Days Left</th>
                  <th className="py-3 px-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 dark:divide-neutral-800 text-xs">
                {filteredLedger.map((r) => {
                  const userProfile = profilesWithOwner.find((p) => p.uid === r.userId);
                  const displayUser = r.username || userProfile?.username || r.userId.slice(0, 8);
                  const days = r.durationDays || (r.planId === 'annual' ? 365 : 30);
                  const left = getDaysRemaining(r.expiresAtMs, r.createdAt?.toMillis?.(), days);
                  return (
                    <tr key={r.id} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                      <td className="py-3 px-4 font-semibold text-neutral-950 dark:text-white whitespace-nowrap">
                        @{displayUser}
                      </td>
                      <td className="py-3 px-3 text-neutral-600 dark:text-neutral-300 whitespace-nowrap">
                        {r.planName} · {days}d
                      </td>
                      <td className="py-3 px-3 text-neutral-500 uppercase whitespace-nowrap">
                        {r.paymentMethod === 'admin_grant' ? 'Owner Grant' : r.paymentMethod}
                      </td>
                      <td className="py-3 px-3 text-neutral-500 font-mono text-[11px] whitespace-nowrap">
                        {r.referenceId} · {formatTimeAgo(r.createdAt?.toDate?.())}
                      </td>
                      <td className="py-3 px-3 font-semibold text-[#0095F6] tabular-nums whitespace-nowrap">
                        {left !== null ? `${left}d left` : 'Active'}
                      </td>
                      <td className="py-3 px-4 text-right font-bold text-neutral-950 dark:text-white tabular-nums whitespace-nowrap">
                        {r.amountInr > 0 ? `₹${r.amountInr.toLocaleString('en-IN')}` : 'Free'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
