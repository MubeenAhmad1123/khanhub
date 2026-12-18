import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, Network } from 'lucide-react';
import { LeadershipSection } from '@/components/sections/LeadershipSection';
import { LoggedInOnly } from '@/components/layout/LoggedInOnly';
import { SITE } from '@/data/site';

export const metadata: Metadata = {
  title: 'Executive Leadership - Khan Hub Group of Companies',
  description:
    'Read messages from Khan Hub executive leadership: Chief Executive Officer Muhammad Khan, Executive Director (Operations & Projects) Ahmad Shaban, and Managing Director Shazma Malik.',
  alternates: {
    canonical: `${SITE.url || 'https://khanhub.com.pk'}/leadership`,
  },
};

export default function LeadershipPage() {
  return (
    <main className="min-h-screen bg-white">
      {/* Dark Obsidian Brand Hero */}
      <section className="relative overflow-hidden bg-[#0B0B0B] text-white border-b-2 border-[#D4A017]/50 px-4 py-14 sm:py-20">
        <div
          className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[36rem] h-56 rounded-full bg-[#D4A017]/15 blur-3xl"
          aria-hidden="true"
        />
        <div className="max-w-5xl mx-auto relative z-10 text-center">
          <div className="w-16 h-16 rounded-full bg-white border-2 border-[#D4A017] p-0.5 mx-auto mb-5 overflow-hidden shadow-lg shadow-[#D4A017]/20">
            <Image
              src="/logo-circle.webp"
              alt="Khan Hub"
              width={64}
              height={64}
              className="w-full h-full object-cover rounded-full"
            />
          </div>
          <p className="text-xs font-bold uppercase tracking-[0.25em] text-[#D4A017] mb-3 font-display">
            Khan Hub Group of Companies
          </p>
          <h1 className="font-display font-bold text-3xl sm:text-5xl text-white leading-tight mb-4">
            Leadership &amp; Stewardship
          </h1>
          <p className="text-sm sm:text-lg text-neutral-300 max-w-2xl mx-auto leading-relaxed mb-8">
            Full messages from the executive team turning Khan Hub&apos;s vision &mdash;{' '}
            <span className="text-[#D4A017] font-semibold">Dreams into Reality</span> &mdash; into
            measurable healthcare, education, employment, and welfare impact.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <LoggedInOnly>
              <Link
                href="/organogram"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D4A017] text-[#0B0B0B] hover:bg-[#E2BE4C] font-bold text-sm transition-colors"
              >
                <Network className="w-4 h-4" aria-hidden="true" />
                View Organizational Tree
              </Link>
            </LoggedInOnly>
            <Link
              href="/departments"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white/10 text-white border border-[#D4A017]/40 hover:border-[#D4A017] hover:bg-[#D4A017]/15 font-bold text-sm transition-colors"
            >
              Explore Departments
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>

      {/* Full Leadership Messages */}
      <LeadershipSection />
    </main>
  );
}
