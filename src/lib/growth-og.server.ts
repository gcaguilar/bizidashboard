import { fetchCachedStationsWithLatestStatus } from '@/lib/analytics-series';
import { getCachedJson } from '@/lib/cache/cache';
import {
  CITY_EVENT_CATEGORY_LABELS,
  CITY_EVENT_STATUS_LABELS,
  enumerateCityEventDateKeys,
  formatCityEventDateRange,
  getCityEventBySlug,
  type CityEvent,
} from '@/lib/city-events';
import {
  buildStationDistrictMap,
  getDistrictNameProperty,
} from '@/lib/districts';
import { fetchDistrictCollection } from '@/lib/districts.server';
import {
  findDestinationBySlug,
  selectNearbyStations,
  summarizeAvailability,
  type AvailabilitySummary,
  type Destination,
} from '@/lib/destinations';
import { formatInteger, formatPercent } from '@/lib/format';
import { isGrowthCity } from '@/lib/growth-city';
import type { GrowthOgTarget } from '@/lib/growth-og';
import { getInstanceConfig } from '@/lib/instance-config';
import { getArchivedInsight } from '@/lib/insights/archive';
import {
  INSIGHTS_SCHEMA_VERSION,
  isInsightTypeEnabled,
  parseInsightsConfig,
} from '@/lib/insights/config';
import { insightsCatalogCacheKey } from '@/lib/insights/catalog';
import {
  formatInsightMetricValue,
  formatInsightMonth,
  formatInsightVariation,
  INSIGHT_TYPE_LABELS,
} from '@/lib/insights/copy';
import type { Insight } from '@/lib/insights/types';
import {
  formatMonthLabel,
  isMonthWithinReportWindow,
  isValidMonthKey,
  REPORT_MONTHS_WINDOW,
} from '@/lib/months';
import { MONTHLY_REPORT_CACHE_VERSION } from '@/lib/monthly-report-version';
import { validSealedReport } from '@/lib/monthly-report-validation';
import {
  OG_CARD_HEIGHT,
  OG_CARD_WIDTH,
  buildFallbackOgCard,
  escapeSvgText,
} from '@/lib/og-cards';
import { getCityName, getSystemName } from '@/lib/site';

const FONT_STACK = "Inter, 'Helvetica Neue', Arial, sans-serif";
const GROWTH_OG_ACCENTS = {
  district: '#0f766e',
  report: '#1d4ed8',
  insight: '#7c3aed',
  destination: '#0369a1',
  event: '#b45309',
} as const;

function truncateText(value: string, max: number): string {
  const normalized = value.trim().replace(/\s+/gu, ' ');
  return normalized.length > max ? `${normalized.slice(0, max - 1)}…` : normalized;
}

function capitalize(value: string): string {
  return value.length > 0 ? `${value.charAt(0).toUpperCase()}${value.slice(1)}` : value;
}

function siteHost(): string {
  try {
    return new URL(getInstanceConfig().siteUrl).host;
  } catch {
    return getInstanceConfig().siteUrl;
  }
}

type GrowthCardInput = {
  eyebrow: string;
  title: string;
  accent: string;
  badge: string;
  stats: Array<{ label: string; value: string }>;
  footer: string;
};

