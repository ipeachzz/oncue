import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: NextRequest) {
  try {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

    if (!supabaseUrl || !serviceRoleKey) {
      return NextResponse.json(
        { error: 'Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY on server.' },
        { status: 500 }
      );
    }

    const body = (await req.json()) as { id?: string; email?: string; username?: string };
    let userId = String(body.id || '').trim();
    const email = String(body.email || '').trim().toLowerCase();

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // เผื่อกรณี id ใน profiles ไม่ตรงกับ auth.users ให้หาจาก email ก่อน
    if (!userId && email) {
      const { data: listData, error: listErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
      if (listErr) {
        return NextResponse.json({ error: listErr.message }, { status: 500 });
      }
      const matched = listData.users.find((u) => (u.email || '').toLowerCase() === email);
      if (matched) userId = matched.id;
    }

    // ลบข้อมูลในตาราง public ที่อ้างอิง (ข้ามถ้าคอลัมน์/ตารางไม่มี)
    if (userId) {
      await admin.from('notifications').delete().eq('user_id', userId);
      await admin.from('profiles').delete().eq('id', userId);

      const { error: authDelErr } = await admin.auth.admin.deleteUser(userId);
      if (authDelErr && !/not found/i.test(authDelErr.message)) {
        return NextResponse.json({ error: `Auth delete failed: ${authDelErr.message}` }, { status: 400 });
      }
    } else if (email) {
      await admin.from('profiles').delete().eq('email', email);
    } else {
      return NextResponse.json({ error: 'Missing user id or email.' }, { status: 400 });
    }

    return NextResponse.json({ ok: true, deletedId: userId || null });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
