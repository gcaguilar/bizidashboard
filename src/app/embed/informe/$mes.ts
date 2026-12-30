import { createFileRoute } from '@tanstack/react-router';
import { loadEmbedReport } from '@/lib/embed-data';
import {
  createEmbedHtmlResponse,
  EMBED_REPORT_CLOSED_CACHE_CONTROL,
  EMBED_REPORT_LIVE_CACHE_CONTROL,
} from '@/lib/embed-http';

function readParam(params: unknown, name: string): string {
  if (!params || typeof params !== 'object') return '';
  const value = (params as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : '';
}

export const Route = createFileRoute('/embed/informe/$mes')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const month = readParam(params, 'mes');
        const currentMonth = new Date().toISOString().slice(0, 7);
        const cacheControl =
          /^\d{4}-\d{2}$/u.test(month) && month < currentMonth
            ? EMBED_REPORT_CLOSED_CACHE_CONTROL
            : EMBED_REPORT_LIVE_CACHE_CONTROL;
        return createEmbedHtmlResponse({
          request,
          cacheControl,
          load: () => loadEmbedReport(month),
        });
      },
    },
  },
});
