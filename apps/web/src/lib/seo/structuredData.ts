// apps/web/src/lib/seo/structuredData.ts
import { SITE } from '@/data/site';

export const CANONICAL_ORIGIN = 'https://khanhub.com.pk';

export interface BreadcrumbSchemaItem {
  name: string;
  url: string;
}

export interface FaqSchemaItem {
  question: string;
  answer: string;
}

export interface ArticleSchemaInput {
  headline: string;
  description: string;
  url: string;
  images: string[];
  datePublished: string;
  dateModified: string;
  authorName: string;
  keywords?: string[];
  section?: string;
}

export function buildEducationalOrganizationJsonLd() {
  const sameAs = Object.values(SITE.social).filter(
    (u): u is string => typeof u === 'string' && u.startsWith('https://') && !u.includes('wa.me')
  );

  return {
    '@context': 'https://schema.org',
    '@type': 'EducationalOrganization',
    name: SITE.fullName,
    alternateName: 'Khan Hub Group of Companies',
    url: CANONICAL_ORIGIN,
    logo: {
      '@type': 'ImageObject',
      url: `${CANONICAL_ORIGIN}/logo-circle.webp`,
    },
    telephone: '+92-300-6395220',
    email: SITE.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: 'Multan Road Pir Murad',
      addressLocality: 'Vehari',
      addressRegion: 'Punjab',
      addressCountry: 'PK',
    },
    areaServed: ['Vehari', 'Multan', 'Bahawalpur', 'Khanewal', 'Lodhran', 'Sahiwal', 'Punjab', 'Pakistan'],
    sameAs,
  };
}

export function buildBreadcrumbListJsonLd(items: BreadcrumbSchemaItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url.startsWith('http') ? item.url : `${CANONICAL_ORIGIN}${item.url}`,
    })),
  };
}

export function buildFaqPageJsonLd(faqs: FaqSchemaItem[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildArticleJsonLd(input: ArticleSchemaInput) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: input.headline,
    description: input.description,
    image: input.images.map((img) => (img.startsWith('http') ? img : `${CANONICAL_ORIGIN}${img}`)),
    datePublished: input.datePublished,
    dateModified: input.dateModified,
    author: {
      '@type': 'Organization',
      name: input.authorName,
      url: CANONICAL_ORIGIN,
    },
    publisher: {
      '@type': 'Organization',
      name: SITE.fullName,
      url: CANONICAL_ORIGIN,
      logo: {
        '@type': 'ImageObject',
        url: `${CANONICAL_ORIGIN}/logo-circle.webp`,
      },
    },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': input.url.startsWith('http') ? input.url : `${CANONICAL_ORIGIN}${input.url}`,
    },
    ...(input.keywords?.length ? { keywords: input.keywords.join(', ') } : {}),
    ...(input.section ? { articleSection: input.section } : {}),
  };
}