/** Misma retícula 1200×630 que `og-cards.ts`, sin depender de su helper privado. */
function renderGrowthCard({
  eyebrow,
  title,
  accent,
  badge,
  stats,
  footer,
}: GrowthCardInput): string {
  const safeBadge = truncateText(badge, 40);
  const safeFooter = truncateText(footer, 64);
  const statBlocks = stats
    .slice(0, 3)
    .map((stat, index) => {
      const x = 80 + index * 340;
      return (
        `<text x="${x}" y="420" font-size="96" font-weight="900" fill="#0f172a">${escapeSvgText(
          truncateText(stat.value, 10),
        )}</text>` +
        `<text x="${x}" y="462" font-size="28" font-weight="600" fill="#475569">${escapeSvgText(
          truncateText(stat.label, 22),
        )}</text>`
      );
    })
    .join('');

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_CARD_WIDTH}" height="${OG_CARD_HEIGHT}" viewBox="0 0 ${OG_CARD_WIDTH} ${OG_CARD_HEIGHT}" role="img" aria-label="${escapeSvgText(
      truncateText(title, 34),
    )}" font-family="${FONT_STACK}">`,
    `<rect width="${OG_CARD_WIDTH}" height="${OG_CARD_HEIGHT}" fill="#f8fafc"/>`,
    `<rect width="24" height="${OG_CARD_HEIGHT}" fill="${accent}"/>`,
    `<text x="80" y="110" font-size="28" font-weight="700" letter-spacing="3" fill="#475569">${escapeSvgText(
      eyebrow.toUpperCase(),
    )}</text>`,
    `<text x="80" y="200" font-size="64" font-weight="900" fill="#0f172a">${escapeSvgText(
      truncateText(title, 34),
    )}</text>`,
    `<rect x="80" y="240" width="${Math.max(260, safeBadge.length * 20 + 40)}" height="60" rx="30" fill="${accent}"/>`,
    `<text x="110" y="281" font-size="30" font-weight="700" fill="#ffffff">${escapeSvgText(
      safeBadge,
    )}</text>`,
    statBlocks,
    `<text x="80" y="570" font-size="26" fill="#64748b">${escapeSvgText(safeFooter)}</text>`,
    `<text x="1120" y="570" font-size="30" font-weight="900" text-anchor="end" fill="#0f172a">${escapeSvgText(
      siteHost(),
    )}</text>`,
    '</svg>',
  ].join('');
}

export type DistrictOgData = {
  name: string;
  stationCount: number;
  bikesAvailable: number;
  anchorsFree: number;
};

export type ReportOgData = {
  monthKey: string;
  demandScore: number;
  avgOccupancy: number;
  activeStations: number;
};

export type DestinationOgData = {
  destination: Destination;
  availability: AvailabilitySummary | null;
};

export function buildDistrictOgCard(data: DistrictOgData): string {
  return renderGrowthCard({
    eyebrow: `${getSystemName()} ${getCityName()} · barrio`,
    title: data.name,
    accent: GROWTH_OG_ACCENTS.district,
    badge: 'Ficha de barrio',
    stats: [
      { label: 'Estaciones', value: formatInteger(data.stationCount) },
      { label: 'Bicis', value: formatInteger(data.bikesAvailable) },
      { label: 'Huecos libres', value: formatInteger(data.anchorsFree) },
    ],
    footer: 'Disponibilidad actual del barrio',
  });
}

export function buildReportOgCard(data: ReportOgData): string {
  return renderGrowthCard({
    eyebrow: `${getSystemName()} ${getCityName()} · informe mensual`,
    title: `Informe ${capitalize(formatMonthLabel(data.monthKey))}`,
    accent: GROWTH_OG_ACCENTS.report,
    badge: 'Informe mensual',
    stats: [
      { label: 'Índice de actividad', value: formatInteger(data.demandScore) },
      { label: 'Ocupación media', value: formatPercent(data.avgOccupancy) },
      { label: 'Estaciones activas', value: formatInteger(data.activeStations) },
    ],
    footer: 'Estimaciones a partir de datos agregados',
  });
}

export function buildInsightOgCard(insight: Insight, monthKey: string): string {
  const variation =
    insight.variation === null || !Number.isFinite(insight.variation)
      ? '—'
      : formatInsightVariation({
          variation: insight.variation,
          variationKind: insight.variationKind,
          unit: insight.unit,
        });
  const typeLabel = INSIGHT_TYPE_LABELS[insight.type] ?? 'Descubrimiento';

  return renderGrowthCard({
    eyebrow: `${getSystemName()} ${getCityName()} · descubrimiento`,
    title: insight.title,
    accent: GROWTH_OG_ACCENTS.insight,
    badge: typeLabel,
    stats: [
      { label: 'Valor', value: formatInsightMetricValue(insight.value, insight.unit) },
      { label: 'Variación', value: variation },
      {
        label: 'Días con datos',
        value: `${insight.coverage.coveredDays}/${insight.coverage.expectedDays}`,
      },
    ],
    footer: `${formatInsightMonth(monthKey)} · ${insight.entityName}`,
  });
}

