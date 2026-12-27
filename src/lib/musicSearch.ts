import { MusicTrack } from '../types';

interface ItunesSong {
  trackId: number;
  trackName?: string;
  artistName?: string;
  collectionName?: string;
  previewUrl?: string;
  artworkUrl100?: string;
  artworkUrl60?: string;
  trackTimeMillis?: number;
  primaryGenreName?: string;
}

interface ItunesResponse {
  resultCount: number;
  results: ItunesSong[];
}

export const SONG_QUICK_CATEGORIES: Array<{ label: string; query: string }> = [
  { label: 'Bhojpuri', query: 'bhojpuri hits' },
  { label: 'Pawan Singh', query: 'pawan singh bhojpuri' },
  { label: 'Khesari Lal', query: 'khesari lal yadav' },
  { label: 'Hindi', query: 'bollywood hindi hits' },
  { label: 'Punjabi', query: 'punjabi trending songs' },
  { label: 'Arijit Singh', query: 'arijit singh' },
  { label: 'Bhajan', query: 'krishna bhajan' },
  { label: 'Lo-Fi', query: 'hindi lofi' },
];

const FALLBACK_GRADIENTS = [
  'linear-gradient(135deg, #f58529, #dd2a7b)',
  'linear-gradient(135deg, #0ea5e9, #2563eb)',
  'linear-gradient(135deg, #10b981, #0f766e)',
  'linear-gradient(135deg, #8b5cf6, #ec4899)',
  'linear-gradient(135deg, #f97316, #dc2626)',
  'linear-gradient(135deg, #06b6d4, #6366f1)',
];

const searchCache = new Map<string, MusicTrack[]>();
const previewCache = new Map<string, string>();

function formatDuration(ms?: number): string {
  if (!ms || ms <= 0) return '0:30';
  const totalSec = Math.round(ms / 1000);
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${min}:${sec < 10 ? '0' : ''}${sec}`;
}

function sanitizeHttpsUrl(url?: string): string {
  if (!url) return '';
  return url.startsWith('https://') ? url.slice(0, 500) : '';
}

function mapItunesToTrack(item: ItunesSong, idx: number): MusicTrack | null {
  const previewUrl = sanitizeHttpsUrl(item.previewUrl);
  if (!previewUrl || !item.trackId || !item.trackName) return null;

  const id = `itunes_${item.trackId}`;
  previewCache.set(id, previewUrl);

  const rawArt = item.artworkUrl100 || item.artworkUrl60 || '';
  const artworkUrl = sanitizeHttpsUrl(rawArt.replace('100x100bb', '200x200bb'));

  return {
    id,
    title: item.trackName.slice(0, 80),
    artist: (item.artistName || 'Unknown Artist').slice(0, 80),
    duration: formatDuration(item.trackTimeMillis),
    mood: (item.primaryGenreName || 'Music').slice(0, 32),
    bpm: 120,
    coverGradient: FALLBACK_GRADIENTS[idx % FALLBACK_GRADIENTS.length],
    previewUrl,
    artworkUrl,
    isLive: true,
  };
}

export async function searchLiveSongs(
  rawTerm: string,
  signal?: AbortSignal
): Promise<MusicTrack[]> {
  const term = rawTerm.trim();
  if (!term) return [];

  const cacheKey = term.toLowerCase();
  const cached = searchCache.get(cacheKey);
  if (cached) return cached;

  const url = `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=IN&media=music&entity=song&limit=25`;
  const res = await fetch(url, { signal });
  if (!res.ok) {
    throw new Error(`Song search failed (${res.status})`);
  }

  const data = (await res.json()) as ItunesResponse;
  const tracks: MusicTrack[] = [];
  const seen = new Set<string>();

  (data.results || []).forEach((item, idx) => {
    const mapped = mapItunesToTrack(item, idx);
    if (mapped && !seen.has(mapped.id)) {
      seen.add(mapped.id);
      tracks.push(mapped);
    }
  });

  if (searchCache.size > 40) {
    const firstKey = searchCache.keys().next().value;
    if (firstKey) searchCache.delete(firstKey);
  }
  searchCache.set(cacheKey, tracks);
  return tracks;
}

export function getCachedPreviewUrl(trackId: string): string | null {
  return previewCache.get(trackId) ?? null;
}

export async function lookupSongPreviewUrl(trackId: string): Promise<string | null> {
  const cached = previewCache.get(trackId);
  if (cached) return cached;

  if (!trackId.startsWith('itunes_')) return null;
  const numericId = trackId.slice('itunes_'.length);
  if (!/^\d+$/.test(numericId)) return null;

  try {
    const res = await fetch(`https://itunes.apple.com/lookup?id=${numericId}&country=IN`);
    if (!res.ok) return null;
    const data = (await res.json()) as ItunesResponse;
    const first = data.results?.[0];
    const previewUrl = sanitizeHttpsUrl(first?.previewUrl);
    if (previewUrl) {
      previewCache.set(trackId, previewUrl);
      return previewUrl;
    }
    return null;
  } catch {
    return null;
  }
}
