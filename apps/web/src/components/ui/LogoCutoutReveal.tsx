'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';

const INTRO_STORAGE_KEY = 'kh_logo_cutout_intro_v1';

/**
 * Non-blocking circular logo cutout reveal animation.
 * Plays once per browser session on public routes, respects prefers-reduced-motion,
 * and never hides SSR page content from crawlers or LCP measurement.
 */
export default function LogoCutoutReveal() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) return;

    try {
      if (window.sessionStorage.getItem(INTRO_STORAGE_KEY)) {
        return;
      }
      window.sessionStorage.setItem(INTRO_STORAGE_KEY, '1');
    } catch {
      // Ignore storage access errors in restricted privacy contexts
    }

    setVisible(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
    }, 1650);

    return () => window.clearTimeout(timer);
  }, []);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[70] pointer-events-none flex items-center justify-center bg-[#0B0B0B] kh-cutout-curtain"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) {
          setVisible(false);
        }
      }}
    >
      {/* Subtle Radial Gold Backdrop */}
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,160,23,0.22)_0%,transparent_58%)]"
      />

      {/* Centered Circular Cutout Badge */}
      <div className="relative flex flex-col items-center gap-4 kh-cutout-badge">
        <div className="relative w-32 h-32 sm:w-40 sm:h-40 rounded-full bg-white p-1 border-4 border-[#D4A017] shadow-[0_0_50px_rgba(212,160,23,0.45)] overflow-hidden">
          <Image
            src="/logo-circle.webp"
            alt=""
            width={160}
            height={160}
            priority
            className="w-full h-full object-cover rounded-full"
          />
          {/* Diagonal Gold Sheen Sweep */}
          <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#D4A017]/50 to-transparent kh-cutout-sweep" />
        </div>

        <div className="text-center">
          <p className="font-display font-extrabold text-sm sm:text-base tracking-[0.35em] uppercase text-[#D4A017]">
            KHAN HUB
          </p>
          <p className="text-[11px] font-semibold tracking-[0.2em] uppercase text-neutral-300 mt-1">
            Dreams into Reality
          </p>
        </div>
      </div>
    </div>
  );
}