export function buildDestinationOgCard(data: DestinationOgData): string {
  const { destination, availability } = data;
  const stats =
    availability && availability.stationCount > 0
      ? [
          { label: 'Estaciones cerca', value: formatInteger(availability.stationCount) },
          { label: 'Bicis cerca', value: formatInteger(availability.bikesAvailable) },
          { label: 'Huecos cerca', value: formatInteger(availability.anchorsFree) },
        ]
      : [];

  return renderGrowthCard({
    eyebrow: `${getSystemName()} ${getCityName()} · destino`,
    title: destination.name,
    accent: GROWTH_OG_ACCENTS.destination,
    badge: destination.categoryLabel,
    stats,
    footer: destination.districtName
      ? `Barrio de ${destination.districtName} · datos abiertos`
      : 'Destino de la red · datos abiertos',
  });
}

export function buildEventOgCard(event: CityEvent): string {
  const days = enumerateCityEventDateKeys(event.from, event.to).length;
  const categoryLabel = CITY_EVENT_CATEGORY_LABELS[event.category] ?? 'Acontecimiento';

  return renderGrowthCard({
    eyebrow: `${getSystemName()} ${getCityName()} · acontecimiento`,
    title: event.title,
    accent: event.status === 'cancelled' ? '#64748b' : GROWTH_OG_ACCENTS.event,
    badge: categoryLabel,
    stats: [
      { label: 'Año', value: String(event.year) },
      { label: 'Días', value: days > 0 ? String(days) : '—' },
      { label: 'Festivo laboral', value: event.isPublicHoliday ? 'Sí' : 'No' },
    ],
    footer: `${formatCityEventDateRange(event)} · ${CITY_EVENT_STATUS_LABELS[event.status]}`,
  });
}

// ── Resolución con datos públicos (solo caché/estáticos) ──────────────────

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function finiteNumber(value: unknown): number | null {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function currentCityId(): string {
  try {
    return getInstanceConfig().id;
  } catch {
    return process.env.CITY?.trim() || 'default';
  }
}

function slugifyDistrictName(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/gu, '-')
    .replace(/^-+|-+$/gu, '');
}

async function loadDistrict(slug: string): Promise<DistrictOgData | null> {
  const collection = await fetchDistrictCollection().catch(() => null);
  if (!collection) {
    return null;
  }

  const nameProperty = getDistrictNameProperty();
  let name: string | null = null;
  for (const feature of collection.features) {
    const candidate = feature.properties?.[nameProperty] ?? feature.properties?.distrito;
    if (
      typeof candidate === 'string' &&
      candidate.trim().length > 0 &&
      slugifyDistrictName(candidate) === slug
    ) {
      name = candidate;
      break;
    }
  }
  if (!name) {
    return null;
  }

  const stations = await fetchCachedStationsWithLatestStatus().catch(() => []);
  if (stations.length === 0) {
    return null;
  }
  const districtMap = buildStationDistrictMap(stations, collection);
  const districtStations = stations.filter((station) => districtMap.get(station.id) === name);
  if (districtStations.length === 0) {
    return null;
  }
  const summary = summarizeAvailability(districtStations);
  return {
    name,
    stationCount: summary.stationCount,
    bikesAvailable: summary.bikesAvailable,
    anchorsFree: summary.anchorsFree,
  };
}

function reportCacheKey(monthKey: string, mode: 'sealed' | 'live'): string {
  return `reports:monthly:${MONTHLY_REPORT_CACHE_VERSION}:${mode}:${monthKey}`;
}

