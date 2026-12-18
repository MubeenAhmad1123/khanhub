'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';

const Snowfall = dynamic(() => import('react-snowfall'), { ssr: false });

export default function WinterSnowfall() {
  const [enabled, setEnabled] = useState(false);
  const [snowflakeCount, setSnowflakeCount] = useState(50);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const isMobile = window.innerWidth < 768;
    setSnowflakeCount(isMobile ? 35 : 65);

    const timer = window.setTimeout(() => {
      setEnabled(true);
    }, 300);

    return () => window.clearTimeout(timer);
  }, []);

  if (!enabled) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-40 overflow-hidden"
    >
      <Snowfall
        color="#E2E8F0"
        snowflakeCount={snowflakeCount}
        radius={[1.0, 3.2]}
        speed={[0.6, 1.8]}
        wind={[-0.4, 0.9]}
        style={{
          position: 'fixed',
          width: '100vw',
          height: '100vh',
          pointerEvents: 'none',
        }}
      />
    </div>
  );
}
