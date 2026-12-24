import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function getAdminSupabase() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });
}

function isAdminAuthorized(req: NextRequest): boolean {
  const secret = process.env.ADMIN_API_SECRET;
  if (!secret) return true;
  const header =
    req.headers.get('x-admin-secret') ||
    req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
  return header === secret;
}

export async function POST(req: NextRequest) {
  if (!isAdminAuthorized(req)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const admin = getAdminSupabase();
  if (!admin) {
    return NextResponse.json(
      { error: 'Missing Supabase service role configuration' },
      { status: 500 }
    );
  }

  const body = await req.json().catch(() => null);
  const action = String(body?.action || '');

  try {
    if (action === 'update_user') {
      const userId = String(body?.userId || '').trim();
      if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 });

      const patch: Record<string, unknown> = {};
      if (typeof body?.is_verified === 'boolean') patch.is_verified = body.is_verified;
      if (typeof body?.is_banned === 'boolean') patch.is_banned = body.is_banned;
      if (typeof body?.full_name === 'string') patch.full_name = body.full_name.trim();
      if (typeof body?.category === 'string') patch.category = body.category.trim();

      const { data, error } = await admin
        .from('profiles')
        .update(patch)
        .eq('id', userId)
        .select('*')
        .maybeSingle();

      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, profile: data });
    }

    if (action === 'delete_user') {
      const userId = String(body?.userId || '').trim();
      if (!userId) return NextResponse.json({ error: 'userId is required' }, { status: 400 });

      for (const [table, col] of [
        ['notifications', 'user_id'],
        ['bookings', 'user_id'],
        ['posts', 'author_id'],
      ] as const) {
        await admin.from(table).delete().eq(col, userId);
      }

      const { error: profErr } = await admin.from('profiles').delete().eq('id', userId);
      if (profErr) return NextResponse.json({ error: profErr.message }, { status: 400 });

      const { error: authErr } = await admin.auth.admin.deleteUser(userId);
      if (authErr && !/not found/i.test(authErr.message)) {
        return NextResponse.json({ error: authErr.message }, { status: 400 });
      }

      return NextResponse.json({ ok: true, deletedUserId: userId });
    }

    if (action === 'delete_post') {
      const postId = String(body?.postId || '').trim();
      if (!postId) return NextResponse.json({ error: 'postId is required' }, { status: 400 });
      await admin.from('bookings').delete().eq('post_id', postId);
      const { error } = await admin.from('posts').delete().eq('id', postId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, deletedPostId: postId });
    }

    if (action === 'delete_booking') {
      const bookingId = String(body?.bookingId || '').trim();
      if (!bookingId) return NextResponse.json({ error: 'bookingId is required' }, { status: 400 });
      const { error } = await admin.from('bookings').delete().eq('id', bookingId);
      if (error) return NextResponse.json({ error: error.message }, { status: 400 });
      return NextResponse.json({ ok: true, deletedBookingId: bookingId });
    }

    return NextResponse.json({ error: 'Unsupported action' }, { status: 400 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
