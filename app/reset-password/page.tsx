'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';
const supabase = supabaseUrl && supabaseAnonKey ? createClient(supabaseUrl, supabaseAnonKey) : null;

export default function ResetPasswordPage() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    const { data: authListener } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'PASSWORD_RECOVERY' || event === 'SIGNED_IN') {
        setReady(true);
      }
    });

    supabase.auth.getSession().then(({ data }) => {
      if (data.session) setReady(true);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!supabase) return;

    if (password.length < 6) {
      setStatus('error');
      setMessage('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
      return;
    }
    if (password !== confirmPassword) {
      setStatus('error');
      setMessage('รหัสผ่านทั้งสองช่องไม่ตรงกัน');
      return;
    }

    setStatus('loading');
    setMessage('');

    const { error } = await supabase.auth.updateUser({ password });
    if (error) {
      setStatus('error');
      setMessage(`เปลี่ยนรหัสผ่านไม่สำเร็จ: ${error.message}`);
      return;
    }

    setStatus('success');
    setMessage('เปลี่ยนรหัสผ่านเรียบร้อยแล้ว กำลังพากลับหน้าหลัก...');
    setTimeout(() => {
      router.push('/');
    }, 1800);
  }

  return (
    <main className="min-h-screen bg-[#0a060a] text-white flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-[#140a10] p-6 shadow-2xl">
        <h1 className="text-xl font-bold text-rose-100 mb-1">ตั้งรหัสผ่านใหม่</h1>
        <p className="text-sm text-rose-200/70 mb-5">
          {ready
            ? 'กรอกรหัสผ่านใหม่ที่คุณต้องการใช้งาน'
            : 'กำลังตรวจสอบลิงก์ยืนยัน หรือลิงก์อาจหมดอายุแล้ว'}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs text-rose-200/80 mb-1">รหัสผ่านใหม่ *</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="อย่างน้อย 6 ตัวอักษร"
              className="w-full rounded-xl border border-rose-500/30 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-rose-400"
              required
            />
          </div>

          <div>
            <label className="block text-xs text-rose-200/80 mb-1">ยืนยันรหัสผ่านใหม่ *</label>
            <input
              type="password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="กรอกรหัสผ่านใหม่อีกครั้ง"
              className="w-full rounded-xl border border-rose-500/30 bg-black/40 px-3 py-2.5 text-sm text-white outline-none focus:border-rose-400"
              required
            />
          </div>

          {message && (
            <div
              className={`rounded-xl px-3 py-2 text-xs ${
                status === 'error'
                  ? 'border border-red-500/40 bg-red-500/10 text-red-200'
                  : 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              }`}
            >
              {message}
            </div>
          )}

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => router.push('/')}
              className="flex-1 rounded-xl border border-white/15 bg-white/5 py-2.5 text-sm text-white/80 hover:bg-white/10"
            >
              กลับหน้าหลัก
            </button>
            <button
              type="submit"
              disabled={status === 'loading' || status === 'success'}
              className="flex-1 rounded-xl bg-gradient-to-r from-rose-600 to-pink-600 py-2.5 text-sm font-medium text-white hover:opacity-90 disabled:opacity-50"
            >
              {status === 'loading' ? 'กำลังบันทึก...' : 'บันทึกรหัสผ่านใหม่'}
            </button>
          </div>
        </form>
      </div>
    </main>
  );
}
