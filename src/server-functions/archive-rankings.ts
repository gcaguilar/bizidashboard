import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { inputValidator } from './input-validator';
import { isValidMonthKey } from '@/lib/months';
import { getInstanceConfig } from '@/lib/instance-config';
import { withCache } from '@/lib/cache/cache';

export const getMonthRankings = createServerFn({ method: 'GET' })
  .validator(
    inputValidator(
      z
        .string()
        .refine(
          (m) => isValidMonthKey(m) && m < new Date().toISOString().slice(0, 7),
        ),
    ),
  )
  .handler(async ({ data: month }) => {
    const { id } = getInstanceConfig();
    return withCache('archive:month:' + id + ':' + month, 3600, async () => {
      const { createLiveMonthlyReportSources } =
        await import('@/lib/monthly-report-sources');
      const { buildDistrictSummaries } = await import('@/lib/monthly-report');
      const sources = createLiveMonthlyReportSources();
      const [rows, stations, geo] = await Promise.all([
        sources.loadStationMetrics(month),
        sources.loadStations(),
        sources.loadDistricts().catch(() => null),
      ]);
      const names = new Map(stations.map((s) => [s.id, s.name]));
      const districts = buildDistrictSummaries(rows, stations, geo);
      return {
        stations: rows
          .filter((s) => s.totalHours > 0)
          .map((s) => ({
            name: names.get(s.stationId) ?? s.stationId,
            empty: s.emptyHours,
            full: s.fullHours,
            activity: s.demandScore,
            available: 100 * (1 - (s.emptyHours + s.fullHours) / s.totalHours),
          })),
        districts: districts
          .filter((d) => d.totalHours > 0)
          .map((d) => ({
            name: d.district,
            empty: d.emptyHours,
            full: d.fullHours,
            activity: d.demandScore,
            available: 100 * (1 - d.frictionRate),
          })),
      };
    });
  });
