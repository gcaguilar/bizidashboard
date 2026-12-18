import { getCityCatalogEntry } from './city-catalog.ts';
import {
  assertTimezone,
  readBoolean,
  readInteger,
  readNumber,
  readString,
  type EnvRecord,
} from './env-reader.ts';

export type InstanceMapStyleConfig = {
  styleUrlDark?: string;
  tileUrlsLight?: string;
  tileUrlsDark?: string;
  attributionLight?: string;
  attributionDark?: string;
  glyphsUrl?: string;
};

export type InstanceMapConfig = {
  center: {
    latitude: number;
    longitude: number;
  };
  zoom: number;
  style: InstanceMapStyleConfig;
};

export type DistrictsConfig = {
  geojsonUrl: string;
  nameProperty: string;
} | null;

export type FixedServiceHoliday = {
  month: number;
  day: number;
  label: string;
};

export type CuratedServiceEvent = {
  from: string;
  to?: string;
  kind: 'event' | 'strike' | 'works' | 'weather';
  label: string;
};

export type ServiceCalendarConfig = {
  holidays: readonly FixedServiceHoliday[];
  events: readonly CuratedServiceEvent[];
};

export type InstanceFeatureFlags = {
  biciradarPromo: boolean;
  wrapped: boolean;
  mcp: boolean;
  feedback: boolean;
  social: boolean;
};

export type InstanceLinks = {
  ownerName: string | null;
  ownerUrl: string | null;
  contactUrl: string | null;
  repositoryUrl: string | null;
  instagramUrl: string | null;
  feedbackUrl: string | null;
  mcpServerUrl: string | null;
};

export type InstanceConfig = {
  id: string;
  cityName: string;
  systemName: string;
  brandName: string;
  siteUrl: string;
  timezone: string;
  wrappedYear: number;
  gbfsDiscoveryUrl: string;
  map: InstanceMapConfig;
  districts: DistrictsConfig;
  serviceCalendar: ServiceCalendarConfig;
  features: InstanceFeatureFlags;
  links: InstanceLinks;
  ogImagePath: string;
};

/**
 * Client-safe subset of the instance config. Server-only fields
 * (`gbfsDiscoveryUrl`, `serviceCalendar`) are excluded on purpose so future
 * fields are not leaked to the browser by default.
 */
export type PublicInstanceConfig = Pick<
  InstanceConfig,
  | 'id'
  | 'cityName'
  | 'systemName'
  | 'brandName'
  | 'siteUrl'
  | 'timezone'
  | 'wrappedYear'
  | 'map'
  | 'districts'
  | 'features'
  | 'links'
  | 'ogImagePath'
>;

type Env = EnvRecord;

const SCHEMA_NAME_PATTERN = /^[a-z][a-z0-9_]{0,62}$/;
const DEFAULT_CITY = 'zaragoza';
const DEFAULT_SYSTEM_NAME = 'bici pública';
const DEFAULT_BRAND_NAME = 'BiciDashboard';
const DEFAULT_TIMEZONE = 'Europe/Madrid';
const DEFAULT_OG_IMAGE_PATH = '/og-image.png';
const DEFAULT_ZOOM = 12;
const DEFAULT_FALLBACK_LATITUDE = 41.6488;
const DEFAULT_FALLBACK_LONGITUDE = -0.8751;

const DEFAULT_ES_HOLIDAYS: readonly FixedServiceHoliday[] = [
  { month: 1, day: 1, label: 'Año Nuevo' },
  { month: 1, day: 6, label: 'Día de Reyes' },
  { month: 5, day: 1, label: 'Día del Trabajo' },
  { month: 8, day: 15, label: 'Asunción de la Virgen' },
  { month: 10, day: 12, label: 'Fiesta Nacional' },
  { month: 11, day: 1, label: 'Todos los Santos' },
  { month: 12, day: 6, label: 'Día de la Constitución' },
  { month: 12, day: 8, label: 'Inmaculada Concepción' },
  { month: 12, day: 25, label: 'Navidad' },
];

function assertHttpUrl(value: string, name: string): void {
  let parsed: URL;
  try {
    parsed = new URL(value);
  } catch {
    throw new Error(`${name} must be a valid http(s) URL: ${value}`);
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error(`${name} must be a valid http(s) URL: ${value}`);
  }
}

