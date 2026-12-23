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
    const rawId = String(body.id || '').trim();
    const email = String(body.email || '').trim().toLowerCase();

    const admin = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const authIdsToDelete = new Set<string>();
    if (rawId) authIdsToDelete.add(rawId);

    const { data: listData, error: listErr } = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
    if (listErr) {
      return NextResponse.json({ error: `listUsers failed: ${listErr.message}` }, { status: 500 });
    }
    if (email) {
      for (const u of listData.users) {
        if ((u.email || '').toLowerCase() === email) {
          authIdsToDelete.add(u.id);
        }
      }
    }

    const authResults: Array<{ id: string; ok: boolean; error?: string }> = [];
    for (const uid of Array.from(authIdsToDelete)) {
      await admin.from('notifications').delete().eq('user_id', uid);
      await admin.from('posts').delete().eq('user_id', uid);
      await admin.from('bookings').delete().eq('user_id', uid);
      await admin.from('profiles').delete().eq('id', uid);

      const { error: authErr } = await admin.auth.admin.deleteUser(uid);
      if (authErr && !/not found/i.test(authErr.message)) {
        authResults.push({ id: uid, ok: false, error: authErr.message });
      } else {
        authResults.push({ id: uid, ok: true });
      }
    }

    const failedAuth = authResults.filter((r) => !r.ok);
    if (failedAuth.length > 0) {
      return NextResponse.json(
        { error: `Auth delete failed: ${failedAuth.map((f) => f.error).join('; ')}`, authResults },
        { status: 400 }
      );
    }

    if (email) {
      await admin.from('profiles').delete().eq('email', email);
    }

    const { data: remainingProfiles } = email
      ? await admin.from('profiles').select('id').eq('email', email)
      : { data: [] };

    return NextResponse.json({
      ok: true,
      authResults,
      remainingProfilesCount: remainingProfiles?.length ?? 0,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
