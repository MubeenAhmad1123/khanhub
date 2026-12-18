// apps/web/src/app/blog/page.tsx
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight, BookOpen, Calendar, Clock } from 'lucide-react';
import { getAllBlogPosts } from '@/data/blog';
import { SITE } from '@/data/site';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildBreadcrumbListJsonLd,
  buildEducationalOrganizationJsonLd,
  CANONICAL_ORIGIN,
} from '@/lib/seo/structuredData';

export const metadata: Metadata = {
  title: 'Khan Hub Blog — Medical Diplomas, Admissions & Health Guides',
  description:
    'Official guides on medical diploma courses in Pakistan 2027 (LHV, CMW, Pharmacy Technician, OTT, Dispenser), admissions in Vehari, and community healthcare from Khan Hub.',
  alternates: {
    canonical: `${CANONICAL_ORIGIN}/blog`,
  },
  openGraph: {
    type: 'website',
    url: `${CANONICAL_ORIGIN}/blog`,
    siteName: SITE.name,
    title: 'Khan Hub Blog — Admissions & Healthcare Guides',
    description:
      'Verified guides for Matric and FSc students across Punjab exploring allied health diplomas and community welfare programs.',
    images: [
      {
        url: '/images/blog/medical-diploma-courses-2027-hero.webp',
        width: 1733,
        height: 907,
        alt: 'Khan Hub Blog and Admissions Guides',
      },
    ],
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function BlogIndexPage() {
  const posts = getAllBlogPosts();

  return (
    <main className="min-h-screen bg-[#F7F7F5] text-[#0B0B0B]">
      <JsonLd data={buildEducationalOrganizationJsonLd()} />
      <JsonLd
        data={buildBreadcrumbListJsonLd([
          { name: 'Home', url: '/' },
          { name: 'Blog', url: '/blog' },
        ])}
      />

      {/* Hero Header */}
      <section className="bg-[#0B0B0B] text-white border-b-2 border-[#C9A227]/60 px-4 py-14 sm:py-20">
        <div className="max-w-6xl mx-auto">
          <nav aria-label="Breadcrumbs" className="mb-6">
            <ol className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-neutral-300">
              <li>
                <Link href="/" className="hover:text-[#C9A227] underline underline-offset-4">
                  Home
                </Link>
              </li>
              <li aria-hidden="true" className="text-neutral-500">
                /
              </li>
              <li>
                <Link href="/blog" aria-current="page" className="text-[#C9A227] font-bold">
                  Blog
                </Link>
              </li>
            </ol>
          </nav>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#C9A227]/50 mb-4">
            <BookOpen className="w-3.5 h-3.5 text-[#C9A227]" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-widest text-[#C9A227] font-display">
              Admissions &amp; Career Guides
            </span>
          </div>

          <h1 className="font-display font-bold text-3xl sm:text-5xl leading-tight mb-4">
            Khan Hub Editorial &amp; Admission Guides
          </h1>
          <p className="text-neutral-300 text-base sm:text-lg max-w-2xl leading-relaxed">
            Practical, parent-friendly guides on medical diploma admissions in Punjab, institute
            verification checklists, and healthcare education at {SITE.fullName}.
          </p>
        </div>
      </section>

      {/* Posts Grid */}
      <section className="max-w-6xl mx-auto px-4 py-12 sm:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
          {posts.map((post) => (
            <article
              key={post.slug}
              className="flex flex-col bg-white rounded-3xl border border-neutral-200 hover:border-[#C9A227] overflow-hidden shadow-sm hover:shadow-xl transition-all"
            >
              <Link href={`/blog/${post.slug}`} className="block relative overflow-hidden">
                <Image
                  src={post.heroImage.src}
                  alt={post.heroImage.alt}
                  width={post.heroImage.width}
                  height={post.heroImage.height}
                  className="w-full h-52 object-cover"
                  priority
                />
              </Link>

              <div className="p-6 flex-1 flex flex-col justify-between">
                <div>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-600 mb-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#FBF6E6] border border-[#C9A227]/40 text-[#8A6508] font-bold">
                      {post.category}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-[#8A6508]" aria-hidden="true" />
                      {post.readingTimeMinutes} min read
                    </span>
                  </div>

                  <h2 className="font-display font-bold text-xl text-[#0B0B0B] leading-snug mb-3">
                    <Link href={`/blog/${post.slug}`} className="hover:text-[#8A6508] transition-colors">
                      {post.title}
                    </Link>
                  </h2>

                  <p className="text-sm text-neutral-700 leading-relaxed line-clamp-3">
                    {post.metaDescription}
                  </p>
                </div>

                <footer className="mt-5 pt-4 border-t border-neutral-100 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 text-xs text-neutral-500">
                    <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                    <time dateTime={post.datePublished}>
                      {post.datePublished.slice(0, 10)}
                    </time>
                  </span>
                  <Link
                    href={`/blog/${post.slug}`}
                    className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#0B0B0B] hover:text-[#8A6508]"
                  >
                    Read Full Guide
                    <span className="sr-only"> on {post.title}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </Link>
                </footer>
              </div>
            </article>
          ))}
        </div>
      </section>
    </main>
  );
}