function deriveDisplayName(id: string): string {
  return id
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function parseServiceCalendar(env: Env): ServiceCalendarConfig {
  const raw = readString(env, 'SERVICE_CALENDAR_JSON');
  if (!raw) {
    return {
      holidays: DEFAULT_ES_HOLIDAYS,
      events: [],
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error('SERVICE_CALENDAR_JSON must be valid JSON');
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('SERVICE_CALENDAR_JSON must be an object with holidays and events');
  }

  const candidate = parsed as { holidays?: unknown; events?: unknown };
  const holidays = candidate.holidays ?? [];
  const events = candidate.events ?? [];

  if (!Array.isArray(holidays) || !Array.isArray(events)) {
    throw new Error('SERVICE_CALENDAR_JSON holidays and events must be arrays');
  }

  const normalizedHolidays: FixedServiceHoliday[] = holidays.map((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      throw new Error(`SERVICE_CALENDAR_JSON holidays[${index}] must be an object`);
    }
    const item = entry as Record<string, unknown>;
    const month = Number(item.month);
    const day = Number(item.day);
    const label = typeof item.label === 'string' ? item.label.trim() : '';
    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new Error(`SERVICE_CALENDAR_JSON holidays[${index}].month must be 1-12`);
    }
    if (!Number.isInteger(day) || day < 1 || day > 31) {
      throw new Error(`SERVICE_CALENDAR_JSON holidays[${index}].day must be 1-31`);
    }
    if (!label) {
      throw new Error(`SERVICE_CALENDAR_JSON holidays[${index}].label is required`);
    }
    return { month, day, label };
  });

  const normalizedEvents: CuratedServiceEvent[] = events.map((entry, index) => {
    if (!entry || typeof entry !== 'object') {
      throw new Error(`SERVICE_CALENDAR_JSON events[${index}] must be an object`);
    }
    const item = entry as Record<string, unknown>;
    const from = typeof item.from === 'string' ? item.from.trim() : '';
    const to = typeof item.to === 'string' && item.to.trim() ? item.to.trim() : undefined;
    const label = typeof item.label === 'string' ? item.label.trim() : '';
    const kind = item.kind;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from)) {
      throw new Error(`SERVICE_CALENDAR_JSON events[${index}].from must be YYYY-MM-DD`);
    }
    if (to && !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw new Error(`SERVICE_CALENDAR_JSON events[${index}].to must be YYYY-MM-DD`);
    }
    if (!['event', 'strike', 'works', 'weather'].includes(String(kind))) {
      throw new Error(`SERVICE_CALENDAR_JSON events[${index}].kind is invalid`);
    }
    if (!label) {
      throw new Error(`SERVICE_CALENDAR_JSON events[${index}].label is required`);
    }
    return {
      from,
      ...(to ? { to } : {}),
      kind: kind as CuratedServiceEvent['kind'],
      label,
    };
  });

  return { holidays: normalizedHolidays, events: normalizedEvents };
}

