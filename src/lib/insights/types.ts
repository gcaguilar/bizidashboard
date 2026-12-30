import type { ServiceCalendarConfig } from '@/lib/instance-config';

export const INSIGHT_TYPES = [
  'station_improvement',
  'station_decline',
  'district_improvement',
  'activity_record',
  'availability_record',
  'longest_empty',
  'longest_full',
  'peak_hour_change',
  'unusual_day',
  'weekend_pattern',
  'night_activity',
  'seasonal_change',
  'year_comparison',
  'event_impact',
] as const;

export type InsightType = (typeof INSIGHT_TYPES)[number];

export const INSIGHT_ENTITY_TYPES = ['station', 'district', 'network'] as const;
export type InsightEntityType = (typeof INSIGHT_ENTITY_TYPES)[number];

export type InsightVariationKind = 'ratio' | 'percentage_points' | 'absolute';
export type InsightStatus = 'published' | 'draft' | 'archived';

export type InsightMetricUnit =
  | 'index'
  | 'ratio'
  | 'minutes'
  | 'hour'
  | 'count';

export type InsightCoverage = {
  coveredDays: number;
  expectedDays: number;
  sampleCount: number;
  isComplete: boolean;
  label: string;
  /** English label for catalogues generated with bilingual copy. */
  labelEn?: string;
};

export type InsightChartPoint = {
  label: string;
  /** English point label (dates/period names) for new catalogues. */
  labelEn?: string;
  value: number;
  baseline?: number | null;
};

export type InsightChart = {
  kind: 'bar' | 'line';
  title: string;
  /** English chart title for new catalogues. */
  titleEn?: string;
  unit?: InsightMetricUnit;
  points: InsightChartPoint[];
};

export type InsightRelatedEntity = {
  kind: 'station' | 'district' | 'report';
  id: string;
  label: string;
  /** English label for generated report links; proper names may omit it. */
  labelEn?: string;
};

/**
 * English copy generated alongside the Spanish source when the deterministic
 * rules run. Old archive snapshots do not carry it and fall back to Spanish.
 */
export type InsightEnglishCopy = {
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
  windowLabel?: string | null;
};

export type Insight = {
  id: string;
  cityId: string;
  slug: string;
  type: InsightType;
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
  entityType: InsightEntityType;
  entityId: string;
  entityName: string;
  districtSlug: string | null;
  metric: string;
  value: number;
  baselineValue: number | null;
  variation: number | null;
  variationKind: InsightVariationKind;
  unit: InsightMetricUnit;
  periodStart: string;
  periodEnd: string;
  comparisonStart: string | null;
  comparisonEnd: string | null;
  coverage: InsightCoverage;
  relevanceScore: number;
  noveltyScore: number;
  magnitudeScore: number;
  methodologyVersion: string;
  dataVersion: string;
  status: InsightStatus;
  generatedAt: string;
  publishedAt: string;
  updatedAt: string;
  indexable: boolean;
  chart: InsightChart | null;
  related: InsightRelatedEntity[];
  /** Ventana histórica usada por reglas de récords o patrones. */
  windowLabel: string | null;
  /** English localized copy for catalogues generated with bilingual rules. */
  copyEn?: InsightEnglishCopy;
};

export type InsightsCatalogStats = {
  total: number;
  indexable: number;
  byType: Partial<Record<InsightType, number>>;
};

export type InsightsCatalog = {
  schemaVersion: number;
  cityId: string;
  targetMonthKey: string;
  generatedAt: string;
  dataVersion: string;
  methodologyVersion: string;
  insights: Insight[];
  stats: InsightsCatalogStats;
  degraded?: boolean;
};

export type InsightDailyRow = {
  day: string;
  demandScore: number;
  avgOccupancy?: number;
  balanceIndex?: number;
  sampleCount: number;
};

export type InsightStationDailyRow = {
  stationId: string;
  day: string;
  demandScore: number;
  avgOccupancy?: number;
  sampleCount: number;
};

export type InsightStation = {
  id: string;
  name: string;
  districtName?: string | null;
  districtSlug?: string | null;
  isActive?: boolean;
};

export type InsightMonthlyRow = {
  monthKey: string;
  demandScore: number;
  avgOccupancy?: number;
  activeStations?: number;
  sampleCount: number;
};

export type InsightStationMetric = {
  stationId: string;
  demandScore: number;
  avgOccupancy?: number;
  emptyHours?: number;
  fullHours?: number;
  totalHours: number;
  activeDays: number;
};

export type InsightEpisodeSummary = {
  stationId: string;
  avgEmptyEpisodeMinutes: number;
  avgFullEpisodeMinutes: number;
  maxEmptyEpisodeMinutes: number;
  maxFullEpisodeMinutes: number;
  episodeCount: number;
};

export type InsightHourlyRow = {
  hour: number;
  avgOccupancy: number;
  avgBikesAvailable?: number;
  sampleCount: number;
};

export type InsightHourlySignalRow = {
  hour: number;
  departures: number;
  arrivals: number;
  sampleCount: number;
};

/**
 * Instantánea de agregados ya calculados que consume el motor determinista.
 * No contiene datos crudos de StationStatus: las reglas son puras y testeables.
 */
export type InsightsDataset = {
  cityId: string;
  nowIso?: string;
  targetMonthKey: string;
  stations: InsightStation[];
  dailySystem: InsightDailyRow[];
  monthDaily?: Record<string, InsightDailyRow[]>;
  dailyStations?: InsightStationDailyRow[];
  hourlyProfileCurrent?: InsightHourlyRow[];
  hourlyProfileReference?: InsightHourlyRow[] | null;
  hourlySignalsCurrent?: InsightHourlySignalRow[];
  hourlySignalsReference?: InsightHourlySignalRow[] | null;
  stationMetricsCurrent: InsightStationMetric[];
  stationMetricsReference?: InsightStationMetric[] | null;
  episodesCurrent?: InsightEpisodeSummary[];
  monthlySeries?: InsightMonthlyRow[];
  serviceCalendar?: ServiceCalendarConfig;
  /** `true` cuando alguna fuente degradó a vacío durante la carga. */
  degraded?: boolean;
};

export type InsightCandidate = {
  type: InsightType;
  entityType: InsightEntityType;
  entityId: string;
  entityName: string;
  districtSlug?: string | null;
  title: string;
  summary: string;
  interpretation: string;
  methodology: string;
  metric: string;
  value: number;
  baselineValue: number | null;
  variation: number | null;
  variationKind: InsightVariationKind;
  unit: InsightMetricUnit;
  periodStart: string;
  periodEnd: string;
  comparisonStart?: string | null;
  comparisonEnd?: string | null;
  coverage: InsightCoverage;
  quality: {
    coveredDays: number;
    expectedDays: number;
    sampleCount: number;
    activeDays?: number;
    activeStations?: number;
  };
  magnitudeScore: number;
  relevanceInput: number;
  noveltyInput: number;
  dedupeKey?: string;
  slugBase: string;
  chart?: InsightChart | null;
  related?: InsightRelatedEntity[];
  windowLabel?: string | null;
  copyEn?: InsightEnglishCopy;
  trivial?: boolean;
};

export function isInsightType(value: unknown): value is InsightType {
  return typeof value === 'string' && (INSIGHT_TYPES as readonly string[]).includes(value);
}
