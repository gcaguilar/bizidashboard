/**
 * Zod schemas and normalizers for GBFS 2.x and 3.0 responses.
 *
 * GBFS 3.0 moved feeds to `data.feeds`, renamed bikes to
 * `num_vehicles_available`, allows ISO timestamps and localized station names.
 * Some citybik.es feeds omit fields that are mandatory in earlier versions.
 */

import { z } from 'zod';

export type GBFSFeed = {
  name: string;
  url: string;
};

export type GBFSDiscovery = {
  last_updated?: number | string;
  ttl?: number;
  version?: string;
  data: Record<string, unknown> & { feeds?: GBFSFeed[] };
};

export type StationStatus = {
  station_id: string;
  num_bikes_available: number;
  num_docks_available: number;
  is_installed?: boolean;
  is_renting?: boolean;
  is_returning?: boolean;
  last_reported?: number;
  [key: string]: unknown;
};

export type GBFSResponse = {
  last_updated: number;
  ttl: number;
  version: string;
  data: {
    stations: StationStatus[];
    [key: string]: unknown;
  };
  /** Out-of-band normalization metadata: stations without num_docks_available. */
  missingDocksStationIds?: string[];
  [key: string]: unknown;
};

export type StationInformation = {
  station_id: string;
  name: string;
  address?: string;
  lat: number;
  lon: number;
  capacity?: number;
};

const FeedSchema = z
  .object({
    name: z.string().min(1),
    url: z.string().url(),
  })
  .passthrough();

const GBFSDiscoverySchema = z
  .object({
    last_updated: z.union([z.number(), z.string()]).optional(),
    ttl: z.number().optional(),
    version: z.string().optional(),
    data: z.record(z.string(), z.unknown()),
  })
  .passthrough();

const TimestampSchema = z.union([z.number(), z.string()]);

const StationStatusSchema = z
  .object({
    station_id: z.union([z.string(), z.number()]).transform(String),
    num_bikes_available: z.number().int().min(0).optional(),
    num_vehicles_available: z.number().int().min(0).optional(),
    num_docks_available: z.number().int().min(0).optional(),
    is_installed: z.boolean().optional(),
    is_renting: z.boolean().optional(),
    is_returning: z.boolean().optional(),
    last_reported: TimestampSchema.optional(),
  })
  .passthrough()
  .transform((station) => normalizeStationStatus(station));

const GBFSResponseSchema = z
  .object({
    last_updated: TimestampSchema,
    ttl: z.number().optional(),
    version: z.string().optional(),
    data: z
      .object({
        stations: z.array(StationStatusSchema),
      })
      .passthrough(),
  })
  .passthrough();

const StationInformationSchema = z
  .object({
    station_id: z.union([z.string(), z.number()]).transform(String),
    name: z.unknown(),
    address: z.unknown().optional(),
    lat: z.number(),
    lon: z.number(),
    capacity: z.number().int().nonnegative().optional(),
  })
  .passthrough()
  .transform((station) => ({
    station_id: station.station_id,
    name: normalizeLocalizedText(station.name) || station.station_id,
    ...(station.address !== undefined
      ? { address: normalizeLocalizedText(station.address) }
      : {}),
    lat: station.lat,
    lon: station.lon,
    ...(station.capacity !== undefined ? { capacity: station.capacity } : {}),
  }));

const GBFSStationInformationResponseSchema = z
  .object({
    last_updated: TimestampSchema.optional(),
    ttl: z.number().optional(),
    version: z.string().optional(),
    data: z
      .object({
        stations: z.array(StationInformationSchema),
      })
      .passthrough(),
  })
  .passthrough();

export function normalizeLocalizedText(value: unknown): string {
  if (typeof value === 'string') {
    return value;
  }

  if (Array.isArray(value)) {
    const entries = value
      .map((entry) => {
        if (typeof entry === 'string') {
          return { text: entry, language: undefined as string | undefined };
        }
        if (entry && typeof entry === 'object') {
          const item = entry as Record<string, unknown>;
          if (typeof item.text !== 'string') {
            return null;
          }
          return {
            text: item.text,
            language: typeof item.language === 'string' ? item.language.toLowerCase() : undefined,
          };
        }
        return null;
      })
      .filter((entry): entry is { text: string; language: string | undefined } => entry !== null);

    const byLanguage = new Map(
      entries
        .filter((entry) => entry.language)
        .map((entry) => [entry.language as string, entry.text])
    );
    return byLanguage.get('es') ?? byLanguage.get('en') ?? entries[0]?.text ?? '';
  }

  if (value && typeof value === 'object') {
    const item = value as Record<string, unknown>;
    if (typeof item.text === 'string') {
      return item.text;
    }
  }

  return '';
}

export function normalizeGbfsTimestamp(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) {
    return value >= 100_000_000_000 ? Math.floor(value / 1000) : Math.floor(value);
  }

  if (typeof value === 'string' && value.trim()) {
    const trimmed = value.trim();
    const numeric = Number(trimmed);
    if (Number.isFinite(numeric) && numeric > 0) {
      return normalizeGbfsTimestamp(numeric);
    }
    const parsed = Date.parse(trimmed);
    if (!Number.isNaN(parsed) && parsed > 0) {
      return Math.floor(parsed / 1000);
    }
  }

  return undefined;
}

