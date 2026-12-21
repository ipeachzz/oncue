'use client';

import { useEffect, useRef, useState } from 'react';

export interface ChatMessage {
  id: string;
  bookingId: string;
  senderId: string;
  senderName: string;
  text: string;
  createdAt: string;
}

interface ChatModalProps {
  open: boolean;
  onClose: () => void;
  bookingId: string;
  postTitle: string;
  currentUserId: string;
  currentUserName: string;
  partnerName: string;
  lang: 'th' | 'en';
}

const STORAGE_PREFIX = 'feeltan_chat_';
const CHANNEL_NAME = 'feeltan-chat-sync';

function loadMessages(bookingId: string): ChatMessage[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${bookingId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveMessages(bookingId: string, messages: ChatMessage[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(`${STORAGE_PREFIX}${bookingId}`, JSON.stringify(messages));
  } catch {
    // ignore storage quota errors
  }
}

export default function ChatModal({
  open,
  onClose,
  bookingId,
  postTitle,
  currentUserId,
  currentUserName,
  partnerName,
  lang,
}: ChatModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open || !bookingId) return;
    setMessages(loadMessages(bookingId));

    const handleStorage = (e: StorageEvent) => {
      if (e.key === `${STORAGE_PREFIX}${bookingId}`) {
        setMessages(loadMessages(bookingId));
      }
    };
    window.addEventListener('storage', handleStorage);

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = (event) => {
        if (event.data?.bookingId === bookingId) {
          setMessages(loadMessages(bookingId));
        }
      };
    }

    return () => {
      window.removeEventListener('storage', handleStorage);
      channel?.close();
    };
  }, [open, bookingId]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  if (!open) return null;

  const handleSend = () => {
    const text = draft.trim();
    if (!text) return;

    const newMsg: ChatMessage = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      bookingId,
      senderId: String(currentUserId),
      senderName: currentUserName,
      text,
      createdAt: new Date().toISOString(),
    };

    const next = [...loadMessages(bookingId), newMsg];
    saveMessages(bookingId, next);
    setMessages(next);
    setDraft('');

    if (typeof BroadcastChannel !== 'undefined') {
      const channel = new BroadcastChannel(CHANNEL_NAME);
      channel.postMessage({ bookingId });
      channel.close();
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex h-[560px] max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-rose-500/40 bg-neutral-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-rose-500/20 px-4 py-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-white">
              {lang === 'th' ? `แชทกับ ${partnerName}` : `Chat with ${partnerName}`}
            </h3>
            <p className="truncate text-[11px] text-neutral-400">{postTitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-neutral-700 px-2.5 py-1 text-xs text-neutral-300 hover:bg-neutral-800"
          >
            {lang === 'th' ? 'ปิด' : 'Close'}
          </button>
        </div>

        <div className="flex-1 space-y-2.5 overflow-y-auto px-4 py-3">
          {messages.length === 0 ? (
            <p className="py-12 text-center text-xs text-neutral-500">
              {lang === 'th'
                ? 'เริ่มพิมพ์ข้อความเพื่อพูดคุยรายละเอียดงานได้เลย'
                : 'Send a message to coordinate job details.'}
            </p>
          ) : (
            messages.map((msg) => {
              const isMe = String(msg.senderId) === String(currentUserId);
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <span className="mb-0.5 text-[10px] text-neutral-500">
                    {isMe ? (lang === 'th' ? 'คุณ' : 'You') : msg.senderName}
                  </span>
                  <div
                    className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs leading-relaxed ${
                      isMe
                        ? 'bg-rose-600 text-white'
                        : 'border border-neutral-800 bg-neutral-900 text-neutral-100'
                    }`}
                  >
                    {msg.text}
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        <div className="flex items-center gap-2 border-t border-rose-500/20 p-3">
          <input
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                handleSend();
              }
            }}
            placeholder={lang === 'th' ? 'พิมพ์ข้อความ...' : 'Type a message...'}
            className="flex-1 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-rose-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={handleSend}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500"
          >
            {lang === 'th' ? 'ส่ง' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}
