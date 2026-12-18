// apps/web/src/data/blog.ts
import type { FaqSchemaItem } from '@/lib/seo/structuredData';
import { MEDICAL_DIPLOMA_2027_POST } from '@/data/posts/medical-diploma-courses-pakistan-2027';

export interface BlogImageMeta {
  src: string;
  alt: string;
  width: number;
  height: number;
  caption?: string;
}

export interface BlogTocItem {
  id: string;
  label: string;
  level: 2 | 3;
}

export interface BlogCourseGuide {
  id: string;
  title: string;
  shortCode: string;
  programUrl: string;
  whatItIs: string;
  whoItSuits: string;
  duration: string;
  eligibility: string;
  whatYouLearn: string[];
  jobRoles: string[];
  workplaces: string[];
  note?: string;
}

export interface BlogComparisonRow {
  program: string;
  duration: string;
  eligibility: string;
  workplaces: string;
  bestFor: string;
}

export interface BlogPathwayComparisonRow {
  aspect: string;
  diploma: string;
  bsPharmD: string;
  mbbs: string;
}

export interface BlogPost {
  slug: string;
  title: string;
  seoTitle: string;
  metaDescription: string;
  category: string;
  primaryKeyword: string;
  secondaryKeywords: string[];
  authorName: string;
  reviewerLine: string;
  datePublished: string; // ISO 8601
  dateModified: string;  // ISO 8601
  readingTimeMinutes: number;
  heroImage: BlogImageMeta;
  overviewImage: BlogImageMeta;
  midwiferyImage: BlogImageMeta;
  pharmacyOtImage: BlogImageMeta;
  applyStepsImage: BlogImageMeta;
  quickAnswerSummary: string[];
  openingParagraphs: string[];
  why2027Paragraphs: string[];
  why2027Highlights: string[];
  pathwayComparisonIntro: string;
  pathwayComparisonRows: BlogPathwayComparisonRow[];
  pathwayTakeaway: string;
  coursesIntro: string;
  courseGuides: BlogCourseGuide[];
  courseComparisonRows: BlogComparisonRow[];
  careerScopeParagraphs: string[];
  careerPathways: { title: string; detail: string }[];
  recognitionIntro: string;
  recognitionChecklist: { title: string; detail: string; verifyLinkLabel?: string }[];
  khanhubRegistrationsNote: string;
  howToApplyIntro: string;
  howToApplySteps: { stepNumber: string; title: string; description: string }[];
  mistakesIntro: string;
  commonMistakes: { title: string; explanation: string }[];
  feeParagraphs: string[];
  feeComponents: { item: string; status: string }[];
  faqs: FaqSchemaItem[];
  urduTitle: string;
  urduParagraphs: string[];
  urduQuickPoints: string[];
  ctaHeading: string;
  ctaParagraphs: string[];
  toc: BlogTocItem[];
}

export const BLOG_POSTS: BlogPost[] = [MEDICAL_DIPLOMA_2027_POST];

export function getAllBlogPosts(): BlogPost[] {
  return BLOG_POSTS;
}

export function getBlogPostBySlug(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((post) => post.slug === slug);
}
