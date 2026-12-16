'use client';

// src/components/sections/LeadershipSection.tsx
// Full Executive Leadership Messages (used on dedicated /leadership page)

import Image from 'next/image';
import { motion } from 'framer-motion';
import { Quote, Award, ShieldCheck } from 'lucide-react';
import { LEADERS } from '@/data/leadership';

const UNIFIED_LEADER_STYLES = {
  borderClass: 'border-neutral-200 hover:border-[#D4A017] shadow-sm hover:shadow-lg',
  badgeClass: 'bg-[#0B0B0B] text-[#D4A017] border-[#D4A017]/50',
  portraitBorder: 'border-[#D4A017]/70 ring-4 ring-[#FBF6E6]',
  accentBarClass: 'bg-gradient-to-r from-[#0B0B0B] via-[#D4A017] to-[#0B0B0B]',
  quoteBgClass: 'bg-[#FBF6E6] text-[#8A6508] border-[#D4A017]/40',
  closingClass: 'border-l-4 border-[#D4A017] bg-[#FBF6E6]/80 text-[#0B0B0B]',
  mottoPillClass: 'bg-[#0B0B0B] text-[#D4A017] border-[#D4A017]/40',
};

export function LeadershipSection() {
  return (
    <section
      id="leadership"
      aria-labelledby="leadership-heading"
      className="relative overflow-hidden bg-[#F7F7F5] border-b border-neutral-200 px-4 py-14 sm:py-20 lg:py-24"
    >
      {/* Ambient Background Accents */}
      <div
        className="pointer-events-none absolute top-0 left-1/4 w-80 h-80 rounded-full bg-[#D4A017]/10 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute bottom-0 right-1/4 w-80 h-80 rounded-full bg-neutral-300/30 blur-3xl"
        aria-hidden="true"
      />

      <div className="max-w-7xl mx-auto relative z-10">
        {/* Section Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.5 }}
          className="max-w-3xl mx-auto text-center mb-10 sm:mb-14"
        >
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#0B0B0B] border border-[#D4A017]/50 mb-4">
            <Award className="w-3.5 h-3.5 text-[#D4A017]" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-widest text-[#D4A017] font-display">
              Executive Leadership
            </span>
          </div>

          <h2
            id="leadership-heading"
            className="font-display font-bold text-2xl sm:text-3xl lg:text-4xl text-[#0B0B0B] leading-tight mb-3"
          >
            Messages from Our <span className="text-[#8A6508]">Leadership</span>
          </h2>
          <p className="text-sm sm:text-base text-neutral-600 leading-relaxed max-w-2xl mx-auto">
            Stewardship rooted in integrity, teamwork, and an unwavering commitment to serving communities
            across Pakistan.
          </p>
        </motion.div>

        {/* 3-Leader Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 lg:gap-8 items-stretch">
          {LEADERS.map((leader, idx) => (
            <motion.article
              key={leader.id}
              id={leader.id}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.55, delay: idx * 0.1 }}
              className={`relative flex flex-col justify-between bg-white rounded-3xl border transition-all duration-300 p-4 sm:p-6 lg:p-7 overflow-hidden scroll-mt-24 ${UNIFIED_LEADER_STYLES.borderClass}`}
            >
              <div
                className={`absolute top-0 inset-x-0 h-1.5 ${UNIFIED_LEADER_STYLES.accentBarClass}`}
                aria-hidden="true"
              />

              <div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-4 pb-5 border-b border-neutral-100">
                  <div
                    className={`relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden flex-shrink-0 bg-white border-2 shadow-sm ${UNIFIED_LEADER_STYLES.portraitBorder}`}
                  >
                    <Image
                      src={leader.imageSrc}
                      alt={leader.imageAlt}
                      fill
                      sizes="(max-width: 640px) 80px, 96px"
                      className={
                        leader.imageFit === 'contain'
                          ? 'object-contain p-1.5'
                          : 'object-cover object-top'
                      }
                    />
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-bold uppercase tracking-wider border font-display ${UNIFIED_LEADER_STYLES.badgeClass}`}
                    >
                      <ShieldCheck className="w-3 h-3 flex-shrink-0" aria-hidden="true" />
                      <span className="truncate">{leader.sectionTitle}</span>
                    </span>
                    <h3 className="font-display font-bold text-base sm:text-xl text-[#0B0B0B] leading-snug">
                      {leader.name}
                    </h3>
                    <p className="text-xs sm:text-sm font-semibold text-neutral-700">
                      {leader.role}
                    </p>
                    <p className="text-[11px] sm:text-xs font-medium text-neutral-500">
                      {leader.organization}
                    </p>
                  </div>
                </div>

                <blockquote className="mt-5 space-y-3.5">
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-8 h-8 rounded-xl border flex items-center justify-center flex-shrink-0 mt-0.5 ${UNIFIED_LEADER_STYLES.quoteBgClass}`}
                      aria-hidden="true"
                    >
                      <Quote className="w-3.5 h-3.5" />
                    </div>
                    <div className="space-y-3 text-xs sm:text-sm text-neutral-700 leading-relaxed sm:leading-6">
                      {leader.paragraphs.map((paragraph, pIdx) => (
                        <p key={pIdx}>{paragraph}</p>
                      ))}
                    </div>
                  </div>

                  <p
                    className={`mt-4 rounded-r-xl px-3.5 py-2.5 text-xs sm:text-sm font-semibold italic leading-relaxed ${UNIFIED_LEADER_STYLES.closingClass}`}
                  >
                    &ldquo;{leader.closingStatement}&rdquo;
                  </p>
                </blockquote>
              </div>

              <footer className="mt-6 pt-4 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2.5">
                <div>
                  <div className="font-display font-bold text-xs sm:text-sm text-[#0B0B0B]">
                    {leader.name}
                  </div>
                  <div className="text-[11px] sm:text-xs text-neutral-600">
                    {leader.role}, {leader.organization}
                  </div>
                </div>

                <span
                  className={`inline-flex items-center px-2.5 py-1 rounded-xl border text-[11px] sm:text-xs font-bold font-display ${UNIFIED_LEADER_STYLES.mottoPillClass}`}
                >
                  {leader.motto}
                </span>
              </footer>
            </motion.article>
          ))}
        </div>
      </div>

      {/* SEO Structured Data for Executive Leadership */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Khan Hub Private Limited',
            url: 'https://www.khanhub.com.pk',
            slogan: 'Dreams into Reality.',
            member: LEADERS.map((l) => ({
              '@type': 'Person',
              name: l.name,
              jobTitle: l.role,
              image: `https://www.khanhub.com.pk${l.imageSrc}`,
              worksFor: {
                '@type': 'Organization',
                name: l.organization,
              },
            })),
          }),
        }}
      />
    </section>
  );
}
