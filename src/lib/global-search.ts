import { cache } from 'react';
import { fetchAvailableDataMonths, fetchStations } from '@/lib/api';
import { formatMonthLabel, isValidMonthKey } from '@/lib/months';
import { destinationPath, listLocalizedDestinations } from '@/lib/destinations';
import {
  formatCityEventDateRange,
  getCityEventPath,
  getCityEvents,
  isCityEventDateKey,
  type CityEventCategory,
} from '@/lib/city-events';
import { openApiDocument } from '@/lib/openapi-document';
import { getCachedPublicInsights } from '@/lib/insights/catalog';
import { isGrowthCity } from '@/lib/growth-city';
import { INSIGHT_TYPE_LABELS } from '@/lib/insights/copy';
import { PUBLIC_SEARCHABLE_PAGE_ITEMS } from '@/lib/public-navigation';
import { appRoutes } from '@/lib/routes';
import { getDistrictSeoRows } from '@/lib/seo-districts';
import { getSeoPageConfig, PRIMARY_SEO_PAGE_SLUGS } from '@/lib/seo-pages';
import { getCityName, getSystemName } from '@/lib/site';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { translate, type MessageKey } from '@/lib/i18n/messages';
import { translateNavLabel } from '@/lib/i18n/nav-labels';

type GlobalSearchGroupId =
  | 'stations'
  | 'districts'
  | 'destinations'
  | 'insights'
  | 'events'
  | 'reports'
  | 'pages'
  | 'api';

export type GlobalSearchEntry = {
  id: string;
  group: GlobalSearchGroupId;
  title: string;
  description: string;
  href: string;
  badge: string;
  keywords: string[];
};

export type GlobalSearchResult = GlobalSearchEntry & {
  score: number;
};

export type GlobalSearchGroup = {
  id: GlobalSearchGroupId;
  title: string;
  emptyLabel: string;
  results: GlobalSearchResult[];
};

export type GlobalSearchResponse = {
  query: string;
  normalizedQuery: string;
  totalMatches: number;
  groups: GlobalSearchGroup[];
};

const GROUP_META_KEYS: Record<
  GlobalSearchGroupId,
  { title: MessageKey; emptyLabel: MessageKey }
> = {
  stations: {
    title: 'search.group.stations',
    emptyLabel: 'search.group.stations.empty',
  },
  districts: {
    title: 'search.group.districts',
    emptyLabel: 'search.group.districts.empty',
  },
  destinations: {
    title: 'search.group.destinations',
    emptyLabel: 'search.group.destinations.empty',
  },
  insights: {
    title: 'search.group.insights',
    emptyLabel: 'search.group.insights.empty',
  },
  events: {
    title: 'search.group.events',
    emptyLabel: 'search.group.events.empty',
  },
  reports: {
    title: 'search.group.reports',
    emptyLabel: 'search.group.reports.empty',
  },
  pages: {
    title: 'search.group.pages',
    emptyLabel: 'search.group.pages.empty',
  },
  api: {
    title: 'search.group.api',
    emptyLabel: 'search.group.api.empty',
  },
};

function localizedGroupMeta(
  locale: Locale,
): Record<GlobalSearchGroupId, { title: string; emptyLabel: string }> {
  return Object.fromEntries(
    (Object.keys(GROUP_META_KEYS) as GlobalSearchGroupId[]).map((id) => [
      id,
      {
        title: translate(locale, GROUP_META_KEYS[id].title),
        emptyLabel: translate(locale, GROUP_META_KEYS[id].emptyLabel),
      },
    ]),
  ) as Record<GlobalSearchGroupId, { title: string; emptyLabel: string }>;
}

const INSIGHT_TYPE_LABELS_EN: Record<keyof typeof INSIGHT_TYPE_LABELS, string> = {
  station_improvement: 'Station improvement',
  station_decline: 'Station decline',
  district_improvement: 'District improvement',
  activity_record: 'Activity record',
  availability_record: 'Availability record',
  longest_empty: 'Longest time without bikes',
  longest_full: 'Longest time without free docks',
  peak_hour_change: 'Peak hour change',
  unusual_day: 'Unusual day',
  weekend_pattern: 'Weekend pattern',
  night_activity: 'Night activity',
  seasonal_change: 'Seasonal change',
  year_comparison: 'Year-on-year comparison',
  event_impact: 'Event overlap',
};

