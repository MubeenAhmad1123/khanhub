// apps/web/src/app/blog/[slug]/page.tsx
import type { Metadata } from 'next';
import Image from 'next/image';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  FileCheck2,
  GraduationCap,
  HeartHandshake,
  MapPin,
  Phone,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { SiWhatsapp } from 'react-icons/si';
import { getAllBlogPosts, getBlogPostBySlug } from '@/data/blog';
import { SITE } from '@/data/site';
import { BlogTocNav } from '@/components/blog/BlogTocNav';
import { JsonLd } from '@/components/seo/JsonLd';
import {
  buildArticleJsonLd,
  buildBreadcrumbListJsonLd,
  buildEducationalOrganizationJsonLd,
  buildFaqPageJsonLd,
  CANONICAL_ORIGIN,
} from '@/lib/seo/structuredData';

type Params = Promise<{ slug: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return getAllBlogPosts().map((post) => ({
    slug: post.slug,
  }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    return {
      title: 'Article Not Found | Khan Hub',
    };
  }

  const canonicalUrl = `${CANONICAL_ORIGIN}/blog/${post.slug}`;
  const ogImageUrl = `${CANONICAL_ORIGIN}${post.heroImage.src}`;

  return {
    title: {
      absolute: post.seoTitle,
    },
    description: post.metaDescription,
    keywords: [post.primaryKeyword, ...post.secondaryKeywords],
    authors: [{ name: post.authorName, url: `${CANONICAL_ORIGIN}/about` }],
    alternates: {
      canonical: canonicalUrl,
      languages: {
        'en-PK': canonicalUrl,
      },
    },
    openGraph: {
      type: 'article',
      url: canonicalUrl,
      siteName: SITE.name,
      locale: 'en_PK',
      title: post.seoTitle,
      description: post.metaDescription,
      publishedTime: post.datePublished,
      modifiedTime: post.dateModified,
      authors: [post.authorName],
      images: [
        {
          url: ogImageUrl,
          width: post.heroImage.width,
          height: post.heroImage.height,
          alt: post.heroImage.alt,
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: post.seoTitle,
      description: post.metaDescription,
      images: [ogImageUrl],
    },
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        'max-image-preview': 'large',
        'max-snippet': -1,
        'max-video-preview': -1,
      },
    },
  };
}

export default async function BlogPostPage({ params }: { params: Params }) {
  const { slug } = await params;
  const post = getBlogPostBySlug(slug);

  if (!post) {
    notFound();
  }

  const canonicalUrl = `${CANONICAL_ORIGIN}/blog/${post.slug}`;
  const whatsappUrl = `https://wa.me/923006395220?text=${encodeURIComponent(
    'Assalam-o-Alaikum, I read the 2027 medical diploma guide on khanhub.com.pk and want admission & fee information.'
  )}`;

  const articleSchema = buildArticleJsonLd({
    headline: post.title,
    description: post.metaDescription,
    url: canonicalUrl,
    images: [
      post.heroImage.src,
      post.overviewImage.src,
      post.midwiferyImage.src,
      post.pharmacyOtImage.src,
      post.applyStepsImage.src,
    ],
    datePublished: post.datePublished,
    dateModified: post.dateModified,
    authorName: post.authorName,
    keywords: [post.primaryKeyword, ...post.secondaryKeywords],
    section: post.category,
  });

  const faqSchema = buildFaqPageJsonLd(post.faqs);

  const breadcrumbSchema = buildBreadcrumbListJsonLd([
    { name: 'Home', url: '/' },
    { name: 'Blog', url: '/blog' },
    { name: post.title, url: `/blog/${post.slug}` },
  ]);

  const orgSchema = buildEducationalOrganizationJsonLd();

  return (
    <main className="min-h-screen bg-[#F7F7F5] text-[#0B0B0B]">
      <JsonLd data={articleSchema} />
      <JsonLd data={faqSchema} />
      <JsonLd data={breadcrumbSchema} />
      <JsonLd data={orgSchema} />

      {/* Top Dark Obsidian Hero Header */}
      <header className="bg-[#0B0B0B] text-white border-b-2 border-[#C9A227]/60 px-4 pt-10 pb-12 sm:pt-14 sm:pb-16">
        <div className="max-w-6xl mx-auto">
          {/* Semantic Breadcrumb Trail */}
          <nav aria-label="Breadcrumbs" className="mb-6">
            <ol className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-neutral-300">
              <li>
                <Link
                  href="/"
                  className="hover:text-[#C9A227] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#C9A227] rounded"
                >
                  Home
                </Link>
              </li>
              <li aria-hidden="true" className="text-neutral-500">
                /
              </li>
              <li>
                <Link
                  href="/blog"
                  className="hover:text-[#C9A227] underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-[#C9A227] rounded"
                >
                  Blog
                </Link>
              </li>
              <li aria-hidden="true" className="text-neutral-500">
                /
              </li>
              <li className="min-w-0">
                <Link
                  href={`/blog/${post.slug}`}
                  aria-current="page"
                  className="text-[#C9A227] font-bold"
                >
                  {post.title}
                </Link>
              </li>
            </ol>
          </nav>

          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/10 border border-[#C9A227]/50 mb-4">
            <GraduationCap className="w-4 h-4 text-[#C9A227]" aria-hidden="true" />
            <span className="text-xs font-bold uppercase tracking-widest text-[#C9A227] font-display">
              {post.category}
            </span>
          </div>

          <h1 className="font-display font-bold text-2xl sm:text-4xl lg:text-5xl text-white leading-tight max-w-4xl mb-6">
            {post.title}
          </h1>

          {/* E-E-A-T Metadata Row */}
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-xs sm:text-sm text-neutral-300 pb-8">
            <span className="inline-flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-[#C9A227]" aria-hidden="true" />
              <span>By {post.authorName}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#C9A227]" aria-hidden="true" />
              <span>{post.reviewerLine}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <Calendar className="w-4 h-4 text-[#C9A227]" aria-hidden="true" />
              <span>
                Published: <time dateTime={post.datePublished}>{post.datePublished.slice(0, 10)}</time>
                {' · '}Updated: <time dateTime={post.dateModified}>{post.dateModified.slice(0, 10)}</time>
              </span>
            </span>
            <span className="inline-flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C9A227]" aria-hidden="true" />
              <span>{post.readingTimeMinutes} min read</span>
            </span>
          </div>

          {/* Priority Hero Image */}
          <div className="relative rounded-3xl overflow-hidden border-2 border-[#C9A227]/60 bg-white shadow-2xl">
            <Image
              src={post.heroImage.src}
              alt={post.heroImage.alt}
              width={post.heroImage.width}
              height={post.heroImage.height}
              priority
              quality={80}
              sizes="(max-width: 768px) calc(100vw - 32px), 1152px"
              className="w-full h-auto block"
            />
          </div>
        </div>
      </header>

      {/* Main Content + Sticky Desktop TOC */}
      <div className="max-w-6xl mx-auto px-4 py-10 sm:py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          {/* Desktop Sticky Sidebar */}
          <aside className="lg:col-span-4 order-1 lg:order-2 space-y-6">
            <BlogTocNav items={post.toc} />

            {/* Sticky Admissions Quick Card */}
            <div className="hidden lg:block bg-[#0B0B0B] text-white rounded-2xl border-2 border-[#C9A227]/60 p-5 shadow-md space-y-4">
              <p className="text-xs font-bold uppercase tracking-widest text-[#C9A227] font-display">
                2027 Admissions Desk
              </p>
              <p className="text-sm text-neutral-200 leading-relaxed">
                Questions about LHV, CMW, Pharmacy Technician, OTT, or Dispenser admissions in Vehari?
              </p>
              <div className="space-y-2.5 text-xs text-neutral-300">
                <p className="flex items-center gap-2">
                  <Phone className="w-4 h-4 text-[#C9A227] shrink-0" aria-hidden="true" />
                  <span>{SITE.phone}</span>
                </p>
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#C9A227] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{SITE.address}</span>
                </p>
              </div>
              <div className="pt-2 flex flex-col gap-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#C9A227] text-[#0B0B0B] hover:bg-[#D4A017] font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  <SiWhatsapp className="w-4 h-4" aria-hidden="true" />
                  WhatsApp Admissions
                </a>
                <Link
                  href="/departments/institute-health-sciences"
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 text-white border border-[#C9A227]/40 hover:border-[#C9A227] font-bold text-xs uppercase tracking-wider transition-colors"
                >
                  View IHS Courses
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </aside>

          {/* Main Article Body */}
          <article className="lg:col-span-8 order-2 lg:order-1 space-y-10 bg-white rounded-3xl border border-neutral-200 p-5 sm:p-8 lg:p-10 shadow-sm">
            {/* Mobile Inline TOC */}
            <BlogTocNav items={post.toc} mobileOnly />

            {/* Opening Paragraphs */}
            <section className="space-y-4 text-base sm:text-[17px] text-neutral-800 leading-relaxed">
              {post.openingParagraphs.map((para, idx) => (
                <p key={idx}>{para}</p>
              ))}
            </section>

            {/* Quick Answer Summary Box (Featured Snippets & AI Citation) */}
            <section
              id="quick-answer"
              tabIndex={-1}
              aria-labelledby="quick-answer-heading"
              className="rounded-2xl bg-[#0B0B0B] text-white border-2 border-[#C9A227] p-5 sm:p-7 space-y-3 scroll-mt-24"
            >
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-[#C9A227]" aria-hidden="true" />
                <h2
                  id="quick-answer-heading"
                  className="font-display font-bold text-lg sm:text-xl text-[#C9A227]"
                >
                  Quick Summary: Medical Diploma Courses in Pakistan 2027
                </h2>
              </div>
              <ul className="space-y-2.5 text-sm sm:text-base text-neutral-200 leading-relaxed">
                {post.quickAnswerSummary.map((line, i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#C9A227] shrink-0 mt-1" aria-hidden="true" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </section>

            {/* Five Courses Overview Image */}
            <figure className="space-y-2">
              <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-white">
                <Image
                  src={post.overviewImage.src}
                  alt={post.overviewImage.alt}
                  width={post.overviewImage.width}
                  height={post.overviewImage.height}
                  loading="lazy"
                  sizes="(max-width: 768px) 100vw, 760px"
                  className="w-full h-auto block"
                />
              </div>
              {post.overviewImage.caption && (
                <figcaption className="text-xs text-neutral-600 text-center">
                  {post.overviewImage.caption}
                </figcaption>
              )}
            </figure>

            {/* Why 2027 */}
            <section id="why-2027" tabIndex={-1} className="space-y-4 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                Why 2027 Is the Right Year to Start a Medical Diploma
              </h2>
              <div className="space-y-4 text-base text-neutral-800 leading-relaxed">
                {post.why2027Paragraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
              <div className="rounded-2xl bg-[#FBF6E6] border border-[#C9A227]/50 p-5 space-y-2.5">
                <p className="font-display font-bold text-sm text-[#0B0B0B]">
                  Key Practical Advantages for Punjab Students:
                </p>
                <ul className="space-y-2 text-sm text-neutral-800">
                  {post.why2027Highlights.map((item, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-[#8A6508] shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </section>

            {/* Diploma vs BS/Pharm-D vs MBBS Comparison */}
            <section id="diploma-vs-mbbs-bs" tabIndex={-1} className="space-y-4 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                Medical Diploma vs MBBS vs BS/Pharm-D: Honest Comparison
              </h2>
              <p className="text-base text-neutral-800 leading-relaxed">{post.pathwayComparisonIntro}</p>

              <div
                tabIndex={0}
                role="region"
                aria-label="Comparison of medical diplomas, BS/Pharm-D degrees, and MBBS"
                className="overflow-x-auto rounded-2xl border border-neutral-200"
              >
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#0B0B0B] text-white">
                      <th className="p-3.5 font-display font-bold">Factor</th>
                      <th className="p-3.5 font-display font-bold text-[#C9A227]">2-Year Medical Diploma</th>
                      <th className="p-3.5 font-display font-bold">BS Allied / Pharm-D</th>
                      <th className="p-3.5 font-display font-bold">MBBS</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 bg-white">
                    {post.pathwayComparisonRows.map((row) => (
                      <tr key={row.aspect} className="hover:bg-[#F7F7F5]">
                        <th scope="row" className="p-3.5 font-bold text-[#0B0B0B] align-top">
                          {row.aspect}
                        </th>
                        <td className="p-3.5 text-neutral-800 align-top">{row.diploma}</td>
                        <td className="p-3.5 text-neutral-700 align-top">{row.bsPharmD}</td>
                        <td className="p-3.5 text-neutral-700 align-top">{row.mbbs}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                {post.pathwayTakeaway}{' '}
                <Link
                  href="/departments/institute-health-sciences"
                  className="font-bold text-[#8A6508] hover:text-[#0B0B0B] underline underline-offset-4"
                >
                  Explore all Institute of Health Sciences diploma and degree programs at Khan Hub
                </Link>
                .
              </p>
            </section>

            {/* Course-by-Course Guide */}
            <section id="course-by-course-guide" tabIndex={-1} className="space-y-8 scroll-mt-24">
              <div>
                <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4 mb-3">
                  Course-by-Course Guide: Medical Diploma Courses in Pakistan 2027
                </h2>
                <p className="text-base text-neutral-800 leading-relaxed">{post.coursesIntro}</p>
              </div>

              {/* Midwifery Training Image before LHV & CMW */}
              <figure className="space-y-2">
                <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-white">
                  <Image
                    src={post.midwiferyImage.src}
                    alt={post.midwiferyImage.alt}
                    width={post.midwiferyImage.width}
                    height={post.midwiferyImage.height}
                    loading="lazy"
                    sizes="(max-width: 768px) 100vw, 760px"
                    className="w-full h-auto block"
                  />
                </div>
                {post.midwiferyImage.caption && (
                  <figcaption className="text-xs text-neutral-600 text-center">
                    {post.midwiferyImage.caption}
                  </figcaption>
                )}
              </figure>

              {post.courseGuides.map((course, idx) => (
                <div key={course.id} className="space-y-6">
                  {idx === 2 && (
                    <figure className="space-y-2 pt-2">
                      <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-white">
                        <Image
                          src={post.pharmacyOtImage.src}
                          alt={post.pharmacyOtImage.alt}
                          width={post.pharmacyOtImage.width}
                          height={post.pharmacyOtImage.height}
                          loading="lazy"
                          sizes="(max-width: 768px) 100vw, 760px"
                          className="w-full h-auto block"
                        />
                      </div>
                      {post.pharmacyOtImage.caption && (
                        <figcaption className="text-xs text-neutral-600 text-center">
                          {post.pharmacyOtImage.caption}
                        </figcaption>
                      )}
                    </figure>
                  )}

                  <article
                    id={course.id}
                    tabIndex={-1}
                    className="rounded-2xl border-2 border-neutral-200 bg-[#F7F7F5] p-5 sm:p-7 space-y-4 scroll-mt-24"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-display font-bold text-xl sm:text-2xl text-[#0B0B0B]">
                        {course.title}
                      </h3>
                      <span className="px-3 py-1 rounded-full bg-[#0B0B0B] text-[#C9A227] text-xs font-bold">
                        {course.duration}
                      </span>
                    </div>

                    <p className="text-sm sm:text-base text-neutral-800 leading-relaxed">
                      <strong>What it is:</strong> {course.whatItIs}
                    </p>
                    <p className="text-sm sm:text-base text-neutral-800 leading-relaxed">
                      <strong>Who it suits:</strong> {course.whoItSuits}
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                      <div className="rounded-xl bg-white border border-neutral-200 p-3.5">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-[#8A6508] mb-1">
                          Duration
                        </span>
                        <span className="font-bold text-[#0B0B0B]">{course.duration}</span>
                      </div>
                      <div className="rounded-xl bg-white border border-neutral-200 p-3.5">
                        <span className="block text-[11px] font-bold uppercase tracking-wider text-[#8A6508] mb-1">
                          Eligibility
                        </span>
                        <span className="font-bold text-[#0B0B0B]">{course.eligibility}</span>
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="font-display font-bold text-sm text-[#0B0B0B]">What You Learn:</p>
                      <ul className="space-y-1.5 text-sm text-neutral-800">
                        {course.whatYouLearn.map((topic, tIdx) => (
                          <li key={tIdx} className="flex items-start gap-2">
                            <CheckCircle2 className="w-4 h-4 text-[#8A6508] shrink-0 mt-0.5" aria-hidden="true" />
                            <span>{topic}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                      <div className="rounded-xl bg-white border border-neutral-200 p-4 space-y-1.5">
                        <p className="font-bold text-[#0B0B0B]">Job Roles</p>
                        <ul className="list-disc pl-4 space-y-1 text-neutral-700">
                          {course.jobRoles.map((role, rIdx) => (
                            <li key={rIdx}>{role}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-xl bg-white border border-neutral-200 p-4 space-y-1.5">
                        <p className="font-bold text-[#0B0B0B]">Common Workplaces</p>
                        <ul className="list-disc pl-4 space-y-1 text-neutral-700">
                          {course.workplaces.map((wp, wIdx) => (
                            <li key={wIdx}>{wp}</li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    {course.note && (
                      <p className="text-xs sm:text-sm rounded-xl bg-[#FBF6E6] border border-[#C9A227]/50 px-3.5 py-2.5 text-[#0B0B0B]">
                        {course.note}
                      </p>
                    )}

                    <div className="pt-1">
                      <Link
                        href={course.programUrl}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-[#8A6508] hover:text-[#0B0B0B] underline underline-offset-4"
                      >
                        View {course.shortCode} course details on Khan Hub
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </Link>
                    </div>
                  </article>
                </div>
              ))}
            </section>

            {/* Course Comparison Table */}
            <section id="course-comparison-table" tabIndex={-1} className="space-y-4 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                Side-by-Side Course Comparison Table
              </h2>
              <div
                tabIndex={0}
                role="region"
                aria-label="Comparison table of five two-year medical diploma courses"
                className="overflow-x-auto rounded-2xl border border-neutral-200"
              >
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#0B0B0B] text-white">
                      <th className="p-3.5 font-display font-bold">Diploma Course</th>
                      <th className="p-3.5 font-display font-bold text-[#C9A227]">Duration</th>
                      <th className="p-3.5 font-display font-bold">Eligibility</th>
                      <th className="p-3.5 font-display font-bold">Workplaces</th>
                      <th className="p-3.5 font-display font-bold">Best For</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 bg-white">
                    {post.courseComparisonRows.map((row) => (
                      <tr key={row.program} className="hover:bg-[#F7F7F5]">
                        <th scope="row" className="p-3.5 font-bold text-[#0B0B0B] align-top">
                          {row.program}
                        </th>
                        <td className="p-3.5 font-semibold text-[#8A6508] align-top">{row.duration}</td>
                        <td className="p-3.5 text-neutral-700 align-top">{row.eligibility}</td>
                        <td className="p-3.5 text-neutral-700 align-top">{row.workplaces}</td>
                        <td className="p-3.5 text-neutral-700 align-top">{row.bestFor}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Career Scope & Further Study */}
            <section id="career-scope-pathways" tabIndex={-1} className="space-y-4 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                Career Scope &amp; Further Study Pathways
              </h2>
              <div className="space-y-4 text-base text-neutral-800 leading-relaxed">
                {post.careerScopeParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
              <div className="grid grid-cols-1 gap-4">
                {post.careerPathways.map((path) => (
                  <div
                    key={path.title}
                    className="rounded-2xl bg-[#F7F7F5] border border-neutral-200 p-4 sm:p-5"
                  >
                    <h3 className="font-display font-bold text-base sm:text-lg text-[#0B0B0B] mb-1.5">
                      {path.title}
                    </h3>
                    <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">{path.detail}</p>
                  </div>
                ))}
              </div>
            </section>

            {/* 7-Point Recognition Checklist */}
            <section id="recognition-checklist" tabIndex={-1} className="space-y-4 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                How to Check If a Medical Institute Is Recognized (7-Point Checklist)
              </h2>
              <p className="text-base text-neutral-800 leading-relaxed">{post.recognitionIntro}</p>

              <ol className="space-y-3">
                {post.recognitionChecklist.map((item) => (
                  <li
                    key={item.title}
                    className="rounded-2xl bg-[#F7F7F5] border border-neutral-200 p-4 sm:p-5"
                  >
                    <h3 className="font-display font-bold text-base text-[#0B0B0B] mb-1">
                      {item.title}
                    </h3>
                    <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">{item.detail}</p>
                  </li>
                ))}
              </ol>

              <div className="rounded-2xl bg-[#FBF6E6] border border-[#C9A227]/60 p-4 sm:p-5 text-sm text-[#0B0B0B] leading-relaxed">
                <p className="font-bold mb-1 flex items-center gap-2">
                  <FileCheck2 className="w-4 h-4 text-[#8A6508]" aria-hidden="true" />
                  Khan Hub Published Legal &amp; Clinical Collaboration Documents
                </p>
                <p>
                  {post.khanhubRegistrationsNote}{' '}
                  <Link
                    href="/certificates"
                    className="font-bold text-[#8A6508] hover:text-[#0B0B0B] underline underline-offset-4"
                  >
                    Inspect official registrations and MOUs on our Certificates page
                  </Link>
                  .
                </p>
              </div>
            </section>

            {/* How to Apply */}
            <section id="how-to-apply-2027" tabIndex={-1} className="space-y-5 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                How to Apply for 2027 Admission at Khan Hub (5 Steps)
              </h2>
              <p className="text-base text-neutral-800 leading-relaxed">{post.howToApplyIntro}</p>

              <figure className="space-y-2">
                <div className="rounded-2xl overflow-hidden border border-neutral-200 bg-white">
                  <Image
                    src={post.applyStepsImage.src}
                    alt={post.applyStepsImage.alt}
                    width={post.applyStepsImage.width}
                    height={post.applyStepsImage.height}
                    loading="lazy"
                    sizes="(max-width: 768px) 100vw, 760px"
                    className="w-full h-auto block"
                  />
                </div>
                {post.applyStepsImage.caption && (
                  <figcaption className="text-xs text-neutral-600 text-center">
                    {post.applyStepsImage.caption}
                  </figcaption>
                )}
              </figure>

              <div className="space-y-3">
                {post.howToApplySteps.map((st) => (
                  <div
                    key={st.stepNumber}
                    className="flex items-start gap-4 rounded-2xl bg-[#F7F7F5] border border-neutral-200 p-4 sm:p-5"
                  >
                    <span className="px-3 py-1.5 rounded-xl bg-[#0B0B0B] text-[#C9A227] font-display font-bold text-xs uppercase shrink-0">
                      {st.stepNumber}
                    </span>
                    <div>
                      <h3 className="font-display font-bold text-base text-[#0B0B0B] mb-1">
                        {st.title}
                      </h3>
                      <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                        {st.description}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* 5 Mistakes */}
            <section id="common-mistakes" tabIndex={-1} className="space-y-4 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                5 Mistakes Students Make When Choosing a Medical Diploma
              </h2>
              <p className="text-base text-neutral-800 leading-relaxed">{post.mistakesIntro}</p>

              <div className="space-y-3">
                {post.commonMistakes.map((m) => (
                  <div
                    key={m.title}
                    className="rounded-2xl bg-white border-2 border-neutral-200 p-4 sm:p-5 flex items-start gap-3"
                  >
                    <AlertTriangle className="w-5 h-5 text-[#8A6508] shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <h3 className="font-display font-bold text-base text-[#0B0B0B] mb-1">{m.title}</h3>
                      <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                        {m.explanation}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Fee & Installment Information */}
            <section id="fee-installments" tabIndex={-1} className="space-y-4 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                Fee and Installment Information (2027 Session)
              </h2>
              <div className="space-y-4 text-base text-neutral-800 leading-relaxed">
                {post.feeParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>

              <div
                tabIndex={0}
                role="region"
                aria-label="Fee breakdown verification checklist"
                className="overflow-x-auto rounded-2xl border border-neutral-200"
              >
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-[#0B0B0B] text-white">
                      <th className="p-3.5 font-display font-bold">Fee Component</th>
                      <th className="p-3.5 font-display font-bold text-[#C9A227]">2027 Status / Verification Note</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-200 bg-white">
                    {post.feeComponents.map((fc) => (
                      <tr key={fc.item}>
                        <th scope="row" className="p-3.5 font-bold text-[#0B0B0B] align-top">
                          {fc.item}
                        </th>
                        <td className="p-3.5 text-neutral-700 align-top">{fc.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <p className="text-sm sm:text-base text-neutral-700">
                To request a printed 2027 fee sheet and scholarship criteria,{' '}
                <Link
                  href="/departments/institute-health-sciences#inquiry-form"
                  className="font-bold text-[#8A6508] hover:text-[#0B0B0B] underline underline-offset-4"
                >
                  submit an online Institute of Health Sciences admission inquiry
                </Link>{' '}
                or message{' '}
                <Link
                  href="/contact"
                  className="font-bold text-[#8A6508] hover:text-[#0B0B0B] underline underline-offset-4"
                >
                  Khan Hub Admissions Contact Desk
                </Link>
                .
              </p>
            </section>

            {/* Frequently Asked Questions */}
            <section id="faq-section" tabIndex={-1} className="space-y-4 scroll-mt-24">
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#0B0B0B] border-l-4 border-[#C9A227] pl-4">
                Frequently Asked Questions (2027 Admissions)
              </h2>
              <div className="space-y-3">
                {post.faqs.map((faq) => (
                  <div
                    key={faq.question}
                    className="rounded-2xl bg-[#F7F7F5] border border-neutral-200 p-4 sm:p-5"
                  >
                    <h3 className="font-display font-bold text-base sm:text-lg text-[#0B0B0B] mb-2">
                      {faq.question}
                    </h3>
                    <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                      {faq.answer}
                    </p>
                  </div>
                ))}
              </div>
            </section>

            {/* Urdu Summary Block (Proper RTL + Noto Nastaliq Urdu) */}
            <section
              id="urdu-summary"
              tabIndex={-1}
              dir="rtl"
              lang="ur"
              className="rounded-3xl bg-[#0B0B0B] text-white border-2 border-[#C9A227] p-6 sm:p-8 space-y-5 scroll-mt-24 font-[family-name:var(--font-urdu)]"
            >
              <h2 className="text-2xl sm:text-3xl font-bold text-[#C9A227] leading-loose">
                {post.urduTitle}
              </h2>
              <div className="space-y-4 text-base sm:text-lg text-neutral-100 leading-[2.2]">
                {post.urduParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
              <ul className="space-y-2.5 pt-2 border-t border-white/15 text-sm sm:text-base text-[#FBF6E6] leading-[2.1]">
                {post.urduQuickPoints.map((pt, idx) => (
                  <li key={idx}>• {pt}</li>
                ))}
              </ul>
            </section>

            {/* About Khan Hub Box + Other Services (E-E-A-T) */}
            <section className="rounded-2xl bg-[#F7F7F5] border border-neutral-200 p-5 sm:p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <Award className="w-5 h-5 text-[#8A6508]" aria-hidden="true" />
                <h2 className="font-display font-bold text-lg text-[#0B0B0B]">
                  About {SITE.fullName}
                </h2>
              </div>
              <p className="text-sm sm:text-base text-neutral-700 leading-relaxed">
                Founded in {SITE.founded} and headquartered at {SITE.address}, {SITE.fullName} operates 16
                community-focused departments spanning medical diploma &amp; allied health education,
                healthcare clinics, job placement, and social welfare across Punjab.{' '}
                <Link
                  href="/about"
                  className="font-bold text-[#8A6508] hover:text-[#0B0B0B] underline underline-offset-4"
                >
                  Read about Khan Hub&apos;s mission and history
                </Link>
                .
              </p>
              <div className="pt-2 flex flex-wrap gap-3 text-xs sm:text-sm">
                <Link
                  href="/departments/rehabilitation"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-neutral-300 hover:border-[#C9A227] font-semibold text-[#0B0B0B]"
                >
                  <HeartHandshake className="w-4 h-4 text-[#8A6508]" aria-hidden="true" />
                  Other Khan Hub Services: Rehabilitation Center
                </Link>
                <Link
                  href="/departments/medical-center"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-neutral-300 hover:border-[#C9A227] font-semibold text-[#0B0B0B]"
                >
                  <Building2 className="w-4 h-4 text-[#8A6508]" aria-hidden="true" />
                  Khan Hub Medical Center
                </Link>
              </div>
            </section>

            {/* Final CTA H2 */}
            <section
              id="admissions-cta"
              tabIndex={-1}
              className="rounded-3xl bg-[#0B0B0B] text-white border-2 border-[#C9A227] p-6 sm:p-8 space-y-5 scroll-mt-24"
            >
              <h2 className="font-display font-bold text-2xl sm:text-3xl text-[#C9A227] leading-tight">
                {post.ctaHeading}
              </h2>
              <div className="space-y-3 text-sm sm:text-base text-neutral-200 leading-relaxed">
                {post.ctaParagraphs.map((para, idx) => (
                  <p key={idx}>{para}</p>
                ))}
              </div>
              <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-2">
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-[#C9A227] text-[#0B0B0B] hover:bg-[#D4A017] font-bold text-sm transition-colors"
                >
                  <SiWhatsapp className="w-5 h-5" aria-hidden="true" />
                  WhatsApp Admissions ({SITE.phone})
                </a>
                <a
                  href={`tel:${SITE.phone}`}
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white text-[#0B0B0B] hover:bg-neutral-100 font-bold text-sm transition-colors"
                >
                  <Phone className="w-4 h-4" aria-hidden="true" />
                  Call {SITE.phone}
                </a>
                <Link
                  href="/departments/institute-health-sciences#inquiry-form"
                  className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl bg-white/10 text-white border border-[#C9A227]/60 hover:bg-[#C9A227]/20 font-bold text-sm transition-colors"
                >
                  Go to Admission Inquiry Page
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </section>
          </article>
        </div>
      </div>
    </main>
  );
}
