import { MusicTrack } from '../types';

export const OWNER_EMAIL = 'm8822689@gmail.com';

export const APP_IMAGES = {
  vrindavanGhat: '/src/assets/images/post_vrindavan_ghat_1798284084232.jpg',
  jaipurPalace: '/src/assets/images/post_jaipur_palace_1798284083412.jpg',
  masalaChai: '/src/assets/images/post_masala_chai_1798284084612.jpg',
  himalayanRoad: '/src/assets/images/reel_himalayan_road_1798284081470.jpg',
  concertLights: '/src/assets/images/reel_concert_lights_1798284086484.jpg',
  fluteMusic: '/src/assets/images/story_flute_music_1798284084662.jpg',
} as const;

export const PRESET_GALLERY = [
  { id: 'vrindavan', label: 'Ghat Aarti', url: APP_IMAGES.vrindavanGhat },
  { id: 'jaipur', label: 'Pink Palace', url: APP_IMAGES.jaipurPalace },
  { id: 'chai', label: 'Kulhad Chai', url: APP_IMAGES.masalaChai },
  { id: 'flute', label: 'Bansuri', url: APP_IMAGES.fluteMusic },
  { id: 'himalaya', label: 'Himalayas', url: APP_IMAGES.himalayanRoad },
  { id: 'concert', label: 'Live Stage', url: APP_IMAGES.concertLights },
];

export const STORY_GRADIENTS = [
  { id: 'sunset', label: 'Sunset', value: 'linear-gradient(145deg, #f58529 0%, #dd2a7b 55%, #8134af 100%)' },
  { id: 'midnight', label: 'Midnight', value: 'linear-gradient(145deg, #0f172a 0%, #1e3a8a 60%, #0284c7 100%)' },
  { id: 'krishna', label: 'Peacock', value: 'linear-gradient(145deg, #042f2e 0%, #0f766e 48%, #1d4ed8 100%)' },
  { id: 'saffron', label: 'Saffron', value: 'linear-gradient(145deg, #7c2d12 0%, #ea580c 55%, #f59e0b 100%)' },
  { id: 'rose', label: 'Rosewood', value: 'linear-gradient(145deg, #4c0519 0%, #be123c 55%, #fb7185 100%)' },
];

export const PHOTO_FILTERS = [
  { id: 'normal', label: 'Normal', css: 'none' },
  { id: 'clarendon', label: 'Clarendon', css: 'contrast(1.18) saturate(1.25)' },
  { id: 'vivid', label: 'Vivid', css: 'saturate(1.55) contrast(1.1)' },
  { id: 'warm', label: 'Golden', css: 'sepia(0.24) saturate(1.3) brightness(1.04)' },
  { id: 'cool', label: 'Cool', css: 'hue-rotate(18deg) saturate(1.15) brightness(1.03)' },
  { id: 'gingham', label: 'Gingham', css: 'brightness(1.06) contrast(0.92) sepia(0.14)' },
  { id: 'mono', label: 'Noir', css: 'grayscale(1) contrast(1.15)' },
  { id: 'fade', label: 'Fade', css: 'contrast(0.86) brightness(1.1) saturate(0.82)' },
];

export function getFilterCss(filterId?: string): string {
  return PHOTO_FILTERS.find((f) => f.id === filterId)?.css ?? 'none';
}

export function isVideoUrl(url?: string): boolean {
  if (!url) return false;
  return (
    url.startsWith('data:video/') ||
    url.startsWith('blob:') ||
    /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)
  );
}

export const MUSIC_TRACKS: MusicTrack[] = [
  {
    id: 'vrindavan-bansuri',
    title: 'Vrindavan Bansuri',
    artist: 'Aarav Flute Collective',
    duration: '0:30',
    mood: 'Devotional',
    bpm: 78,
    coverGradient: 'linear-gradient(135deg, #0f766e, #1d4ed8)',
  },
  {
    id: 'yamuna-dusk',
    title: 'Yamuna Dusk (Lo-Fi)',
    artist: 'Kavi Beats',
    duration: '0:30',
    mood: 'Chill',
    bpm: 84,
    coverGradient: 'linear-gradient(135deg, #312e81, #7e22ce)',
  },
  {
    id: 'morning-aarti',
    title: 'Morning Aarti Chimes',
    artist: 'Devika Sound',
    duration: '0:30',
    mood: 'Peaceful',
    bpm: 72,
    coverGradient: 'linear-gradient(135deg, #ea580c, #f59e0b)',
  },
  {
    id: 'jaipur-sunset',
    title: 'Jaipur Sunset',
    artist: 'Meher Acoustic',
    duration: '0:30',
    mood: 'Indie',
    bpm: 96,
    coverGradient: 'linear-gradient(135deg, #be123c, #f97316)',
  },
  {
    id: 'mumbai-midnight',
    title: 'Mumbai Midnight',
    artist: 'Rohan Synth',
    duration: '0:30',
    mood: 'Night Drive',
    bpm: 112,
    coverGradient: 'linear-gradient(135deg, #0f172a, #2563eb)',
  },
  {
    id: 'radhe-rhythm',
    title: 'Radhe Rhythm',
    artist: 'Braj Folk Studio',
    duration: '0:30',
    mood: 'Festive',
    bpm: 118,
    coverGradient: 'linear-gradient(135deg, #dd2a7b, #f58529)',
  },
];