function insightTypeLabel(type: keyof typeof INSIGHT_TYPE_LABELS, locale: Locale): string {
  return locale === 'en' ? INSIGHT_TYPE_LABELS_EN[type] : INSIGHT_TYPE_LABELS[type];
}

function eventCategoryLabel(category: CityEventCategory, locale: Locale): string {
  return translate(locale, `search.event.category.${category}` as MessageKey);
}

function formatEventDateRange(
  event: { from: string; to: string },
  locale: Locale,
): string {
  if (locale === DEFAULT_LOCALE) {
    return formatCityEventDateRange(event);
  }
  if (!isCityEventDateKey(event.from)) {
    return event.from;
  }
  const formatDate = (value: string, options: Intl.DateTimeFormatOptions): string => {
    const [year, month, day] = value.split('-').map(Number);
    return new Intl.DateTimeFormat('en-GB', {
      ...options,
      timeZone: 'UTC',
    }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)));
  };
  if (!isCityEventDateKey(event.to) || event.from === event.to) {
    return formatDate(event.from, { day: 'numeric', month: 'long', year: 'numeric' });
  }
  const sameYear = event.from.slice(0, 4) === event.to.slice(0, 4);
  const sameMonth = sameYear && event.from.slice(0, 7) === event.to.slice(0, 7);
  if (sameMonth) {
    const fromDay = Number(event.from.slice(8, 10));
    const toDay = Number(event.to.slice(8, 10));
    return `${fromDay}–${toDay} ${formatDate(event.from, { month: 'long', year: 'numeric' })}`;
  }
  if (sameYear) {
    return `${formatDate(event.from, { day: 'numeric', month: 'long' })} – ${formatDate(
      event.to,
      { day: 'numeric', month: 'long', year: 'numeric' },
    )}`;
  }
  return `${formatDate(event.from, { day: 'numeric', month: 'long', year: 'numeric' })} – ${formatDate(
    event.to,
    { day: 'numeric', month: 'long', year: 'numeric' },
  )}`;
}

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9/]+/gu, ' ')
    .trim();
}

function tokenize(value: string): string[] {
  return normalizeText(value)
    .split(/\s+/u)
    .filter(Boolean);
}

function scoreEntry(entry: GlobalSearchEntry, query: string): number {
  const normalizedQuery = normalizeText(query);

  if (!normalizedQuery) {
    return 0;
  }

  const tokens = tokenize(query);
  const primary = normalizeText(`${entry.title} ${entry.badge}`);
  const secondary = normalizeText(
    `${entry.description} ${entry.keywords.join(' ')} ${entry.href}`
  );
  const combined = `${primary} ${secondary}`.trim();

  if (!tokens.every((token) => combined.includes(token))) {
    return 0;
  }

  let score = 0;

  if (primary === normalizedQuery) {
    score += 120;
  } else if (primary.startsWith(normalizedQuery)) {
    score += 90;
  } else if (primary.includes(normalizedQuery)) {
    score += 65;
  } else if (secondary.includes(normalizedQuery)) {
    score += 35;
  }

  for (const token of tokens) {
    if (primary.startsWith(token)) {
      score += 18;
    } else if (primary.includes(token)) {
      score += 12;
    } else if (secondary.includes(token)) {
      score += 5;
    }
  }

  return score;
}

function sortResults(
  left: GlobalSearchResult,
  right: GlobalSearchResult,
  locale: Locale,
): number {
  return (
    right.score - left.score ||
    left.title.localeCompare(right.title, locale, { sensitivity: 'base' })
  );
}

export function buildDeveloperEndpointAnchorId(
  path: string,
  method: string
): string {
  const normalized = `${method}-${path}`
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '');

  return `endpoint-${normalized}`;
}

