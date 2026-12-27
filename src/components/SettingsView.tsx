import React, { useEffect, useState } from 'react';
import {
  BadgeCheck,
  Ban,
  Bell,
  Bookmark,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  Globe,
  HelpCircle,
  Lock,
  LogOut,
  MessageCircle,
  Moon,
  Search,
  Shield,
  ShieldCheck,
  Sun,
  Trash2,
  User as UserIcon,
  UserPlus,
  Volume2,
  X,
} from 'lucide-react';
import { Profile } from '../types';
import { VerifiedBadge } from './SharedUI';

export interface AppPreferences {
  privateAccount: boolean;
  hideLikeCounts: boolean;
  allowRemixes: boolean;
  pushNotifications: boolean;
  likeNotifications: boolean;
  commentNotifications: boolean;
  followerNotifications: boolean;
  messageNotifications: boolean;
  autoPlayMusic: boolean;
  highQualityUploads: boolean;
  dataSaver: boolean;
  messagePermission: 'everyone' | 'followers' | 'off';
  tagPermission: 'everyone' | 'followers' | 'off';
  commentPermission: 'everyone' | 'followers';
  dailyReminder: 'off' | '15m' | '30m' | '1h' | '2h';
  language: 'English' | 'Hinglish' | 'हिन्दी';
}

const DEFAULT_PREFS: AppPreferences = {
  privateAccount: false,
  hideLikeCounts: false,
  allowRemixes: true,
  pushNotifications: true,
  likeNotifications: true,
  commentNotifications: true,
  followerNotifications: true,
  messageNotifications: true,
  autoPlayMusic: true,
  highQualityUploads: true,
  dataSaver: false,
  messagePermission: 'everyone',
  tagPermission: 'everyone',
  commentPermission: 'everyone',
  dailyReminder: 'off',
  language: 'English',
};

const PREFS_KEY = 'mkgram_settings_v1';

interface SettingsViewProps {
  profile: Profile;
  userEmail?: string | null;
  userPhone?: string | null;
  isOwner: boolean;
  darkMode: boolean;
  isInstallable: boolean;
  isInstalled: boolean;
  onToggleDarkMode: () => void;
  onInstallApp: () => void;
  onOpenVerify: () => void;
  onOpenOwner: () => void;
  onOpenProfile: () => void;
  onOpenInvite: () => void;
  onSignOut: () => void;
  onSavePhone?: (phone: string) => Promise<void>;
  blockedUsers?: Array<{ uid: string; username: string }>;
  onUnblockUser?: (uid: string) => void;
  onDeleteAccount?: () => Promise<{ ok: boolean; message: string }>;
  onToast: (msg: string) => void;
}

