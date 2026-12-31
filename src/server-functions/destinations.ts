import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { StationSnapshot } from '@/lib/api-types';
import type { DataState } from '@/lib/data-state';
import {
  buildBestTimeSlots,
  buildDestinationStationRisks,
  compareDestinationStations,
  findDestinationBySlug,
  isValidDestinationSlug,
  listLocalizedDestinations,
  resolveDestinationDataState,
  resolveDestinationDistrictHref,
  selectAlternativeStations,
  selectNearbyStations,
  summarizeAvailability,
  summarizeDestinationHistory,
  type DestinationPageData,
  type DestinationsIndexData,
} from '@/lib/destinations';
import { isGrowthCity } from '@/lib/growth-city';
import { getInstanceTimezone } from '@/lib/instance-config';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';
import { localizeDestination } from '@/lib/i18n/destinations-editorial';
import { inputValidator } from '@/server-functions/input-validator';

const DestinationsIndexInputSchema = z
  .object({ locale: z.enum(LOCALES).default(DEFAULT_LOCALE) })
  .prefault({});

const DestinationDetailInputSchema = z
  .union([
    z.string().max(512),
    z.object({
      slug: z.string().max(512).optional(),
      locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
    }),
  ])
  .optional()
  .transform((input) => {
    if (typeof input === 'string') {
      return { slug: input, locale: DEFAULT_LOCALE };
    }
    return {
      slug: input?.slug,
      locale: input?.locale ?? DEFAULT_LOCALE,
    };
  });

async function loadCurrentStations(): Promise<{
  stations: StationSnapshot[];
  generatedAt: string;
  dataState: DataState;
}> {
  const fallbackGeneratedAt = new Date().toISOString();

  try {
    const { fetchStations } = await import('@/lib/api');
    const response = await fetchStations();
    const stations = Array.isArray(response.stations) ? response.stations : [];
    const recordedAt = getLatestRecordedAt(stations);
    return {
      stations,
      generatedAt: response.generatedAt ?? fallbackGeneratedAt,
      dataState: resolveDestinationDataState({
        responseState: response.dataState,
        recordedAt,
        hasStations: stations.length > 0,
      }),
    };
  } catch {
    return { stations: [], generatedAt: fallbackGeneratedAt, dataState: 'error' };
  }
}

async function loadPublishedDistrictSlugs(): Promise<Set<string>> {
  try {
    const { getDistrictSeoRows } = await import('@/lib/seo-districts');
    const rows = await getDistrictSeoRows();
    return new Set(rows.map((row) => row.slug));
  } catch {
    // Si el censo no está disponible se omiten enlaces en vez de arriesgar 404.
    return new Set();
  }
}

function resolveCurrentHour(timeZone: string, now: Date = new Date()): number {
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(now);
    const value = Number(parts.find((part) => part.type === 'hour')?.value);
    if (Number.isFinite(value)) {
      return ((Math.trunc(value) % 24) + 24) % 24;
    }
  } catch {
    // Si la zona no es válida, se usa la hora local del servidor.
  }
  return ((now.getHours() % 24) + 24) % 24;
}

function getLatestRecordedAt(
  stations: readonly Pick<StationSnapshot, 'recordedAt'>[],
): string | null {
  let latestTime = Number.NEGATIVE_INFINITY;
  let latestIso: string | null = null;

  for (const station of stations) {
    if (!station.recordedAt) continue;
    const time = Date.parse(station.recordedAt);
    if (Number.isFinite(time) && time > latestTime) {
      latestTime = time;
      latestIso = station.recordedAt;
    }
  }

  return latestIso;
}

