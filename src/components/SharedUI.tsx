import React, { useEffect, useState } from 'react';
import { Briefcase, Check, Crown, ImageOff, Loader2, Music2, Pause, Play, Search, ShieldCheck, Volume2, X } from 'lucide-react';
import { MUSIC_TRACKS } from '../lib/mediaData';
import { searchLiveSongs, SONG_QUICK_CATEGORIES } from '../lib/musicSearch';
import { MusicTrack, UserRole } from '../types';

export const VerifiedBadge: React.FC<{ size?: number; className?: string }> = ({
  size = 15,
  className = '',
}) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    aria-label="Verified"
    className={`inline-block shrink-0 ${className}`}
  >
    <path
      d="M12 2L14.48 3.9L17.6 3.55L18.58 6.53L21.35 8.05L20.57 11.1L21.99 13.9L19.64 16.02L19.2 19.13L16.07 19.44L14.07 21.86L11.2 20.67L8.14 21.56L6.42 18.92L3.35 18.23L3.25 15.08L1.17 12.71L2.88 10.07L2.43 6.96L5.35 5.75L6.68 2.91L9.82 3.59L12 2Z"
      fill="#0095F6"
    />
    <path
      d="M8.5 12.3L10.8 14.6L15.8 9.6"
      stroke="#FFFFFF"
      strokeWidth="2.3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

export const OwnerTag: React.FC<{ className?: string; compact?: boolean }> = ({
  className = '',
  compact = false,
}) => (
  <span
    aria-label="MKGRAM Owner"
    className={`inline-flex items-center gap-1 font-bold text-amber-600 dark:text-amber-400 shrink-0 whitespace-nowrap ${
      compact ? 'text-[10px]' : 'text-xs'
    } ${className}`}
  >
    <Crown className={compact ? 'w-3 h-3 fill-amber-500/20' : 'w-3.5 h-3.5 fill-amber-500/20'} />
    <span>MKGRAM Owner</span>
  </span>
);

export const RoleTag: React.FC<{ role?: UserRole; className?: string; compact?: boolean }> = ({
  role,
  className = '',
  compact = false,
}) => {
  if (role === 'admin') {
    return (
      <span
        aria-label="Admin"
        className={`inline-flex items-center gap-1 font-bold text-[#0095F6] shrink-0 whitespace-nowrap ${
          compact ? 'text-[10px]' : 'text-xs'
        } ${className}`}
      >
        <ShieldCheck className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        <span>Admin</span>
      </span>
    );
  }
  if (role === 'manager') {
    return (
      <span
        aria-label="Manager"
        className={`inline-flex items-center gap-1 font-bold text-emerald-600 dark:text-emerald-400 shrink-0 whitespace-nowrap ${
          compact ? 'text-[10px]' : 'text-xs'
        } ${className}`}
      >
        <Briefcase className={compact ? 'w-3 h-3' : 'w-3.5 h-3.5'} />
        <span>Manager</span>
      </span>
    );
  }
  return null;
};

export type AvatarFrame = 'owner' | 'admin' | 'manager';

export function resolveAvatarFrame(isOwner?: boolean, role?: UserRole): AvatarFrame | undefined {
  if (isOwner) return 'owner';
  if (role === 'admin') return 'admin';
  if (role === 'manager') return 'manager';
  return undefined;
}

const FRAME_CONFIG: Record<
  AvatarFrame,
  {
    ringBg: string;
    glowClass: string;
    badgeBg: string;
    label: string;
    fullLabel: string;
  }
> = {
  owner: {
    ringBg: 'linear-gradient(135deg, #fef08a 0%, #f59e0b 38%, #b45309 72%, #fbbf24 100%)',
    glowClass: 'shadow-[0_0_16px_rgba(245,158,11,0.5)]',
    badgeBg: 'linear-gradient(135deg, #f59e0b 0%, #b45309 100%)',
    label: 'Owner',
    fullLabel: 'MKGRAM Owner',
  },
  admin: {
    ringBg: 'linear-gradient(135deg, #38bdf8 0%, #0095F6 45%, #4f46e5 100%)',
    glowClass: 'shadow-[0_0_14px_rgba(0,149,246,0.46)]',
    badgeBg: 'linear-gradient(135deg, #0095F6 0%, #3730a3 100%)',
    label: 'Admin',
    fullLabel: 'Admin',
  },
  manager: {
    ringBg: 'linear-gradient(135deg, #34d399 0%, #10b981 48%, #0f766e 100%)',
    glowClass: 'shadow-[0_0_14px_rgba(16,185,129,0.44)]',
    badgeBg: 'linear-gradient(135deg, #10b981 0%, #0f766e 100%)',
    label: 'Manager',
    fullLabel: 'Manager',
  },
};

