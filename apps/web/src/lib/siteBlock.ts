// apps/web/src/lib/siteBlock.ts
import { unstable_cache } from 'next/cache';
import { getAdminDb } from '@/lib/firebaseAdmin';

export interface SiteBlockState {
  isBlocked: boolean;
  heading: string;
  message: string;
  scheduledUnblockAt: string | null;
}

const DEFAULT_SITE_BLOCK: SiteBlockState = {
  isBlocked: false,
  heading: 'Site Unavailable',
  message: 'This site is currently unavailable.',
  scheduledUnblockAt: null,
};

async function fetchSiteBlockStateUncached(): Promise<SiteBlockState> {
  try {
    const adminDb = getAdminDb();
    const docRef = adminDb.doc('settings/siteBlock');
    const docSnap = await docRef.get();

    if (!docSnap.exists) {
      return DEFAULT_SITE_BLOCK;
    }

    const data = docSnap.data();
    if (!data) {
      return DEFAULT_SITE_BLOCK;
    }

    const isBlocked = typeof data.isBlocked === 'boolean' ? data.isBlocked : DEFAULT_SITE_BLOCK.isBlocked;
    const heading = typeof data.heading === 'string' ? data.heading : DEFAULT_SITE_BLOCK.heading;
    const message = typeof data.message === 'string' ? data.message : DEFAULT_SITE_BLOCK.message;

    let scheduledDate: Date | null = null;
    if (data.scheduledUnblockAt) {
      if (typeof data.scheduledUnblockAt.toDate === 'function') {
        scheduledDate = data.scheduledUnblockAt.toDate();
      } else if (data.scheduledUnblockAt instanceof Date) {
        scheduledDate = data.scheduledUnblockAt;
      } else if (typeof data.scheduledUnblockAt === 'string') {
        scheduledDate = new Date(data.scheduledUnblockAt);
      }
    }

    if (scheduledDate && !isNaN(scheduledDate.getTime()) && scheduledDate.getTime() < Date.now()) {
      await docRef.update({
        isBlocked: false,
        scheduledUnblockAt: null,
        updatedAt: new Date(),
      });

      return {
        isBlocked: false,
        heading,
        message,
        scheduledUnblockAt: null,
      };
    }

    return {
      isBlocked,
      heading,
      message,
      scheduledUnblockAt: scheduledDate && !isNaN(scheduledDate.getTime()) ? scheduledDate.toISOString() : null,
    };
  } catch {
    return DEFAULT_SITE_BLOCK;
  }
}

export const getSiteBlockState = unstable_cache(
  fetchSiteBlockStateUncached,
  ['site-block-state-v1'],
  { revalidate: 60 }
);
