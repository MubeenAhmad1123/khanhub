'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { onAuthStateChanged, signOut, GoogleAuthProvider, signInWithPopup, signInWithCustomToken } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { provisionSuperadminAndSetSession, loginHqUser, setHqSessionCookieFromIdToken } from '@/app/hq/actions/auth';
import EyePasswordInput from '@/components/spims/EyePasswordInput';
import type { HqSession, HqRole } from '@/types/hq';
import { loginUniversal } from '@/lib/hq/auth/universalAuth';
import { isSuperadminEmail } from '@/lib/hq/auth/superadminWhitelist';
import { Spinner } from '@/components/ui';

const SESSION_KEY = 'hq_session';
const SESSION_TIMEOUT = 604800000; // 7 days in milliseconds

export default function HqLoginPage() {
  const [customId, setCustomId] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(true);
  const router = useRouter();

  const normalizeRole = (role: unknown): HqRole | null => {
    const r = String(role || '').trim().toLowerCase();
    if (r === 'superadmin' || r === 'manager' || r === 'cashier') return r as HqRole;
    return 'staff';
  };

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      try {
        const raw = localStorage.getItem(SESSION_KEY);
        if (!raw || !user) {
          localStorage.removeItem(SESSION_KEY);
          setChecking(false);
          return;
        }

        const parsed: HqSession = JSON.parse(raw);
        if (user.uid !== parsed.uid) {
          localStorage.removeItem(SESSION_KEY);
          void signOut(auth);
          setChecking(false);
          return;
        }

        const elapsed = Date.now() - parsed.loginTime;
        if (elapsed < SESSION_TIMEOUT) {
          const roleRoutes: Record<HqRole, string> = {
            superadmin: '/hq/dashboard/superadmin',
            manager: '/hq/dashboard/manager',
            cashier: '/hq/dashboard/cashier',
            staff: '/hq/dashboard/staff',
          };
          const normalized = normalizeRole(parsed.role) || 'cashier';
          router.push(roleRoutes[normalized] || '/hq/login');
          return;
        }

        localStorage.removeItem(SESSION_KEY);
      } catch {
        localStorage.removeItem(SESSION_KEY);
      } finally {
        setChecking(false);
      }
    });
    return () => unsub();
  }, [router]);

  const handleLogin = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setLoading(true);
    setError('');

    try {
      const result = await loginHqUser({ customId, password });

      if (!result.success) {
        setError(result.error || 'Authentication failed.');
        setLoading(false);
        return;
      }

      if (result.customToken && result.uid) {
        // 1. Sign into Firebase Auth so Firestore rules work
        const userCred = await signInWithCustomToken(auth, result.customToken);
        
        // 2. Set HQ Session Cookie (Server Action)
        const idToken = await userCred.user.getIdToken();
        await setHqSessionCookieFromIdToken(idToken);

        // 3. Set Local Session for client-side persistence
        const session: HqSession = {
          ...result.user,
          uid: result.uid,
          loginTime: Date.now(),
        };
        localStorage.setItem(SESSION_KEY, JSON.stringify(session));
        localStorage.setItem('hq_login_time', Date.now().toString());

        // 4. Redirect based on role
        const roleRoutes: Record<HqRole, string> = {
          superadmin: '/hq/dashboard/superadmin',
          manager: '/hq/dashboard/manager',
          cashier: '/hq/dashboard/cashier',
          staff: '/hq/dashboard/staff',
        };
        const normalized = normalizeRole(result.user.role) || 'staff';
        const dest = roleRoutes[normalized] || '/hq/dashboard/staff';
        window.location.href = dest;
      } else {
        setError('Login failed: No authentication token received.');
        setLoading(false);
      }
    } catch (err: any) {
      console.error('[HQ Login] Error:', err);
      setError(err.message || 'Something went wrong. Try again.');
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setLoading(true);
    setError('');
    try {
      const provider = new GoogleAuthProvider();
      provider.addScope('email');
      provider.addScope('profile');
      provider.addScope('openid');
      provider.setCustomParameters({ prompt: 'select_account' });
      const result = await signInWithPopup(auth, provider);
      const user = result.user;

      if (!user.email || !isSuperadminEmail(user.email)) {
        await signOut(auth);
        setError('Unauthorized email. Superadmin access denied.');
        setLoading(false);
        return;
      }

      // Provision user and set session cookie via Server Action (Safe from permission errors)
      const idToken = await user.getIdToken();
      const provisionResult = await provisionSuperadminAndSetSession(idToken);

      if (!provisionResult.success) {
        await signOut(auth);
        setError(provisionResult.error || 'Failed to initialize superadmin session.');
        setLoading(false);
        return;
      }

      // Set Local Session for client-side persistence
      if (provisionResult.session) {
        localStorage.setItem('hq_session', JSON.stringify(provisionResult.session));
        localStorage.setItem('hq_login_time', Date.now().toString());
      }

      window.location.href = '/hq/dashboard/superadmin';
    } catch (err: any) {
      console.error('[HQ Google Login] Error:', err);
      if (err.code === 'auth/user-disabled') {
        setError('This account is disabled in Firebase Authentication. Enable it in Firebase Console -> Authentication -> Users.');
      } else if (err.code === 'auth/invalid-credential') {
        setError('Google Authentication credential error. Please check Google OAuth settings in Firebase Console.');
      } else if (err.code === 'auth/unauthorized-domain') {
        setError('This domain is not authorized in Firebase Auth settings.');
      } else if (err.code === 'auth/popup-closed-by-user') {
        setError('Sign-in cancelled. Please try again.');
      } else {
        setError(err.message || 'Google Sign-in failed.');
      }
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#0B0B0B]">
        <Spinner size="lg" showText={false} />
        <p className="text-[#D4A017] text-[11px] font-black uppercase tracking-[0.3em] animate-pulse">
          Khan Hub Loading
        </p>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#0B0B0B] flex items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(212,160,23,0.16),transparent_60%)]" aria-hidden="true" />
      <div className="relative z-10 w-full max-w-lg bg-white p-6 sm:p-10 rounded-[2rem] sm:rounded-[2.5rem] shadow-2xl border-2 border-[#D4A017]/50 flex flex-col gap-7 sm:gap-8 animate-in fade-in slide-in-from-bottom-8 duration-700">
        <div className="text-center">
          <div className="w-16 h-16 rounded-2xl bg-white border-2 border-[#D4A017] p-1.5 mx-auto mb-4 shadow-md flex items-center justify-center">
            <img src="/logo.webp" alt="Khan Hub" className="w-full h-full object-contain" />
          </div>
          <h1 className="text-3xl sm:text-4xl font-black text-[#0B0B0B] tracking-tight mb-2">Khan Hub Master Panel</h1>
          <p className="text-[#8A6508] font-black uppercase text-xs tracking-[0.3em]">Superadmin · Manager · Cashier</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 px-5 py-3.5 rounded-2xl text-sm font-bold border border-red-200 text-center animate-shake">
            {error}
          </div>
        )}

        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-2">
            <label htmlFor="hq-custom-id" className="text-[10px] font-black text-neutral-600 uppercase tracking-widest ml-2">User ID</label>
            <input
              id="hq-custom-id"
              type="text"
              placeholder="e.g. M-Khan"
              required
              className="bg-neutral-100 border border-neutral-300 focus:border-[#0B0B0B] rounded-2xl px-6 py-4 text-[#0B0B0B] font-bold focus:ring-2 focus:ring-[#D4A017]/40 outline-none transition-all placeholder:text-neutral-500"
              value={customId}
              onChange={(e) => setCustomId(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-2">
            <label className="text-[10px] font-black text-neutral-600 uppercase tracking-widest ml-2">Password</label>
            <EyePasswordInput
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="bg-neutral-100 border border-neutral-300 focus:border-[#0B0B0B] rounded-2xl px-6 py-4 text-[#0B0B0B] font-bold focus:ring-2 focus:ring-[#D4A017]/40 outline-none transition-all placeholder:text-neutral-500"
            />
          </div>

          <button
            type="button"
            onClick={() => handleLogin()}
            disabled={loading}
            className="mt-2 bg-[#D4A017] hover:bg-[#B88912] text-[#0B0B0B] rounded-2xl py-4 font-black text-base sm:text-lg shadow-lg shadow-[#D4A017]/20 hover:scale-[1.01] active:scale-[0.98] transition-all disabled:opacity-50 cursor-pointer"
          >
            {loading ? <Spinner size="sm" showText={false} /> : 'Enter Dashboard'}
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t border-neutral-200"></div>
            <span className="flex-shrink-0 mx-4 text-neutral-500 text-xs font-bold uppercase">Or</span>
            <div className="flex-grow border-t border-neutral-200"></div>
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loading}
            className="bg-white border-2 border-[#0B0B0B] text-[#0B0B0B] rounded-2xl py-4 font-black text-base shadow-sm hover:border-[#D4A017] hover:bg-[#F7F7F5] active:scale-[0.98] transition-all disabled:opacity-50 flex items-center justify-center gap-3 cursor-pointer"
          >
            <svg viewBox="0 0 24 24" width="24" height="24" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335" />
            </svg>
            Continue with Google
          </button>
        </div>

        <p className="text-center text-neutral-600 text-xs font-bold uppercase tracking-widest leading-relaxed">
          Authorized personnel only.<br />Contact system administrator for access.
        </p>

        <a href="/" className="text-center text-[#8A6508] hover:text-[#0B0B0B] text-xs font-bold uppercase tracking-widest hover:underline transition-colors">
          ← Back to main site
        </a>
      </div>
    </div>
  );
}
