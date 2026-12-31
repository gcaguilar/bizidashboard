import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';
import type { HomeLatestReportData } from '@/lib/home-latest-report';
import { inputValidator } from '@/server-functions/input-validator';

export type { HomeLatestReportData } from '@/lib/home-latest-report';

const LatestReportInputSchema = z
  .object({ locale: z.enum(LOCALES).default(DEFAULT_LOCALE) })
  .prefault({});

/**
 * Client-facing endpoint for `LatestMonthlyReport`. The server-only service is
 * imported dynamically inside the handler so the client bundle never pulls in
 * Prisma or its transitive server dependencies.
 */
export const getHomeLatestMonthlyReport = createServerFn({ method: 'GET' })
  .validator(inputValidator(LatestReportInputSchema))
  .handler(
    async ({ data }: { data: { locale: Locale } }): Promise<HomeLatestReportData | null> => {
      const { loadHomeLatestMonthlyReport } = await import(
        '@/server-functions/home-latest-report.server'
      );
      return loadHomeLatestMonthlyReport(data.locale);
    },
  );
