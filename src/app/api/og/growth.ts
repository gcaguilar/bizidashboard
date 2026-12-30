import { createFileRoute } from '@tanstack/react-router'
import { parseGrowthOgLocale, parseGrowthOgTarget } from '@/lib/growth-og'
import {
  buildGrowthFallbackOgCard,
  resolveGrowthOgSvg,
} from '@/lib/growth-og.server'
import { DEFAULT_LOCALE } from '@/lib/i18n/locales'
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
          const locale = parseGrowthOgLocale(params.get('locale'))
          if (!target || !locale) {
            return new Response('Invalid growth OG request', {
              status: 400,
              headers: {
                'Content-Type': 'text/plain; charset=utf-8',
                'Cache-Control': 'no-store',
              },
            })
          }
          const fallback = () =>
            locale === DEFAULT_LOCALE
              ? buildFallbackOgCard()
              : typeof buildGrowthFallbackOgCard === 'function'
                ? buildGrowthFallbackOgCard(locale)
                : buildFallbackOgCard()
          const svg =
            locale === DEFAULT_LOCALE
              ? await resolveGrowthOgSvg(target).catch(fallback)
              : await resolveGrowthOgSvg(target, undefined, locale).catch(fallback)
          return svgResponse(svg || fallback())
        },
      ),
    },
  },
})
