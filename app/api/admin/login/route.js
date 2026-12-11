import { NextResponse } from 'next/server';
import {
  verifyAdminCredentials,
  createSessionToken,
  ADMIN_COOKIE_NAME,
} from '@/lib/adminAuth';

export async function POST(req) {
  try {
    const { adminId, password } = await req.json();

    if (!adminId || !password || !verifyAdminCredentials(adminId, password)) {
      return NextResponse.json(
        { error: 'Invalid Admin ID or Password' },
        { status: 401 }
      );
    }

    const token = createSessionToken(adminId);
    const res = NextResponse.json({ ok: true, adminId });
    res.cookies.set(ADMIN_COOKIE_NAME, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 12,
    });
    return res;
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }
}

export async function DELETE() {
  const res = NextResponse.json({ ok: true });
  res.cookies.delete(ADMIN_COOKIE_NAME);
  return res;
}
