import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import {
  loadEmbedDistrict,
  loadEmbedInsight,
  loadEmbedReport,
  loadEmbedStation,
} from '@/lib/embed-data';
import { inputValidator } from '@/server-functions/input-validator';

const EmbedParamSchema = z.string().trim().min(1).max(160);

const EmbedInsightSchema = z.object({
  slug: EmbedParamSchema,
  monthKey: z.string().trim().max(7).optional(),
});

export const getEmbedStationData = createServerFn({ method: 'GET' })
  .validator(inputValidator(EmbedParamSchema))
  .handler(async ({ data: stationId }: { data: string }) => loadEmbedStation(stationId));

export const getEmbedDistrictData = createServerFn({ method: 'GET' })
  .validator(inputValidator(EmbedParamSchema))
  .handler(async ({ data: districtSlug }: { data: string }) =>
    loadEmbedDistrict(districtSlug),
  );

export const getEmbedReportData = createServerFn({ method: 'GET' })
  .validator(inputValidator(EmbedParamSchema))
  .handler(async ({ data: month }: { data: string }) => loadEmbedReport(month));

export const getEmbedInsightData = createServerFn({ method: 'GET' })
  .validator(inputValidator(EmbedInsightSchema))
  .handler(async ({ data }: { data: { slug: string; monthKey?: string } }) =>
    loadEmbedInsight(data.slug, { monthKey: data.monthKey }),
  );
