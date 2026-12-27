import React, { useMemo, useState } from 'react';
import { Link2, Search, X } from 'lucide-react';
import {
  COMMENT_GIFS,
  GIF_CATEGORIES,
  GifCategory,
  isValidCommentGifUrl,
} from '../lib/gifData';

export interface SelectedGif {
  url: string;
  title: string;
}

interface GifPickerProps {
  onSelect: (gif: SelectedGif) => void;
  onClose: () => void;
}

export const GifPicker: React.FC<GifPickerProps> = ({ onSelect, onClose }) => {
  const [category, setCategory] = useState<GifCategory>('all');
  const [query, setQuery] = useState('');
  const [showLinkInput, setShowLinkInput] = useState(false);
  const [customUrl, setCustomUrl] = useState('');
  const [linkError, setLinkError] = useState<string | null>(null);

  const filteredGifs = useMemo(() => {
    const q = query.trim().toLowerCase();
    return COMMENT_GIFS.filter((g) => {
      if (category !== 'all' && g.category !== category) return false;
      if (!q) return true;
      return (
        g.title.toLowerCase().includes(q) ||
        g.keywords.some((k) => k.includes(q))
      );
    });
  }, [category, query]);

  const handleAttachLink = () => {
    const cleaned = customUrl.trim();
    if (!isValidCommentGifUrl(cleaned) || !cleaned.startsWith('https://')) {
      setLinkError('Enter a valid https:// GIF image link.');
      return;
    }
    setLinkError(null);
    onSelect({ url: cleaned, title: 'Custom GIF' });
    setCustomUrl('');
    setShowLinkInput(false);
  };

  return (
    <div className="mt-2 rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50 dark:bg-neutral-900 overflow-hidden shadow-sm animate-slide-up">
      {/* Header & Search */}
      <div className="flex items-center gap-2 px-2.5 pt-2.5 pb-1.5">
        <div className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-neutral-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search GIFs (love, fire, haha, namaste)..."
            className="w-full h-8 pl-8 pr-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white placeholder:text-neutral-400 focus:outline-none focus:border-[#0095F6]"
          />
        </div>
        <button
          type="button"
          onClick={() => {
            setShowLinkInput((v) => !v);
            setLinkError(null);
          }}
          aria-label="Paste GIF link"
          title="Paste GIF URL"
          className={`h-8 px-2 rounded-lg text-[11px] font-semibold flex items-center gap-1 border transition-colors shrink-0 ${
            showLinkInput
              ? 'bg-[#0095F6] text-white border-[#0095F6]'
              : 'bg-white dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 border-neutral-200 dark:border-neutral-700'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Link</span>
        </button>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close GIF picker"
          className="w-7 h-7 rounded-full flex items-center justify-center text-neutral-500 hover:bg-neutral-200 dark:hover:bg-neutral-800 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Optional custom HTTPS GIF URL input */}
      {showLinkInput && (
        <div className="px-2.5 pb-2 space-y-1">
          <div className="flex items-center gap-1.5">
            <input
              type="url"
              value={customUrl}
              onChange={(e) => {
                setCustomUrl(e.target.value);
                setLinkError(null);
              }}
              placeholder="https://media.giphy.com/.../giphy.gif"
              className="flex-1 h-8 px-2.5 rounded-lg bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 text-xs text-neutral-900 dark:text-white focus:outline-none focus:border-[#0095F6]"
            />
            <button
              type="button"
              onClick={handleAttachLink}
              className="h-8 px-3 rounded-lg bg-[#0095F6] text-white text-xs font-bold shrink-0"
            >
              Add
            </button>
          </div>
          {linkError && (
            <p className="text-[11px] text-red-500 px-0.5">{linkError}</p>
          )}
        </div>
      )}

      {/* Categories */}
      <div className="flex items-center gap-1.5 px-2.5 pb-2 overflow-x-auto no-scrollbar">
        {GIF_CATEGORIES.map((cat) => {
          const active = category === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold whitespace-nowrap transition-colors ${
                active
                  ? 'bg-neutral-900 text-white dark:bg-white dark:text-neutral-950'
                  : 'bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-300 border border-neutral-200 dark:border-neutral-700'
              }`}
            >
              {cat.label}
            </button>
          );
        })}
      </div>

      {/* GIF Grid */}
      <div className="px-2.5 pb-2.5 max-h-52 overflow-y-auto">
        {filteredGifs.length === 0 ? (
          <p className="text-xs text-neutral-400 text-center py-5">
            No GIF found. Try "love", "fire", "haha", or paste a GIF link.
          </p>
        ) : (
          <div className="grid grid-cols-4 sm:grid-cols-6 gap-1.5">
            {filteredGifs.map((gif) => (
              <button
                key={gif.id}
                type="button"
                onClick={() => onSelect({ url: gif.url, title: gif.title })}
                title={gif.title}
                className="group relative aspect-square rounded-xl overflow-hidden bg-neutral-200 dark:bg-neutral-800 border border-neutral-200/70 dark:border-neutral-700 active:scale-95 transition-transform"
              >
                <img
                  src={gif.url}
                  alt={gif.title}
                  loading="lazy"
                  className="w-full h-full object-cover"
                />
                <span className="absolute inset-x-0 bottom-0 px-1 py-0.5 bg-gradient-to-t from-black/75 to-transparent text-[9px] font-semibold text-white truncate opacity-95">
                  {gif.title}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
