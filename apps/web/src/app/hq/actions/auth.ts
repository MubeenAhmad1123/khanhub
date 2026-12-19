// apps/web/src/app/hq/actions/auth.ts
'use server';

import { cookies } from 'next/headers';
import { getAdminAuth, getAdminDb, adminAuth, adminDb } from '@/lib/firebaseAdmin';
import { isSuperadminEmail } from '@/lib/hq/auth/superadminWhitelist';
import {
  signHqSessionCookie,
  verifyHqSessionCookie,
  type HqSessionCookiePayload,
  type HqSessionRole,
} from '@/lib/hq/auth/sessionToken';
import type { HqRole } from '@/types/hq';

const COOKIE_NAME = 'hq_session';
const COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 7; // 7 days

type HqSessionCookie = HqSessionCookiePayload;

const ALLOWED_USER_COLLECTIONS: Record<string, string> = {
  hq_users: 'hq',
  rehab_users: 'rehab',
  spims_users: 'spims',
  hospital_users: 'hospital',
  sukoon_users: 'sukoon',
  welfare_users: 'welfare',
  jobcenter_users: 'job-center',
  media_users: 'social-media',
  it_users: 'it',
};

function normalizeHqRole(role: unknown): HqSessionRole {
  const r = String(role || '').trim().toLowerCase();
  if (r === 'superadmin' || r === 'manager' || r === 'cashier') return r;
  return 'staff';
}

function normalizeClaimRole(role: string): string {
  const r = role.toLowerCase();
  if (
    r === 'worker' ||
    r === 'receptionist' ||
    r.includes('internee') ||
    r.includes('contract') ||
    r.includes('staff')
  ) {
    return 'staff';
  }
  return r;
}

function computeServerDashboardPath(deptId: string, role: string, entityId?: string | null): string {
  const normalizedRole = normalizeClaimRole(role || '');
  if (deptId === 'hq') {
    if (normalizedRole === 'superadmin') return '/hq/dashboard/superadmin';
    if (normalizedRole === 'manager') return '/hq/dashboard/manager';
    if (normalizedRole === 'cashier') return '/hq/dashboard/cashier';
    return '/hq/dashboard/staff';
  }

  const base = `/departments/${deptId}/dashboard`;
  if ((deptId === 'social-media' || deptId === 'it') && ['admin', 'superadmin', 'manager'].includes(normalizedRole)) {
    return `${base}/admin`;
  }
  if (normalizedRole === 'staff') return `${base}/staff`;
  if (['admin', 'cashier', 'superadmin', 'manager'].includes(normalizedRole)) {
    return `${base}/${normalizedRole}`;
  }
  if (normalizedRole === 'family' && entityId) {
    const familyPath = deptId === 'hospital' ? 'patient' : 'family';
    return `${base}/${familyPath}/${entityId}`;
  }
  if (['student', 'seeker', 'patient', 'resident', 'child'].includes(normalizedRole) && entityId) {
    return `${base}/${normalizedRole}/${entityId}`;
  }
  return `${base}/${normalizedRole || 'staff'}`;
}

async function setSignedHqSessionCookie(payload: Omit<HqSessionCookiePayload, 'exp'>): Promise<void> {
  const signed = await signHqSessionCookie(payload);
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, signed, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: COOKIE_MAX_AGE_SECONDS,
  });
}

/**
 * Provision an HQ superadmin user in Firestore (using Admin SDK, bypasses rules)
 * then set the signed session cookie — gated strictly by verified whitelist check.
 */