export const getDestinationsIndexData = createServerFn({ method: 'GET' })
  .validator(inputValidator(DestinationsIndexInputSchema))
  .handler(
  async ({ data }: { data: { locale: Locale } }): Promise<DestinationsIndexData> => {
    if (!isGrowthCity()) {
      throw notFound();
    }

    const { stations, generatedAt, dataState } = await loadCurrentStations();
    const stationDataAvailable = stations.length > 0;
    const nowMs = Date.now();
    const items = listLocalizedDestinations(data.locale).map((destination) => {
      const nearbyStations = selectNearbyStations(destination, stations);
      const recordedAt = getLatestRecordedAt(nearbyStations);
      return {
        destination,
        availability: summarizeAvailability(nearbyStations),
        nearestStation: nearbyStations[0] ?? null,
        recordedAt,
        dataState: resolveDestinationDataState({
          responseState: dataState,
          nearbyStations,
          recordedAt,
          hasStations: nearbyStations.length > 0,
          nowMs,
        }),
      };
    });

    return {
      generatedAt,
      stationDataAvailable,
      dataState,
      recordedAt: getLatestRecordedAt(stations),
      items,
    };
  },
);

export const getDestinationDetailData = createServerFn({ method: 'GET' })
  .validator(inputValidator(DestinationDetailInputSchema))
  .handler(
  async ({
    data: { slug, locale },
  }: {
    data: { slug: string | undefined; locale: Locale };
  }): Promise<DestinationPageData> => {
    if (!isGrowthCity()) {
      throw notFound();
    }

    // La ficha solo acepta el slug canónico estricto. Las variantes con
    // mayúsculas, tildes o separadores se redirigen con 308 en la ruta.
    if (!slug || !isValidDestinationSlug(slug)) {
      throw notFound();
    }

    const matchedDestination = findDestinationBySlug(slug);
    if (!matchedDestination || matchedDestination.slug !== slug) {
      throw notFound();
    }

    const destination = localizeDestination(matchedDestination, locale);

    const [
      { stations, generatedAt, dataState: responseDataState },
      publishedDistrictSlugs,
    ] = await Promise.all([
      loadCurrentStations(),
      loadPublishedDistrictSlugs(),
    ]);
    const stationDataAvailable = stations.length > 0;
    const nearbyStations = selectNearbyStations(destination, stations);
    const recordedAt = getLatestRecordedAt(nearbyStations);
    const dataState = resolveDestinationDataState({
      responseState: responseDataState,
      nearbyStations,
      recordedAt,
      hasStations: nearbyStations.length > 0,
    });
    const nearestStation = nearbyStations[0] ?? null;
    const alternatives = selectAlternativeStations(nearbyStations, {
      excludeStationId: nearestStation?.id,
      limit: 3,
    });
    const availability = summarizeAvailability(nearbyStations);
    const stationIds = nearbyStations.map((station) => station.id);

    let profiles: Awaited<ReturnType<typeof loadHourlyProfiles>> = [];
    let dailyDemand: Awaited<ReturnType<typeof loadDailyDemand>> = [];

    if (stationIds.length > 0) {
      const [loadedProfiles, loadedDailyDemand] = await Promise.all([
        loadHourlyProfiles(),
        loadDailyDemand(),
      ]);
      profiles = loadedProfiles;
      dailyDemand = loadedDailyDemand;
    }

    const riskHour = resolveCurrentHour(getInstanceTimezone());
    const districtHref = resolveDestinationDistrictHref(
      destination.districtSlug,
      publishedDistrictSlugs,
    );

    return {
      destination,
      generatedAt,
      stationDataAvailable,
      dataState,
      recordedAt,
      nearbyStations,
      nearestStation,
      alternatives,
      availability,
      bestTimes: buildBestTimeSlots(profiles, stationIds),
      districtHref,
      riskHour,
      stationRisks: buildDestinationStationRisks(profiles, stationIds, riskHour),
      history: summarizeDestinationHistory(dailyDemand, stationIds),
      comparison: compareDestinationStations(nearbyStations),
    };
  });

async function loadHourlyProfiles() {
  try {
    const { fetchCachedStationHourlyProfiles } = await import('@/lib/analytics-series');
    return await fetchCachedStationHourlyProfiles(30).catch(() => []);
  } catch {
    return [];
  }
}

async function loadDailyDemand() {
  try {
    const { fetchCachedStationDailyDemand } = await import('@/lib/analytics-series');
    return await fetchCachedStationDailyDemand(90).catch(() => []);
  } catch {
    return [];
  }
}