export const VERIFICATION_PLANS = [
  {
    id: 'monthly' as const,
    name: 'Verified Blue Tick',
    priceInr: 699,
    durationDays: 30,
    cycle: 'per month (30 days)',
    savings: '',
    features: [
      'Official Blue Tick badge on profile, posts, reels & stories',
      'Impersonation protection & priority review',
      'Featured placement in search & suggested creators',
    ],
  },
  {
    id: 'annual' as const,
    name: 'Verified Annual',
    priceInr: 6999,
    durationDays: 365,
    cycle: 'per year (365 days)',
    savings: 'Save ₹1,389',
    recommended: true,
    features: [
      'All Blue Tick benefits for 12 full months',
      'Priority support desk & account recovery shield',
      'Exclusive verified creator music stickers',
    ],
  },
  {
    id: 'creator' as const,
    name: 'Creator Pro Tick',
    priceInr: 1499,
    durationDays: 30,
    cycle: 'per month (30 days)',
    savings: 'For brands',
    features: [
      'Blue Tick verification for high-reach creators',
      'Boosted visibility across Explore & Reels feeds',
      'Extended caption links & pinned posts',
    ],
  },
];

export const AVATAR_COLORS = [
  'linear-gradient(135deg, #f58529, #dd2a7b)',
  'linear-gradient(135deg, #0284c7, #2563eb)',
  'linear-gradient(135deg, #0f766e, #0ea5e9)',
  'linear-gradient(135deg, #9333ea, #ec4899)',
  'linear-gradient(135deg, #ea580c, #eab308)',
];

export function pickAvatarColor(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i++) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'KG';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
}

export function formatCount(count: number): string {
  if (count >= 1000000) return `${(count / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(Math.max(0, Math.round(count)));
}

export function formatTimeAgo(date?: Date | null): string {
  if (!date) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - date.getTime()) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export async function compressImageFile(file: File, maxDim = 920, quality = 0.72): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Invalid image file.'));
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas is unavailable in this browser.'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        // Guarantee payload stays safely under Firestore string limit (350KB)
        if (dataUrl.length > 320000) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.5);
        }
        if (dataUrl.length > 340000) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.round(width * 0.65);
          smallCanvas.height = Math.round(height * 0.65);
          smallCanvas.getContext('2d')?.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
          dataUrl = smallCanvas.toDataURL('image/jpeg', 0.52);
        }
        resolve(dataUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

// Curated showcase creators displayed alongside live user-created content
export const SHOWCASE_CREATORS = [
  {
    uid: 'showcase_radhika',
    username: 'radhika_arts',
    displayName: 'Radhika Sharma',
    avatarColor: 'linear-gradient(135deg, #0f766e, #0ea5e9)',
    avatarInitials: 'RS',
    isVerified: true,
    bio: 'Vrindavan visual stories, bansuri & classical minimalism',
    followersCount: 128400,
  },
  {
    uid: 'showcase_kabir',
    username: 'kabir.travels',
    displayName: 'Kabir Mehta',
    avatarColor: 'linear-gradient(135deg, #ea580c, #eab308)',
    avatarInitials: 'KM',
    isVerified: true,
    bio: 'Architecture, highways & morning coffee across India',
    followersCount: 84200,
  },
  {
    uid: 'showcase_ananya',
    username: 'ananya.sounds',
    displayName: 'Ananya Verma',
    avatarColor: 'linear-gradient(135deg, #9333ea, #ec4899)',
    avatarInitials: 'AV',
    isVerified: false,
    bio: 'Live sessions, lo-fi flips & concert photography',
    followersCount: 29400,
  },
];