function normalizeStationStatus(station: {
  station_id: string;
  num_bikes_available?: number;
  num_vehicles_available?: number;
  num_docks_available?: number;
  is_installed?: boolean;
  is_renting?: boolean;
  is_returning?: boolean;
  last_reported?: number | string;
  [key: string]: unknown;
}): StationStatus {
  const bikes = station.num_bikes_available ?? station.num_vehicles_available ?? 0;
  const { last_reported: _rawLastReported, ...rest } = station;
  const normalizedLastReported = normalizeGbfsTimestamp(station.last_reported);

  return {
    ...rest,
    station_id: station.station_id,
    num_bikes_available: bikes,
    num_docks_available: station.num_docks_available ?? 0,
    ...(normalizedLastReported !== undefined ? { last_reported: normalizedLastReported } : {}),
  };
}

function collectMissingDocksStationIds(data: unknown): string[] {
  const stations = (data as { data?: { stations?: unknown } } | null | undefined)?.data?.stations;
  if (!Array.isArray(stations)) {
    return [];
  }

  return stations.flatMap((entry) => {
    if (!entry || typeof entry !== 'object') {
      return [];
    }
    const station = entry as Record<string, unknown>;
    return typeof station.num_docks_available === 'number' ? [] : [String(station.station_id)];
  });
}

function collectFeeds(discovery: GBFSDiscovery): GBFSFeed[] {
  const { data } = discovery;
  if (!data || typeof data !== 'object') {
    return [];
  }

  const parsedDirect = z.array(FeedSchema).safeParse(data.feeds);
  if (parsedDirect.success && parsedDirect.data.length > 0) {
    return parsedDirect.data;
  }

  const feeds: GBFSFeed[] = [];
  for (const value of Object.values(data)) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      continue;
    }
    const candidate = (value as { feeds?: unknown }).feeds;
    const parsed = z.array(FeedSchema).safeParse(candidate);
    if (parsed.success) {
      feeds.push(...parsed.data);
    }
  }
  return feeds;
}

export function validateStationData(data: unknown): StationStatus[] {
  const result = GBFSResponseSchema.safeParse(data);

  if (!result.success) {
    console.error('[validation] GBFS response validation failed:', result.error.issues);
    throw new Error(`GBFS validation failed: ${result.error.message}`);
  }

  return result.data.data.stations;
}

export function normalizeStationStatusResponse(data: unknown): GBFSResponse {
  const result = GBFSResponseSchema.safeParse(data);

  if (!result.success) {
    console.error('[validation] GBFS response validation failed:', result.error.issues);
    throw new Error(`GBFS validation failed: ${result.error.message}`);
  }

  const normalizedLastUpdated = normalizeGbfsTimestamp(result.data.last_updated);
  if (normalizedLastUpdated === undefined) {
    throw new Error('GBFS validation failed: last_updated is not a valid timestamp');
  }

  return {
    ...(data as Record<string, unknown>),
    last_updated: normalizedLastUpdated,
    ttl: typeof result.data.ttl === 'number' ? result.data.ttl : 0,
    version: typeof result.data.version === 'string' ? result.data.version : '',
    data: {
      ...result.data.data,
      stations: result.data.data.stations,
    },
    missingDocksStationIds: collectMissingDocksStationIds(data),
  };
}

export function validateDiscovery(data: unknown): GBFSDiscovery {
  const result = GBFSDiscoverySchema.safeParse(data);

  if (!result.success) {
    console.error('[validation] GBFS discovery validation failed:', result.error.issues);
    throw new Error(`GBFS discovery validation failed: ${result.error.message}`);
  }

  const discovery = result.data as GBFSDiscovery;
  const feeds = collectFeeds(discovery);
  if (feeds.length === 0) {
    throw new Error('GBFS discovery validation failed: no valid feeds found');
  }

  return discovery;
}

export function validateStationInformation(data: unknown): StationInformation[] {
  const result = GBFSStationInformationResponseSchema.safeParse(data);

  if (!result.success) {
    console.error(
      '[validation] GBFS station_information validation failed:',
      result.error.issues
    );
    throw new Error(`GBFS station_information validation failed: ${result.error.message}`);
  }

  return result.data.data.stations;
}

export function getAvailableFeedNames(discovery: GBFSDiscovery): string[] {
  const names = collectFeeds(discovery).map((feed) => feed.name);
  return names.filter((name, index, list) => list.indexOf(name) === index);
}

export function extractFeedUrl(discovery: GBFSDiscovery, feedName: string): string | null {
  const feeds = collectFeeds(discovery);
  const feed = feeds.find((item) => item.name === feedName);
  return feed?.url ?? null;
}

export function extractPreferredFeedUrl(discovery: GBFSDiscovery, feedName: string): string | null {
  const { data } = discovery;
  if (data?.feeds) {
    return extractFeedUrl(discovery, feedName);
  }

  const locales = ['es', 'en', 'fr', 'eu', 'ca', 'gl', 'val'];
  for (const locale of locales) {
    const entry = data?.[locale] as { feeds?: unknown } | undefined;
    const parsed = z.array(FeedSchema).safeParse(entry?.feeds);
    if (parsed.success) {
      const feed = parsed.data.find((item) => item.name === feedName);
      if (feed?.url) {
        return feed.url;
      }
    }
  }

  return extractFeedUrl(discovery, feedName);
}