export function parseInstanceConfig(env: Env = process.env): InstanceConfig {
  const rawCity = readString(env, 'CITY') ?? DEFAULT_CITY;
  const id = rawCity.trim().toLowerCase();

  if (!SCHEMA_NAME_PATTERN.test(id)) {
    throw new Error(
      `Invalid CITY value "${rawCity}". Expected a lowercase PostgreSQL identifier matching ${SCHEMA_NAME_PATTERN.source}.`
    );
  }

  const catalogEntry = getCityCatalogEntry(id);
  const explicitGbfsKey = readString(env, 'GBFS_URL')
    ? 'GBFS_URL'
    : readString(env, 'GBFS_DISCOVERY_URL')
      ? 'GBFS_DISCOVERY_URL'
      : null;
  const gbfsDiscoveryUrl =
    readString(env, 'GBFS_URL') ??
    readString(env, 'GBFS_DISCOVERY_URL') ??
    catalogEntry?.gbfsDiscoveryUrl;

  if (!gbfsDiscoveryUrl) {
    throw new Error(
      `GBFS_URL or GBFS_DISCOVERY_URL is required for city "${id}" because it is not in the city catalog.`
    );
  }
  assertHttpUrl(gbfsDiscoveryUrl, explicitGbfsKey ?? 'GBFS_URL');

  const timezone = readString(env, 'TIMEZONE') ?? catalogEntry?.timezone ?? DEFAULT_TIMEZONE;
  assertTimezone(timezone);

  const latitude = readNumber(
    env,
    'MAP_CENTER_LAT',
    catalogEntry?.defaultLatitude ?? DEFAULT_FALLBACK_LATITUDE,
    { min: -90, max: 90 }
  );
  const longitude = readNumber(
    env,
    'MAP_CENTER_LNG',
    catalogEntry?.defaultLongitude ?? DEFAULT_FALLBACK_LONGITUDE,
    { min: -180, max: 180 }
  );
  const zoom = readNumber(env, 'MAP_ZOOM', DEFAULT_ZOOM, { min: 0, max: 22 });

  const mapStyle: InstanceMapStyleConfig = {
    ...(readString(env, 'MAP_STYLE_URL_DARK') || env.VITE_MAP_STYLE_URL_DARK?.trim()
      ? { styleUrlDark: readString(env, 'MAP_STYLE_URL_DARK') ?? env.VITE_MAP_STYLE_URL_DARK?.trim() }
      : {}),
    ...(readString(env, 'MAP_TILE_URLS_LIGHT') || env.VITE_MAP_TILE_URLS_LIGHT?.trim()
      ? { tileUrlsLight: readString(env, 'MAP_TILE_URLS_LIGHT') ?? env.VITE_MAP_TILE_URLS_LIGHT?.trim() }
      : {}),
    ...(readString(env, 'MAP_TILE_URLS_DARK') || env.VITE_MAP_TILE_URLS_DARK?.trim()
      ? { tileUrlsDark: readString(env, 'MAP_TILE_URLS_DARK') ?? env.VITE_MAP_TILE_URLS_DARK?.trim() }
      : {}),
    ...(readString(env, 'MAP_TILE_ATTRIBUTION_LIGHT') || env.VITE_MAP_TILE_ATTRIBUTION_LIGHT?.trim()
      ? {
          attributionLight:
            readString(env, 'MAP_TILE_ATTRIBUTION_LIGHT') ?? env.VITE_MAP_TILE_ATTRIBUTION_LIGHT?.trim(),
        }
      : {}),
    ...(readString(env, 'MAP_TILE_ATTRIBUTION_DARK') || env.VITE_MAP_TILE_ATTRIBUTION_DARK?.trim()
      ? {
          attributionDark:
            readString(env, 'MAP_TILE_ATTRIBUTION_DARK') ?? env.VITE_MAP_TILE_ATTRIBUTION_DARK?.trim(),
        }
      : {}),
    ...(readString(env, 'MAP_GLYPHS_URL') || env.VITE_MAP_GLYPHS_URL?.trim()
      ? { glyphsUrl: readString(env, 'MAP_GLYPHS_URL') ?? env.VITE_MAP_GLYPHS_URL?.trim() }
      : {}),
  };

  const hasExplicitDistrictsUrl = Object.prototype.hasOwnProperty.call(env, 'DISTRICTS_GEOJSON_URL');
  const explicitDistrictsUrl = readString(env, 'DISTRICTS_GEOJSON_URL');
  const defaultDistrictsUrl = id === 'zaragoza' ? '/data/distritos-zaragoza.geojson' : undefined;
  const districtsUrl = hasExplicitDistrictsUrl ? explicitDistrictsUrl : defaultDistrictsUrl;
  let districts: DistrictsConfig = null;
  if (districtsUrl) {
    if (
      !districtsUrl.startsWith('/') ||
      districtsUrl.startsWith('//') ||
      districtsUrl.includes('..') ||
      districtsUrl.includes('\\') ||
      /^[a-z][a-z0-9+.-]*:/iu.test(districtsUrl)
    ) {
      throw new Error(
        'DISTRICTS_GEOJSON_URL must be a root-relative public path served by this app, not an external, protocol-relative or parent-relative URL'
      );
    }
    const nameProperty = readString(env, 'DISTRICTS_NAME_PROPERTY') ?? 'distrito';
    if (!/^[A-Za-z_][A-Za-z0-9_-]*$/.test(nameProperty)) {
      throw new Error('DISTRICTS_NAME_PROPERTY must be a valid GeoJSON property name');
    }
    districts = {
      geojsonUrl: districtsUrl,
      nameProperty,
    };
  }

  const feedbackUrl =
    readString(env, 'FEEDBACK_URL') ??
    readString(env, 'VITE_FEEDBACK_URL') ??
    readString(env, 'NEXT_PUBLIC_FEEDBACK_URL') ??
    null;

  const socialEnabledKey = env.FEATURE_SOCIAL?.trim() ? 'FEATURE_SOCIAL' : 'SOCIAL_ENABLED';
  const features: InstanceFeatureFlags = {
    biciradarPromo: readBoolean(env, 'FEATURE_BICIRADAR_PROMO', false),
    wrapped: readBoolean(env, 'FEATURE_WRAPPED', false),
    mcp: readBoolean(env, 'FEATURE_MCP', false),
    feedback: readBoolean(env, 'FEATURE_FEEDBACK', Boolean(feedbackUrl)),
    social: readBoolean(env, socialEnabledKey, false),
  };

  const links: InstanceLinks = {
    ownerName: readString(env, 'INSTANCE_OWNER_NAME') ?? null,
    ownerUrl: readString(env, 'INSTANCE_OWNER_URL') ?? null,
    contactUrl: readString(env, 'CONTACT_URL') ?? null,
    repositoryUrl: readString(env, 'REPOSITORY_URL') ?? null,
    instagramUrl: readString(env, 'INSTAGRAM_URL') ?? null,
    feedbackUrl,
    mcpServerUrl: readString(env, 'MCP_SERVER_URL') ?? null,
  };

  const siteUrl =
    readString(env, 'APP_URL') ??
    readString(env, 'VITE_APP_URL') ??
    'http://localhost:3000';

  const wrappedYear = readInteger(env, 'WRAPPED_YEAR', new Date().getFullYear(), {
    min: 2000,
    max: 2100,
  });

  return {
    id,
    cityName: readString(env, 'CITY_NAME') ?? catalogEntry?.displayName ?? deriveDisplayName(id),
    systemName: readString(env, 'SYSTEM_NAME') ?? DEFAULT_SYSTEM_NAME,
    brandName: readString(env, 'BRAND_NAME') ?? DEFAULT_BRAND_NAME,
    siteUrl,
    timezone,
    wrappedYear,
    gbfsDiscoveryUrl,
    map: {
      center: { latitude, longitude },
      zoom,
      style: mapStyle,
    },
    districts,
    serviceCalendar: parseServiceCalendar(env),
    features,
    links,
    ogImagePath: readString(env, 'OG_IMAGE_PATH') ?? DEFAULT_OG_IMAGE_PATH,
  };
}