function unwrapCacheEnvelope(value: unknown): unknown {
  if (
    isRecord(value) &&
    'storedAt' in value &&
    typeof value.storedAt === 'number' &&
    'value' in value
  ) {
    return value.value;
  }
  return value;
}

function extractReportOgData(value: unknown, monthKey: string): ReportOgData | null {
  if (!isRecord(value)) {
    return null;
  }
  if (value.monthKey !== monthKey || value.hasReport !== true || !isRecord(value.headline)) {
    return null;
  }
  const demandScore = finiteNumber(value.headline.demandScore);
  const avgOccupancy = finiteNumber(value.headline.avgOccupancy);
  const activeStations = finiteNumber(value.headline.activeStations);
  if (demandScore === null || avgOccupancy === null || activeStations === null) {
    return null;
  }
  return { monthKey, demandScore, avgOccupancy, activeStations };
}

function extractSeriesReportOgData(value: unknown, monthKey: string): ReportOgData | null {
  if (!Array.isArray(value)) {
    return null;
  }
  const row = value.find(
    (candidate): candidate is Record<string, unknown> =>
      isRecord(candidate) && candidate.monthKey === monthKey,
  );
  if (!row) {
    return null;
  }
  const demandScore = finiteNumber(row.demandScore);
  const avgOccupancy = finiteNumber(row.avgOccupancy);
  const activeStations = finiteNumber(row.activeStations);
  if (
    demandScore === null ||
    avgOccupancy === null ||
    activeStations === null ||
    activeStations <= 0
  ) {
    return null;
  }
  return { monthKey, demandScore, avgOccupancy, activeStations };
}

async function loadReport(monthKey: string): Promise<ReportOgData | null> {
  const nowIso = new Date().toISOString();
  if (!isValidMonthKey(monthKey) || !isMonthWithinReportWindow(monthKey, nowIso)) {
    return null;
  }

  const [sealed, liveRaw, legacy, series] = await Promise.all([
    getCachedJson<unknown>(reportCacheKey(monthKey, 'sealed')),
    getCachedJson<unknown>(reportCacheKey(monthKey, 'live')),
    getCachedJson<unknown>(`reports:monthly:v1:${monthKey}`),
    getCachedJson<unknown>(`analytics:monthly-demand:limit=${REPORT_MONTHS_WINDOW}`),
  ]);

  if (validSealedReport(sealed, monthKey)) {
    const data = extractReportOgData(sealed, monthKey);
    if (data) return data;
  }

  const live = extractReportOgData(unwrapCacheEnvelope(liveRaw), monthKey);
  if (live) return live;

  if (validSealedReport(legacy, monthKey)) {
    const data = extractReportOgData(legacy, monthKey);
    if (data) return data;
  }

  return extractSeriesReportOgData(series, monthKey);
}

function isPublicInsight(value: unknown, cityId: string, slug: string): value is Insight {
  if (!isRecord(value)) {
    return false;
  }
  return (
    value.slug === slug &&
    value.cityId === cityId &&
    value.status === 'published' &&
    value.indexable === true &&
    typeof value.title === 'string' &&
    typeof value.type === 'string' &&
    typeof value.unit === 'string' &&
    typeof value.variationKind === 'string' &&
    typeof value.entityName === 'string' &&
    finiteNumber(value.value) !== null &&
    isRecord(value.coverage) &&
    finiteNumber(value.coverage.coveredDays) !== null &&
    finiteNumber(value.coverage.expectedDays) !== null
  );
}

function isPublicInsightsCatalog(
  value: unknown,
  cityId: string,
  monthKey: string,
): value is { insights: unknown[] } {
  if (!isRecord(value)) {
    return false;
  }
  return (
    value.schemaVersion === INSIGHTS_SCHEMA_VERSION &&
    value.cityId === cityId &&
    value.targetMonthKey === monthKey &&
    value.degraded !== true &&
    Array.isArray(value.insights)
  );
}

