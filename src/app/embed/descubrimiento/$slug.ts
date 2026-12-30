import { createFileRoute } from '@tanstack/react-router';
import { loadEmbedInsight } from '@/lib/embed-data';
import { createEmbedHtmlResponse, EMBED_INSIGHT_CACHE_CONTROL } from '@/lib/embed-http';

function readParam(params: unknown, name: string): string {
  if (!params || typeof params !== 'object') return '';
  const value = (params as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : '';
}

export const Route = createFileRoute('/embed/descubrimiento/$slug')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const slug = readParam(params, 'slug');
        const monthKey = new URL(request.url).searchParams.get('mes');
        return createEmbedHtmlResponse({
          request,
          cacheControl: EMBED_INSIGHT_CACHE_CONTROL,
          load: () => loadEmbedInsight(slug, { monthKey }),
        });
      },
    },
  },
});
