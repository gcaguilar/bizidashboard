import { createFileRoute } from '@tanstack/react-router';
import { loadEmbedDistrict } from '@/lib/embed-data';
import { createEmbedHtmlResponse, EMBED_LIVE_CACHE_CONTROL } from '@/lib/embed-http';

function readParam(params: unknown, name: string): string {
  if (!params || typeof params !== 'object') return '';
  const value = (params as Record<string, unknown>)[name];
  return typeof value === 'string' ? value : '';
}

export const Route = createFileRoute('/embed/barrio/$slug')({
  server: {
    handlers: {
      GET: async ({ request, params }) => {
        const slug = readParam(params, 'slug');
        return createEmbedHtmlResponse({
          request,
          cacheControl: EMBED_LIVE_CACHE_CONTROL,
          load: () => loadEmbedDistrict(slug),
        });
      },
    },
  },
});
