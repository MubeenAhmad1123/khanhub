import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft, Award } from 'lucide-react';
import { OrganogramSection } from '@/components/sections/OrganogramSection';
import { getPublicOrganogramData } from '@/lib/publicOrganogram';
import { SITE } from '@/data/site';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'Organizational Structure (Organogram) - Khan Hub Group of Companies',
  description:
    'Interactive organizational chart of Khan Hub Group of Companies: CEO, Managing Director, Executive Director, Finance Director, General Manager, six project units, and ten central support departments.',
  alternates: {
    canonical: `${SITE.url || 'https://khanhub.com.pk'}/organogram`,
  },
};

export default async function OrganogramPage() {
  const organogramData = await getPublicOrganogramData();

  return (
    <main className="min-h-screen bg-[#F7F7F5]">
      {/* Compact Top Bar */}
      <div className="bg-[#0B0B0B] text-white border-b border-[#D4A017]/40 px-4 py-5">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-neutral-300 hover:text-[#D4A017] transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Home
          </Link>

          <Link
            href="/leadership"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D4A017] text-[#0B0B0B] hover:bg-[#E2BE4C] text-xs font-bold uppercase tracking-wider transition-colors"
          >
            <Award className="w-4 h-4" aria-hidden="true" />
            Read Leadership Messages
          </Link>
        </div>
      </div>

      <OrganogramSection data={organogramData} variant="fullpage" />
    </main>
  );
}
