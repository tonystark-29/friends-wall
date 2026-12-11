import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export async function GET() {
  const adminId = await getAuthenticatedAdmin();
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const [{ data: settings }, { data: users }, { data: posts }] =
    await Promise.all([
      supabaseAdmin.from('room_settings').select('*').eq('id', 1).single(),
      supabaseAdmin
        .from('profiles')
        .select('*')
        .order('joined_at', { ascending: false }),
      supabaseAdmin
        .from('posts')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(50),
    ]);

  return NextResponse.json({
    adminId,
    settings,
    users: users || [],
    posts: posts || [],
  });
}

export async function POST(req) {
  const adminId = await getAuthenticatedAdmin();
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const body = await req.json();

  if (body.action === 'set_duration') {
    const allowed = [10, 60, 300, 0]; // 10s, 1m, 5m, Never
    if (!allowed.includes(body.seconds)) {
      return NextResponse.json({ error: 'Invalid duration' }, { status: 400 });
    }
    await supabaseAdmin
      .from('room_settings')
      .update({
        post_duration_seconds: body.seconds,
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
  }

  if (body.action === 'toggle_site') {
    await supabaseAdmin
      .from('room_settings')
      .update({
        is_site_open: Boolean(body.is_site_open),
        updated_at: new Date().toISOString(),
      })
      .eq('id', 1);
  }

  if (body.action === 'toggle_ban') {
    await supabaseAdmin
      .from('profiles')
      .update({ is_banned: Boolean(body.is_banned) })
      .eq('id', body.userId);
  }

  if (body.action === 'delete_post') {
    await supabaseAdmin.from('posts').delete().eq('id', body.postId);
  }

  return NextResponse.json({ ok: true });
}
