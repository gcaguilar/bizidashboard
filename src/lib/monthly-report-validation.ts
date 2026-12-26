import { z } from 'zod';
import { isReportMonthSealable } from '@/lib/months';

const number = z.number();
const text = z.string();
const nullable = number.nullable();
const dayProfile = z.object({ avgDemand: number, avgOccupancy: number, daysCount: number });
const ranking = z.array(z.object({ stationId: text, stationName: text, avgDemand: number }));
const station = { stationId: text, stationName: text, district: text.nullable() };
const hours = { emptyHours: number, fullHours: number, totalHours: number, frictionRate: number };
const districtList = z.array(z.object({
  district: text, demandScore: number, avgOccupancy: number, stations: number, ...hours,
}));
const trend = { demandScore: number, avgOccupancy: number, sampleCount: number };

// Redis and PostgreSQL both hold untyped JSON consumed directly by charts and PDF exports.
const reportSchema = z.object({
  monthKey: text, generatedAt: text, hasReport: z.boolean(), summary: text,
  coverage: z.object({
    monthKey: text, startAt: text, endAt: text, coveredDays: number, expectedDays: number,
    sampleCount: number, isClosed: z.literal(true), isComplete: z.boolean(),
    label: z.enum(['mes completo', 'periodo incompleto']),
  }),
  headline: z.object({
    ...trend, activeStations: number, demandDeltaRatio: nullable, occupancyDeltaRatio: nullable,
    peakHour: nullable, coveredDays: number, expectedDays: number,
  }),
  comparison: z.object({
    isComparable: z.boolean(), periodLabel: text, reason: text, normalizedDemandRatio: nullable,
    trend: z.enum(['mejora', 'empeora', 'estable', 'sin-datos']), previousMonthKey: text.nullable(),
  }),
  balance: z.object({ tone: z.enum(['up', 'down', 'neutral', 'unknown']), headline: text, detail: text }),
  highlights: z.array(z.object({ title: text, detail: text })),
  recommendations: z.array(text), monthlyConclusions: z.array(text),
  peakDemandHours: z.array(z.object({ hour: number, demandScore: number })),
  weekdayWeekendProfile: z.object({
    weekday: dayProfile, weekend: dayProfile, demandGapRatio: nullable, dominantPeriod: z.enum(['weekday', 'weekend']).nullable(),
  }),
  trends: z.object({
    monthly: z.array(z.object({ monthKey: text, activeStations: number, ...trend })),
    daily: z.array(z.object({ day: text, ...trend })),
    hourly: z.array(z.object({ hour: number, avgOccupancy: number, avgBikesAvailable: number, sampleCount: number })),
  }),
  seasonality: z.object({
    sameMonthYears: number, previousYearsAvgDemand: nullable, ratioVsPreviousYears: nullable,
    seriesAvgDemand: number, ratioVsSeries: nullable, label: text,
  }),
  districts: z.object({ mostActive: districtList, leastActive: districtList, undersupplied: districtList, all: districtList }),
  heatmap: z.array(z.object({ dayOfWeek: number, hour: number, occupancyAvg: number, sampleCount: number })),
  problemSpots: z.object({
    worstFriction: z.array(z.object({ ...station, ...hours, frictionHours: number })),
    worstMorning: z.array(z.object({
      ...station, morningEmptyHours: number, morningFullHours: number, morningHours: number,
      morningEmptyRate: number, morningFullRate: number, morningFrictionRate: number,
    })),
    longestEpisodes: z.array(z.object({
      ...station, avgEmptyEpisodeMinutes: number, avgFullEpisodeMinutes: number,
      maxEmptyEpisodeMinutes: number, maxFullEpisodeMinutes: number, episodeCount: number,
    })),
  }),
  redistribution: z.object({
    networkFrictionRate: number, emptyHours: number, fullHours: number, rotation: number, note: text,
    ineffectiveStations: z.array(z.object({ ...station, rotation: number, frictionHours: number, frictionRate: number })),
  }),
  topStations: ranking, leastUsedStations: ranking,
  anomalies: z.array(z.object({
    day: text, demandScore: number, baseline: number, deviationRatio: number, zScore: nullable, direction: z.enum(['up', 'down']),
    cause: z.object({ kind: z.enum(['holiday', 'event', 'strike', 'works', 'weather']), label: text }).nullable(),
  })),
});

export function validSealedReport(value: unknown, monthKey: string): boolean {
  const parsed = reportSchema.safeParse(value);
  return parsed.success && parsed.data.monthKey === monthKey && parsed.data.coverage.monthKey === monthKey
    && isReportMonthSealable(monthKey, parsed.data.generatedAt);
}
