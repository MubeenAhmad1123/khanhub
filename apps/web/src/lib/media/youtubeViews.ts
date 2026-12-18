// apps/web/src/lib/media/youtubeViews.ts
import { unstable_cache } from 'next/cache';
import type { PublicMediaItem } from './types';

async function fetchSingleYouTubeViewCount(videoId: string): Promise<number | null> {
  if (!videoId || !/^[a-zA-Z0-9_-]{11}$/.test(videoId)) {
    return null;
  }

  try {
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (apiKey) {
      const apiRes = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=statistics&id=${encodeURIComponent(videoId)}&key=${encodeURIComponent(apiKey)}`,
        { signal: AbortSignal.timeout(4000) }
      );
      if (apiRes.ok) {
        const json = (await apiRes.json()) as {
          items?: Array<{ statistics?: { viewCount?: string } }>;
        };
        const raw = json?.items?.[0]?.statistics?.viewCount;
        if (raw && /^\d+$/.test(raw)) {
          return Number.parseInt(raw, 10);
        }
      }
    }

    const res = await fetch(`https://www.youtube.com/watch?v=${encodeURIComponent(videoId)}`, {
      headers: {
        'User-Agent':
          'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
        'Accept-Language': 'en-US,en;q=0.9',
      },
      signal: AbortSignal.timeout(4000),
    });

    if (!res.ok) return null;
    const html = await res.text();
    const match =
      html.match(/"viewCount":"(\d+)"/) ||
      html.match(/itemprop="interactionCount" content="(\d+)"/);

    if (match && match[1]) {
      const parsed = Number.parseInt(match[1], 10);
      return Number.isFinite(parsed) ? parsed : null;
    }

    return null;
  } catch {
    return null;
  }
}

export const getCachedYouTubeViewCount = (videoId: string): Promise<number | null> => {
  const fn = unstable_cache(
    () => fetchSingleYouTubeViewCount(videoId),
    ['yt-video-views-v1', videoId],
    { revalidate: 3600, tags: ['public-media', `yt-views:${videoId}`] }
  );
  return fn();
};

export async function attachYouTubeViews(items: PublicMediaItem[]): Promise<PublicMediaItem[]> {
  const videoItems = items.filter(
    (item) => item.mediaType === 'video' && Boolean(item.youtubeVideoId)
  );
  if (videoItems.length === 0) return items;

  const uniqueIds = Array.from(
    new Set(videoItems.map((item) => item.youtubeVideoId as string))
  );

  const countEntries = await Promise.all(
    uniqueIds.map(async (id) => [id, await getCachedYouTubeViewCount(id)] as const)
  );
  const countMap = new Map<string, number | null>(countEntries);

  return items.map((item) => {
    if (item.mediaType !== 'video' || !item.youtubeVideoId) return item;
    return {
      ...item,
      viewCount: countMap.get(item.youtubeVideoId) ?? null,
    };
  });
}
