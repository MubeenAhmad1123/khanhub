'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import dynamic from 'next/dynamic';

const Snowfall = dynamic(() => import('react-snowfall'), { ssr: false });

const NON_PUBLIC_PATTERNS = [
  '/hq',
  '/admin',
  '/dashboard',
  '/developer',
  '/profile',
  '/auth',
  '/crm',
  '/leads',
  '/print-',
];

function isPublicSnowfallRoute(pathname: string | null | undefined): boolean {
  if (!pathname) return true;
  if (NON_PUBLIC_PATTERNS.some((segment) => pathname.includes(segment))) {
    return false;
  }
  if (
    pathname.startsWith('/departments/') &&
    (pathname.includes('/login') ||
      pathname.includes('/setup') ||
      pathname.includes('/register'))
  ) {
    return false;
  }
  return true;
}

export default function WinterSnowfall() {
  const pathname = usePathname();
  const [enabled, setEnabled] = useState(false);
  const [snowflakeCount, setSnowflakeCount] = useState(65);

  const allowedOnRoute = isPublicSnowfallRoute(pathname);

  useEffect(() => {
    if (!allowedOnRoute || typeof window === 'undefined') {
      setEnabled(false);
      return;
    }
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setEnabled(false);
      return;
    }

    const isMobile = window.innerWidth < 768;
    setSnowflakeCount(isMobile ? 40 : 75);

    const timer = window.setTimeout(() => {
      setEnabled(true);
    }, 250);

    return () => window.clearTimeout(timer);
  }, [allowedOnRoute]);

  if (!allowedOnRoute || !enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[60] overflow-hidden"
    >
      <Snowfall
        color="#FFFFFF"
        snowflakeCount={snowflakeCount}
        radius={[1.5, 4.0]}
        speed={[0.7, 2.0]}
        wind={[-0.4, 0.9]}
        style={{
          position: 'fixed',
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
          filter: 'drop-shadow(0 1px 2px rgba(11, 11, 11, 0.42))',
        }}
      />
    </div>
  );
}
