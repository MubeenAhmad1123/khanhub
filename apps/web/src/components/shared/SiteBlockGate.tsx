// apps/web/src/components/shared/SiteBlockGate.tsx
import { headers } from 'next/headers';
import { getSiteBlockState } from '@/lib/siteBlock';
import { ShieldAlert } from 'lucide-react';

interface SiteBlockGateProps {
  children: React.ReactNode;
}

export default async function SiteBlockGate({ children }: SiteBlockGateProps) {
  const { isBlocked, heading, message } = await getSiteBlockState();

  // Fast path: avoid reading request headers() unless maintenance mode is active,
  // preserving Next.js static/ISR full-route caching for public pages and crawlers.
  if (!isBlocked) {
    return <>{children}</>;
  }

  const headersList = headers();
  const pathname = headersList.get('x-pathname') || headersList.get('x-invoke-path') || '';

  if (pathname.startsWith('/developer')) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen w-full relative flex items-center justify-center bg-[#0B0B0B] overflow-hidden font-sans">
      <div className="relative z-10 max-w-xl w-full mx-4">
        <div className="bg-[#141414] border border-[#D4A017]/50 rounded-[2.5rem] p-8 sm:p-12 text-center shadow-2xl flex flex-col items-center">
          <div className="relative mb-6 sm:mb-8 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#D4A017]/15 border border-[#D4A017]/40 flex items-center justify-center">
            <ShieldAlert className="w-8 h-8 sm:w-10 sm:h-10 text-[#D4A017]" aria-hidden="true" />
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white font-display">
            {heading}
          </h1>

          <div className="w-16 h-1 bg-[#D4A017] rounded-full my-6 opacity-80" aria-hidden="true" />

          <p className="text-neutral-300 text-sm sm:text-base leading-relaxed font-medium whitespace-pre-wrap max-w-md">
            {message}
          </p>

          <div className="mt-8 px-4 py-2 bg-black/60 border border-[#D4A017]/40 rounded-full text-xs font-bold text-[#D4A017] tracking-wider uppercase inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#D4A017] animate-ping" aria-hidden="true" />
            System Under Maintenance
          </div>
        </div>
      </div>
    </div>
  );
}
