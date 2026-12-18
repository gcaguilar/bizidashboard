import { createFileRoute } from '@tanstack/react-router';
import { appRoutes } from '@/lib/routes';
import { getSeoDescription, getSiteName, getSiteUrl } from '@/lib/site';

export function buildManifestResponse(): Response {
        const siteUrl = getSiteUrl();
        const siteName = getSiteName();
        const manifest = {
          name: siteName,
          short_name: siteName,
          description: getSeoDescription(),
          start_url: appRoutes.home(),
          scope: appRoutes.home(),
          display: 'standalone',
          background_color: '#0b1220',
          theme_color: '#0f172a',
          lang: 'es',
          icons: [
            {
              src: '/favicon.svg',
              sizes: 'any',
              type: 'image/svg+xml',
              purpose: 'any',
            },
          ],
          id: siteUrl,
        };

        return new Response(JSON.stringify(manifest), {
          status: 200,
          headers: {
            'Content-Type': 'application/manifest+json; charset=utf-8',
            'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
          },
        });
}

export const Route = createFileRoute('/manifest.json')({
  server: {
    handlers: {
      GET: buildManifestResponse,
    },
  },
});