export const Avatar: React.FC<{
  initials: string;
  color?: string;
  imageUrl?: string;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  storyRing?: boolean;
  seen?: boolean;
  frame?: AvatarFrame;
  className?: string;
}> = ({
  initials,
  color = 'linear-gradient(135deg, #f58529, #dd2a7b)',
  imageUrl,
  size = 'md',
  storyRing = false,
  seen = false,
  frame,
  className = '',
}) => {
  const sizeMap = {
    xs: 'w-7 h-7 text-[10px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-11 h-11 text-sm',
    lg: 'w-16 h-16 text-lg',
    xl: 'w-20 h-20 text-2xl',
  };
  const frameCfg = frame ? FRAME_CONFIG[frame] : null;
  const hasOuterRing = Boolean(frameCfg) || storyRing;
  const ringPadding =
    size === 'lg' || size === 'xl'
      ? frameCfg
        ? 'p-[4px]'
        : 'p-[3px]'
      : frameCfg
      ? 'p-[2.5px]'
      : 'p-[2px]';

  const inner = (
    <div
      className={`${sizeMap[size]} rounded-full overflow-hidden flex items-center justify-center font-bold text-white shrink-0 select-none ${
        hasOuterRing ? 'border-2 border-white dark:border-neutral-950' : ''
      }`}
      style={{ background: color }}
    >
      {imageUrl ? (
        <img
          src={imageUrl}
          alt={initials}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
      ) : (
        <span>{initials.slice(0, 2).toUpperCase()}</span>
      )}
    </div>
  );

  if (!hasOuterRing) return <div className={className}>{inner}</div>;

  const showFrameRibbon = Boolean(frameCfg) && (size === 'md' || size === 'lg' || size === 'xl');
  const showCrownTop = frame === 'owner' && (size === 'lg' || size === 'xl');

  return (
    <div className={`relative inline-flex items-center justify-center shrink-0 ${className}`}>
      {showCrownTop && (
        <span
          aria-hidden="true"
          className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-10 w-6 h-6 rounded-full bg-gradient-to-br from-amber-300 via-amber-500 to-amber-700 border-2 border-white dark:border-neutral-950 flex items-center justify-center shadow-md"
        >
          <Crown className="w-3 h-3 text-white fill-white" />
        </span>
      )}

      <div
        className={`rounded-full ${ringPadding} ${
          frameCfg ? frameCfg.glowClass : seen ? 'bg-neutral-300 dark:bg-neutral-700' : 'story-ring'
        } shrink-0`}
        style={frameCfg ? { background: frameCfg.ringBg } : undefined}
      >
        {inner}
      </div>

      {showFrameRibbon && frameCfg && (
        <span
          style={{ background: frameCfg.badgeBg }}
          className={`absolute left-1/2 -translate-x-1/2 z-10 inline-flex items-center gap-0.5 rounded-full border border-white dark:border-neutral-950 text-white font-extrabold tracking-tight shadow-sm whitespace-nowrap ${
            size === 'xl'
              ? '-bottom-2 px-2.5 py-[2px] text-[9px]'
              : size === 'lg'
              ? '-bottom-2 px-2 py-[1.5px] text-[8.5px]'
              : '-bottom-1.5 px-1.5 py-[1px] text-[7.5px]'
          }`}
        >
          {frame === 'owner' ? (
            <Crown className="w-2.5 h-2.5 fill-white/80 shrink-0" />
          ) : frame === 'admin' ? (
            <ShieldCheck className="w-2.5 h-2.5 shrink-0" />
          ) : (
            <Briefcase className="w-2.5 h-2.5 shrink-0" />
          )}
          <span>{size === 'md' ? frameCfg.label : frameCfg.fullLabel}</span>
        </span>
      )}
    </div>
  );
};

