'use client';

const FB_AUTH_HINT_KEY = 'kh_has_fb_auth';

const SESSION_HINT_KEYS = [
  FB_AUTH_HINT_KEY,
  'hq_session',
  'rehab_session',
  'spims_session',
  'hospital_session',
  'sukoon_session',
  'welfare_session',
  'jobcenter_session',
  'media_session',
  'it_session',
];

const AUTH_ROUTE_PREFIXES = ['/hq', '/auth', '/developer', '/dashboard', '/admin', '/profile', '/organogram'];

export function isAuthActiveRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  if (AUTH_ROUTE_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return true;
  }
  return (
    pathname.startsWith('/departments/') &&
    (pathname.includes('/dashboard') ||
      pathname.includes('/login') ||
      pathname.includes('/setup') ||
      pathname.includes('/register'))
  );
}

export function setFirebaseAuthHint(active: boolean): void {
  if (typeof window === 'undefined') return;
  try {
    if (active) {
      window.localStorage.setItem(FB_AUTH_HINT_KEY, '1');
    } else {
      window.localStorage.removeItem(FB_AUTH_HINT_KEY);
    }
  } catch {
    // Ignore storage restriction errors
  }
}

export function hasSyncAuthSessionHint(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (SESSION_HINT_KEYS.some((key) => Boolean(window.localStorage.getItem(key)))) {
      return true;
    }
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && k.startsWith('firebase:authUser:')) {
        return true;
      }
    }
  } catch {
    // Ignore storage restriction errors
  }
  return false;
}

export async function shouldLoadFirebaseAuth(pathname: string | null | undefined): Promise<boolean> {
  if (isAuthActiveRoute(pathname) || hasSyncAuthSessionHint()) {
    return true;
  }
  if (typeof indexedDB !== 'undefined' && typeof indexedDB.databases === 'function') {
    try {
      const dbs = await indexedDB.databases();
      return dbs.some((db) => db.name === 'firebaseLocalStorageDb');
    } catch {
      return false;
    }
  }
  return false;
}
