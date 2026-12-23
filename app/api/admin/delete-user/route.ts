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
    const username = String(body.username || '').trim();

    if (!rawId && !email && !username) {
      return NextResponse.json({ error: 'Missing id, email, or username.' }, { status: 400 });
    }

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

    const profileErrors: string[] = [];
    const authResults: Array<{ id: string; ok: boolean; error?: string }> = [];

    for (const uid of Array.from(authIdsToDelete)) {
      const { error: authErr } = await admin.auth.admin.deleteUser(uid);
      if (authErr && !/not found/i.test(authErr.message)) {
        authResults.push({ id: uid, ok: false, error: authErr.message });
        continue;
      }
      authResults.push({ id: uid, ok: true });

      const { error: notifErr } = await admin.from('notifications').delete().eq('user_id', uid);
      if (notifErr && !/does not exist/i.test(notifErr.message)) {
        profileErrors.push(`notifications delete (${uid}): ${notifErr.message}`);
      }

      const { error: idDelErr } = await admin.from('profiles').delete().eq('id', uid);
      if (idDelErr) profileErrors.push(`profiles id delete (${uid}): ${idDelErr.message}`);
    }

    const failedAuth = authResults.filter((r) => !r.ok);
    if (failedAuth.length > 0) {
      return NextResponse.json(
        {
          error: `Auth delete failed: ${failedAuth.map((f) => f.error).join('; ')}`,
          authResults,
          profileErrors,
        },
        { status: 400 }
      );
    }

    if (email) {
      const { error: emailDelErr } = await admin.from('profiles').delete().ilike('email', email);
      if (emailDelErr) profileErrors.push(`email delete: ${emailDelErr.message}`);
    }
    if (username) {
      const { error: unameDelErr } = await admin.from('profiles').delete().ilike('username', username);
      if (unameDelErr) profileErrors.push(`username delete: ${unameDelErr.message}`);
    }

    const filters: string[] = [];
    if (rawId) filters.push(`id.eq.${rawId}`);
    if (email) filters.push(`email.ilike.${email}`);
    if (username) filters.push(`username.ilike.${username}`);

    const { data: remainingProfiles, error: remErr } = filters.length
      ? await admin.from('profiles').select('id, email, username').or(filters.join(','))
      : { data: [], error: null };
    if (remErr) profileErrors.push(`verify remaining: ${remErr.message}`);

    const remainingCount = remainingProfiles?.length ?? 0;
    const ok = profileErrors.length === 0 && remainingCount === 0;

    return NextResponse.json({
      ok,
      error: ok ? undefined : profileErrors[0] || `Remaining profiles: ${remainingCount}`,
      authResults,
      remainingProfilesCount: remainingCount,
      remainingProfiles: remainingProfiles ?? [],
      profileErrors,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