const getGlobalSearchSources = cache(async () => {
  const nowIso = new Date().toISOString();
  const [stations, districts, availableMonths, insightsCatalog] = await Promise.all([
    fetchStations().catch(() => ({
      stations: [],
      generatedAt: nowIso,
      dataState: 'no_coverage' as const,
    })),
    getDistrictSeoRows().catch(() => []),
    fetchAvailableDataMonths().catch(() => ({ months: [], generatedAt: nowIso })),
    getCachedPublicInsights().catch(() => null),
  ]);

  return { stations, districts, availableMonths, insightsCatalog };
});

function buildGlobalSearchEntries(
  sources: Awaited<ReturnType<typeof getGlobalSearchSources>>,
  locale: Locale,
): GlobalSearchEntry[] {
  const { stations, districts, availableMonths, insightsCatalog } = sources;
  const growthCity = isGrowthCity();
  const t = (key: MessageKey, params?: Record<string, string | number>) =>
    translate(locale, key, params);
  const systemName = getSystemName();
  const cityName = getCityName();

  const pageEntries: GlobalSearchEntry[] = [
    ...PUBLIC_SEARCHABLE_PAGE_ITEMS.filter(
      (item) =>
        growthCity || (item.id !== 'destinations' && item.id !== 'events'),
    ).map((item) => {
      const label = translateNavLabel(locale, item);
      const descriptionKey: MessageKey =
        item.id === 'help'
          ? 'search.result.page.help'
          : item.id === 'explore'
            ? 'search.result.page.explore'
            : item.id === 'map'
              ? 'search.result.page.map'
              : 'search.result.page.description';
      const keywords =
        item.id === 'help'
          ? [item.label, label, item.href, 'metodología', 'calidad datos', 'gbfs', 'faq']
          : item.id === 'explore'
            ? [item.label, label, item.href, 'explorar', 'herramientas', 'rankings', 'comparador']
            : item.id === 'map'
              ? [item.label, label, item.href, 'mapa', 'alertas', 'operaciones']
              : [item.label, label, item.href];

      return {
        id: `page:${item.id}`,
        group: 'pages' as const,
        title: label,
        description: t(descriptionKey, { label: label.toLowerCase() }),
        href: item.href,
        badge:
          item.id === 'map'
            ? t('search.badge.advancedMap')
            : t('search.badge.page'),
        keywords,
      };
    }),
    {
      id: 'page:biciradar',
      group: 'pages',
      title: t('search.result.biciradar.title'),
      description: t('search.result.biciradar.description'),
      href: appRoutes.biciradar(),
      badge: t('search.badge.biciradar'),
      keywords: ['biciradar', 'app', 'movil', 'descarga', 'download'],
    },
    {
      id: 'page:utility-landing',
      group: 'pages',
      title: t('search.result.utility.title', { system: systemName, city: cityName }),
      description: t('search.result.utility.description'),
      href: appRoutes.utilityLanding(),
      badge: t('search.badge.acquisition'),
      keywords: [
        `mapa bizi ${cityName.toLowerCase()}`,
        'estaciones en tiempo real',
        'disponibilidad bizi',
        'stations real time',
      ],
    },
    {
      id: 'page:insights-landing',
      group: 'pages',
      title: t('search.result.insightsLanding.title', { system: systemName, city: cityName }),
      description: t('search.result.insightsLanding.description'),
      href: appRoutes.insightsLanding(),
      badge: t('search.badge.acquisition'),
      keywords: [
        `estadisticas bizi ${cityName.toLowerCase()}`,
        'ranking bizi',
        'informes bizi',
        'statistics',
        'ranking',
      ],
    },
    {
      id: 'page:compare-stations',
      group: 'pages',
      title: t('search.result.compareStations.title'),
      description: t('search.result.compareStations.description'),
      href: appRoutes.compare({ dimension: 'stations' }),
      badge: t('search.badge.compare'),
      keywords: ['comparar estaciones', 'station vs station', 'comparador', 'compare stations'],
    },
    {
      id: 'page:compare-districts',
      group: 'pages',
      title: t('search.result.compareDistricts.title'),
      description: t('search.result.compareDistricts.description'),
      href: appRoutes.compare({ dimension: 'districts' }),
      badge: t('search.badge.compare'),
      keywords: ['comparar barrios', 'distritos', 'comparador barrios', 'compare districts'],
    },
    {
      id: 'page:compare-periods',
      group: 'pages',
      title: t('search.result.comparePeriods.title'),
      description: t('search.result.comparePeriods.description'),
      href: appRoutes.compare({ dimension: 'periods' }),
      badge: t('search.badge.compare'),
      keywords: ['periodos', 'mes vs mes', 'año vs año', 'hora vs hora', 'compare periods'],
    },
    ...PRIMARY_SEO_PAGE_SLUGS.map((slug) => {
      const page = getSeoPageConfig(slug);

      return {
        id: `page:seo:${page.slug}`,
        group: 'pages' as const,
        title: page.title,
        description: page.description,
        href: appRoutes.seoPage(page.slug),
        badge: t('search.badge.seo'),
        keywords: [page.slug, page.metadataTitle, ...page.keywords],
      };
    }),
  ];

  const stationEntries: GlobalSearchEntry[] = stations.stations.map((station) => ({
    id: `station:${station.id}`,
    group: 'stations',
    title: station.name,
    description: t('search.result.station', {
      id: station.id,
      bikes: station.bikesAvailable,
      capacity: station.capacity,
      anchors: station.anchorsFree,
    }),
    href: appRoutes.stationDetail(station.id),
    badge: t('search.badge.station'),
    keywords: [
      station.id,
      station.name,
      String(station.bikesAvailable),
      String(station.anchorsFree),
    ],
  }));

  const districtEntries: GlobalSearchEntry[] = districts.map((district) => ({
    id: `district:${district.slug}`,
    group: 'districts',
    title: district.name,
    description: t('search.result.district', {
      stations: district.stationCount,
      bikes: district.bikesAvailable,
      turnover: district.avgTurnover,
    }),
    href: appRoutes.districtDetail(district.slug),
    badge: t('search.badge.district'),
    keywords: [
      district.slug,
      district.name,
      `${district.stationCount} estaciones`,
      `${district.stationCount} stations`,
      `${district.avgTurnover}`,
    ],
  }));

  const destinationEntries: GlobalSearchEntry[] = (
    growthCity ? listLocalizedDestinations(locale) : []
  ).map((destination) => ({
    id: `destination:${destination.slug}`,
    group: 'destinations',
    title: destination.name,
    description: destination.description,
    href: destinationPath(destination.slug),
    badge: t('search.badge.destination'),
    keywords: [
      destination.slug,
      destination.name,
      destination.category,
      destination.categoryLabel,
      ...destination.aliases,
    ],
  }));

  const eventEntries: GlobalSearchEntry[] = (
    growthCity ? getCityEvents() : []
  ).map((event) => ({
    id: `event:${event.year}:${event.slug}`,
    group: 'events',
    title: `${event.title} (${event.year})`,
    description: `${formatEventDateRange(event, locale)} · ${eventCategoryLabel(
      event.category,
      locale,
    )}${
      event.isPublicHoliday ? ` · ${t('search.result.event.publicHoliday')}` : ''
    }. ${event.summary}`,
    href: getCityEventPath(event.year, event.slug),
    badge:
      event.verification === 'pending'
        ? t('search.badge.eventPending')
        : event.isPublicHoliday
          ? t('search.badge.eventHoliday')
          : t('search.badge.event'),
    keywords: [
      event.slug,
      event.title,
      String(event.year),
      event.category,
      eventCategoryLabel(event.category, locale),
      event.from,
      event.to,
      ...(event.affectedDistricts ?? []),
    ],
  }));

  const insightEntries: GlobalSearchEntry[] = (insightsCatalog?.insights ?? [])
    .filter((insight) => !insightsCatalog?.degraded && insight.indexable)
    .map((insight) => {
      const [year = '', month = ''] = (insightsCatalog?.targetMonthKey ?? '').split('-');
      const typeLabel = insightTypeLabel(insight.type, locale);
      return {
        id: `insight:${insight.id}`,
        group: 'insights' as const,
        title: insight.title,
        description: `${insight.summary} ${typeLabel}.`,
        href: appRoutes.insight(year, month, insight.slug),
        badge: typeLabel,
        keywords: [
          insight.type,
          typeLabel,
          insight.entityName,
          insight.metric,
          insight.slug,
        ],
      };
    });

  const reportEntries: GlobalSearchEntry[] = availableMonths.months
    .filter(isValidMonthKey)
    .map((month) => {
      const monthLabel = formatMonthLabel(month, locale);
      return {
        id: `report:${month}`,
        group: 'reports' as const,
        title: t('search.result.report.title', { month: monthLabel }),
        description: t('search.result.report.description', { month: monthLabel }),
        href: appRoutes.reportMonth(month),
        badge: t('search.badge.report'),
        keywords: [
          month,
          formatMonthLabel(month),
          monthLabel,
          'informes',
          'reports',
          'archivo',
          'archive',
        ],
      };
    });

  const apiEntries: GlobalSearchEntry[] = Object.entries(openApiDocument.paths)
    .flatMap(([path, operations]) =>
      Object.entries(operations).map(([method, operation]) => {
        const operationRecord = operation as {
          summary?: string;
          parameters?: Array<{ name?: string }>;
        };
        const anchorId = buildDeveloperEndpointAnchorId(path, method);
        return {
          id: `api:${method}:${path}`,
          group: 'api' as const,
          title: `${method.toUpperCase()} ${path}`,
          description:
            operationRecord.summary ?? t('search.result.api.description'),
          href: `${appRoutes.developers()}#${anchorId}`,
          badge: t('search.badge.api'),
          keywords: [
            path,
            method.toUpperCase(),
            method,
            ...(operationRecord.parameters ?? []).map((parameter) =>
              String(parameter.name ?? '')
            ),
          ],
        };
      })
    );

  return [
    ...stationEntries,
    ...districtEntries,
    ...destinationEntries,
    ...eventEntries,
    ...insightEntries,
    ...reportEntries,
    ...pageEntries,
    ...apiEntries,
  ];
}

