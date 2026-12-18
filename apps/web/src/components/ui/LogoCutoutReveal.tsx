'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';

const INTRO_STORAGE_KEY = 'kh_logo_cutout_intro_v2';

/**
 * Circular iris logo cutout reveal animation.
 * Plays once per browser session on the homepage, respects prefers-reduced-motion,
 * and never blocks SSR content or LCP on inner/blog pages.
 */
export default function LogoCutoutReveal() {
  const pathname = usePathname();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined' || pathname !== '/') return;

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
    }, 1850);

    return () => window.clearTimeout(timer);
  }, [pathname]);

  if (!visible) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[70] pointer-events-none flex items-center justify-center bg-[#0B0B0B] overflow-hidden kh-cutout-curtain"
      onAnimationEnd={(e) => {
        if (e.target === e.currentTarget) {
          setVisible(false);
        }
      }}
    >
      {/* Subtle Radial Gold Backdrop */}
      <div
        className="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(212,160,23,0.26)_0%,rgba(212,160,23,0.06)_36%,transparent_65%)]"
      />

      {/* Centered Circular Cutout Ensemble */}
      <div className="relative flex flex-col items-center gap-5">
        <div className="relative flex items-center justify-center">
          {/* Expanding Gold Shockwave Ring */}
          <div className="absolute w-36 h-36 sm:w-44 sm:h-44 rounded-full border-2 border-[#D4A017]/60 kh-cutout-ripple" />

          {/* Rotating Conic Gold Precision Halo */}
          <div
            className="absolute -inset-3 rounded-full kh-cutout-ring"
            style={{
              background:
                'conic-gradient(from 0deg, #D4A017, transparent 35%, #F5E7B8 55%, transparent 78%, #D4A017)',
              padding: '2px',
              WebkitMask:
                'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 1.5px))',
              mask: 'radial-gradient(farthest-side, transparent calc(100% - 2.5px), #000 calc(100% - 1.5px))',
            }}
          />

          {/* Circular Iris Cutout Medallion */}
          <div className="relative w-32 h-32 sm:w-44 sm:h-44 rounded-full bg-white p-1 border-4 border-[#D4A017] shadow-[0_0_60px_rgba(212,160,23,0.5)] overflow-hidden kh-cutout-medallion">
            <Image
              src="/logo-circle.webp"
              alt=""
              width={176}
              height={176}
              priority
              className="w-full h-full object-cover rounded-full"
            />
            {/* Metallic Diagonal Gold Gleam */}
            <div className="absolute inset-y-0 left-0 w-1/2 bg-gradient-to-r from-transparent via-[#D4A017]/60 to-transparent kh-cutout-sweep" />
          </div>
        </div>

        {/* Crisp Brand Wordmark */}
        <div className="text-center kh-cutout-wordmark">
          <p className="font-display font-extrabold text-base sm:text-lg uppercase text-[#D4A017] drop-shadow-[0_2px_10px_rgba(212,160,23,0.35)]">
            KHAN HUB
          </p>
          <p className="text-[11px] font-semibold tracking-[0.24em] uppercase text-neutral-300 mt-1">
            Dreams into Reality
          </p>
        </div>
      </div>
    </div>
  );
}
