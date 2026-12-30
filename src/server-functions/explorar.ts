import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import {
  searchGlobalContent,
  type GlobalSearchResponse,
  type GlobalSearchResult,
} from '@/lib/global-search';
import { formatCityEventDateRange, getCityEventBySlug } from '@/lib/city-events';
import { localizeCityEvent } from '@/lib/i18n/events-editorial';
import { getCachedPublicInsights } from '@/lib/insights/catalog';
import { localizeInsight } from '@/lib/i18n/insights';
import { translate, type MessageKey } from '@/lib/i18n/messages';
import { isValidMonthKey } from '@/lib/months';
import { getExploreHubSections } from '@/lib/public-navigation';
import { appRoutes } from '@/lib/routes';
import { getCityName, getSiteUrl } from '@/lib/site';
import { fetchAvailableDataMonths } from '@/lib/api';
import { buildFallbackAvailableMonths } from '@/lib/shared-data-fallbacks';
import { inputValidator } from '@/server-functions/input-validator';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';
import { createExploreTranslator } from '@/lib/i18n/explore';
import { localizeGrowthPublicPath } from '@/lib/i18n/compare-routes';

const ExploreSearchParamsSchema = z.object({
  q: z.string().trim().max(200).optional(),
  locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
}).prefault({});

function localizeResult(
  result: GlobalSearchResult,
  locale: Locale,
  insightCatalog: Awaited<ReturnType<typeof getCachedPublicInsights>>,
  nowIso: string,
): GlobalSearchResult {
  const href = localizeGrowthPublicPath(result.href, locale);
  if (locale === DEFAULT_LOCALE) {
    return { ...result, href };
  }
  if (result.id.startsWith('event:')) {
    const [, year, slug] = result.id.split(':');
    const event = year && slug ? getCityEventBySlug(year, slug, nowIso) : null;
    if (event) {
      const localized = localizeCityEvent(event, locale);
      const category = translate(
        locale,
        `search.event.category.${localized.category}` as MessageKey,
      );
      const holiday = localized.isPublicHoliday
        ? ` · ${translate(locale, 'search.result.event.publicHoliday')}`
        : '';
      return {
        ...result,
        href,
        title: `${localized.title} (${localized.year})`,
        description: `${formatCityEventDateRange(localized, locale)} · ${category}${holiday}. ${localized.summary}`,
      };
    }
  }
  if (result.id.startsWith('insight:') && insightCatalog && !insightCatalog.degraded) {
    const insight = insightCatalog.insights.find(
      (candidate) => result.id === `insight:${candidate.id}`,
    );
    if (insight) {
      const localized = localizeInsight(insight, locale);
      return {
        ...result,
        href,
        title: localized.title,
        description: `${localized.summary} ${localized.typeLabel}.`,
        badge: localized.typeLabel,
      };
    }
  }
  return { ...result, href };
}

async function localizeSearchResponse(
  response: GlobalSearchResponse,
  locale: Locale,
  nowIso: string,
): Promise<GlobalSearchResponse> {
  const needsInsightCatalog =
    locale !== DEFAULT_LOCALE &&
    response.groups.some((group) =>
      group.results.some((result) => result.id.startsWith('insight:')),
    );
  const insightCatalog = needsInsightCatalog
    ? await getCachedPublicInsights().catch(() => null)
    : null;
  return {
    ...response,
    groups: response.groups.map((group) => ({
      ...group,
      results: group.results.map((result) =>
        localizeResult(result, locale, insightCatalog, nowIso),
      ),
    })),
  };
}

export const getExploreLoaderData = createServerFn({ method: 'GET' })
  .validator(inputValidator(ExploreSearchParamsSchema))
  .handler(async ({ data: { q, locale } }) => {
  const nowIso = new Date().toISOString();
  const cityName = getCityName();
  const t = createExploreTranslator(locale);
  const localizedExplorePath = localizeGrowthPublicPath(appRoutes.explore(), locale);
  const breadcrumbs = createRootBreadcrumbs({
    label: t('explore.breadcrumb.explore'),
    href: localizedExplorePath,
  }).map((item, index) =>
    index === 0 ? { ...item, label: t('explore.breadcrumb.home') } : item,
  );

  const availableMonths = await fetchAvailableDataMonths().catch(() =>
    buildFallbackAvailableMonths(nowIso)
  );

  const latestMonth = availableMonths.months.filter(isValidMonthKey)[0] ?? null;
  const sections = getExploreHubSections({ latestMonth, locale }).map((section) => ({
    ...section,
    items: section.items.map((item) => ({
      ...item,
      href: localizeGrowthPublicPath(item.href, locale),
    })),
  }));
  const totalTools = sections.reduce((count, section) => count + section.items.length, 0);
  const itemList = sections.flatMap((section) => section.items);

  const trimmedQuery = q?.trim() ?? '';
  const rawSearchResults = trimmedQuery
    ? await searchGlobalContent(trimmedQuery, undefined, locale).catch(() => null)
    : null;
  const searchResults = rawSearchResults
    ? await localizeSearchResponse(rawSearchResults, locale, nowIso)
    : null;

  return {
    locale,
    searchQuery: trimmedQuery,
    searchResults,
    latestMonth,
    sections,
    totalTools,
    breadcrumbs,
    structuredData: {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbStructuredData(breadcrumbs, locale),
        {
          '@type': 'CollectionPage',
          name: t('explore.ld.name', { city: cityName }),
          description: t('explore.ld.description'),
          url: `${getSiteUrl()}${localizedExplorePath}`,
          inLanguage: locale,
          hasPart: itemList.map((item, index) => ({
            '@type': 'ListItem',
            position: index + 1,
            name: item.title,
            url: `${getSiteUrl()}${item.href}`,
          })),
        },
      ],
    },
  };
});