export async function searchGlobalContent(
  query: string,
  limitPerGroup = 6,
  locale: Locale = DEFAULT_LOCALE,
): Promise<GlobalSearchResponse> {
  const trimmedQuery = query.trim();
  const normalizedQuery = normalizeText(trimmedQuery);
  const localCatalog = isGrowthCity();
  const groupMeta = localizedGroupMeta(locale);
  const groupIds = (Object.keys(GROUP_META_KEYS) as GlobalSearchGroupId[]).filter(
    (id) => localCatalog || (id !== 'events' && id !== 'destinations'),
  );

  if (!normalizedQuery) {
    return {
      query: trimmedQuery,
      normalizedQuery,
      totalMatches: 0,
      groups: groupIds.map((id) => ({
        id,
        ...groupMeta[id],
        results: [],
      })),
    };
  }

  const entries = buildGlobalSearchEntries(await getGlobalSearchSources(), locale);
  const matches = entries
    .map((entry) => ({
      ...entry,
      score: scoreEntry(entry, trimmedQuery),
    }))
    .filter((entry): entry is GlobalSearchResult => entry.score > 0)
    .sort((left, right) => sortResults(left, right, locale));

  const groups = groupIds.map((groupId) => ({
    id: groupId,
    title: groupMeta[groupId].title,
    emptyLabel: groupMeta[groupId].emptyLabel,
    results: matches
      .filter((entry) => entry.group === groupId)
      .slice(0, limitPerGroup),
  }));

  return {
    query: trimmedQuery,
    normalizedQuery,
    totalMatches: matches.length,
    groups,
  };
}
