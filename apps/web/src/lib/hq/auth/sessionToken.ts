// Edge- and Node-compatible HMAC-SHA256 signing & verification for HQ session cookies.
export type HqSessionRole = 'superadmin' | 'manager' | 'cashier' | 'staff';

export interface HqSessionCookiePayload {
  uid: string;
  customId: string;
  name: string;
  role: HqSessionRole;
  loginTime: number;
  exp: number;
}

const TOKEN_PREFIX = 'v1';
const MIN_SECRET_LENGTH = 16;
export const HQ_SESSION_MAX_AGE_MS = 60 * 60 * 24 * 7 * 1000; // 7 days
const VALID_ROLES = new Set<string>(['superadmin', 'manager', 'cashier', 'staff']);

function getRawSecret(): string {
  const secret = process.env.HQ_SESSION_SECRET || '';
  if (secret.length < MIN_SECRET_LENGTH) {
    return '';
  }
  return secret;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function base64UrlToBytes(b64u: string): Uint8Array | null {
  if (!/^[A-Za-z0-9_-]+$/.test(b64u)) return null;
  const pad = b64u.length % 4 === 0 ? '' : '='.repeat(4 - (b64u.length % 4));
  const b64 = b64u.replace(/-/g, '+').replace(/_/g, '/') + pad;
  try {
    const binary = atob(b64);
    const out = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      out[i] = binary.charCodeAt(i);
    }
    return out;
  } catch {
    return null;
  }
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  const encoder = new TextEncoder();
  return globalThis.crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify']
  );
}

function timingSafeEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) {
    diff |= a[i] ^ b[i];
  }
  return diff === 0;
}

export async function signHqSessionCookie(
  payload: Omit<HqSessionCookiePayload, 'exp'> & { exp?: number }
): Promise<string> {
  const secret = getRawSecret();
  if (!secret) {
    throw new Error('HQ_SESSION_SECRET is missing or shorter than 16 characters.');
  }

  const normalizedRole = String(payload.role || '').trim().toLowerCase();
  if (!VALID_ROLES.has(normalizedRole)) {
    throw new Error('Invalid HQ session role.');
  }

  const now = Date.now();
  const fullPayload: HqSessionCookiePayload = {
    uid: String(payload.uid || '').trim(),
    customId: String(payload.customId || '').trim(),
    name: String(payload.name || ''),
    role: normalizedRole as HqSessionRole,
    loginTime: typeof payload.loginTime === 'number' ? payload.loginTime : now,
    exp: typeof payload.exp === 'number' ? payload.exp : now + HQ_SESSION_MAX_AGE_MS,
  };

  if (!fullPayload.uid) {
    throw new Error('HQ session payload requires a valid uid.');
  }

  const encoder = new TextEncoder();
  const payloadEncoded = bytesToBase64Url(encoder.encode(JSON.stringify(fullPayload)));
  const unsigned = `${TOKEN_PREFIX}.${payloadEncoded}`;

  const key = await importHmacKey(secret);
  const sigBuf = await globalThis.crypto.subtle.sign('HMAC', key, encoder.encode(unsigned));
  const sigEncoded = bytesToBase64Url(new Uint8Array(sigBuf));
  return `${unsigned}.${sigEncoded}`;
}

export async function verifyHqSessionCookie(
  rawCookie: string | undefined | null,
  nowMs: number = Date.now()
): Promise<HqSessionCookiePayload | null> {
  if (!rawCookie || typeof rawCookie !== 'string') return null;

  // Fail closed when signing secret is unavailable
  const secret = getRawSecret();
  if (!secret) return null;

  const parts = rawCookie.split('.');
  if (parts.length !== 3) return null;
  const [prefix, payloadEncoded, sigEncoded] = parts;
  if (prefix !== TOKEN_PREFIX || !payloadEncoded || !sigEncoded) return null;

  const sigBytes = base64UrlToBytes(sigEncoded);
  const payloadBytes = base64UrlToBytes(payloadEncoded);
  if (!sigBytes || !payloadBytes) return null;

  try {
    const encoder = new TextEncoder();
    const key = await importHmacKey(secret);
    const expectedBuf = await globalThis.crypto.subtle.sign(
      'HMAC',
      key,
      encoder.encode(`${prefix}.${payloadEncoded}`)
    );
    if (!timingSafeEqual(sigBytes, new Uint8Array(expectedBuf))) {
      return null;
    }

    const parsed = JSON.parse(new TextDecoder().decode(payloadBytes)) as Partial<HqSessionCookiePayload>;
    if (!parsed || typeof parsed !== 'object') return null;
    if (typeof parsed.uid !== 'string' || !parsed.uid.trim()) return null;
    if (typeof parsed.role !== 'string' || !VALID_ROLES.has(parsed.role)) return null;
    if (typeof parsed.loginTime !== 'number' || !Number.isFinite(parsed.loginTime)) return null;
    if (typeof parsed.exp !== 'number' || !Number.isFinite(parsed.exp)) return null;
    if (nowMs > parsed.exp) return null;

    return {
      uid: parsed.uid,
      customId: typeof parsed.customId === 'string' ? parsed.customId : '',
      name: typeof parsed.name === 'string' ? parsed.name : '',
      role: parsed.role as HqSessionRole,
      loginTime: parsed.loginTime,
      exp: parsed.exp,
    };
  } catch {
    return null;
  }
}
