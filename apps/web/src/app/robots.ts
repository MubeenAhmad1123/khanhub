// apps/web/src/app/robots.ts
import type { MetadataRoute } from 'next';
import { CANONICAL_ORIGIN } from '@/lib/seo/structuredData';

const DISALLOW_PRIVATE_ROUTES = [
  '/api/',
  '/hq/',
  '/admin/',
  '/auth/',
  '/dashboard',
  '/profile',
  '/developer',
  '/organogram',
  '/*/dashboard/',
  '/*/login',
  '/*/setup',
  '/*/register',
];

const EXPLICIT_CRAWLERS = [
  '*',
  'Googlebot',
  'Bingbot',
  'GPTBot',
  'OAI-SearchBot',
  'ChatGPT-User',
  'ClaudeBot',
  'Claude-SearchBot',
  'Claude-User',
  'PerplexityBot',
  'Perplexity-User',
  'Google-Extended',
  'Applebot-Extended',
  'CCBot',
];

export default function robots(): MetadataRoute.Robots {
  return {
    rules: EXPLICIT_CRAWLERS.map((userAgent) => ({
      userAgent,
      allow: ['/'],
      disallow: DISALLOW_PRIVATE_ROUTES,
    })),
    sitemap: `${CANONICAL_ORIGIN}/sitemap.xml`,
    host: CANONICAL_ORIGIN,
  };
}