export async function provisionSuperadminAndSetSession(idToken: string): Promise<{
  success: boolean;
  error?: string;
  session?: HqSessionCookie;
}> {
  try {
    if (!idToken || typeof idToken !== 'string') {
      return { success: false, error: 'Missing authentication token.' };
    }

    const decoded = await adminAuth.verifyIdToken(idToken);
    if (!decoded.email_verified || !isSuperadminEmail(decoded.email)) {
      return { success: false, error: 'Unauthorized email. Superadmin access denied.' };
    }

    const userRef = adminDb.collection('hq_users').doc(decoded.uid);
    const userSnap = await userRef.get();

    let finalData: Record<string, any>;

    if (!userSnap.exists) {
      finalData = {
        name: decoded.name || 'Super Admin',
        email: decoded.email || '',
        role: 'superadmin',
        isActive: true,
        photoUrl: decoded.picture || '',
        createdAt: new Date().toISOString(),
        customId: 'SUPER-ADMIN',
      };
      await userRef.set(finalData);
    } else {
      finalData = userSnap.data() as Record<string, any>;
      const updates: Record<string, any> = {};
      if (finalData.role !== 'superadmin') {
        updates.role = 'superadmin';
        finalData.role = 'superadmin';
      }
      // Verified whitelisted superadmins must never stay locked out by a stale isActive: false flag
      if (finalData.isActive === false) {
        updates.isActive = true;
        finalData.isActive = true;
      }
      if (decoded.email && !finalData.email) {
        updates.email = decoded.email;
        finalData.email = decoded.email;
      }
      if (Object.keys(updates).length > 0) {
        await userRef.update(updates);
      }
    }

    const now = Date.now();
    const basePayload: Omit<HqSessionCookie, 'exp'> = {
      uid: decoded.uid,
      customId: String(finalData.customId || 'SUPER-ADMIN').toUpperCase(),
      name: String(finalData.name || ''),
      role: 'superadmin',
      loginTime: now,
    };

    await adminAuth.setCustomUserClaims(decoded.uid, {
      role: 'superadmin',
      customId: basePayload.customId,
      dashboardPath: '/hq/dashboard/superadmin',
    });

    await setSignedHqSessionCookie(basePayload);

    return {
      success: true,
      session: {
        ...basePayload,
        exp: now + COOKIE_MAX_AGE_SECONDS * 1000,
      },
    };
  } catch (err: any) {
    console.error('[provisionSuperadmin]', err?.message || err);
    return { success: false, error: err?.message || 'Failed to provision superadmin.' };
  }
}

export async function setHqSessionCookieFromIdToken(idToken: string) {
  try {
    if (!idToken || typeof idToken !== 'string') {
      return { success: false, error: 'Missing authentication token.' };
    }
    const auth = getAdminAuth();
    const db = getAdminDb();
    const decoded = await auth.verifyIdToken(idToken);

    const cookieStore = await cookies();
    cookieStore.set('hq_firebase_uid', decoded.uid, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      maxAge: COOKIE_MAX_AGE_SECONDS,
      path: '/',
      sameSite: 'lax',
    });

    // Derive HQ session strictly from authoritative server records
    let hqDocSnap = await db.collection('hq_users').doc(decoded.uid).get();
    if (!hqDocSnap.exists && decoded.email && decoded.email_verified) {
      const emailSnap = await db.collection('hq_users').where('email', '==', decoded.email).limit(1).get();
      if (!emailSnap.empty) {
        hqDocSnap = emailSnap.docs[0];
      }
    }

    const isWhitelistedSuperadmin = Boolean(decoded.email_verified && isSuperadminEmail(decoded.email));

    if (hqDocSnap.exists) {
      const data = hqDocSnap.data() || {};
      const role = isWhitelistedSuperadmin ? 'superadmin' : normalizeHqRole(data.role);
      if (!isWhitelistedSuperadmin && role !== 'superadmin' && data.isActive === false) {
        return { success: false, error: 'Account is inactive.' };
      }
      await setSignedHqSessionCookie({
        uid: decoded.uid,
        customId: String(data.customId || (isWhitelistedSuperadmin ? 'SUPER-ADMIN' : '')).toUpperCase(),
        name: String(data.name || data.displayName || decoded.name || ''),
        role,
        loginTime: Date.now(),
      });
    } else if (isWhitelistedSuperadmin) {
      await setSignedHqSessionCookie({
        uid: decoded.uid,
        customId: 'SUPER-ADMIN',
        name: String(decoded.name || 'Super Admin'),
        role: 'superadmin',
        loginTime: Date.now(),
      });
    } else {
      return { success: false, error: 'Unauthorized HQ user profile.' };
    }

    return { success: true };
  } catch (err: any) {
    console.error('[setHqSessionCookieFromIdToken]', err?.message);
    return { success: false, error: err?.message || 'Failed to set session.' };
  }
}

