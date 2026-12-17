import { getInstanceConfig } from '@/lib/instance-config';

/** Optional public social profile configured for this instance. */
export function getInstagramUrl(): string | null {
  try {
    return getInstanceConfig().links.instagramUrl;
  } catch {
    return null;
  }
}

export const INSTAGRAM_URL = getInstagramUrl();
