import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { getAdminAuth } from '@/lib/firebaseAdmin';
import { verifyHqSessionCookie } from '@/lib/hq/auth/sessionToken';
import { getPublicOrganogramData } from '@/lib/publicOrganogram';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    let isAuthenticated = false;

    // 1. Check Bearer Firebase ID token
    const authHeader = req.headers.get('authorization') || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match && match[1]) {
      try {
        const adminAuth = getAdminAuth();
        await adminAuth.verifyIdToken(match[1].trim());
        isAuthenticated = true;
      } catch {
        isAuthenticated = false;
      }
    }

    // 2. Fallback: verify signed HQ session cookie
    if (!isAuthenticated) {
      const cookieStore = await cookies();
      const rawCookie = cookieStore.get('hq_session')?.value;
      if (rawCookie) {
        const verified = await verifyHqSessionCookie(rawCookie);
        if (verified) {
          isAuthenticated = true;
        }
      }
    }

    if (!isAuthenticated) {
      return NextResponse.json(
        { error: 'Authentication required to view organizational structure.' },
        { status: 401, headers: { 'Cache-Control': 'private, no-store' } }
      );
    }

    const data = await getPublicOrganogramData();
    return NextResponse.json(data, {
      status: 200,
      headers: { 'Cache-Control': 'private, no-store' },
    });
  } catch (err: any) {
    console.error('[/api/organogram] Error:', err?.message);
    return NextResponse.json(
      { error: 'Failed to load organogram data.' },
      { status: 500, headers: { 'Cache-Control': 'private, no-store' } }
    );
  }
}