/**
 * Verifies the caller's Firebase ID token and sets Firebase Custom Claims
 * strictly from the caller's authoritative Firestore user document.
 */
export async function syncCallerDashboardClaims(
  idToken: string,
  collectionHint?: string
): Promise<{ success: boolean; error?: string }> {
  try {
    if (!idToken || typeof idToken !== 'string') {
      return { success: false, error: 'Missing authentication token.' };
    }
    const auth = getAdminAuth();
    const db = getAdminDb();
    const decoded = await auth.verifyIdToken(idToken);
    const uid = decoded.uid;

    // 1. Whitelisted verified Google Superadmin
    if (decoded.email_verified && isSuperadminEmail(decoded.email)) {
      await auth.setCustomUserClaims(uid, {
        role: 'superadmin',
        deptId: 'hq',
        customId: 'SUPER-ADMIN',
        dashboardPath: '/hq/dashboard/superadmin',
      });
      return { success: true };
    }

    // 2. Resolve user document from allowlisted collections only
    const orderedCollections =
      collectionHint && ALLOWED_USER_COLLECTIONS[collectionHint]
        ? [collectionHint, ...Object.keys(ALLOWED_USER_COLLECTIONS).filter((c) => c !== collectionHint)]
        : Object.keys(ALLOWED_USER_COLLECTIONS);

    let matchedDeptId = '';
    let matchedData: Record<string, any> | null = null;

    for (const col of orderedCollections) {
      const snap = await db.collection(col).doc(uid).get();
      if (snap.exists) {
        matchedDeptId = ALLOWED_USER_COLLECTIONS[col];
        matchedData = snap.data() || {};
        break;
      }
      if (decoded.email && decoded.email_verified) {
        const emailSnap = await db.collection(col).where('email', '==', decoded.email).limit(1).get();
        if (!emailSnap.empty) {
          matchedDeptId = ALLOWED_USER_COLLECTIONS[col];
          matchedData = emailSnap.docs[0].data() || {};
          break;
        }
      }
    }

    if (!matchedData || !matchedDeptId) {
      return { success: false, error: 'User profile not found.' };
    }
    if (matchedData.role !== 'superadmin' && matchedData.isActive === false) {
      return { success: false, error: 'Account is inactive.' };
    }

    const role = String(matchedData.role || 'staff');
    const entityId =
      matchedData.patientId ||
      matchedData.studentId ||
      matchedData.seekerId ||
      matchedData.childId ||
      null;
    const dashboardPath = computeServerDashboardPath(matchedDeptId, role, entityId);

    await auth.setCustomUserClaims(uid, {
      dashboardPath,
      role,
      patientId: matchedData.patientId || null,
      studentId: matchedData.studentId || null,
      seekerId: matchedData.seekerId || null,
      childId: matchedData.childId || null,
      customId: matchedData.customId || null,
      deptId: matchedDeptId,
    });

    return { success: true };
  } catch (err: any) {
    console.error('[syncCallerDashboardClaims] Error:', err?.message || err);
    return { success: false, error: 'Failed to sync dashboard claims.' };
  }
}

export async function clearHqSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

export async function readHqSessionCookie(): Promise<HqSessionCookie | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(COOKIE_NAME)?.value;
  return verifyHqSessionCookie(raw);
}

export async function requireHqSuperadmin(): Promise<HqSessionCookie> {
  const session = await readHqSessionCookie();
  if (!session) throw new Error('Unauthorized');
  if (session.role !== 'superadmin') throw new Error('Unauthorized');
  return session;
}

/**
 * Server-verified credential fallback for department custom-ID users.
 * Replaces arbitrary client-callable UID custom-token minting by verifying
 * password/pin on the server inside the allowlisted department collection first.
 */
