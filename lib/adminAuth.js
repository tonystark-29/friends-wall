import crypto from 'crypto';
import { cookies } from 'next/headers';

const COOKIE_NAME = 'admin_session_token';

function getSecret() {
  return process.env.ADMIN_SESSION_SECRET || 'fallback-dev-secret-change-me';
}

export function verifyAdminCredentials(adminId, password) {
  const raw = process.env.ADMIN_CREDENTIALS || '';
  const pairs = raw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  for (const pair of pairs) {
    const idx = pair.indexOf(':');
    if (idx === -1) continue;
    const validId = pair.slice(0, idx).trim();
    const validPass = pair.slice(idx + 1).trim();

    const idBufA = Buffer.from(adminId);
    const idBufB = Buffer.from(validId);
    const passBufA = Buffer.from(password);
    const passBufB = Buffer.from(validPass);

    if (
      idBufA.length === idBufB.length &&
      passBufA.length === passBufB.length &&
      crypto.timingSafeEqual(idBufA, idBufB) &&
      crypto.timingSafeEqual(passBufA, passBufB)
    ) {
      return true;
    }
  }
  return false;
}

export function createSessionToken(adminId) {
  const payload = Buffer.from(adminId).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

export async function getAuthenticatedAdmin() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token || !token.includes('.')) return null;

  const [payload, sig] = token.split('.');
  const expectedSig = crypto
    .createHmac('sha256', getSecret())
    .update(payload)
    .digest('base64url');

  const bufA = Buffer.from(sig);
  const bufB = Buffer.from(expectedSig);
  if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
    return null;
  }
  return Buffer.from(payload, 'base64url').toString('utf8');
}

export const ADMIN_COOKIE_NAME = COOKIE_NAME;
