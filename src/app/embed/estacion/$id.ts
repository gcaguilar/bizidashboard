import { createFileRoute } from '@tanstack/react-router';
import { loadEmbedStation } from '@/lib/embed-data';
import { createEmbedHtmlResponse, EMBED_LIVE_CACHE_CONTROL } from '@/lib/embed-http';

function readParam(params: unknown, name: string): string {
  if (!params || typeof params !== 'object') return '';
  const value = (params as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : '';
}

export const Route = createFileRoute('/embed/estacion/$id')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const id = readParam(params, 'id');
        return createEmbedHtmlResponse({
          request,
          cacheControl: EMBED_LIVE_CACHE_CONTROL,
          load: () => loadEmbedStation(id),
        });
      },
    },
  },
});
