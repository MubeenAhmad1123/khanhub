'use client';

import Image from 'next/image';
import Link from 'next/link';
import { Award, ArrowRight, Quote } from 'lucide-react';
import { LEADERS } from '@/data/leadership';

export function LeadershipGlimpseSection() {
  return (
    <section
      id="leadership"
      aria-labelledby="leadership-glimpse-heading"
      className="relative overflow-hidden bg-[#0B0B0B] text-white px-4 py-14 sm:py-20"
    >
      {/* Subtle Gold Glow */}
      <div
        className="pointer-events-none absolute -top-24 right-1/4 w-72 h-72 rounded-full bg-[#D4A017]/15 blur-3xl"
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Compact Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
          <div>
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#D4A017]/50 mb-4">
              <Award className="w-3.5 h-3.5 text-[#D4A017]" aria-hidden="true" />
              <span className="text-xs font-bold uppercase tracking-widest text-[#D4A017] font-display">
                Executive Leadership
              </span>
            </div>
            <h2
              id="leadership-glimpse-heading"
              className="font-display font-bold text-2xl sm:text-3xl lg:text-4xl text-white leading-tight"
            >
              Guided by Purposeful <span className="text-[#D4A017]">Leadership</span>
            </h2>
            <p className="text-sm sm:text-base text-neutral-300 mt-2 max-w-2xl">
              A brief glimpse of the leadership steering Khan Hub Group of Companies.
            </p>
          </div>

          <Link
            href="/leadership"
            className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#D4A017] text-[#0B0B0B] hover:bg-[#E2BE4C] font-bold text-sm transition-colors self-start md:self-auto whitespace-nowrap shadow-md"
          >
            <span>See Full Leadership Messages</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {/* 3 Compact Glimpse Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 lg:gap-6">
          {LEADERS.map((leader) => (
            <article
              key={leader.id}
              className="flex flex-col justify-between bg-[#141414] rounded-2xl border border-[#262626] hover:border-[#D4A017]/70 p-5 sm:p-6 transition-colors"
            >
              <div>
                <div className="flex items-center gap-4 mb-4">
                  <div className="relative w-16 h-16 rounded-2xl overflow-hidden bg-white border-2 border-[#D4A017] flex-shrink-0">
                    <Image
                      src={leader.imageSrc}
                      alt={leader.imageAlt}
                      fill
                      sizes="64px"
                      className={
                        leader.imageFit === 'contain'
                          ? 'object-contain p-1'
                          : 'object-cover object-top'
                      }
                    />
                  </div>
                  <div className="min-w-0">
                    <span className="inline-block px-2.5 py-0.5 rounded-full bg-[#D4A017]/15 border border-[#D4A017]/40 text-[#D4A017] text-[10px] font-bold uppercase tracking-wider mb-1">
                      {leader.badgeLabel}
                    </span>
                    <h3 className="font-display font-bold text-base sm:text-lg text-white truncate">
                      {leader.name}
                    </h3>
                    <p className="text-xs text-neutral-400 truncate">{leader.organization}</p>
                  </div>
                </div>

                <div className="flex items-start gap-2.5 text-sm text-neutral-300 leading-relaxed">
                  <Quote className="w-4 h-4 text-[#D4A017] shrink-0 mt-1" aria-hidden="true" />
                  <p className="line-clamp-3">&ldquo;{leader.glimpse}&rdquo;</p>
                </div>
              </div>

              <footer className="mt-5 pt-4 border-t border-white/10">
                <Link
                  href={`/leadership#${leader.id}`}
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D4A017] hover:text-white transition-colors"
                >
                  See More
                  <span className="sr-only"> about {leader.name}</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </footer>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
