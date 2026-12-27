import React, { useEffect, useMemo, useRef, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { ArrowLeft, Heart, Phone, Send, Video } from 'lucide-react';
import { db, handleFirestoreError, OperationType } from '../lib/firebase';
import { formatTimeAgo, SHOWCASE_CREATORS } from '../lib/mediaData';
import { DirectMessage, Profile, UserRole } from '../types';
import { CallPeer } from './CallOverlay';
import { Avatar, OwnerTag, resolveAvatarFrame, RoleTag, VerifiedBadge } from './SharedUI';

interface MessagesViewProps {
  profile: Profile;
  isOwner?: boolean;
  peers: Profile[];
  messages: DirectMessage[];
  initialSelectedUid?: string | null;
  onBackHome?: () => void;
  onStartCall?: (peer: CallPeer, type: 'audio' | 'video') => void;
  onVisitProfile?: (uid: string, username: string, avatarColor?: string, isVerified?: boolean) => void;
  onSent?: (msg: DirectMessage) => void;
}

export const MessagesView: React.FC<MessagesViewProps> = ({
  profile,
  isOwner = false,
  peers,
  messages,
  initialSelectedUid,
  onBackHome,
  onStartCall,
  onVisitProfile,
  onSent,
}) => {
  const contacts = useMemo(() => {
    const others = peers.filter((p) => p.uid !== profile.uid);
    const list: Array<{
      uid: string;
      username: string;
      displayName: string;
      avatarColor: string;
      avatarInitials: string;
      isVerified: boolean;
      role?: UserRole;
    }> = others.map((p) => ({
      uid: p.uid,
      username: p.username,
      displayName: p.displayName,
      avatarColor: p.avatarColor,
      avatarInitials: p.avatarInitials,
      isVerified: p.isVerified,
      role: p.role,
    }));
    SHOWCASE_CREATORS.forEach((sc) => {
      if (!list.some((item) => item.uid === sc.uid)) {
        list.push(sc);
      }
    });
    // Also include anyone we've exchanged messages with so DMs are always visible
    messages.forEach((m) => {
      const otherUid = m.senderId === profile.uid ? m.receiverId : m.senderId;
      if (otherUid && otherUid !== profile.uid && !list.some((item) => item.uid === otherUid)) {
        const label = m.senderId === profile.uid ? otherUid.slice(0, 10) : m.senderUsername;
        list.push({
          uid: otherUid,
          username: label,
          displayName: 'Mkgram User',
          avatarColor: 'linear-gradient(135deg, #0ea5e9, #6366f1)',
          avatarInitials: label.slice(0, 2).toUpperCase(),
          isVerified: false,
        });
      }
    });
    return list;
  }, [peers, profile.uid, messages]);

  const [selectedUid, setSelectedUid] = useState<string | null>(
    initialSelectedUid && initialSelectedUid !== profile.uid ? initialSelectedUid : null
  );
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (initialSelectedUid && initialSelectedUid !== profile.uid) {
      setSelectedUid(initialSelectedUid);
    } else if (initialSelectedUid === null) {
      setSelectedUid(null);
    }
  }, [initialSelectedUid, profile.uid]);

  const selectedContact = selectedUid
    ? contacts.find((c) => c.uid === selectedUid) ?? null
    : null;

  const thread = useMemo(() => {
    if (!selectedContact) return [];
    return messages
      .filter(
        (m) =>
          (m.senderId === profile.uid && m.receiverId === selectedContact.uid) ||
          (m.senderId === selectedContact.uid && m.receiverId === profile.uid)
      )
      .sort((a, b) => {
        const at = a.createdAt?.toMillis?.() ?? Date.now();
        const bt = b.createdAt?.toMillis?.() ?? Date.now();
        return at - bt;
      });
  }, [messages, profile.uid, selectedContact]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [thread.length, selectedContact?.uid]);

  const sendTextMessage = async (rawText: string) => {
    const cleanText = rawText.trim().slice(0, 800);
    if (!cleanText || !selectedContact || sending) return;
    setSending(true);
    try {
      const ref = await addDoc(collection(db, 'messages'), {
        senderId: profile.uid,
        receiverId: selectedContact.uid,
        senderUsername: profile.username,
        text: cleanText,
        createdAt: serverTimestamp(),
      }).catch((err) => handleFirestoreError(err, OperationType.CREATE, 'messages'));

      onSent?.({
        id: ref.id,
        senderId: profile.uid,
        receiverId: selectedContact.uid,
        senderUsername: profile.username,
        text: cleanText,
      });
      setText('');
    } finally {
      setSending(false);
    }
  };

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    sendTextMessage(text);
  };

  return (
    <div className="max-w-[920px] mx-auto h-dvh md:h-[calc(100dvh-24px)] md:my-3 flex md:rounded-2xl md:border border-neutral-200 dark:border-neutral-800 overflow-hidden bg-white dark:bg-neutral-950">
      {/* Contact list */}
      <aside
        className={`w-full md:w-72 border-r border-neutral-200 dark:border-neutral-800 flex flex-col ${
          selectedUid ? 'hidden md:flex' : 'flex'
        }`}
      >
        <div className="px-4 py-3.5 border-b border-neutral-200 dark:border-neutral-800 flex items-center gap-2.5 pt-safe">
          {onBackHome && (
            <button
              type="button"
              onClick={onBackHome}
              aria-label="Back to Home"
              className="md:hidden w-8 h-8 -ml-1 rounded-full flex items-center justify-center text-neutral-800 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div className="min-w-0">
            <h2 className="text-base font-bold text-neutral-950 dark:text-white flex flex-wrap items-center gap-1.5">
              <span>{profile.username}</span>
              {profile.isVerified && <VerifiedBadge size={14} />}
              {isOwner ? <OwnerTag compact /> : <RoleTag role={profile.role} compact />}
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">Real-time Messages</p>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-neutral-100 dark:divide-neutral-900">
          {contacts.map((c) => {
            const active = selectedContact?.uid === c.uid;
            const lastMsg = messages
              .filter(
                (m) =>
                  (m.senderId === profile.uid && m.receiverId === c.uid) ||
                  (m.senderId === c.uid && m.receiverId === profile.uid)
              )
              .sort((a, b) => (b.createdAt?.toMillis?.() ?? 0) - (a.createdAt?.toMillis?.() ?? 0))[0];
            return (
              <button
                key={c.uid}
                type="button"
                onClick={() => setSelectedUid(c.uid)}
                className={`w-full flex items-center gap-3 px-4 py-3 text-left transition-colors ${
                  active
                    ? 'bg-neutral-100 dark:bg-neutral-900'
                    : 'hover:bg-neutral-50 dark:hover:bg-neutral-900/60'
                }`}
              >
                <Avatar
                  initials={c.avatarInitials}
                  color={c.avatarColor}
                  size="md"
                  frame={resolveAvatarFrame(false, c.role)}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-semibold text-neutral-950 dark:text-white truncate">
                      {c.username}
                    </span>
                    {c.isVerified && <VerifiedBadge size={13} />}
                    <RoleTag role={c.role} compact />
                  </div>
                  <p className="text-xs text-neutral-500 truncate">
                    {lastMsg ? lastMsg.text : c.displayName}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </aside>

      {/* Chat pane */}
      {selectedContact ? (
        <section className="flex-1 flex flex-col min-w-0">
          <div className="px-4 py-3 border-b border-neutral-200 dark:border-neutral-800 flex items-center justify-between gap-2 pt-safe">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setSelectedUid(null)}
                aria-label="Back to inbox"
                className="w-8 h-8 -ml-1 rounded-full flex items-center justify-center text-neutral-700 dark:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-900 shrink-0"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <button
                type="button"
                onClick={() =>
                  onVisitProfile?.(
                    selectedContact.uid,
                    selectedContact.username,
                    selectedContact.avatarColor,
                    selectedContact.isVerified
                  )
                }
                className="flex items-center gap-2.5 min-w-0 text-left"
              >
                <Avatar
                  initials={selectedContact.avatarInitials}
                  color={selectedContact.avatarColor}
                  size="sm"
                  frame={resolveAvatarFrame(false, selectedContact.role)}
                />
                <div className="min-w-0">
                  <div className="flex items-center gap-1">
                    <span className="text-sm font-bold text-neutral-950 dark:text-white truncate">
                      {selectedContact.username}
                    </span>
                    {selectedContact.isVerified && <VerifiedBadge size={13} />}
                    <RoleTag role={selectedContact.role} compact />
                  </div>
                  <p className="text-[11px] text-neutral-500 truncate">{selectedContact.displayName}</p>
                </div>
              </button>
            </div>

            {onStartCall && (
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => onStartCall(selectedContact, 'audio')}
                  aria-label={`Voice call ${selectedContact.username}`}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 active:scale-95 transition-transform"
                >
                  <Phone className="w-[19px] h-[19px]" />
                </button>
                <button
                  type="button"
                  onClick={() => onStartCall(selectedContact, 'video')}
                  aria-label={`Video call ${selectedContact.username}`}
                  className="w-9 h-9 rounded-full flex items-center justify-center text-neutral-900 dark:text-white hover:bg-neutral-100 dark:hover:bg-neutral-900 active:scale-95 transition-transform"
                >
                  <Video className="w-[21px] h-[21px]" />
                </button>
              </div>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
            {thread.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-neutral-400 text-xs">
                <p>Start a conversation with @{selectedContact.username}</p>
              </div>
            ) : (
              thread.map((msg) => {
                const mine = msg.senderId === profile.uid;
                const isStoryReply = msg.text.startsWith('Replied to story:');
                const body = isStoryReply
                  ? msg.text.replace(/^Replied to story:\s*/, '')
                  : msg.text;
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}
                  >
                    {isStoryReply && (
                      <span className="text-[10px] font-medium text-neutral-400 mb-0.5 px-1">
                        {mine ? 'Replied to their story' : 'Replied to your story'}
                      </span>
                    )}
                    <div
                      className={`max-w-[78%] px-3.5 py-2 rounded-2xl text-sm leading-snug ${
                        mine
                          ? 'bg-[#0095F6] text-white'
                          : 'bg-neutral-100 dark:bg-neutral-800 text-neutral-950 dark:text-white'
                      }`}
                    >
                      {body}
                    </div>
                    <span className="text-[10px] text-neutral-400 mt-0.5 px-1">
                      {formatTimeAgo(msg.createdAt?.toDate?.())}
                    </span>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-neutral-200 dark:border-neutral-800 flex items-center gap-2 pb-safe"
          >
            <input
              type="text"
              maxLength={800}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Message..."
              className="flex-1 h-10 px-4 rounded-full bg-neutral-100 dark:bg-neutral-900 text-sm text-neutral-950 dark:text-white focus:outline-none"
            />
            {text.trim() ? (
              <button
                type="submit"
                disabled={sending}
                aria-label="Send message"
                className="w-10 h-10 rounded-full bg-[#0095F6] disabled:opacity-40 text-white flex items-center justify-center shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={sending}
                onClick={() => sendTextMessage('❤️')}
                aria-label="Send heart reaction"
                className="w-10 h-10 rounded-full bg-neutral-100 dark:bg-neutral-900 text-[#FF3040] flex items-center justify-center shrink-0 active:scale-90 transition-transform"
              >
                <Heart className="w-5 h-5 fill-[#FF3040]" />
              </button>
            )}
          </form>
        </section>
      ) : (
        <section className="hidden md:flex flex-1 flex-col items-center justify-center text-center p-8 text-neutral-400">
          <p className="text-sm font-semibold text-neutral-700 dark:text-neutral-300">
            Select a user to message or call
          </p>
          <p className="text-xs mt-1">
            Tap any user on the left to open chat, voice call, or video call.
          </p>
        </section>
      )}
    </div>
  );
};
