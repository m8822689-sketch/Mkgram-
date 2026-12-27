import React, { useState } from 'react';
import {
  Check,
  Copy,
  Mail,
  MessageSquare,
  Send,
  Share2,
  UserPlus,
  X,
} from 'lucide-react';
import { Profile } from '../types';

interface InviteSheetProps {
  isOpen: boolean;
  profile: Profile;
  onClose: () => void;
  onCopied: (msg: string) => void;
}

export const InviteSheet: React.FC<InviteSheetProps> = ({
  isOpen,
  profile,
  onClose,
  onCopied,
}) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const baseUrl =
    typeof window !== 'undefined' ? window.location.origin : 'https://mkgram.app';
  const inviteUrl = `${baseUrl}/?ref=${encodeURIComponent(profile.username)}`;
  const inviteMessage = `Join me on Mkgram (@${profile.username}) — share photos, stories & reels with music! ${inviteUrl}`;
  const encodedMsg = encodeURIComponent(inviteMessage);
  const encodedUrl = encodeURIComponent(inviteUrl);
  const encodedSubject = encodeURIComponent(`Join @${profile.username} on Mkgram`);
  const encodedBody = encodeURIComponent(inviteMessage);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      onCopied('Invite link copied!');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onCopied('Copy failed — long press the link to copy.');
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'Join Mkgram',
          text: `Join me on Mkgram (@${profile.username}) — share photos, stories & reels with music!`,
          url: inviteUrl,
        });
      } catch {
        // user cancelled share sheet
      }
    } else {
      handleCopy();
    }
  };

  const channels = [
    {
      id: 'whatsapp',
      label: 'WhatsApp',
      href: `https://wa.me/?text=${encodedMsg}`,
      bg: '#25D366',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M12.04 2a9.9 9.9 0 00-8.48 15.01L2 22l5.15-1.52A9.9 9.9 0 1012.04 2zm0 18.08a8.18 8.18 0 01-4.17-1.14l-.3-.18-3.06.9.9-2.97-.2-.31a8.18 8.18 0 116.83 3.7zm4.49-6.13c-.25-.12-1.46-.72-1.69-.8-.22-.08-.39-.12-.55.12-.17.25-.64.8-.78.97-.14.16-.29.18-.53.06a6.72 6.72 0 01-1.98-1.22 7.45 7.45 0 01-1.37-1.7c-.14-.25-.02-.38.11-.5.11-.11.25-.29.37-.43.12-.14.16-.25.25-.41.08-.17.04-.31-.02-.43-.06-.12-.55-1.33-.76-1.82-.2-.48-.4-.41-.55-.42h-.47c-.17 0-.43.06-.66.31-.23.25-.86.84-.86 2.05s.88 2.38 1 2.54c.13.17 1.73 2.65 4.2 3.71.59.25 1.04.4 1.4.51.59.19 1.12.16 1.54.1.47-.07 1.46-.6 1.66-1.17.21-.58.21-1.07.15-1.17-.07-.11-.23-.17-.47-.29z" />
        </svg>
      ),
    },
    {
      id: 'gmail',
      label: 'Gmail',
      href: `https://mail.google.com/mail/?view=cm&fs=1&su=${encodedSubject}&body=${encodedBody}`,
      bg: '#EA4335',
      icon: <Mail className="w-5 h-5" />,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
      bg: '#1877F2',
      icon: (
        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M22 12a10 10 0 10-11.56 9.88v-6.99H7.9V12h2.54V9.8c0-2.5 1.49-3.89 3.78-3.89 1.1 0 2.24.2 2.24.2v2.46H15.2c-1.24 0-1.63.77-1.63 1.56V12h2.78l-.45 2.89h-2.33v6.99A10 10 0 0022 12z" />
        </svg>
      ),
    },
    {
      id: 'telegram',
      label: 'Telegram',
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedMsg}`,
      bg: '#229ED9',
      icon: <Send className="w-5 h-5" />,
    },
    {
      id: 'sms',
      label: 'SMS',
      href: `sms:?&body=${encodedMsg}`,
      bg: '#10B981',
      icon: <MessageSquare className="w-5 h-5" />,
    },
    {
      id: 'x',
      label: 'X / Twitter',
      href: `https://twitter.com/intent/tweet?text=${encodedMsg}`,
      bg: '#111827',
      icon: (
        <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
          <path d="M18.24 2h3.31l-7.23 8.26L22.83 22h-6.67l-5.22-6.83L4.96 22H1.65l7.73-8.84L1.2 2h6.84l4.72 6.24L18.24 2zm-1.16 18h1.83L7.08 3.9H5.11L17.08 20z" />
        </svg>
      ),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-[420px] bg-white dark:bg-neutral-900 rounded-t-3xl sm:rounded-2xl p-5 space-y-5 animate-slide-up pb-safe"
      >
        {/* Drag handle on mobile */}
        <div className="w-10 h-1 rounded-full bg-neutral-300 dark:bg-neutral-700 mx-auto -mt-1 sm:hidden" />

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#0095F6]/12 text-[#0095F6] flex items-center justify-center">
              <UserPlus className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-neutral-950 dark:text-white leading-tight">
                Invite Friends
              </h2>
              <p className="text-xs text-neutral-500">Share Mkgram on any app</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close invite sheet"
            className="w-8 h-8 rounded-full flex items-center justify-center text-neutral-500 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Invite channels grid */}
        <div className="grid grid-cols-3 gap-3">
          {channels.map((ch) => (
            <a
              key={ch.id}
              href={ch.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex flex-col items-center gap-2 py-3 px-2 rounded-2xl border border-neutral-200 dark:border-neutral-800 hover:bg-neutral-50 dark:hover:bg-neutral-800/70 transition-colors active:scale-95"
            >
              <span
                className="w-11 h-11 rounded-full flex items-center justify-center text-white shadow-xs"
                style={{ backgroundColor: ch.bg }}
              >
                {ch.icon}
              </span>
              <span className="text-xs font-semibold text-neutral-900 dark:text-neutral-100 whitespace-nowrap">
                {ch.label}
              </span>
            </a>
          ))}
        </div>

        {/* Invite Link copy box */}
        <div className="flex items-center gap-2 p-2 pl-3.5 rounded-xl bg-neutral-100 dark:bg-neutral-950 border border-neutral-200 dark:border-neutral-800">
          <span className="text-xs text-neutral-600 dark:text-neutral-300 truncate flex-1 select-all">
            {inviteUrl}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="h-9 px-3 rounded-lg bg-neutral-950 dark:bg-white text-white dark:text-neutral-950 text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>

        {/* Native system share button */}
        <button
          type="button"
          onClick={handleNativeShare}
          className="w-full h-11 rounded-xl bg-[#0095F6] hover:bg-[#0081d6] text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
        >
          <Share2 className="w-4 h-4" />
          Share via Other Apps
        </button>
      </div>
    </div>
  );
};