async function loadInsight(
  monthKey: string,
  slug: string,
): Promise<{ insight: Insight; monthKey: string } | null> {
  if (!isValidMonthKey(monthKey)) {
    return null;
  }
  const cityId = currentCityId();
  const config = parseInsightsConfig();
  const cached = await getCachedJson<unknown>(
    insightsCatalogCacheKey(cityId, monthKey, config),
  );
  if (!isPublicInsightsCatalog(cached, cityId, monthKey)) {
    return null;
  }
  const insight = cached.insights.find((candidate) =>
    isPublicInsight(candidate, cityId, slug),
  );
  if (!insight || !isPublicInsight(insight, cityId, slug)) {
    return null;
  }
  if (!isInsightTypeEnabled(insight.type, config)) {
    return null;
  }
  const archived = await getArchivedInsight({
    cityId,
    monthKey,
    slug,
    config,
  }).catch(() => null);
  if (
    archived &&
    (archived.status === 'retired' ||
      archived.status === 'disabled' ||
      archived.status === 'invalid')
  ) {
    return null;
  }
  return { insight, monthKey };
}

async function loadDestination(slug: string): Promise<DestinationOgData | null> {
  if (!isGrowthCity()) {
    return null;
  }
  const destination = findDestinationBySlug(slug);
  if (!destination || !destination.published) {
    return null;
  }

  const stations = await fetchCachedStationsWithLatestStatus().catch(() => []);
  if (stations.length === 0) {
    return { destination, availability: null };
  }
  const nearby = selectNearbyStations(destination, stations);
  return { destination, availability: summarizeAvailability(nearby) };
}

function loadEvent(year: number, slug: string): Promise<CityEvent | null> {
  if (!isGrowthCity() || !Number.isInteger(year)) {
    return Promise.resolve(null);
  }
  return Promise.resolve(getCityEventBySlug(year, slug, new Date().toISOString()));
}

export type GrowthOgDeps = {
  loadDistrict: (slug: string) => Promise<DistrictOgData | null>;
  loadReport: (monthKey: string) => Promise<ReportOgData | null>;
  loadInsight: (
    monthKey: string,
    slug: string,
  ) => Promise<{ insight: Insight; monthKey: string } | null>;
  loadDestination: (slug: string) => Promise<DestinationOgData | null>;
  loadEvent: (year: number, slug: string) => Promise<CityEvent | null>;
};

export const defaultGrowthOgDeps: GrowthOgDeps = {
  loadDistrict,
  loadReport,
  loadInsight,
  loadDestination,
  loadEvent,
};

/**
 * Construye la tarjeta de una entidad pública validada. Cualquier ausencia,
 * error de datos o fallo de render cae a la tarjeta genérica de red.
 */
export async function resolveGrowthOgSvg(
  target: GrowthOgTarget,
  deps: GrowthOgDeps = defaultGrowthOgDeps,
): Promise<string> {
  try {
    switch (target.kind) {
      case 'district': {
        const data = await deps.loadDistrict(target.slug);
        return data ? buildDistrictOgCard(data) : buildFallbackOgCard();
      }
      case 'report': {
        const data = await deps.loadReport(target.monthKey);
        return data ? buildReportOgCard(data) : buildFallbackOgCard();
      }
      case 'insight': {
        const data = await deps.loadInsight(target.monthKey, target.slug);
        return data
          ? buildInsightOgCard(data.insight, data.monthKey)
          : buildFallbackOgCard();
      }
      case 'destination': {
        const data = await deps.loadDestination(target.slug);
        return data ? buildDestinationOgCard(data) : buildFallbackOgCard();
      }
      case 'event': {
        const event = await deps.loadEvent(target.year, target.slug);
        return event ? buildEventOgCard(event) : buildFallbackOgCard();
      }
    }
  } catch {
    return buildFallbackOgCard();
  }
}