export async function authenticateDeptUserServer({
  collection,
  uid,
  password,
}: {
  collection: string;
  uid: string;
  password: string;
}): Promise<{ success: boolean; customToken?: string; error?: string }> {
  try {
    const deptId = ALLOWED_USER_COLLECTIONS[collection];
    if (!deptId || !uid?.trim() || !password?.trim()) {
      return { success: false, error: 'Invalid credentials.' };
    }

    const db = getAdminDb();
    const auth = getAdminAuth();
    const userSnap = await db.collection(collection).doc(uid.trim()).get();
    if (!userSnap.exists) {
      return { success: false, error: 'Invalid credentials.' };
    }

    const data = userSnap.data() || {};
    if (data.role !== 'superadmin' && data.isActive === false) {
      return { success: false, error: 'Your account is currently inactive.' };
    }
    if (deptId === 'hq' && data.role === 'superadmin') {
      return { success: false, error: 'HQ Superadmin access requires Google Sign-in.' };
    }
    if (data.role === 'superadmin' && (!data.email || !isSuperadminEmail(data.email))) {
      return { success: false, error: 'Unauthorized superadmin access attempt.' };
    }

    const supplied = password.trim();
    const candidates = [data.password, data.defaultPassword, data.pin]
      .filter((v): v is string => typeof v === 'string' && v.trim().length > 0)
      .map((v) => v.trim());

    if (candidates.length === 0 || !candidates.includes(supplied)) {
      return { success: false, error: 'Invalid credentials.' };
    }

    const token = await auth.createCustomToken(userSnap.id);
    return { success: true, customToken: token };
  } catch (err: any) {
    console.error('[authenticateDeptUserServer] Error:', err?.message || err);
    return { success: false, error: 'Authentication failed.' };
  }
}

export async function loginHqUser({
  customId,
  password,
}: {
  customId: string;
  password: string;
}) {
  try {
    // Validate inputs first — before touching Firebase
    if (!customId?.trim() || !password?.trim()) {
      return { success: false, error: 'User ID and password are required.' };
    }

    const db = getAdminDb();

    const snap = await db
      .collection('hq_users')
      .where('customId', '==', customId.trim())
      .where('password', '==', password.trim())
      .limit(1)
      .get();

    if (snap.empty) {
      return { success: false, error: 'Invalid User ID or password.' };
    }

    const userDoc = snap.docs[0];
    const userData = userDoc.data();

    if (userData.role !== 'superadmin' && userData.isActive === false) {
      return { success: false, error: 'Account deactivated. Contact admin.' };
    }

    const uid = userDoc.id;
    const auth = getAdminAuth();

    // Auto-create Firebase Auth account if user exists in Firestore but missing from Firebase Auth
    try {
      await auth.getUser(uid);
    } catch {
      try {
        await auth.createUser({
          uid,
          displayName: userData.name || userData.displayName || customId,
          email: userData.email || `${customId.toLowerCase().replace(/[^a-z0-9]/g, '')}@khanhub.internal`,
        });
      } catch (createErr) {
        console.warn('[loginHqUser] Could not auto-create auth user:', createErr);
      }
    }

    const normalizedRole: HqRole = normalizeHqRole(userData.role);
    await auth.setCustomUserClaims(uid, {
      role: normalizedRole,
      customId: userData.customId,
      dashboardPath: computeServerDashboardPath('hq', normalizedRole),
    });

    const customToken = await auth.createCustomToken(uid, {
      role: normalizedRole,
      customId: userData.customId,
    });

    await setSignedHqSessionCookie({
      uid,
      customId: String(userData.customId || ''),
      name: String(userData.name || userData.displayName || ''),
      role: normalizedRole,
      loginTime: Date.now(),
    });

    return {
      success: true,
      uid,
      customToken,
      user: {
        uid,
        customId: userData.customId,
        name: userData.name || userData.displayName || '',
        role: normalizedRole,
        photoUrl: userData.photoUrl || null,
        phone: userData.phone || null,
        isActive: userData.isActive !== false,
      },
    };
  } catch (err: any) {
    console.error('[loginHqUser] Server error:', err?.message || err);
    return {
      success: false,
      error: `Login failed: ${err?.message || 'Unknown server error'}`,
    };
  }
}
