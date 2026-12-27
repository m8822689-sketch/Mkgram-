export type GifCategory = 'all' | 'love' | 'react' | 'funny' | 'party' | 'desi';

export interface CommentGifItem {
  id: string;
  title: string;
  url: string;
  category: Exclude<GifCategory, 'all'>;
  keywords: string[];
}

export const GIF_CATEGORIES: Array<{ id: GifCategory; label: string }> = [
  { id: 'all', label: 'Trending' },
  { id: 'love', label: 'Love' },
  { id: 'react', label: 'React' },
  { id: 'funny', label: 'Funny' },
  { id: 'party', label: 'Party' },
  { id: 'desi', label: 'Desi' },
];

export const COMMENT_GIFS: CommentGifItem[] = [
  {
    id: 'love_hearts',
    title: 'Love Hearts',
    url: '/gifs/love_hearts.gif',
    category: 'love',
    keywords: ['love', 'heart', 'pyaar', 'dil', 'cute', 'smile', 'lovely', 'nice'],
  },
  {
    id: 'fire_flame',
    title: 'Fire Lit',
    url: '/gifs/fire_flame.gif',
    category: 'react',
    keywords: ['fire', 'aag', 'lit', 'hot', 'awesome', 'op', 'kadak', 'dhasu', 'mast'],
  },
  {
    id: 'laugh_rofl',
    title: 'Laughing',
    url: '/gifs/laugh_rofl.gif',
    category: 'funny',
    keywords: ['haha', 'lol', 'rofl', 'funny', 'laugh', 'hansi', 'hasna', 'joke', 'comedy'],
  },
  {
    id: 'clap_bravo',
    title: 'Applause',
    url: '/gifs/clap_bravo.gif',
    category: 'party',
    keywords: ['clap', 'taali', 'bravo', 'super', 'waah', 'shabash', 'well done', 'great'],
  },
  {
    id: 'namaste_thanks',
    title: 'Namaste',
    url: '/gifs/namaste_thanks.gif',
    category: 'desi',
    keywords: ['namaste', 'pranam', 'thanks', 'shukriya', 'dhanyawad', 'jay', 'radhe', 'blessed'],
  },
  {
    id: 'wow_shock',
    title: 'Wow Star Eyes',
    url: '/gifs/wow_shock.gif',
    category: 'react',
    keywords: ['wow', 'wah', 'amazing', 'star', 'omg', 'mind blown', 'gazab', 'fantastic'],
  },
  {
    id: 'party_celebrate',
    title: 'Party Time',
    url: '/gifs/party_celebrate.gif',
    category: 'party',
    keywords: ['party', 'celebrate', 'congrats', 'badhai', 'birthday', 'happy', 'win', 'dhoom'],
  },
  {
    id: 'cool_swag',
    title: 'Cool Swag',
    url: '/gifs/cool_swag.gif',
    category: 'funny',
    keywords: ['cool', 'swag', 'boss', 'attitude', 'style', 'hero', 'bro', 'bhai'],
  },
  {
    id: 'red_heart',
    title: 'Sparkle Heart',
    url: '/gifs/red_heart.gif',
    category: 'love',
    keywords: ['heart', 'red', 'dil', 'love', 'pyar', 'jaan', 'miss', 'like'],
  },
  {
    id: 'thumbs_up',
    title: 'Thumbs Up',
    url: '/gifs/thumbs_up.gif',
    category: 'react',
    keywords: ['ok', 'good', 'nice', 'yes', 'thumbs', 'sahi', 'badhiya', 'best', 'agree'],
  },
  {
    id: 'fire_lion',
    title: 'Roaring Fire',
    url: '/gifs/fire_lion.gif',
    category: 'desi',
    keywords: ['lion', 'sher', 'king', 'fire', 'power', 'entry', 'mass', 'killer', 'op'],
  },
  {
    id: 'sad_cry',
    title: 'Emotional',
    url: '/gifs/sad_cry.gif',
    category: 'funny',
    keywords: ['sad', 'cry', 'miss', 'sorry', 'emotional', 'rona', 'dukhi', 'aww'],
  },
];

export function isValidCommentGifUrl(raw: string): boolean {
  const url = raw.trim();
  if (!url || url.length > 500) return false;
  if (/^\/gifs\/[a-zA-Z0-9_-]+\.gif$/.test(url)) return true;
  if (!url.startsWith('https://')) return false;
  return true;
}

export function looksLikeImageOrGifUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed.startsWith('https://') || trimmed.length > 500) return false;
  return (
    /\.(gif|webp|png|jpg|jpeg)(\?.*)?$/i.test(trimmed) ||
    trimmed.includes('media.giphy.com/') ||
    trimmed.includes('media.tenor.com/') ||
    trimmed.includes('c.tenor.com/')
  );
}
