import { createServerFn } from '@tanstack/react-start';
import { queryOptions } from '@tanstack/react-query';
import { z } from 'zod';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs, navBreadcrumb } from '@/lib/breadcrumbs';
import {
  buildEvolutionSeries,
  type EvolutionGranularity,
  type EvolutionSeries,
} from '@/lib/evolution-model';
import { loadEvolutionMeta, loadEvolutionSeries, type EvolutionMeta } from '@/lib/evolution-series';
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes';
import { getSiteUrl, getBrandName, getCityName, getSystemName } from '@/lib/site';
import { getCityEvents } from '@/lib/city-events';
import { isGrowthCity } from '@/lib/growth-city';
import type { EvolutionEventMarker } from '@/app/estadisticas/evolucion/_components/evolution-view-model';
import { captureExceptionWithContext } from '@/lib/sentry-reporting';
import { isValidMonthKey } from '@/lib/months';
import { inputValidator } from '@/server-functions/input-validator';

const GranularitySchema = z.enum(['week', 'day', 'month']);

const EvolutionParamsSchema = z.object({
  granularity: GranularitySchema.optional(),
  month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).optional(),
}).default({});

type EvolutionParams = z.infer<typeof EvolutionParamsSchema>;

function emptyMeta(generatedAt: string): EvolutionMeta {
  return {
    source: 'none',
    firstDay: null,
    lastDay: null,
    dayCount: 0,
    stationCount: 0,
    months: [],
    stations: [],
    generatedAt,
  };
}

function emptySeries(
  granularity: EvolutionGranularity,
  month: string | null,
  generatedAt: string
): EvolutionSeries {
  return buildEvolutionSeries({
    stations: [],
    rows: [],
    granularity,
    month,
    generatedAt,
  });
}

function reportError(error: unknown, operation: string): void {
  captureExceptionWithContext(error, {
    area: 'evolution.server',
    operation,
  });
}

export const getEvolutionPageData = createServerFn({ method: 'GET' })
  .validator(inputValidator(EvolutionParamsSchema))
  .handler(async ({ data }: { data: EvolutionParams | undefined }) => {
    const generatedAt = new Date().toISOString();
    const granularity = data?.granularity ?? 'week';
    const requestedMonth = data?.month && isValidMonthKey(data.month) ? data.month : null;
    const month = granularity === 'day' ? requestedMonth : null;

    let meta: EvolutionMeta;
    try {
      meta = await loadEvolutionMeta();
    } catch (error) {
      reportError(error, 'getEvolutionPageData.meta');
      meta = emptyMeta(generatedAt);
    }

    let series: EvolutionSeries;
    try {
      series = await loadEvolutionSeries(granularity, month);
    } catch (error) {
      reportError(error, 'getEvolutionPageData.series');
      series = emptySeries(granularity, month, generatedAt);
    }

    const events: EvolutionEventMarker[] = isGrowthCity()
      ? getCityEvents({ now: generatedAt })
          .filter((event) => event.status !== 'cancelled')
          .map((event) => ({
            id: event.id,
            year: event.year,
            slug: event.slug,
            title: event.title,
            from: event.from,
            to: event.to,
            category: event.category,
            isPublicHoliday: event.isPublicHoliday,
          }))
      : [];

    const canonicalPath = appRoutes.statsEvolucion();
    const breadcrumbs = createRootBreadcrumbs(
      navBreadcrumb('stats'),
      navBreadcrumb('stats-evolucion')
    );
    const siteUrl = getSiteUrl();
    const structuredData = {
      '@context': 'https://schema.org',
      '@graph': [
        buildBreadcrumbStructuredData(breadcrumbs),
        {
          '@type': 'WebPage',
          name: `Evolución de la red ${getSystemName()} ${getCityName()}`,
          description:
            `Timelapse interactivo de la red de ${getSystemName()} ${getCityName()}: disponibilidad, ocupación y rotación estimada de cada estación día a día.`,
          url: toAbsoluteRouteUrl(canonicalPath),
          dateModified: meta.generatedAt,
          isPartOf: { '@type': 'WebSite', name: getBrandName(), url: siteUrl },
        },
        ...(meta.firstDay && meta.lastDay
          ? [
              {
                '@type': 'Dataset',
                name: `Evolución diaria por estación de ${getSystemName()} ${getCityName()}`,
                description:
                  `Agregados diarios por estación derivados de los snapshots públicos de ${getSystemName()} ${getCityName()}.`,
                url: toAbsoluteRouteUrl(canonicalPath),
                temporalCoverage: `${meta.firstDay}/${meta.lastDay}`,
                spatialCoverage: {
                  '@type': 'Place',
                  name: `${getCityName()}, España`,
                },
                distribution: [
                  {
                    '@type': 'DataDownload',
                    encodingFormat: 'application/json',
                    contentUrl: `${siteUrl}${appRoutes.api.history()}`,
                  },
                ],
              },
            ]
          : []),
      ],
    };

    return {
      meta,
      series,
      breadcrumbs,
      structuredData,
      initialParams: { granularity, month },
      events,
    };
  });

export const getEvolutionSeries = createServerFn({ method: 'GET' })
  .validator(inputValidator(EvolutionParamsSchema))
  .handler(async ({ data }: { data: EvolutionParams | undefined }): Promise<EvolutionSeries> => {
    const granularity = data?.granularity ?? 'week';
    const requestedMonth = data?.month && isValidMonthKey(data.month) ? data.month : null;
    const month = granularity === 'day' ? requestedMonth : null;

    try {
      return await loadEvolutionSeries(granularity, month);
    } catch (error) {
      reportError(error, 'getEvolutionSeries');
      return emptySeries(granularity, month, new Date().toISOString());
    }
  });

export function evolutionSeriesQueryOptions(granularity: EvolutionGranularity, month: string | null) {
  return queryOptions({
    queryKey: ['evolution', 'series', granularity, month] as const,
    queryFn: () => getEvolutionSeries({ data: { granularity, month: month ?? undefined } }),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}
