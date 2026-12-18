// apps/web/src/lib/media/mediaQueries.ts
'use server';

import { unstable_cache } from 'next/cache';
import { getAdminDb } from '@/lib/firebaseAdmin';
import { PublicMediaItem, PublicMediaListResult } from './types';
import { attachYouTubeViews } from './youtubeViews';

/**
 * Underlying query to fetch public media items from Firestore Admin SDK.
 * Filtered by visible == true and deletedAt == null.
 */
async function fetchPublicMediaFromDb(departmentSlug?: string): Promise<PublicMediaItem[]> {
  try {
    const adminDb = getAdminDb();
    let query: FirebaseFirestore.Query = adminDb
      .collection('public_media')
      .where('visible', '==', true);

    if (departmentSlug && departmentSlug !== 'all') {
      query = query.where('departmentSlug', '==', departmentSlug);
    }

    let snapshot: FirebaseFirestore.QuerySnapshot;
    try {
      // Attempt indexed ordering
      const indexedQuery = query.orderBy('sortKey', 'desc');
      snapshot = await indexedQuery.get();
    } catch (err: any) {
      // Fallback if composite index is pending or not yet deployed
      console.warn('[fetchPublicMediaFromDb] Falling back to in-memory sorting:', err?.message);
      snapshot = await query.get();
    }

    const items: PublicMediaItem[] = [];
    snapshot.forEach((doc) => {
      const data = doc.data() as PublicMediaItem;
      // Strictly exclude soft-deleted items
      if (!data.deletedAt) {
        items.push(data);
      }
    });

    // Ensure descending sort by sortKey
    items.sort((a, b) => (b.sortKey || '').localeCompare(a.sortKey || ''));
    return items;
  } catch (outerErr: any) {
    console.error('[fetchPublicMediaFromDb] Error reading public media:', outerErr?.message);
    return [];
  }
}

/**
 * Cached public media fetcher wrapped in Next.js unstable_cache
 * Cached with tags: 'public-media' and optionally 'public-media:<dept>'
 * Fallback TTL: 3600 seconds (1 hour)
 */
export async function getCachedPublicMedia(
  departmentSlug?: string
): Promise<PublicMediaItem[]> {
  const normalizedSlug = departmentSlug && departmentSlug !== 'all' ? departmentSlug : 'all';
  const tags = ['public-media'];
  if (normalizedSlug !== 'all') {
    tags.push(`public-media:${normalizedSlug}`);
  }

  const cachedFn = unstable_cache(
    async () => fetchPublicMediaFromDb(normalizedSlug === 'all' ? undefined : normalizedSlug),
    ['public-media-list', normalizedSlug],
    {
      revalidate: 3600,
      tags
    }
  );

  return cachedFn();
}

/**
 * Get paginated public media items (optionally filtered by mediaType)
 */
export async function getPublicMediaPaginated(params: {
  departmentSlug?: string;
  mediaType?: 'photo' | 'video' | 'all';
  cursor?: string;
  limit?: number;
}): Promise<PublicMediaListResult> {
  let allItems = await getCachedPublicMedia(params.departmentSlug);

  if (params.mediaType && params.mediaType !== 'all') {
    allItems = allItems.filter((item) => {
      const type = item.mediaType || 'photo';
      return type === params.mediaType;
    });
  }

  const pageSize = params.limit || 24;

  let startIndex = 0;
  if (params.cursor) {
    const foundIdx = allItems.findIndex((item) => item.sortKey === params.cursor);
    if (foundIdx !== -1) {
      startIndex = foundIdx + 1;
    }
  }

  const pageItems = allItems.slice(startIndex, startIndex + pageSize);
  const enrichedItems = await attachYouTubeViews(pageItems);
  const hasMore = startIndex + pageSize < allItems.length;
  const nextCursor = hasMore && pageItems.length > 0 ? pageItems[pageItems.length - 1].sortKey : undefined;

  return {
    items: enrichedItems,
    nextCursor,
    hasMore,
    totalCount: allItems.length
  };
}

function getKarachiDateString(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

/**
 * Selects daily showcase media posts for the homepage:
 * prioritizes posts published today (Asia/Karachi), then rotates through
 * recent posts by day so visitors see fresh daily items with pagination.
 */
export async function getDailyHomepageMedia(maxItems = 10): Promise<{
  items: PublicMediaItem[];
  todayDate: string;
}> {
  const todayDate = getKarachiDateString();
  const allItems = await getCachedPublicMedia('all');
  if (allItems.length === 0) {
    return { items: [], todayDate };
  }

  const todayPosts = allItems.filter((item) => item.publishedDate === todayDate);
  const olderPosts = allItems.filter((item) => item.publishedDate !== todayDate);

  // Rotate older showcase pool daily while preserving recency within a top window
  const pool = olderPosts.slice(0, Math.max(maxItems * 2, 16));
  const dayNumber = Math.floor(Date.now() / (1000 * 60 * 60 * 24));
  const offset = pool.length > 0 ? (dayNumber * 2) % pool.length : 0;
  const rotatedOlder = pool.length > 0 ? [...pool.slice(offset), ...pool.slice(0, offset)] : [];

  const combined = [...todayPosts, ...rotatedOlder].slice(0, maxItems);
  const enriched = await attachYouTubeViews(combined);
  return { items: enriched, todayDate };
}

/**
 * Server Action for client-side "Load More" pagination
 */
export async function loadMorePublicMedia(params: {
  departmentSlug?: string;
  mediaType?: 'photo' | 'video' | 'all';
  cursor?: string;
  limit?: number;
}): Promise<PublicMediaListResult> {
  return getPublicMediaPaginated(params);
}

/**
 * Returns the total count of visible public photos across all departments
 */
export async function getTotalPublicPhotoCount(): Promise<number> {
  const allItems = await getCachedPublicMedia();
  return allItems.filter((i) => (i.mediaType || 'photo') === 'photo').length;
}

/**
 * Returns the total count of visible public videos across all departments
 */
export async function getTotalPublicVideoCount(): Promise<number> {
  const allItems = await getCachedPublicMedia();
  return allItems.filter((i) => i.mediaType === 'video').length;
}