const SwitchToggle: React.FC<{ checked: boolean; onChange: () => void; label: string }> = ({
  checked,
  onChange,
  label,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={`w-11 h-6 rounded-full p-0.5 transition-colors shrink-0 ${
      checked ? 'bg-[#0095F6]' : 'bg-neutral-300 dark:bg-neutral-700'
    }`}
  >
    <span
      className={`block w-5 h-5 rounded-full bg-white shadow-sm transition-transform ${
        checked ? 'translate-x-5' : 'translate-x-0'
      }`}
    />
  </button>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  profile,
  userEmail,
  userPhone,
  isOwner,
  darkMode,
  isInstallable,
  isInstalled,
  onToggleDarkMode,
  onInstallApp,
  onOpenVerify,
  onOpenOwner,
  onOpenProfile,
  onOpenInvite,
  onSignOut,
  onSavePhone,
  blockedUsers = [],
  onUnblockUser,
  onDeleteAccount,
  onToast,
}) => {
  const [search, setSearch] = useState('');
  const [infoSheet, setInfoSheet] = useState<'help' | 'privacy' | 'safety' | 'terms' | 'account' | 'blocked' | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [phoneDraft, setPhoneDraft] = useState(userPhone || '');
  const [savingPhone, setSavingPhone] = useState(false);
  const [prefs, setPrefs] = useState<AppPreferences>(() => {
    try {
      const saved = localStorage.getItem(PREFS_KEY);
      return saved ? { ...DEFAULT_PREFS, ...JSON.parse(saved) } : DEFAULT_PREFS;
    } catch {
      return DEFAULT_PREFS;
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      // ignore storage errors
    }
  }, [prefs]);

  const updatePref = <K extends keyof AppPreferences>(key: K, value: AppPreferences[K], msg?: string) => {
    setPrefs((prev) => ({ ...prev, [key]: value }));
    if (msg) onToast(msg);
  };

  const q = search.trim().toLowerCase();
  const matches = (...terms: string[]) => !q || terms.some((t) => t.toLowerCase().includes(q));

  return (
    <div className="max-w-[680px] mx-auto px-4 py-6 pb-24 space-y-6">
      <div className="space-y-3">
        <h1 className="text-xl font-bold text-neutral-950 dark:text-white">
          Settings and activity
        </h1>
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search settings..."
            className="w-full h-10 pl-10 pr-4 rounded-xl bg-neutral-100 dark:bg-neutral-900 text-sm text-neutral-950 dark:text-white focus:outline-none"
          />
        </div>
      </div>

      {/* Your Account */}
      {(matches('account', 'profile', 'verified', 'blue tick', 'owner', 'saved')) && (
        <section className="space-y-1.5">
          <h2 className="text-xs font-bold text-neutral-500 px-1">Your account</h2>
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
            <button
              type="button"
              onClick={() => setInfoSheet('account')}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
            >
              <UserIcon className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-neutral-950 dark:text-white">Accounts Center</p>
                <p className="text-xs text-neutral-500 truncate">
                  {userEmail || userPhone || `@${profile.username}`} · Password, security
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={onOpenVerify}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
            >
              <BadgeCheck className="w-5 h-5 text-[#0095F6] shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-neutral-950 dark:text-white flex items-center gap-1">
                  Mkgram Verified
                  {profile.isVerified && <VerifiedBadge size={14} />}
                </p>
                <p className="text-xs text-neutral-500 truncate">
                  {profile.isVerified ? `Active (${profile.verifiedPlan} plan)` : 'Get your Blue Tick badge'}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </button>

            {isOwner && (
              <button
                type="button"
                onClick={onOpenOwner}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
              >
                <ShieldCheck className="w-5 h-5 text-[#0095F6] shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">Owner Panel</p>
                  <p className="text-xs text-neutral-500 truncate">Blue Tick users, days remaining &amp; payments</p>
                </div>
                <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
              </button>
            )}

            <button
              type="button"
              onClick={onOpenProfile}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
            >
              <Bookmark className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
              <span className="flex-1 text-sm font-semibold text-neutral-950 dark:text-white">Saved posts</span>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* How you use Mkgram */}
      {matches('notifications', 'likes', 'comments', 'time', 'music', 'media', 'data saver') && (
        <section className="space-y-1.5">
          <h2 className="text-xs font-bold text-neutral-500 px-1">How you use Mkgram</h2>
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Bell className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">Push notifications</p>
                  <p className="text-xs text-neutral-500">Pause all alerts or allow updates</p>
                </div>
              </div>
              <SwitchToggle
                checked={prefs.pushNotifications}
                onChange={() => updatePref('pushNotifications', !prefs.pushNotifications, 'Notification setting updated')}
                label="Toggle push notifications"
              />
            </div>

            {prefs.pushNotifications && (
              <>
                <div className="px-4 py-2.5 pl-12 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Likes &amp; story reactions</span>
                  <SwitchToggle
                    checked={prefs.likeNotifications}
                    onChange={() => updatePref('likeNotifications', !prefs.likeNotifications)}
                    label="Toggle like notifications"
                  />
                </div>
                <div className="px-4 py-2.5 pl-12 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Comments &amp; replies</span>
                  <SwitchToggle
                    checked={prefs.commentNotifications}
                    onChange={() => updatePref('commentNotifications', !prefs.commentNotifications)}
                    label="Toggle comment notifications"
                  />
                </div>
                <div className="px-4 py-2.5 pl-12 flex items-center justify-between gap-3">
                  <span className="text-xs font-medium text-neutral-700 dark:text-neutral-300">Direct messages</span>
                  <SwitchToggle
                    checked={prefs.messageNotifications}
                    onChange={() => updatePref('messageNotifications', !prefs.messageNotifications)}
                    label="Toggle message notifications"
                  />
                </div>
              </>
            )}

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Volume2 className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">Auto-play Story &amp; Reel music</p>
                  <p className="text-xs text-neutral-500">Play soundtracks automatically</p>
                </div>
              </div>
              <SwitchToggle
                checked={prefs.autoPlayMusic}
                onChange={() => updatePref('autoPlayMusic', !prefs.autoPlayMusic, 'Audio preference saved')}
                label="Toggle auto-play music"
              />
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Clock className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
                <span className="text-sm font-semibold text-neutral-950 dark:text-white">Time management</span>
              </div>
              <select
                value={prefs.dailyReminder}
                onChange={(e) =>
                  updatePref('dailyReminder', e.target.value as AppPreferences['dailyReminder'], 'Daily reminder updated')
                }
                className="h-8 px-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold text-neutral-950 dark:text-white"
              >
                <option value="off">Off</option>
                <option value="15m">15 min</option>
                <option value="30m">30 min</option>
                <option value="1h">1 hour</option>
                <option value="2h">2 hours</option>
              </select>
            </div>
          </div>
        </section>
      )}

      {/* Who can see & interact */}
      {matches('privacy', 'private', 'messages', 'tags', 'comments', 'likes', 'remix', 'hide') && (
        <section className="space-y-1.5">
          <h2 className="text-xs font-bold text-neutral-500 px-1">Privacy &amp; interactions</h2>
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Lock className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-neutral-950 dark:text-white">Private account</p>
                  <p className="text-xs text-neutral-500">Only approved followers can view</p>
                </div>
              </div>
              <SwitchToggle
                checked={prefs.privateAccount}
                onChange={() =>
                  updatePref(
                    'privateAccount',
                    !prefs.privateAccount,
                    !prefs.privateAccount ? 'Account set to Private' : 'Account set to Public'
                  )
                }
                label="Toggle private account"
              />
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <MessageCircle className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
                <span className="text-sm font-semibold text-neutral-950 dark:text-white">Messages &amp; story replies</span>
              </div>
              <select
                value={prefs.messagePermission}
                onChange={(e) =>
                  updatePref('messagePermission', e.target.value as AppPreferences['messagePermission'], 'Saved')
                }
                className="h-8 px-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold text-neutral-950 dark:text-white"
              >
                <option value="everyone">Everyone</option>
                <option value="followers">Followers</option>
                <option value="off">Off</option>
              </select>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <Shield className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
                <span className="text-sm font-semibold text-neutral-950 dark:text-white">Comments allowed from</span>
              </div>
              <select
                value={prefs.commentPermission}
                onChange={(e) =>
                  updatePref('commentPermission', e.target.value as AppPreferences['commentPermission'], 'Saved')
                }
                className="h-8 px-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold text-neutral-950 dark:text-white"
              >
                <option value="everyone">Everyone</option>
                <option value="followers">Followers</option>
              </select>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-neutral-950 dark:text-white">Hide like counts</span>
              <SwitchToggle
                checked={prefs.hideLikeCounts}
                onChange={() => updatePref('hideLikeCounts', !prefs.hideLikeCounts, 'Like count preference saved')}
                label="Hide like counts"
              />
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-neutral-950 dark:text-white">Allow sharing &amp; remixes</span>
              <SwitchToggle
                checked={prefs.allowRemixes}
                onChange={() => updatePref('allowRemixes', !prefs.allowRemixes, 'Sharing setting saved')}
                label="Allow sharing and remixes"
              />
            </div>

            <button
              type="button"
              onClick={() => setInfoSheet('blocked')}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
            >
              <Ban className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-neutral-950 dark:text-white">Blocked accounts</p>
                <p className="text-xs text-neutral-500">
                  {blockedUsers.length === 0
                    ? 'No accounts blocked'
                    : `${blockedUsers.length} account${blockedUsers.length > 1 ? 's' : ''} blocked`}
                </p>
              </div>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </button>
          </div>
        </section>
      )}

      {/* App & Media */}
      {matches('theme', 'dark', 'language', 'install', 'invite', 'app', 'quality') && (
        <section className="space-y-1.5">
          <h2 className="text-xs font-bold text-neutral-500 px-1">Your app and media</h2>
          <div className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                {darkMode ? <Sun className="w-5 h-5 text-neutral-300" /> : <Moon className="w-5 h-5 text-neutral-700" />}
                <span className="text-sm font-semibold text-neutral-950 dark:text-white">Dark mode</span>
              </div>
              <SwitchToggle checked={darkMode} onChange={onToggleDarkMode} label="Toggle dark mode" />
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Globe className="w-5 h-5 text-neutral-700 dark:text-neutral-300" />
                <span className="text-sm font-semibold text-neutral-950 dark:text-white">App language</span>
              </div>
              <select
                value={prefs.language}
                onChange={(e) =>
                  updatePref('language', e.target.value as AppPreferences['language'], `Language set to ${e.target.value}`)
                }
                className="h-8 px-2.5 rounded-lg bg-neutral-100 dark:bg-neutral-800 text-xs font-semibold text-neutral-950 dark:text-white"
              >
                <option value="English">English</option>
                <option value="Hinglish">Hinglish</option>
                <option value="हिन्दी">हिन्दी</option>
              </select>
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-neutral-950 dark:text-white">Upload at highest quality</span>
              <SwitchToggle
                checked={prefs.highQualityUploads}
                onChange={() => updatePref('highQualityUploads', !prefs.highQualityUploads)}
                label="Toggle high quality uploads"
              />
            </div>

            <div className="px-4 py-3 flex items-center justify-between gap-3">
              <span className="text-sm font-semibold text-neutral-950 dark:text-white">Data saver</span>
              <SwitchToggle
                checked={prefs.dataSaver}
                onChange={() => updatePref('dataSaver', !prefs.dataSaver)}
                label="Toggle data saver"
              />
            </div>

            <button
              type="button"
              onClick={onOpenInvite}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
            >
              <UserPlus className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
              <span className="flex-1 text-sm font-semibold text-neutral-950 dark:text-white">Invite friends (WhatsApp, Gmail &amp; more)</span>
              <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
            </button>

            {!isInstalled && isInstallable && (
              <button
                type="button"
                onClick={onInstallApp}
                className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
              >
                <Download className="w-5 h-5 text-[#0095F6] shrink-0" />
                <span className="flex-1 text-sm font-semibold text-[#0095F6]">Install Mkgram App</span>
                <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
              </button>
            )}
          </div>
        </section>
      )}

      {/* Support & Login */}
      <section className="space-y-1.5">
        <h2 className="text-xs font-bold text-neutral-500 px-1">More info and support</h2>
        <div className="divide-y divide-neutral-100 dark:divide-neutral-800 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 overflow-hidden">
          <button
            type="button"
            onClick={() => setInfoSheet('help')}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
          >
            <HelpCircle className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
            <span className="flex-1 text-sm font-semibold text-neutral-950 dark:text-white">Help Center</span>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setInfoSheet('privacy')}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
          >
            <Shield className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
            <span className="flex-1 text-sm font-semibold text-neutral-950 dark:text-white">Privacy Policy (Firebase)</span>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setInfoSheet('safety')}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
          >
            <Lock className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
            <span className="flex-1 text-sm font-semibold text-neutral-950 dark:text-white">Data Safety &amp; Security</span>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </button>

          <button
            type="button"
            onClick={() => setInfoSheet('terms')}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
          >
            <ShieldCheck className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
            <span className="flex-1 text-sm font-semibold text-neutral-950 dark:text-white">Terms, Payments &amp; Deletion</span>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </button>

          <a
            href="/privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
          >
            <ExternalLink className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
            <span className="flex-1 text-sm font-semibold text-neutral-950 dark:text-white">Public Privacy Policy Page</span>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </a>

          <a
            href="/delete-account.html"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-neutral-50 dark:hover:bg-neutral-800/60"
          >
            <ExternalLink className="w-5 h-5 text-neutral-700 dark:text-neutral-300 shrink-0" />
            <span className="flex-1 text-sm font-semibold text-neutral-950 dark:text-white">Account Deletion Info Page</span>
            <ChevronRight className="w-4 h-4 text-neutral-400 shrink-0" />
          </a>

          <button
            type="button"
            onClick={onSignOut}
            className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-red-50 dark:hover:bg-red-950/30"
          >
            <LogOut className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
            <span className="flex-1 text-sm font-bold text-red-600 dark:text-red-400">
              Log out @{profile.username}
            </span>
          </button>

          {onDeleteAccount && (
            <button
              type="button"
              onClick={() => {
                setDeleteConfirm('');
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              className="w-full px-4 py-3.5 flex items-center gap-3 text-left hover:bg-red-50 dark:hover:bg-red-950/30"
            >
              <Trash2 className="w-5 h-5 text-red-600 dark:text-red-400 shrink-0" />
              <div className="flex-1 min-w-0">
                <p className="text-sm font-bold text-red-600 dark:text-red-400">Delete Account Permanently</p>
                <p className="text-xs text-neutral-500">Deletes your profile, posts, stories, reels &amp; login</p>
              </div>
            </button>
          )}
        </div>
      </section>

      {/* Inline info sheet */}
      {infoSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4"
          onClick={() => setInfoSheet(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-neutral-900 p-5 space-y-3 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-neutral-950 dark:text-white">
                {infoSheet === 'help'
                  ? 'Mkgram Help Center'
                  : infoSheet === 'privacy'
                  ? 'Privacy Policy'
                  : infoSheet === 'safety'
                  ? 'Data Safety & Security'
                  : infoSheet === 'terms'
                  ? 'Terms, Payments & Deletion'
                  : infoSheet === 'blocked'
                  ? 'Blocked Accounts'
                  : 'Accounts Center'}
              </h3>
              <button
                type="button"
                onClick={() => setInfoSheet(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="max-h-[55vh] overflow-y-auto space-y-2.5 text-sm text-neutral-600 dark:text-neutral-300 leading-relaxed pr-1">
              {infoSheet === 'account' && (
                <>
                  <p><strong>Username:</strong> @{profile.username}</p>
                  <p><strong>Display name:</strong> {profile.displayName}</p>
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 px-3 py-2">
                    <span className="text-xs font-mono truncate">UID: {profile.uid}</span>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(profile.uid).catch(() => {});
                        onToast('UID copied');
                      }}
                      className="text-xs font-bold text-[#0095F6] shrink-0"
                    >
                      Copy
                    </button>
                  </div>
                  {userEmail && <p><strong>Gmail:</strong> {userEmail}</p>}
                  {userPhone && <p><strong>Number:</strong> {userPhone}</p>}
                  {onSavePhone && (
                    <div className="pt-1 space-y-1.5">
                      <label className="block text-xs font-semibold text-neutral-500">
                        Update Mobile Number (private, visible only to Owner)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="tel"
                          maxLength={20}
                          value={phoneDraft}
                          onChange={(e) => setPhoneDraft(e.target.value)}
                          placeholder="+91 98765 43210"
                          className="flex-1 h-9 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-xs text-neutral-950 dark:text-white focus:outline-none focus:ring-1 focus:ring-[#0095F6]"
                        />
                        <button
                          type="button"
                          disabled={savingPhone}
                          onClick={async () => {
                            const cleaned = phoneDraft.trim();
                            if (!cleaned) return;
                            setSavingPhone(true);
                            try {
                              await onSavePhone(cleaned);
                            } finally {
                              setSavingPhone(false);
                            }
                          }}
                          className="h-9 px-3 rounded-xl bg-[#0095F6] text-white text-xs font-bold shrink-0 disabled:opacity-50"
                        >
                          {savingPhone ? '...' : 'Save'}
                        </button>
                      </div>
                    </div>
                  )}
                  <p>
                    <strong>Post / Role:</strong>{' '}
                    {isOwner
                      ? 'MKGRAM Owner'
                      : profile.role === 'admin'
                      ? 'Admin'
                      : profile.role === 'manager'
                      ? 'Manager'
                      : 'Member'}
                  </p>
                  <p><strong>Verified:</strong> {profile.isVerified ? `Yes (${profile.verifiedPlan})` : 'Not yet'}</p>
                  {onDeleteAccount && (
                    <button
                      type="button"
                      onClick={() => {
                        setInfoSheet(null);
                        setDeleteConfirm('');
                        setDeleteError(null);
                        setDeleteOpen(true);
                      }}
                      className="w-full mt-2 h-9 rounded-xl border border-red-200 dark:border-red-900 text-red-600 dark:text-red-400 text-xs font-bold flex items-center justify-center gap-1.5 hover:bg-red-50 dark:hover:bg-red-950/30"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete My Account
                    </button>
                  )}
                </>
              )}
              {infoSheet === 'blocked' && (
                <>
                  {blockedUsers.length === 0 ? (
                    <p>You have not blocked any accounts. You can block a user from their profile screen to hide their posts, stories, reels, and messages.</p>
                  ) : (
                    <div className="space-y-2">
                      {blockedUsers.map((b) => (
                        <div
                          key={b.uid}
                          className="flex items-center justify-between gap-2 rounded-xl bg-neutral-100 dark:bg-neutral-800 px-3 py-2"
                        >
                          <span className="text-xs font-semibold text-neutral-900 dark:text-white truncate">
                            @{b.username}
                          </span>
                          {onUnblockUser && (
                            <button
                              type="button"
                              onClick={() => onUnblockUser(b.uid)}
                              className="text-xs font-bold text-[#0095F6] shrink-0"
                            >
                              Unblock
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </>
              )}
              {infoSheet === 'help' && (
                <p>
                  Use the + button to post photos, stories, or reels with music. To verify your account, tap Blue Tick and pick a plan. Invite friends via WhatsApp, Gmail, Telegram, or SMS from the Invite menu.
                </p>
              )}
              {infoSheet === 'privacy' && (
                <>
                  <p><strong>1. Information We Collect:</strong> Account login details (Google/Gmail, Facebook, Email, or Phone Number via Firebase Authentication), public profile info (username, bio, avatar), and content you post (photos, captions, stories, reels, comments, messages).</p>
                  <p><strong>2. Private Data Isolation:</strong> Your email address, phone number, saved posts, and payment reference IDs are stored under owner-only Firestore rules and are never exposed to other users.</p>
                  <p><strong>3. Third-Party Services:</strong> Mkgram uses Google Firebase (Authentication and Cloud Firestore) to securely store and sync your account data over encrypted HTTPS connections. We do not sell your personal data.</p>
                </>
              )}
              {infoSheet === 'safety' && (
                <>
                  <p><strong>Encryption in Transit:</strong> All traffic between Mkgram and Firebase servers is encrypted using TLS/HTTPS.</p>
                  <p><strong>Access Control:</strong> Strict Firestore security rules verify your identity on every write, protect private user records, and limit Blue Tick management controls strictly to the verified app owner.</p>
                  <p><strong>Permissions:</strong> Photo uploads are processed locally on your device before saving, and phone verification uses Firebase reCAPTCHA to block automated SMS abuse.</p>
                </>
              )}
              {infoSheet === 'terms' && (
                <>
                  <p><strong>Community Rules:</strong> Users agree not to upload abusive, illegal, or copyrighted content. You can report content or block users anytime, and the owner reviews safety reports in the Owner Panel.</p>
                  <p><strong>Blue Tick Requests:</strong> Users submit a Blue Tick verification request with a payment reference / UTR ID. Verification is activated only after the verified Mkgram Owner reviews and approves the request.</p>
                  <p><strong>Account &amp; Data Deletion:</strong> You can permanently delete your account and associated profile, posts, stories, and reels right inside Settings → Delete Account Permanently, or review details at /delete-account.html.</p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setInfoSheet(null)}
              className="w-full h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-sm font-semibold text-neutral-950 dark:text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Permanent Delete Account confirmation dialog */}
      {deleteOpen && onDeleteAccount && (
        <div
          className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4"
          onClick={() => !deletingAccount && setDeleteOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white dark:bg-neutral-900 p-5 space-y-3.5 animate-slide-up"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-red-600 dark:text-red-400 flex items-center gap-2">
                <Trash2 className="w-4 h-4" />
                Delete Account Permanently
              </h3>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteOpen(false)}
                className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-neutral-600 dark:text-neutral-300 leading-relaxed">
              This will permanently delete <strong>@{profile.username}</strong> along with your profile, private record, posts, stories, and reels. This action cannot be undone.
            </p>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Type <span className="font-mono font-bold text-red-600 dark:text-red-400">DELETE</span> to confirm
              </label>
              <input
                type="text"
                value={deleteConfirm}
                onChange={(e) => setDeleteConfirm(e.target.value)}
                placeholder="DELETE"
                className="w-full h-10 px-3 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-sm font-mono text-neutral-950 dark:text-white focus:outline-none focus:ring-1 focus:ring-red-500"
              />
            </div>
            {deleteError && (
              <p className="text-xs font-medium text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-950/40 rounded-xl px-3 py-2">
                {deleteError}
              </p>
            )}
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeleteOpen(false)}
                className="flex-1 h-10 rounded-xl bg-neutral-100 dark:bg-neutral-800 text-sm font-semibold text-neutral-900 dark:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deletingAccount || deleteConfirm.trim() !== 'DELETE'}
                onClick={async () => {
                  setDeletingAccount(true);
                  setDeleteError(null);
                  try {
                    const res = await onDeleteAccount();
                    if (res.ok) {
                      setDeleteOpen(false);
                      onToast(res.message);
                    } else {
                      setDeleteError(res.message);
                    }
                  } finally {
                    setDeletingAccount(false);
                  }
                }}
                className="flex-1 h-10 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-45 text-white text-sm font-bold"
              >
                {deletingAccount ? 'Deleting...' : 'Delete Forever'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
