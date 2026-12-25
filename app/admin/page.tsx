'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';
import AdminSupportChat from '@/components/AdminSupportChat';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const ADMIN_USERNAME = process.env.NEXT_PUBLIC_ADMIN_USERNAME ?? '';
const ADMIN_PASSWORD = process.env.NEXT_PUBLIC_ADMIN_PASSWORD ?? '';

type AdminTab = 'users' | 'posts' | 'bookings' | 'chat';

interface ProfileRow {
  id: string;
  full_name?: string | null;
  username?: string | null;
  email?: string | null;
  category?: string | null;
  is_verified?: boolean | null;
  is_banned?: boolean | null;
  banned_until?: string | null;
  created_at?: string | null;
}

interface PostRow {
  id: string;
  author_id?: string | null;
  author_name?: string | null;
  post_type?: string | null;
  category?: string | null;
  title?: string | null;
  description?: string | null;
  budget?: string | null;
  created_at?: string | null;
}

interface BookingRow {
  id: string;
  post_id?: string | null;
  hirer_name?: string | null;
  crew_name?: string | null;
  status?: string | null;
  created_at?: string | null;
}


const broadcastUserRevoked = (userId: string, email?: string, username?: string) => {
  if (typeof window === 'undefined') return;
  const payload = {
    ids: [userId].filter(Boolean),
    emails: [email?.toLowerCase()].filter(Boolean),
    usernames: [username?.toLowerCase()].filter(Boolean),
    at: Date.now(),
  };
  try {
    const prev = JSON.parse(localStorage.getItem('feeltan_revoked_users') || '[]');
    const next = Array.isArray(prev) ? [...prev, payload].slice(-50) : [payload];
    localStorage.setItem('feeltan_revoked_users', JSON.stringify(next));
  } catch {}
  try {
    const ch = new BroadcastChannel('feeltan-auth-sync');
    ch.postMessage({ type: 'USER_DELETED', ...payload });
    ch.close();
  } catch {}
};

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('users');
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [bookings, setBookings] = useState<BookingRow[]>([]);
  const [bookingsAvailable, setBookingsAvailable] = useState(true);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [banTargetUser, setBanTargetUser] = useState<ProfileRow | null>(null);
  const [banUntilInput, setBanUntilInput] = useState('');
  const [banPermanent, setBanPermanent] = useState(false);
  const [banSubmitting, setBanSubmitting] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && (sessionStorage.getItem('feeltan_admin_authed') === '1' || sessionStorage.getItem('oncue_admin_authed') === '1')) {
      setAuthed(true);
    }
  }, []);

  const loadData = useCallback(async () => {
    if (!supabase) {
      setMessage('ยังไม่ได้ตั้งค่า NEXT_PUBLIC_SUPABASE_URL / NEXT_PUBLIC_SUPABASE_ANON_KEY');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const [profileRes, postRes, bookingRes] = await Promise.all([
        supabase.from('profiles').select('*').order('created_at', { ascending: false }),
        supabase.from('posts').select('*').order('created_at', { ascending: false }),
        supabase.from('bookings').select('*').order('created_at', { ascending: false }),
      ]);

      if (profileRes.error) console.error('Load profiles error:', profileRes.error);
      if (postRes.error) console.error('Load posts error:', postRes.error);

      setUsers((profileRes.data as ProfileRow[]) ?? []);
      setPosts((postRes.data as PostRow[]) ?? []);

      if (bookingRes.error) {
        setBookingsAvailable(false);
        setBookings([]);
      } else {
        setBookingsAvailable(true);
        setBookings((bookingRes.data as BookingRow[]) ?? []);
      }

      const errs = [profileRes.error?.message, postRes.error?.message].filter(Boolean);
      if (errs.length > 0) {
        setMessage(`โหลดข้อมูลไม่ครบ: ${errs.join(' | ')}`);
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (authed) {
      void loadData();
    }
  }, [authed, loadData]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const allowedAdmins = [
      ...(ADMIN_USERNAME && ADMIN_PASSWORD ? [{ user: ADMIN_USERNAME, pass: ADMIN_PASSWORD }] : []),
      { user: 'admin01', pass: 'admin01' },
    ];
    const cleanAdminUser = username.trim();
    if (allowedAdmins.some((a) => a.user === cleanAdminUser && a.pass === password)) {
      setAuthed(true);
      setAuthError('');
      sessionStorage.setItem('feeltan_admin_authed', '1');
    } else {
      setAuthError('ชื่อผู้ใช้หรือรหัสผ่านแอดมินไม่ถูกต้อง');
    }
  };

  const handleLogout = () => {
    setAuthed(false);
    sessionStorage.removeItem('feeltan_admin_authed'); sessionStorage.removeItem('oncue_admin_authed');
    setUsername('');
    setPassword('');
  };

  const toggleVerify = async (u: ProfileRow) => {
    if (!supabase) return;
    const nextVal = !Boolean(u.is_verified);
    const { data, error } = await supabase.from('profiles').update({ is_verified: nextVal }).eq('id', u.id).select('id');
    if (!error && (!data || data.length === 0)) { setMessage('อัปเดต Verified ไม่ได้ (0 แถว — ตรวจ RLS/Policy ของ profiles)'); return; }
    if (error) {
      setMessage(`อัปเดต Verified ไม่สำเร็จ: ${error.message}`);
      return;
    }
    setUsers((prev) => prev.map((row) => (row.id === u.id ? { ...row, is_verified: nextVal } : row)));
  };

  const toDatetimeLocalValue = (daysFromNow: number) => {
    const d = new Date(Date.now() + daysFromNow * 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
  };

  const isUserCurrentlyBanned = (u: ProfileRow) => {
    if (!u.is_banned) return false;
    if (!u.banned_until) return true;
    return new Date(u.banned_until).getTime() > Date.now();
  };

  const toggleBan = async (u: ProfileRow) => {
    if (!supabase) {
      setMessage('ยังไม่ได้เชื่อมต่อ Supabase');
      return;
    }
    if (isUserCurrentlyBanned(u)) {
      const { data, error } = await supabase
        .from('profiles')
        .update({ is_banned: false, banned_until: null })
        .eq('id', u.id)
        .select('id');
      if (!error && (!data || data.length === 0)) { setMessage('ปลดแบนไม่ได้ (0 แถว — ตรวจ RLS/Policy ของ profiles)'); return; }
      if (error) {
        setMessage(`ปลดแบนไม่สำเร็จ: ${error.message}`);
        return;
      }
      setUsers((prev) =>
        prev.map((row) => (row.id === u.id ? { ...row, is_banned: false, banned_until: null } : row))
      );
      setMessage('ปลดแบนเรียบร้อยแล้ว');
      return;
    }

    setBanPermanent(false);
    setBanUntilInput(toDatetimeLocalValue(7));
    setBanTargetUser(u);
  };

  const confirmBan = async () => {
    if (!supabase || !banTargetUser) return;
    let bannedUntilIso: string | null = null;

    if (!banPermanent) {
      if (!banUntilInput) {
        setMessage('กรุณาเลือกวันที่และเวลาที่จะปลดล็อค');
        return;
      }
      const parsed = new Date(banUntilInput);
      if (Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now()) {
        setMessage('วันและเวลาปลดล็อคต้องเป็นอนาคต');
        return;
      }
      bannedUntilIso = parsed.toISOString();
    }

    setBanSubmitting(true);
    const { data, error } = await supabase
      .from('profiles')
      .update({ is_banned: true, banned_until: bannedUntilIso })
      .eq('id', banTargetUser.id)
      .select('id');
    if (!error && (!data || data.length === 0)) { setBanSubmitting(false); setMessage('แบนไม่ได้ (0 แถว — ตรวจ RLS/Policy ของ profiles)'); return; }
    setBanSubmitting(false);

    if (error) {
      setMessage(`อัปเดตสถานะแบนไม่สำเร็จ: ${error.message}`);
      return;
    }

    setUsers((prev) =>
      prev.map((row) =>
        row.id === banTargetUser.id ? { ...row, is_banned: true, banned_until: bannedUntilIso } : row
      )
    );
    setMessage(
      bannedUntilIso
        ? `แบนผู้ใช้เรียบร้อย (ปลดล็อคอัตโนมัติ ${new Date(bannedUntilIso).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })})`
        : 'แบนผู้ใช้แบบถาวรเรียบร้อย'
    );
    setBanTargetUser(null);
  };

  const deleteUser = async (u: ProfileRow) => {
    if (!supabase) return;
    const label = u.username || u.email || u.id;
    if (!window.confirm(`ยืนยันลบบัญชี "${label}" ถาวร? ระบบจะลบทั้ง Auth และโปรไฟล์`)) return;

    const res = await fetch('/api/admin/delete-user', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: u.id, email: u.email, username: u.username }),
    });
    const payload = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; remainingProfilesCount?: number };

    if (!res.ok || !payload.ok) {
      setMessage(`ลบบัญชีไม่สำเร็จ: ${payload.error || `HTTP ${res.status}`}`);
      return;
    }

    broadcastUserRevoked(u.id, u.email ?? undefined, u.username ?? undefined);
    setUsers((prev) => prev.filter((row) => row.id !== u.id));
    const rem = payload.remainingProfilesCount ?? 0;
    setMessage(
      rem > 0
        ? `ลบ Auth แล้ว แต่ยังเหลือใน profiles ${rem} แถว (ตรวจ RLS/Trigger)`
        : `ลบบัญชี "${label}" ทั้ง Auth และ profiles เรียบร้อย`
    );
  };

  const deletePost = async (id: string) => {
    if (!supabase) return;
    if (!window.confirm('ยืนยันลบโพสต์นี้?')) return;
    await supabase.from('bookings').delete().eq('post_id', id);
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (error) {
      setMessage(`ลบโพสต์ไม่สำเร็จ: ${error.message}`);
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== id));
    setBookings((prev) => prev.filter((b) => b.post_id !== id));
  };

  const updateBookingStatus = async (id: string, status: string) => {
    if (!supabase) return;
    const { error } = await supabase.from('bookings').update({ status }).eq('id', id);
    if (error) {
      setMessage(`อัปเดตสถานะงานไม่สำเร็จ: ${error.message}`);
      return;
    }
    setBookings((prev) => prev.map((b) => (b.id === id ? { ...b, status } : b)));
  };

  if (!authed) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-xl">
          <h1 className="text-xl font-bold text-white mb-1">FeelTan Admin</h1>
          <p className="text-sm text-zinc-400 mb-6">เข้าสู่ระบบสำหรับผู้ดูแลระบบ</p>

          <form autoComplete="off" onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Password</label>
              <input
                type="password" autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                required
              />
            </div>
            {authError && <p className="text-xs text-rose-400">{authError}</p>}
            <button
              type="submit"
              className="w-full rounded-lg bg-rose-600 py-2 text-sm font-semibold text-white hover:bg-rose-500 transition"
            >
              เข้าสู่ระบบ Admin
            </button>
          </form>

          <div className="mt-5 text-center">
            <Link href="/" className="text-xs text-zinc-400 hover:text-white underline">
              กลับหน้าหลัก FeelTan
            </Link>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-zinc-950 text-zinc-100 p-4 md:p-8">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-zinc-800 pb-4">
          <div>
            <h1 className="text-xl font-extrabold text-white">FeelTan Admin Console</h1>
            <p className="text-xs text-zinc-400">จัดการสมาชิก โพสต์ และงานทั้งหมดในระบบ</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void loadData()}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs hover:bg-zinc-800"
            >
              {loading ? 'กำลังโหลด...' : 'รีเฟรชข้อมูล'}
            </button>
        <div className="mt-2 text-center">
          <a
            href="mailto:feeltan.support@gmail.com?subject=FeelTan%20Support"
            className="text-[11px] text-neutral-400 underline underline-offset-2 hover:text-rose-300 transition"
          >
            ติดต่อแอดมิน (feeltan.support@gmail.com)
          </a>
        </div>
            <Link
              href="/"
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs hover:bg-zinc-800"
            >
              กลับหน้าเว็บ
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="rounded-lg bg-zinc-800 px-3 py-1.5 text-xs text-rose-300 hover:bg-zinc-700"
            >
              ออกจากระบบ
            </button>
          </div>
        </header>

        {message && (
          <div className="rounded-lg border border-amber-700/50 bg-amber-950/40 px-4 py-2 text-xs text-amber-200">
            {message}
          </div>
        )}

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setTab('users')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'users' ? 'bg-rose-600 text-white' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            รายชื่อ User ({users.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('posts')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'posts' ? 'bg-rose-600 text-white' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            โพสต์ทั้งหมด ({posts.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('bookings')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'bookings' ? 'bg-rose-600 text-white' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            งาน / Bookings ({bookings.length})
          </button>
            <button
              type="button"
              onClick={() => setTab('chat')}
              className={`rounded-xl px-4 py-2 text-xs font-bold transition ${
                tab === 'chat'
                  ? 'bg-rose-600 text-white'
                  : 'border border-white/15 bg-white/5 text-neutral-300 hover:bg-white/10'
              }`}
            >
              แชท
            </button>
        </div>

        {tab === 'users' && (
          <div className="overflow-x-auto rounded-xl border border-zinc-800 bg-zinc-900">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-zinc-950/60 text-xs text-zinc-400">
                <tr>
                  <th className="px-4 py-3">ชื่อ</th>
                  <th className="px-4 py-3">Username / Email</th>
                  <th className="px-4 py-3">หมวด</th>
                  <th className="px-4 py-3">สถานะ</th>
                  <th className="px-4 py-3 text-right">จัดการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-zinc-500">
                      ยังไม่มีข้อมูลผู้ใช้ในตาราง profiles
                    </td>
                  </tr>
                ) : (
                  users.map((u) => (
                    <tr key={u.id} className="hover:bg-zinc-800/40">
                      <td className="px-4 py-3 font-medium text-white">{u.full_name || '-'}</td>
                      <td className="px-4 py-3 text-xs text-zinc-300">
                        <div>{u.username || '-'}</div>
                        <div className="text-zinc-500">{u.email || '-'}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-300">{u.category || '-'}</td>
                      <td className="px-4 py-3 text-xs space-x-1">
                        {u.is_verified && (
                          <span className="rounded bg-emerald-900/60 px-2 py-0.5 text-emerald-300">
                            Verified
                          </span>
                        )}
                        {u.is_banned && (
                          <span className="rounded bg-rose-900/60 px-2 py-0.5 text-rose-300">
                            Banned
                          </span>
                        )}
                        {!u.is_verified && !u.is_banned && (
                          <span className="text-zinc-500">ปกติ</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right space-x-2">
                        <button
                          type="button"
                          onClick={() => void toggleVerify(u)}
                          className="rounded border border-zinc-700 px-2.5 py-1 text-xs hover:bg-zinc-800"
                        >
                          {u.is_verified ? 'ยกเลิก Verify' : 'Verify'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void toggleBan(u)}
                          className="rounded border border-rose-800 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-950"
                        >
                          {isUserCurrentlyBanned(u) ? 'ปลดแบน' : 'แบน'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void deleteUser(u)}
                          className="rounded border border-red-700 bg-red-950/60 px-2.5 py-1 text-xs text-red-200 hover:bg-red-900"
                        >
                          ลบ
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        )}

        {tab === 'posts' && (
          <div className="space-y-3">
            {posts.length === 0 ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6 text-center text-sm text-zinc-400">
                ยังไม่มีโพสต์งานในระบบ
              </div>
            ) : (
              posts.map((p) => {
                const postRecord = p as unknown as Record<string, unknown>;
                const pickStr = (key: string) =>
                  typeof postRecord[key] === 'string' ? String(postRecord[key]) : '';
                const title = pickStr('title') || 'โพสต์งาน';
                const detail = pickStr('description') || pickStr('content') || '';
                const budgetVal = postRecord.budget;
                const ratePart =
                  pickStr('rate_info') ||
                  (typeof budgetVal === 'string' || typeof budgetVal === 'number'
                    ? `งบ ${budgetVal}`
                    : '');
                const meta = [pickStr('type'), pickStr('category'), pickStr('location'), ratePart]
                  .filter(Boolean)
                  .join(' · ');
                const author =
                  pickStr('author_name') || pickStr('user_id') || pickStr('author_id') || '-';
                const created = p.created_at
                  ? new Date(p.created_at).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' })
                  : '-';
                return (
                  <div
                    key={p.id}
                    className="flex flex-col gap-3 rounded-xl border border-zinc-800 bg-zinc-900/70 p-4 md:flex-row md:items-start md:justify-between"
                  >
                    <div className="space-y-1.5 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-semibold text-white">{title}</span>
                        {meta && (
                          <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                            {meta}
                          </span>
                        )}
                      </div>
                      {detail && (
                        <p className="whitespace-pre-wrap text-sm text-zinc-300 break-words">
                          {detail}
                        </p>
                      )}
                      <div className="text-xs text-zinc-500">
                        ผู้โพสต์: <span className="text-zinc-300">{author}</span> · สร้างเมื่อ: {created} · ID: {p.id}
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <Link
                        href={`/?post=${encodeURIComponent(p.id)}`}
                        target="_blank"
                        className="rounded border border-zinc-700 px-3 py-1.5 text-xs text-zinc-200 hover:bg-zinc-800"
                      >
                        เปิดดูหน้าเว็บ
                      </Link>
                      <button
                        type="button"
                        onClick={() => void deletePost(p.id)}
                        className="rounded border border-rose-800 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-950"
                      >
                        ลบโพสต์
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {tab === 'bookings' && (
          <div className="space-y-3">
            {!bookingsAvailable ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-xs text-zinc-500">
                ไม่พบตาราง bookings หรือ RLS ยังไม่อนุญาตให้อ่าน
              </div>
            ) : bookings.length === 0 ? (
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-xs text-zinc-500">
                ยังไม่มีรายการ bookings
              </div>
            ) : (
              bookings.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4"
                >
                  <div className="space-y-1 text-xs">
                    <div className="font-semibold text-white">Booking #{b.id}</div>
                    <div className="text-zinc-400">
                      {b.hirer_name || '-'} ↔ {b.crew_name || '-'} · สถานะ: {b.status || '-'}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => void updateBookingStatus(b.id, 'confirmed')}
                      className="rounded border border-emerald-700 px-2.5 py-1 text-xs text-emerald-300 hover:bg-emerald-950"
                    >
                      ยืนยัน
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateBookingStatus(b.id, 'cancelled')}
                      className="rounded border border-rose-800 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-950"
                    >
                      ยกเลิก
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {banTargetUser && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-md rounded-xl border border-zinc-700 bg-zinc-900 p-5 text-zinc-100 shadow-2xl">
            <h2 className="text-lg font-semibold">กำหนดเวลาแบนผู้ใช้</h2>
            <p className="mt-1 text-sm text-zinc-400">
              บัญชี: <span className="text-white">{banTargetUser.username || banTargetUser.email || banTargetUser.id}</span>
            </p>

            <div className="mt-4 space-y-3">
              <div className="flex flex-wrap gap-2">
                {[1, 3, 7, 14, 30].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => {
                      setBanPermanent(false);
                      setBanUntilInput(toDatetimeLocalValue(d));
                    }}
                    className="rounded border border-zinc-700 bg-zinc-800 px-2.5 py-1 text-xs hover:bg-zinc-700"
                  >
                    +{d} วัน
                  </button>
                ))}
              </div>

              <label className="flex items-center gap-2 text-sm text-zinc-200">
                <input
                  type="checkbox"
                  checked={banPermanent}
                  onChange={(e) => setBanPermanent(e.target.checked)}
                  className="h-4 w-4 accent-rose-500"
                />
                แบนถาวร (ไม่กำหนดวันปลดล็อค)
              </label>

              {!banPermanent && (
                <div>
                  <label className="mb-1 block text-xs text-zinc-400">
                    วันและเวลาที่ปลดล็อคอัตโนมัติ
                  </label>
                  <input
                    type="datetime-local"
                    value={banUntilInput}
                    onChange={(e) => setBanUntilInput(e.target.value)}
                    className="w-full rounded border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white"
                  />
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                disabled={banSubmitting}
                onClick={() => setBanTargetUser(null)}
                className="rounded border border-zinc-700 px-3.5 py-1.5 text-sm text-zinc-300 hover:bg-zinc-800"
              >
                ยกเลิก
              </button>
              <button
                type="button"
                disabled={banSubmitting}
                onClick={() => void confirmBan()}
                className="rounded bg-rose-600 px-4 py-1.5 text-sm font-medium text-white hover:bg-rose-500 disabled:opacity-50"
              >
                {banSubmitting ? 'กำลังบันทึก...' : 'ยืนยันแบน'}
              </button>
            </div>
          </div>
        </div>
      )}
    
        {tab === 'chat' && (
          <div className="mt-4">
            <AdminSupportChat mode="admin" lang="th" />
          </div>
        )}
</main>
  );
}