let cachedConfig: InstanceConfig | null = null;

declare global {
  interface Window {
    __BICIDASHBOARD_INSTANCE_CONFIG__?: PublicInstanceConfig;
  }
}

export function getInstanceConfig(): InstanceConfig {
  if (typeof window !== 'undefined' && window.__BICIDASHBOARD_INSTANCE_CONFIG__) {
    // The browser only receives the public subset; server-only fields are
    // never read on the client.
    return window.__BICIDASHBOARD_INSTANCE_CONFIG__ as InstanceConfig;
  }

  if (!cachedConfig) {
    cachedConfig = parseInstanceConfig(
      typeof process !== 'undefined' ? process.env : {}
    );
  }

  return cachedConfig;
}

export function resetInstanceConfig(): void {
  cachedConfig = null;
}

export function getPublicInstanceConfig(): PublicInstanceConfig {
  const config = getInstanceConfig();
  return {
    id: config.id,
    cityName: config.cityName,
    systemName: config.systemName,
    brandName: config.brandName,
    siteUrl: config.siteUrl,
    timezone: config.timezone,
    wrappedYear: config.wrappedYear,
    map: config.map,
    districts: config.districts,
    features: config.features,
    links: config.links,
    ogImagePath: config.ogImagePath,
  };
}

export function getInstanceTimezone(): string {
  return getInstanceConfig().timezone;
}

export function getGbfsDiscoveryUrl(): string {
  return getInstanceConfig().gbfsDiscoveryUrl;
}

export { assertTimezone as assertInstanceTimezone };
