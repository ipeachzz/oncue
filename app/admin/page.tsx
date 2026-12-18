'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? '';
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

const ADMIN_USERNAME = process.env.NEXT_PUBLIC_ADMIN_USERNAME ?? 'admin01';
const ADMIN_PASSWORD = process.env.NEXT_PUBLIC_ADMIN_PASSWORD ?? 'admin01';

type AdminTab = 'posts' | 'users';

interface ProfileRow {
  id: string;
  full_name?: string | null;
  username?: string | null;
  email?: string | null;
  category?: string | null;
  is_verified?: boolean | null;
  is_banned?: boolean | null;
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

export default function AdminPage() {
  const [authed, setAuthed] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [tab, setTab] = useState<AdminTab>('users');
  const [users, setUsers] = useState<ProfileRow[]>([]);
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined' && sessionStorage.getItem('oncue_admin_authed') === '1') {
      setAuthed(true);
    }
  }, []);

  const loadData = async () => {
    if (!supabase) {
      setMessage('ยังไม่ได้ตั้งค่า NEXT_PUBLIC_SUPABASE_URL / ANON_KEY');
      return;
    }
    setLoading(true);
    setMessage('');
    try {
      const [{ data: profileData, error: pErr }, { data: postData, error: postErr }] =
        await Promise.all([
          supabase.from('profiles').select('*').order('created_at', { ascending: false }),
          supabase.from('posts').select('*').order('created_at', { ascending: false }),
        ]);

      if (pErr) console.error('Load profiles error:', pErr);
      if (postErr) console.error('Load posts error:', postErr);

      setUsers((profileData as ProfileRow[]) ?? []);
      setPosts((postData as PostRow[]) ?? []);
      if (pErr || postErr) {
        setMessage(
          `โหลดข้อมูลบางส่วนไม่สำเร็จ: ${pErr?.message ?? ''} ${postErr?.message ?? ''}`.trim()
        );
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (authed) loadData();
  }, [authed]);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim() === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
      setAuthed(true);
      setAuthError('');
      sessionStorage.setItem('oncue_admin_authed', '1');
    } else {
      setAuthError('ชื่อผู้ใช้หรือรหัสผ่านแอดมินไม่ถูกต้อง');
    }
  };

  const handleLogout = () => {
    setAuthed(false);
    sessionStorage.removeItem('oncue_admin_authed');
    setUsername('');
    setPassword('');
  };

  const toggleVerify = async (u: ProfileRow) => {
    if (!supabase) return;
    const nextVal = !Boolean(u.is_verified);
    const { error } = await supabase
      .from('profiles')
      .update({ is_verified: nextVal })
      .eq('id', u.id);
    if (error) {
      setMessage(`อัปเดต Verified ไม่สำเร็จ: ${error.message}`);
      return;
    }
    setUsers((prev) => prev.map((row) => (row.id === u.id ? { ...row, is_verified: nextVal } : row)));
  };

  const toggleBan = async (u: ProfileRow) => {
    if (!supabase) return;
    const nextVal = !Boolean(u.is_banned);
    const { error } = await supabase
      .from('profiles')
      .update({ is_banned: nextVal })
      .eq('id', u.id);
    if (error) {
      setMessage(`อัปเดตสถานะแบนไม่สำเร็จ: ${error.message}`);
      return;
    }
    setUsers((prev) => prev.map((row) => (row.id === u.id ? { ...row, is_banned: nextVal } : row)));
  };

  const deletePost = async (id: string) => {
    if (!supabase) return;
    if (!confirm('ยืนยันลบโพสต์นี้?')) return;
    const { error } = await supabase.from('posts').delete().eq('id', id);
    if (error) {
      setMessage(`ลบโพสต์ไม่สำเร็จ: ${error.message}`);
      return;
    }
    setPosts((prev) => prev.filter((p) => p.id !== id));
  };

  if (!authed) {
    return (
      <main className="min-h-screen bg-zinc-950 text-zinc-100 flex items-center justify-center p-4">
        <div className="w-full max-w-sm rounded-2xl border border-zinc-800 bg-zinc-900 p-6 shadow-xl">
          <h1 className="text-xl font-bold text-white mb-1">OnCue Admin</h1>
          <p className="text-sm text-zinc-400 mb-6">เข้าสู่ระบบสำหรับผู้ดูแลระบบ</p>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Username</label>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                placeholder="admin01"
                required
              />
            </div>
            <div>
              <label className="block text-xs text-zinc-400 mb-1">Password</label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                placeholder="••••••••"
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
              กลับหน้าหลัก OnCue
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
            <h1 className="text-xl font-extrabold text-white">OnCue Admin Console</h1>
            <p className="text-xs text-zinc-400">จัดการสมาชิกและโพสต์ทั้งหมดในระบบ</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={loadData}
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs hover:bg-zinc-800"
            >
              {loading ? 'กำลังโหลด...' : 'รีเฟรชข้อมูล'}
            </button>
            <Link
              href="/"
              className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs hover:bg-zinc-800"
            >
              กลับหน้าเว็บ
            </Link>
            <button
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

        <div className="flex gap-2">
          <button
            onClick={() => setTab('users')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'users' ? 'bg-rose-600 text-white' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            รายชื่อ User ({users.length})
          </button>
          <button
            onClick={() => setTab('posts')}
            className={`rounded-lg px-4 py-2 text-sm font-medium ${
              tab === 'posts' ? 'bg-rose-600 text-white' : 'bg-zinc-900 text-zinc-300 hover:bg-zinc-800'
            }`}
          >
            โพสต์ทั้งหมด ({posts.length})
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
                          onClick={() => toggleVerify(u)}
                          className="rounded border border-zinc-700 px-2.5 py-1 text-xs hover:bg-zinc-800"
                        >
                          {u.is_verified ? 'ยกเลิก Verify' : 'Verify'}
                        </button>
                        <button
                          onClick={() => toggleBan(u)}
                          className="rounded border border-rose-800 px-2.5 py-1 text-xs text-rose-300 hover:bg-rose-950"
                        >
                          {u.is_banned ? 'ปลดแบน' : 'แบน'}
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
              <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-8 text-center text-xs text-zinc-500">
                ยังไม่มีโพสต์ในตาราง posts
              </div>
            ) : (
              posts.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-zinc-800 bg-zinc-900 p-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold text-white">
                        {p.title || '(ไม่มีหัวข้อ)'}
                      </span>
                      {p.category && (
                        <span className="rounded bg-zinc-800 px-2 py-0.5 text-[11px] text-zinc-300">
                          {p.category}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-zinc-400">
                      โดย {p.author_name || '-'} · {p.post_type || '-'} · งบ {p.budget || '-'}
                    </p>
                    {p.description && <p className="text-xs text-zinc-300">{p.description}</p>}
                  </div>
                  <button
                    onClick={() => deletePost(p.id)}
                    className="rounded border border-rose-800 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-950"
                  >
                    ลบโพสต์
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </main>
  );
}
