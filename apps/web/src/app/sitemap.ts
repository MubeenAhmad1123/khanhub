// apps/web/src/app/sitemap.ts
import type { MetadataRoute } from 'next';
import { DEPARTMENTS } from '@/data/departments';
import { getAllBlogPosts } from '@/data/blog';
import { CANONICAL_ORIGIN } from '@/lib/seo/structuredData';

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();

  const staticRoutes: Array<{
    path: string;
    changeFrequency: MetadataRoute.Sitemap[number]['changeFrequency'];
    priority: number;
  }> = [
    { path: '', changeFrequency: 'daily', priority: 1.0 },
    { path: '/blog', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/departments', changeFrequency: 'weekly', priority: 0.9 },
    { path: '/about', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/certificates', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/contact', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/leadership', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/organogram', changeFrequency: 'weekly', priority: 0.8 },
    { path: '/donate', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/emergency', changeFrequency: 'monthly', priority: 0.8 },
    { path: '/success-stories', changeFrequency: 'weekly', priority: 0.7 },
    { path: '/affiliate', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/franchise', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/media', changeFrequency: 'weekly', priority: 0.7 },
    { path: '/app-download', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/download-app', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/vehari', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/multan', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/lahore', changeFrequency: 'monthly', priority: 0.7 },
    { path: '/whatsapp', changeFrequency: 'monthly', priority: 0.6 },
    { path: '/privacy-policy', changeFrequency: 'yearly', priority: 0.3 },
    { path: '/terms', changeFrequency: 'yearly', priority: 0.3 },
  ];

  const entries: MetadataRoute.Sitemap = staticRoutes.map((route) => ({
    url: `${CANONICAL_ORIGIN}${route.path}`,
    lastModified: now,
    changeFrequency: route.changeFrequency,
    priority: route.priority,
  }));

  // Blog articles
  for (const post of getAllBlogPosts()) {
    entries.push({
      url: `${CANONICAL_ORIGIN}/blog/${post.slug}`,
      lastModified: new Date(post.dateModified || post.datePublished),
      changeFrequency: 'weekly',
      priority: 0.9,
    });
  }

  // Departments & sub-program detail pages
  for (const dept of DEPARTMENTS) {
    entries.push({
      url: `${CANONICAL_ORIGIN}/departments/${dept.slug}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.8,
    });

    if (Array.isArray(dept.programs)) {
      for (const prog of dept.programs) {
        if (typeof prog !== 'string' && prog.slug) {
          entries.push({
            url: `${CANONICAL_ORIGIN}/departments/${dept.slug}/${prog.slug}`,
            lastModified: now,
            changeFrequency: 'monthly',
            priority: 0.7,
          });
        }
      }
    }

    if (Array.isArray(dept.subDepartments)) {
      for (const sub of dept.subDepartments) {
        for (const course of sub.courses) {
          if (course.slug) {
            entries.push({
              url: `${CANONICAL_ORIGIN}/departments/${dept.slug}/${course.slug}`,
              lastModified: now,
              changeFrequency: 'monthly',
              priority: 0.7,
            });
          }
        }
      }
    }
  }

  // Public department directories & media galleries
  entries.push(
    {
      url: `${CANONICAL_ORIGIN}/departments/job-placement/directory`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
    {
      url: `${CANONICAL_ORIGIN}/departments/it/directory`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    },
    {
      url: `${CANONICAL_ORIGIN}/media/general`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    }
  );

  for (const dept of DEPARTMENTS) {
    entries.push({
      url: `${CANONICAL_ORIGIN}/media/${dept.slug}`,
      lastModified: now,
      changeFrequency: 'weekly',
      priority: 0.6,
    });
  }

  return entries;
}
