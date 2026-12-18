'use client';
// src/components/sections/DepartmentsSection.tsx
// Homepage core showcase: displays 6 prioritized departments (Top 3 + 4th-6th)
// with a primary CTA leading to /departments where all 16 departments appear.

import { useMemo, memo } from 'react';
import Link from 'next/link';
import { SectionHeader, DepartmentCard } from '@/components/ui';
import { DEPARTMENTS } from '@/data/departments';
import { ArrowRight, HelpCircle } from 'lucide-react';

const HOMEPAGE_FEATURED_SLUGS = [
  'medical-center',
  'institute-health-sciences',
  'rehabilitation',
  'job-placement',
  'sukoon-center',
  'social-welfare',
] as const;

const TrustStats = memo(function TrustStats() {
  const stats = [
    { value: '16+', label: 'Active Departments', color: 'text-primary-600' },
    { value: '50M+', label: 'Citizens Served', color: 'text-success-600' },
    { value: '24/7', label: 'Service Availability', color: 'text-primary-600' },
    { value: '100%', label: 'Digital Access', color: 'text-success-600' },
  ];

  return (
    <div className="mt-12 sm:mt-16 pt-8 sm:pt-12 border-t border-neutral-200">
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-6 max-w-4xl mx-auto">
        {stats.map((stat, index) => (
          <div key={index} className="text-center" itemScope itemType="https://schema.org/QuantitativeValue">
            <div className={`text-2xl sm:text-3xl font-bold ${stat.color} mb-1 font-display`} itemProp="value">
              {stat.value}
            </div>
            <div className="text-xs sm:text-sm text-neutral-700" itemProp="description">
              {stat.label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
});

export default function DepartmentsSection() {
  const featuredDepartments = useMemo(() => {
    return HOMEPAGE_FEATURED_SLUGS
      .map((slug) => DEPARTMENTS.find((d) => d.slug === slug))
      .filter((d): d is (typeof DEPARTMENTS)[number] => Boolean(d));
  }, []);

  return (
    <section
      className="section bg-gradient-to-b from-white via-neutral-50/50 to-white relative overflow-hidden"
      aria-labelledby="departments-heading"
      itemScope
      itemType="https://schema.org/ItemList"
    >
      {/* Background Pattern */}
      <div className="absolute inset-0 opacity-[0.03] pointer-events-none" aria-hidden="true">
        <div className="absolute top-20 left-10 w-72 h-72 bg-primary-500 rounded-full blur-3xl will-change-transform" />
        <div className="absolute bottom-20 right-10 w-96 h-96 bg-success-500 rounded-full blur-3xl will-change-transform" />
      </div>

      <div className="section-inner relative z-10">
        <SectionHeader
          badge="Core Departments"
          title="6 Key Centers, 16 Departments Total"
          titleGradient
          subtitle="Start with our primary medical, educational, rehabilitation, employment, mental wellness, and welfare centers — or view all 16 Khan Hub departments."
          id="departments-heading"
        />

        {/* Featured 6 Department Cards (Row 1: Top 3, Row 2: 4th–6th) */}
        <div
          className="mt-8 sm:mt-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6"
          itemProp="itemListElement"
        >
          {featuredDepartments.map((dept, index) => (
            <div
              key={dept.slug}
              className="opacity-0 animate-fade-up"
              style={{
                animationDelay: `${index * 60}ms`,
                animationFillMode: 'forwards',
              }}
              itemScope
              itemType="https://schema.org/GovernmentService"
            >
              <DepartmentCard department={dept} index={index} />
            </div>
          ))}
        </div>

        {/* View All Departments CTA */}
        <div className="mt-10 sm:mt-14 text-center">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 sm:gap-4">
            <Link
              href="/departments"
              className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-xl bg-[#0B0B0B] text-[#D4A017] hover:bg-[#171717] border-2 border-[#D4A017] font-bold text-sm transition-all shadow-lg hover:scale-[1.02] group w-full sm:w-auto touch-manipulation min-h-[48px]"
            >
              <span>View All {DEPARTMENTS.length} Departments</span>
              <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
            </Link>
            <Link
              href="/contact"
              className="btn-ghost text-sm group inline-flex items-center gap-2 w-full sm:w-auto justify-center touch-manipulation min-h-[48px]"
            >
              Need Help? Contact Us
              <HelpCircle className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>

        {/* Trust Indicators */}
        <TrustStats />
      </div>

      {/* SEO Schema Markup (preserves full directory item list) */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'ItemList',
            name: 'Khan Hub Departments',
            description: 'Comprehensive welfare departments serving communities across Pakistan',
            numberOfItems: DEPARTMENTS.length,
            itemListElement: DEPARTMENTS.map((dept, index) => ({
              '@type': 'ListItem',
              position: index + 1,
              item: {
                '@type': 'GovernmentService',
                name: dept.name,
                description: dept.description,
                url: `https://khanhub.com.pk/departments/${dept.slug}`,
              },
            })),
          }),
        }}
      />

      <style jsx>{`
        @keyframes fade-up {
          from {
            opacity: 0;
            transform: translateY(20px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        .animate-fade-up {
          animation: fade-up 0.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }

        @media (max-width: 640px) {
          .touch-manipulation {
            touch-action: manipulation;
            -webkit-tap-highlight-color: transparent;
          }
        }
      `}</style>
    </section>
  );
}
