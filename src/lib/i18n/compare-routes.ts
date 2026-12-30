import { DEFAULT_LOCALE, isTranslatedPath, localizePathname, type Locale } from '@/lib/i18n/locales';
import { getSiteUrl } from '@/lib/site';

/**
 * English route patterns owned by the compare hub. Exported as hints so the
 * orchestrator can append them to `TRANSLATED_ROUTE_PATTERNS` in
 * `src/lib/i18n/locales.ts` without touching this module.
 */
export const COMPARE_TRANSLATED_ROUTE_PATTERNS: readonly RegExp[] = [/^\/comparar$/u];

/** English route patterns owned by the explore hub. */
export const EXPLORE_TRANSLATED_ROUTE_PATTERNS: readonly RegExp[] = [/^\/explorar$/u];

/** Both route patterns together, ready to spread into the central list. */
export const COMPARE_EXPLORE_TRANSLATED_ROUTE_PATTERNS: readonly RegExp[] = [
  ...COMPARE_TRANSLATED_ROUTE_PATTERNS,
  ...EXPLORE_TRANSLATED_ROUTE_PATTERNS,
];

function normalizePathname(pathname: string): string {
  if (pathname.length > 1 && pathname.endsWith('/')) {
    return pathname.slice(0, -1);
  }
  return pathname || '/';
}

export function isCompareTranslatedPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return COMPARE_TRANSLATED_ROUTE_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function isExploreTranslatedPath(pathname: string): boolean {
  const normalized = normalizePathname(pathname);
  return EXPLORE_TRANSLATED_ROUTE_PATTERNS.some((pattern) => pattern.test(normalized));
}

const EXTRA_TRANSLATED_PATH = /^\/(?:comparar|explorar)(?:\/|$)/u;

/**
 * Localizes a public pathname/href for the compare and explore hubs even while
 * the central route patterns have not been activated yet. Once the orchestrator
 * spreads `COMPARE_EXPLORE_TRANSLATED_ROUTE_PATTERNS` into `locales.ts`, this
 * helper converges with `localizePathname` and remains idempotent.
 */
export function localizeGrowthPublicPath(path: string, locale: Locale): string {
  if (locale === DEFAULT_LOCALE) {
    return path;
  }

  const match = /^([^?#]*)(.*)$/u.exec(path);
  const pathname = match?.[1] ?? path;
  const suffix = match?.[2] ?? '';
  if (!pathname || !pathname.startsWith('/')) {
    return path;
  }
  if (pathname === '/en' || pathname.startsWith('/en/')) {
    return path;
  }

  const normalized = normalizePathname(pathname);
  const localized = localizePathname(normalized, locale);
  if (localized !== normalized || !EXTRA_TRANSLATED_PATH.test(normalized)) {
    return `${localized}${suffix}`;
  }
  return `/en${normalized}${suffix}`;
}

export function localizeComparePath(path: string, locale: Locale): string {
  return localizeGrowthPublicPath(path, locale);
}

export type LocalizableSeoHead = {
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};

/**
 * Patches canonical, hreflang, og:url and og:locale:alternate for `/comparar`
 * and `/explorar` when the central route patterns have not been activated yet.
 * After activation `isTranslatedPath(path)` is true and the head returned by
 * `buildSeoHead` is left byte-identical.
 */
export function localizeGrowthSeoHead<T extends LocalizableSeoHead>(
  head: T,
  path: string,
  locale: Locale,
): T {
  if (locale === DEFAULT_LOCALE || isTranslatedPath(path)) {
    return head;
  }

  const pathname = path.split(/[?#]/, 1)[0] ?? path;
  const site = getSiteUrl();
  const esPath = pathname === '/' ? '/' : normalizePathname(pathname);
  const enPath = esPath === '/' ? '/en' : `/en${esPath}`;
  const esUrl = `${site}${esPath}`;
  const enUrl = `${site}${enPath}`;

  const links = [
    { rel: 'canonical', href: enUrl },
    { rel: 'alternate', hreflang: 'es', href: esUrl },
    { rel: 'alternate', hreflang: 'en', href: enUrl },
    { rel: 'alternate', hreflang: 'x-default', href: esUrl },
  ];

  const meta: Array<Record<string, string>> = [];
  for (const entry of head.meta) {
    if (entry.property === 'og:url') {
      meta.push({ ...entry, content: enUrl });
      continue;
    }
    meta.push(entry);
    if (entry.property === 'og:locale') {
      meta.push({ property: 'og:locale:alternate', content: 'es_ES' });
    }
  }

  return { ...head, meta, links };
}
