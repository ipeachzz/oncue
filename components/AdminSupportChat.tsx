'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase =
  supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export type SupportMessage = {
  id: string;
  thread_id: string;
  sender_role: 'user' | 'admin';
  sender_name: string;
  sender_email?: string | null;
  message: string;
  is_read_by_admin: boolean;
  created_at: string;
};

type UserWidgetProps = {
  mode: 'user';
  currentUserId?: string | null;
  currentUsername?: string | null;
  currentEmail?: string | null;
  lang?: 'th' | 'en';
  externalOpen?: boolean;
  onExternalClose?: () => void;
  hideFloatingButton?: boolean;
};

type AdminConsoleProps = {
  mode: 'admin';
  lang?: 'th' | 'en';
};

type Props = UserWidgetProps | AdminConsoleProps;

function getOrCreateGuestThreadId() {
  if (typeof window === 'undefined') return 'guest-ssr';
  const key = 'feeltan_support_thread_id';
  let id = window.localStorage.getItem(key);
  if (!id) {
    id = `guest-${Math.random().toString(36).slice(2, 10)}`;
    window.localStorage.setItem(key, id);
  }
  return id;
}

export default function AdminSupportChat(props: Props) {
  const lang = props.lang || 'th';
  const isAdmin = props.mode === 'admin';

  const userThreadId = useMemo(() => {
    if (props.mode !== 'user') return '';
    return props.currentUserId ? `user-${props.currentUserId}` : getOrCreateGuestThreadId();
  }, [props]);

  const [open, setOpen] = useState(isAdmin);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [activeThreadId, setActiveThreadId] = useState<string>(userThreadId);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const isOpen = isAdmin
    ? true
    : props.hideFloatingButton
      ? Boolean(props.externalOpen)
      : open || Boolean(props.externalOpen);

  const handleClose = () => {
    setOpen(false);
    if (!isAdmin && props.onExternalClose) {
      props.onExternalClose();
    }
  };

  useEffect(() => {
    if (!supabase) return;
    if (!isAdmin) {
      setActiveThreadId(userThreadId);
    }

    let cancelled = false;

    async function loadInitial() {
      let query = supabase!
        .from('support_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(300);

      if (!isAdmin) {
        query = query.eq('thread_id', userThreadId);
      }

      const { data, error } = await query;
      if (cancelled) return;
      if (error) {
        setErrorMsg(error.message);
        return;
      }
      const rows = (data || []) as SupportMessage[];
      setMessages(rows);
      if (isAdmin && rows.length > 0) {
        setActiveThreadId((prev) => prev || rows[rows.length - 1].thread_id);
      }
    }

    loadInitial();

    const channel = supabase
      .channel(isAdmin ? 'support-admin-all' : `support-user-${userThreadId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'support_messages' },
        (payload) => {
          const row = payload.new as SupportMessage;
          if (!isAdmin && row.thread_id !== userThreadId) return;
          setMessages((prev) => {
            if (prev.some((m) => m.id === row.id)) return prev;
            return [...prev, row];
          });
          if (isAdmin) {
            setActiveThreadId((prev) => prev || row.thread_id);
          }
        }
      )
      .subscribe();

    return () => {
      cancelled = true;
      supabase?.removeChannel(channel);
    };
  }, [isAdmin, userThreadId]);

  const threads = useMemo(() => {
    const map = new Map<
      string,
      {
        thread_id: string;
        sender_name: string;
        sender_email?: string | null;
        last_message: string;
        last_at: string;
        unread: number;
      }
    >();

    for (const m of messages) {
      const prev = map.get(m.thread_id);
      const unreadInc = m.sender_role === 'user' && !m.is_read_by_admin ? 1 : 0;
      if (!prev) {
        map.set(m.thread_id, {
          thread_id: m.thread_id,
          sender_name: m.sender_name || m.thread_id,
          sender_email: m.sender_email,
          last_message: m.message,
          last_at: m.created_at,
          unread: unreadInc,
        });
      } else {
        prev.last_message = m.message;
        prev.last_at = m.created_at;
        prev.unread += unreadInc;
        if (m.sender_role === 'user') {
          prev.sender_name = m.sender_name || prev.sender_name;
          prev.sender_email = m.sender_email || prev.sender_email;
        }
      }
    }

    return Array.from(map.values()).sort(
      (a, b) => new Date(b.last_at).getTime() - new Date(a.last_at).getTime()
    );
  }, [messages]);

  const unreadAdminTotal = useMemo(
    () => threads.reduce((sum, t) => sum + t.unread, 0),
    [threads]
  );

  const visibleMessages = useMemo(
    () => messages.filter((m) => m.thread_id === activeThreadId),
    [messages, activeThreadId]
  );

  useEffect(() => {
    if (!supabase || !isAdmin || !activeThreadId) return;
    supabase
      .from('support_messages')
      .update({ is_read_by_admin: true })
      .eq('thread_id', activeThreadId)
      .eq('sender_role', 'user')
      .eq('is_read_by_admin', false)
      .then(() => {
        setMessages((prev) =>
          prev.map((m) =>
            m.thread_id === activeThreadId && m.sender_role === 'user'
              ? { ...m, is_read_by_admin: true }
              : m
          )
        );
      });
  }, [isAdmin, activeThreadId, messages.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages.length, isOpen, activeThreadId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;
    const text = draft.trim();
    const targetThread = isAdmin ? activeThreadId : userThreadId;
    if (!text || !targetThread) return;

    setSending(true);
    setErrorMsg('');

    const payload = {
      thread_id: targetThread,
      sender_role: isAdmin ? 'admin' : 'user',
      sender_name: isAdmin
        ? 'Admin (FeelTan)'
        : props.mode === 'user'
          ? props.currentUsername || 'Guest'
          : 'User',
      sender_email: isAdmin
        ? 'feeltan.support@gmail.com'
        : props.mode === 'user'
          ? props.currentEmail || null
          : null,
      message: text,
      is_read_by_admin: isAdmin,
    };

    const { data, error } = await supabase
      .from('support_messages')
      .insert(payload)
      .select('*')
      .single();

    setSending(false);

    if (error) {
      setErrorMsg(error.message);
      return;
    }

    if (data) {
      setMessages((prev) =>
        prev.some((m) => m.id === (data as SupportMessage).id)
          ? prev
          : [...prev, data as SupportMessage]
      );
    }
    setDraft('');
  }

  if (isAdmin) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 rounded-2xl border border-rose-500/25 bg-[#140a10] p-4 min-h-[520px]">
        <div className="border-b md:border-b-0 md:border-r border-white/10 pb-3 md:pb-0 md:pr-3 space-y-2 overflow-y-auto max-h-[500px]">
          <div className="flex items-center justify-between px-1">
            <h2 className="text-sm font-bold text-rose-100">
              {lang === 'th' ? 'ห้องแชทแจ้งปัญหา' : 'Support Threads'}
            </h2>
            {unreadAdminTotal > 0 && (
              <span className="rounded-full bg-rose-600 px-2 py-0.5 text-[11px] font-bold text-white">
                {unreadAdminTotal}
              </span>
            )}
          </div>

          {threads.length === 0 ? (
            <p className="text-xs text-neutral-400 px-1 py-4">
              {lang === 'th' ? 'ยังไม่มีข้อความจากผู้ใช้' : 'No support messages yet.'}
            </p>
          ) : (
            threads.map((t) => (
              <button
                key={t.thread_id}
                type="button"
                onClick={() => setActiveThreadId(t.thread_id)}
                className={`w-full text-left rounded-xl p-2.5 transition border ${
                  activeThreadId === t.thread_id
                    ? 'border-rose-400/60 bg-rose-500/15'
                    : 'border-white/5 bg-black/30 hover:bg-white/5'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-white truncate">
                    {t.sender_name}
                  </span>
                  {t.unread > 0 && (
                    <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white">
                      {t.unread}
                    </span>
                  )}
                </div>
                {t.sender_email && (
                  <p className="text-[10px] text-rose-200/70 truncate">{t.sender_email}</p>
                )}
                <p className="text-[11px] text-neutral-300 truncate mt-1">{t.last_message}</p>
              </button>
            ))
          )}
        </div>

        <div className="md:col-span-2 flex flex-col h-[480px]">
          <div className="border-b border-white/10 pb-2 mb-3 flex items-center justify-between">
            <div>
              <p className="text-sm font-bold text-white">
                {activeThreadId || (lang === 'th' ? 'เลือกห้องแชท' : 'Select a thread')}
              </p>
              <p className="text-[11px] text-emerald-300">Realtime Connected</p>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto space-y-2.5 pr-1">
            {visibleMessages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[80%] rounded-2xl px-3.5 py-2 text-xs ${
                  m.sender_role === 'admin'
                    ? 'ml-auto bg-rose-600/80 text-white'
                    : 'bg-white/10 text-rose-50'
                }`}
              >
                <div className="text-[10px] opacity-75 mb-0.5">
                  {m.sender_name} ·{' '}
                  {new Date(m.created_at).toLocaleTimeString('th-TH', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
                <div className="whitespace-pre-wrap break-words">{m.message}</div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {errorMsg && <p className="text-xs text-red-300 mt-1">{errorMsg}</p>}

          <form onSubmit={handleSend} className="mt-3 flex gap-2">
            <input
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={lang === 'th' ? 'พิมพ์ตอบกลับผู้ใช้...' : 'Reply to user...'}
              className="flex-1 rounded-xl border border-rose-500/30 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-rose-400"
            />
            <button
              type="submit"
              disabled={sending || !activeThreadId}
              className="rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
            >
              {sending ? '...' : lang === 'th' ? 'ส่ง' : 'Send'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  if (!isOpen) {
    if (props.hideFloatingButton) return null;
    return (
      <div className="fixed bottom-24 right-4 z-50">
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="flex items-center gap-2 rounded-full border border-emerald-400/50 bg-[#0b1f17]/95 px-4 py-2.5 text-xs font-semibold text-emerald-100 shadow-xl backdrop-blur hover:bg-emerald-900/80 transition"
        >
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{lang === 'th' ? 'ติดต่อแอดมิน' : 'Contact Admin'}</span>
        </button>
      </div>
    );
  }

  return (
    <div className="fixed bottom-24 right-4 z-50">
      <div className="w-80 sm:w-96 rounded-2xl border border-rose-500/35 bg-[#140a10]/95 shadow-2xl backdrop-blur overflow-hidden">
        <div className="flex items-center justify-between px-4 py-3 bg-rose-950/60 border-b border-white/10">
          <div>
            <p className="text-xs font-bold text-white">
              {lang === 'th' ? 'แชทแอดมินด่วน (เรียลไทม์)' : 'Live Admin Chat'}
            </p>
            <p className="text-[10px] text-rose-200/75">feeltan.support@gmail.com</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-xs text-neutral-300 hover:text-white px-2 py-1"
          >
            {lang === 'th' ? 'ปิด' : 'Close'}
          </button>
        </div>

        <div className="h-72 overflow-y-auto p-3 space-y-2">
          {visibleMessages.length === 0 ? (
            <p className="text-[11px] text-neutral-400 text-center mt-10">
              {lang === 'th'
                ? 'พิมพ์แจ้งปัญหาด่วนได้เลย แอดมินจะเห็นแบบเรียลไทม์'
                : 'Send an urgent message to reach admin in real time.'}
            </p>
          ) : (
            visibleMessages.map((m) => (
              <div
                key={m.id}
                className={`max-w-[82%] rounded-2xl px-3 py-2 text-xs ${
                  m.sender_role === 'user'
                    ? 'ml-auto bg-rose-600 text-white'
                    : 'bg-white/10 text-emerald-100'
                }`}
              >
                <div className="text-[10px] opacity-75 mb-0.5">
                  {m.sender_role === 'admin' ? 'Admin' : m.sender_name}
                </div>
                <div className="whitespace-pre-wrap break-words">{m.message}</div>
              </div>
            ))
          )}
          <div ref={bottomRef} />
        </div>

        {errorMsg && <p className="px-3 text-[11px] text-red-300">{errorMsg}</p>}

        <form onSubmit={handleSend} className="p-2.5 border-t border-white/10 flex gap-2">
          <input
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={lang === 'th' ? 'พิมพ์ปัญหาที่พบ...' : 'Describe your issue...'}
            className="flex-1 rounded-xl border border-rose-500/30 bg-black/40 px-3 py-2 text-xs text-white outline-none focus:border-rose-400"
          />
          <button
            type="submit"
            disabled={sending}
            className="rounded-xl bg-rose-600 px-3 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
          >
            {sending ? '...' : lang === 'th' ? 'ส่ง' : 'Send'}
          </button>
        </form>
      </div>
    </div>
  );
}
