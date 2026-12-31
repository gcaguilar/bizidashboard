import { z } from 'zod';
import { routerStringSchema } from '@/lib/router-search-values';

export const REDISTRIBUCION_ANALYSIS_WINDOWS = [7, 15, 30, 60] as const;

export const redistribucionSearchSchema = z.object({
  sort: routerStringSchema(80, /^[a-zA-Z0-9_]+:(asc|desc)$/).optional(),
  filter: routerStringSchema(160, /^[a-zA-Z0-9_]+:[^:]+$/).optional(),
  search: routerStringSchema(120).optional(),
  page: z.coerce.number().int().min(0).optional(),
  pageSize: z.coerce.number().int().min(1).max(200).optional(),
  district: routerStringSchema(120).optional(),
  days: z.coerce
    .number()
    .int()
    .refine((value) => (REDISTRIBUCION_ANALYSIS_WINDOWS as readonly number[]).includes(value), {
      message: 'Ventana de análisis no válida',
    })
    .optional(),
});

export type RedistribucionSearch = z.infer<typeof redistribucionSearchSchema>;
