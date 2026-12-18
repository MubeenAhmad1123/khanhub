# Khan Hub Technical SEO & Content Publishing Checklist

Canonical Origin: `https://khanhub.com.pk` (apex domain, no `www`).

## 1. Pre-Publish Crawlability Checks
- Ensure `apps/web/src/app/robots.ts` allows public content and disallows all private/portal routes (`/api/`, `/hq/`, `/admin/`, `/auth/`, `/dashboard`, `/profile`, `/developer`, `/*/dashboard/`, `/*/login`, `/*/setup`, `/*/register`).
- Ensure `apps/web/src/app/sitemap.ts` includes the new URL (`/blog/<slug>`) with valid `lastModified`, `changeFrequency`, and `priority`.
- Never re-add `next-sitemap` `postbuild` or static `public/robots.txt` / `public/sitemap*.xml` overrides.
- Do not call `headers()` or `cookies()` unconditionally inside `apps/web/src/app/layout.tsx` or `SiteBlockGate.tsx`; keep public routes statically edge-cacheable (`○` / `●`).
- Update `apps/web/public/llms.txt` and `apps/web/public/llms-full.txt` when adding major cornerstone guides or course pages.

## 2. On-Page SEO Requirements (Per Blog Post)
- Register typed metadata & content in `apps/web/src/data/posts/<slug>.ts` and export in `apps/web/src/data/blog.ts`.
- **Title**: 50–60 characters with primary keyword upfront.
- **Meta Description**: 140–158 characters including primary keyword + call to action.
- **H1**: Strictly one `<h1>` matching article intent.
- **Heading Hierarchy**: Logical `<h2>` and `<h3>` sections with stable `id` attributes matching the TOC links.
- **Images**: Store `.webp` files in `apps/web/public/images/blog/`, render with `next/image` and explicit `width`/`height`, `priority` on the hero image only, `loading="lazy"` on body images, and descriptive unique `alt` text.
- **Structured Data (`JsonLd`)**: Render `Article`, `FAQPage` (matching visible FAQ text verbatim), `BreadcrumbList`, and `EducationalOrganization` JSON-LD using `apps/web/src/lib/seo/structuredData.ts`.
- **Accuracy & E-E-A-T**: Never fabricate fees, dates, seat quotas, statistics, quotes, or regulatory registration numbers. Use `[VERIFY: ...]` markers for unverified facts.

## 3. Build & Local Verification
1. Run `npx.cmd --prefix apps/web tsc --noEmit`
2. Run `npm.cmd --prefix apps/web run lint`
3. Run `npm.cmd --prefix apps/web run build`
4. Start production server (`npm.cmd --prefix apps/web run start`) and verify `200 OK` on `/robots.txt`, `/sitemap.xml`, `/llms.txt`, `/blog`, and `/blog/<slug>`.
