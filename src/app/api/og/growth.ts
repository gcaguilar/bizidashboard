import { createFileRoute } from '@tanstack/react-router'
import { parseGrowthOgTarget } from '@/lib/growth-og'
import { resolveGrowthOgSvg } from '@/lib/growth-og.server'
import { OG_CARD_CACHE_CONTROL, buildFallbackOgCard, svgResponse } from '@/lib/og-cards'
import { withPublicApiRoute } from '@/lib/security/public-api-route'

export const Route = createFileRoute('/api/og/growth')({
  server: {
    handlers: {
      GET: withPublicApiRoute(
        {
          route: '/api/og/growth',
          routeGroup: 'api.og',
          namespace: 'public-og',
          limit: 60,
          windowMs: 60_000,
          requireApiKey: false,
          cacheControl: OG_CARD_CACHE_CONTROL,
        },
        async ({ request }) => {
          const params = new URL(request.url).searchParams
          const target = parseGrowthOgTarget(params.get('kind'), params.get('key'))
          if (!target) {
            return new Response('Invalid growth OG request', {
              status: 400,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'Cache-Control': 'no-store',
              },
            })
          }
          const svg = await resolveGrowthOgSvg(target).catch(() => buildFallbackOgCard())
          return svgResponse(svg || buildFallbackOgCard())
        },
      ),
    },
  },
})
