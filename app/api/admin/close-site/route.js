import { NextResponse } from 'next/server';
import { getAuthenticatedAdmin } from '@/lib/adminAuth';
import { supabaseAdmin } from '@/lib/supabaseAdmin';

export async function POST() {
  const adminId = await getAuthenticatedAdmin();
  if (!adminId) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await supabaseAdmin
    .from('room_settings')
    .update({ is_site_open: false, updated_at: new Date().toISOString() })
    .eq('id', 1);

  return NextResponse.json({ closed: true });
}
