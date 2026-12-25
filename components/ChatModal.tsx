'use client';


import { useCallback, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

function notifyUnreadSync() {
  try {
    if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
      const bc = new BroadcastChannel('feeltan-unread');
      bc.postMessage({ type: 'unread-sync' });
      bc.close();
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('feeltan:unread-sync'));
    }
    if (supabase) {
      const ch = supabase.channel('feeltan-unread-sync');
      void ch.send({ type: 'broadcast', event: 'sync', payload: {} }).finally(() => {
        void supabase?.removeChannel(ch);
      });
    }
  } catch {}
}

export interface ChatMessage {
  id: string;
  booking_id: string;
  sender_id: string;
  sender_name: string;
  text: string;
  is_read: boolean;
  created_at: string;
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
  onMessagesRead?: (bookingId: string) => void;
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
  onMessagesRead,
}: ChatModalProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [realtimeReady, setRealtimeReady] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const markAsRead = useCallback(async () => {
    if (!supabase || !bookingId || !currentUserId) return;
    await supabase
      .from('chat_messages')
      .update({ is_read: true })
      .eq('booking_id', String(bookingId))
      .neq('sender_id', String(currentUserId))
      .eq('is_read', false);
      notifyUnreadSync();
    onMessagesRead?.(String(bookingId));
  }, [bookingId, currentUserId, onMessagesRead]);

  useEffect(() => {
    if (!open || !bookingId || !supabase) return;

    let cancelled = false;
    setRealtimeReady(false);

    const loadInitial = async () => {
      if (!supabase) return;
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .eq('booking_id', String(bookingId))
        .order('created_at', { ascending: true });

      if (!cancelled && !error && data) {
        setMessages(data as ChatMessage[]);
        void markAsRead();
      }
    };

    void loadInitial();

    const channel = supabase
      .channel(`chat-room-${bookingId}`, {
        config: { broadcast: { ack: false } },
      })
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'chat_messages',
          filter: `booking_id=eq.${bookingId}`,
        },
        (payload) => {
          const newMsg = payload.new as ChatMessage;
          setMessages((prev) => {
            if (prev.some((m) => m.id === newMsg.id)) return prev;
            return [...prev, newMsg];
          });
          if (String(newMsg.sender_id) !== String(currentUserId)) {
            void markAsRead();
          }
        }
      )
      .subscribe((status) => {
        if (!cancelled) {
          setRealtimeReady(status === 'SUBSCRIBED');
        }
      });

    return () => {
      cancelled = true;
      setRealtimeReady(false);
      void supabase?.removeChannel(channel);
    };
  }, [open, bookingId, currentUserId, markAsRead]);

  useEffect(() => {
    if (!open) return;
    bottomRef.current?.scrollIntoView({ behavior: 'auto' });
  }, [messages, open]);

  if (!open) return null;

  const handleSend = async () => {
    const text = draft.trim();
    if (!text || sending || !supabase) return;

    setSending(true);
    setDraft('');

    const { data, error } = await supabase
      .from('chat_messages')
      .insert({
        booking_id: String(bookingId),
        sender_id: String(currentUserId),
        sender_name: currentUserName || 'User',
        text,
        is_read: false,
      })
      .select()
      .single();
      notifyUnreadSync();

    setSending(false);

    if (error) {
      console.error('Send message failed:', error);
      setDraft(text);
      return;
    }

    if (data) {
      const inserted = data as ChatMessage;
      setMessages((prev) => (prev.some((m) => m.id === inserted.id) ? prev : [...prev, inserted]));
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex h-[560px] max-h-[85vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-rose-500/40 bg-neutral-950 shadow-2xl">
        <div className="flex items-center justify-between border-b border-rose-500/20 px-4 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="truncate text-sm font-bold text-white">
                {lang === 'th' ? `แชทกับ ${partnerName}` : `Chat with ${partnerName}`}
              </h3>
              <span
                className={`inline-block h-2 w-2 rounded-full ${
                  realtimeReady ? 'bg-emerald-400' : 'bg-amber-400'
                }`}
                title={realtimeReady ? 'Realtime connected' : 'Connecting...'}
              />
            </div>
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
              const isMe = String(msg.sender_id) === String(currentUserId);
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <span className="mb-0.5 text-[10px] text-neutral-500">
                    {isMe ? (lang === 'th' ? 'คุณ' : 'You') : msg.sender_name}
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
                void handleSend();
              }
            }}
            placeholder={lang === 'th' ? 'พิมพ์ข้อความ...' : 'Type a message...'}
            className="flex-1 rounded-xl border border-neutral-800 bg-neutral-900 px-3 py-2 text-xs text-white placeholder:text-neutral-500 focus:border-rose-500 focus:outline-none"
          />
          <button
            type="button"
            disabled={sending}
            onClick={() => void handleSend()}
            className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 disabled:opacity-50"
          >
            {lang === 'th' ? 'ส่ง' : 'Send'}
          </button>
        </div>
      </div>
    </div>
  );
}
