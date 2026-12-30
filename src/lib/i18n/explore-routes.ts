import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  COMPARE_EXPLORE_TRANSLATED_ROUTE_PATTERNS,
  EXPLORE_TRANSLATED_ROUTE_PATTERNS,
  localizeGrowthPublicPath,
  type LocalizableSeoHead,
  localizeGrowthSeoHead,
} from '@/lib/i18n/compare-routes';

export { COMPARE_EXPLORE_TRANSLATED_ROUTE_PATTERNS, EXPLORE_TRANSLATED_ROUTE_PATTERNS };

/** Localizes an explore hub href (`/explorar`, `/en/explorar`, …). */
export function localizeExplorePath(path: string, locale: Locale): string {
  return localizeGrowthPublicPath(path, locale);
}

export function localizeExploreSeoHead<T extends LocalizableSeoHead>(
  head: T,
  path: string,
  locale: Locale,
): T {
  if (locale === DEFAULT_LOCALE) {
    return head;
  }
  return localizeGrowthSeoHead(head, path, locale);
}