export const EqualizerBars: React.FC<{ active: boolean; light?: boolean }> = ({
  active,
  light = true,
}) => {
  const color = light ? 'bg-white' : 'bg-[#0095F6]';
  return (
    <span className="inline-flex items-end gap-[2px] h-3 w-3 shrink-0" aria-hidden="true">
      <span className={`w-[2px] h-full rounded-sm ${color} ${active ? 'animate-eq-1' : 'scale-y-50'}`} />
      <span className={`w-[2px] h-full rounded-sm ${color} ${active ? 'animate-eq-2' : 'scale-y-75'}`} />
      <span className={`w-[2px] h-full rounded-sm ${color} ${active ? 'animate-eq-3' : 'scale-y-40'}`} />
    </span>
  );
};

export const ResilientImage: React.FC<{
  src: string;
  alt: string;
  filterCss?: string;
  className?: string;
}> = ({ src, alt, filterCss = 'none', className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-neutral-100 to-neutral-200 dark:from-neutral-900 dark:to-neutral-800 text-neutral-500 p-6 text-center ${className}`}
      >
        <ImageOff className="w-8 h-8 mb-2 opacity-60" />
        <p className="text-xs font-medium line-clamp-2 max-w-[200px]">{alt || 'Media unavailable'}</p>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      style={filterCss !== 'none' ? { filter: filterCss } : undefined}
      className={className}
    />
  );
};

export const MusicPickerList: React.FC<{
  selectedTrackId: string | null;
  previewTrackId: string | null;
  onSelect: (track: MusicTrack | null) => void;
  onPreview: (track: MusicTrack) => void;
}> = ({ selectedTrackId, previewTrackId, onSelect, onPreview }) => {
  const [sourceTab, setSourceTab] = useState<'live' | 'builtin'>('live');
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState('bhojpuri hits');
  const [liveTracks, setLiveTracks] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [retrySeed, setRetrySeed] = useState(0);

  const effectiveTerm = query.trim() || activeCategory;

  useEffect(() => {
    if (sourceTab !== 'live') return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setSearchError(null);
      try {
        const results = await searchLiveSongs(effectiveTerm, controller.signal);
        if (!controller.signal.aborted) {
          setLiveTracks(results);
        }
      } catch (err) {
        if ((err as Error).name !== 'AbortError' && !controller.signal.aborted) {
          setSearchError('Could not load online songs right now. Try again or use Built-in Beats.');
          setLiveTracks([]);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }, query.trim() ? 350 : 0);

    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [effectiveTerm, query, sourceTab, retrySeed]);

  const tracksToShow = sourceTab === 'live' ? liveTracks : MUSIC_TRACKS;

  return (
    <div className="space-y-2.5">
      <div className="flex items-center justify-between px-1 gap-2">
        <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300 flex items-center gap-1.5">
          <Music2 className="w-3.5 h-3.5" />
          Add Music
        </span>

        <div className="flex items-center gap-2">
          <div className="flex rounded-lg bg-neutral-100 dark:bg-neutral-800 p-0.5 text-[11px] font-semibold">
            <button
              type="button"
              onClick={() => setSourceTab('live')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                sourceTab === 'live'
                  ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              Live Search
            </button>
            <button
              type="button"
              onClick={() => setSourceTab('builtin')}
              className={`px-2 py-0.5 rounded-md transition-colors ${
                sourceTab === 'builtin'
                  ? 'bg-white dark:bg-neutral-950 text-neutral-950 dark:text-white shadow-xs'
                  : 'text-neutral-500 dark:text-neutral-400'
              }`}
            >
              Offline
            </button>
          </div>
          {selectedTrackId && (
            <button
              type="button"
              onClick={() => onSelect(null)}
              className="text-xs font-medium text-neutral-500 hover:text-neutral-900 dark:hover:text-white"
            >
              Remove
            </button>
          )}
        </div>
      </div>

      {sourceTab === 'live' && (
        <div className="space-y-2">
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Bhojpuri, Hindi, Punjabi, Pawan Singh, Arijit..."
              className="w-full h-10 pl-9 pr-9 rounded-xl bg-neutral-50 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800 text-xs text-neutral-950 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#0095F6]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear song search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full flex items-center justify-center text-neutral-400 hover:text-neutral-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
            {SONG_QUICK_CATEGORIES.map((cat) => {
              const active = !query.trim() && activeCategory === cat.query;
              return (
                <button
                  key={cat.label}
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setActiveCategory(cat.query);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-semibold whitespace-nowrap border transition-colors shrink-0 ${
                    active
                      ? 'bg-[#0095F6] border-[#0095F6] text-white'
                      : 'bg-white dark:bg-neutral-900 border-neutral-200 dark:border-neutral-700 text-neutral-700 dark:text-neutral-300'
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="max-h-60 overflow-y-auto no-scrollbar divide-y divide-neutral-100 dark:divide-neutral-800 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900">
        {sourceTab === 'live' && loading ? (
          <div className="flex items-center justify-center gap-2 py-8 text-xs text-neutral-500">
            <Loader2 className="w-4 h-4 animate-spin text-[#0095F6]" />
            <span>Searching songs...</span>
          </div>
        ) : sourceTab === 'live' && searchError ? (
          <div className="px-4 py-6 text-center space-y-2">
            <p className="text-xs text-neutral-500 dark:text-neutral-400">{searchError}</p>
            <button
              type="button"
              onClick={() => setRetrySeed((s) => s + 1)}
              className="px-3 py-1.5 rounded-lg bg-[#0095F6] text-white text-xs font-semibold"
            >
              Retry
            </button>
          </div>
        ) : tracksToShow.length === 0 ? (
          <div className="px-4 py-6 text-center text-xs text-neutral-500 dark:text-neutral-400">
            No songs found for &ldquo;{effectiveTerm}&rdquo;. Try another song or singer name.
          </div>
        ) : (
          tracksToShow.map((track) => {
            const isSelected = selectedTrackId === track.id;
            const isPlaying = previewTrackId === track.id;
            return (
              <div
                key={track.id}
                className={`flex items-center gap-3 px-3 py-2.5 transition-colors ${
                  isSelected
                    ? 'bg-[#0095F6]/8 dark:bg-[#0095F6]/15'
                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-800/70'
                }`}
              >
                <button
                  type="button"
                  onClick={() => onPreview(track)}
                  aria-label={isPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                  className="w-11 h-11 rounded-lg shrink-0 flex items-center justify-center text-white relative overflow-hidden active:scale-95 transition-transform"
                  style={{ background: track.coverGradient }}
                >
                  {track.artworkUrl && (
                    <img
                      src={track.artworkUrl}
                      alt={track.title}
                      className="absolute inset-0 w-full h-full object-cover"
                    />
                  )}
                  <span className="absolute inset-0 bg-black/35" />
                  <span className="relative z-10 flex items-center justify-center">
                    {isPlaying ? (
                      <Pause className="w-4 h-4 fill-white" />
                    ) : (
                      <Play className="w-4 h-4 fill-white ml-0.5" />
                    )}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onSelect(isSelected ? null : track)}
                  className="flex-1 min-w-0 text-left"
                >
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-semibold text-neutral-900 dark:text-white truncate">
                      {track.title}
                    </span>
                    {isPlaying && <Volume2 className="w-3 h-3 text-[#0095F6] shrink-0" />}
                  </div>
                  <p className="text-xs text-neutral-500 dark:text-neutral-400 truncate">
                    {track.artist} · {track.mood} · {track.duration}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => onSelect(isSelected ? null : track)}
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 border transition-colors ${
                    isSelected
                      ? 'bg-[#0095F6] border-[#0095F6] text-white'
                      : 'border-neutral-300 dark:border-neutral-600 text-transparent'
                  }`}
                  aria-label={`Select ${track.title}`}
                >
                  <Check className="w-3.5 h-3.5" />
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, message: error?.message || 'Unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-white dark:bg-neutral-950 p-6">
          <div className="max-w-sm w-full text-center space-y-4">
            <h1 className="wordmark text-4xl font-bold text-neutral-900 dark:text-white">Mkgram</h1>
            <p className="text-sm text-neutral-600 dark:text-neutral-400">
              Something went wrong while loading your feed.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-xl bg-[#0095F6] text-white text-sm font-semibold"
            >
              Reload App
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
