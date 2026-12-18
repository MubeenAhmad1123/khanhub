'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Lock, LogIn, ShieldCheck } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { OrganogramSection } from './OrganogramSection';
import type { PublicOrganogramData } from '@/lib/publicOrganogram';

interface ProtectedOrganogramProps {
  variant?: 'homepage' | 'fullpage';
}

export function ProtectedOrganogram({ variant = 'homepage' }: ProtectedOrganogramProps) {
  const { user, loading: authLoading } = useAuth();
  const [data, setData] = useState<PublicOrganogramData | null>(null);
  const [fetching, setFetching] = useState(false);

  useEffect(() => {
    let active = true;

    async function loadOrganogram() {
      if (!user) {
        if (active) setData(null);
        return;
      }

      if (active) setFetching(true);
      try {
        const token = await user.getIdToken();
        const res = await fetch('/api/organogram', {
          headers: {
            Authorization: `Bearer ${token}`,
          },
          cache: 'no-store',
        });

        if (!res.ok) {
          if (active) setData(null);
          return;
        }

        const json = (await res.json()) as PublicOrganogramData;
        if (active) setData(json);
      } catch {
        if (active) setData(null);
      } finally {
        if (active) setFetching(false);
      }
    }

    if (!authLoading && user) {
      loadOrganogram();
    } else if (!authLoading && !user) {
      setData(null);
    }

    return () => {
      active = false;
    };
  }, [user, authLoading]);

  // On homepage: keep organogram strictly hidden unless logged in
  if (variant === 'homepage') {
    if (authLoading || !user || !data) {
      return null;
    }
    return <OrganogramSection data={data} variant="homepage" />;
  }

  // Fullpage (/organogram) loading state
  if (authLoading || (user && fetching && !data)) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-20 text-center">
        <div className="bg-white rounded-3xl border border-neutral-200 p-10 shadow-sm">
          <div className="w-10 h-10 rounded-full border-4 border-[#D4A017] border-t-transparent animate-spin mx-auto mb-4" />
          <p className="text-sm font-bold text-[#0B0B0B]">Verifying session &amp; loading organogram...</p>
        </div>
      </section>
    );
  }

  // Fullpage (/organogram) sign-in gate when logged out
  if (!user) {
    return (
      <section className="max-w-2xl mx-auto px-4 py-16 sm:py-24">
        <div className="bg-[#0B0B0B] text-white rounded-3xl border-2 border-[#D4A017]/60 p-8 sm:p-12 text-center shadow-2xl space-y-5">
          <div className="w-16 h-16 rounded-2xl bg-[#D4A017]/15 border border-[#D4A017]/50 flex items-center justify-center mx-auto">
            <Lock className="w-8 h-8 text-[#D4A017]" aria-hidden="true" />
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-[#D4A017]/40 text-xs font-bold uppercase tracking-widest text-[#D4A017]">
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Logged-In Members Only
          </div>

          <h1 className="font-display font-bold text-2xl sm:text-3xl text-white">
            Sign In to View Khan Hub Organogram
          </h1>

          <p className="text-sm sm:text-base text-neutral-300 leading-relaxed max-w-lg mx-auto">
            Our interactive organizational structure and staff reporting chart are restricted to
            signed-in Khan Hub members. Sign in with your account to view it.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3">
            <Link
              href="/auth/signin"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#D4A017] text-[#0B0B0B] hover:bg-[#E2BE4C] font-bold text-sm transition-colors w-full sm:w-auto"
            >
              <LogIn className="w-4 h-4" aria-hidden="true" />
              Sign In to Access Organogram
            </Link>
            <Link
              href="/leadership"
              className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 text-white border border-white/20 hover:border-[#D4A017] font-bold text-sm transition-colors w-full sm:w-auto"
            >
              View Public Leadership
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (!data) {
    return (
      <section className="max-w-2xl mx-auto px-4 py-16 text-center">
        <div className="bg-white rounded-3xl border border-neutral-200 p-8 shadow-sm">
          <p className="text-sm font-semibold text-neutral-700">
            Unable to load organizational directory right now. Please refresh and try again.
          </p>
        </div>
      </section>
    );
  }

  return <OrganogramSection data={data} variant="fullpage" />;
}
