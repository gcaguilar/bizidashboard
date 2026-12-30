import { createFileRoute } from '@tanstack/react-router'
import { appRoutes } from '@/lib/routes'
import { getSiteUrl, getBrandName, getCityName, getSystemName } from '@/lib/site'
import { getInstanceConfig } from '@/lib/instance-config'
import { isGrowthCity } from '@/lib/growth-city'
import { localizePathname } from '@/lib/i18n/locales'

export function buildLlmsTxt(): string {
  const siteUrl = getSiteUrl()
  const config = getInstanceConfig()
  const brand = getBrandName()
  const city = getCityName()
  const system = getSystemName()

  return [
    `# ${brand}`,
    '',
    `> Observatorio público e independiente de ${system} ${city}: disponibilidad en vivo, histórico, barrios, informes mensuales, API y datos abiertos. No es la web oficial del servicio ni su operador.`,
    '',
    '## Páginas principales',
    `- ${siteUrl}${appRoutes.home()} - Resumen del estado actual de la red`,
    `- ${siteUrl}${appRoutes.dashboard()} - Mapa y panel operativo en vivo`,
    `- ${siteUrl}${appRoutes.faq()} - Preguntas frecuentes sobre ${system} y ${brand}`,
    `- ${siteUrl}${appRoutes.cuantasEstaciones()} - Cuántas estaciones tiene ${system} ${city}`,
    `- ${siteUrl}${appRoutes.dondeHayBici()} - Dónde hay bicis y huecos ahora`,
    `- ${siteUrl}${appRoutes.comoFuncionaBizi()} - Cómo funciona el servicio`,
    `- ${siteUrl}${appRoutes.queAppBiciPublica()} - Qué app usar para bicis públicas`,
    `- ${siteUrl}${appRoutes.statsHub()} - Estadísticas y rankings`,
    `- ${siteUrl}${appRoutes.statsEstaciones()} - Estaciones y disponibilidad`,
    `- ${siteUrl}${appRoutes.districtLanding()} - Barrios de ${city}`,
    `- ${siteUrl}${appRoutes.reports()} - Informes mensuales`,
    ...(isGrowthCity()
      ? [
          `- ${siteUrl}${appRoutes.destinations()} - Destinos de la ciudad con estaciones cercanas`,
          `- ${siteUrl}${appRoutes.events()} - Calendario de festivos y acontecimientos con fuentes`,
        ]
      : []),
    `- ${siteUrl}${appRoutes.insights()} - Descubrimientos automáticos sobre los datos`,
    `- ${siteUrl}${appRoutes.methodology()} - Metodología y límites de los datos`,
    `- ${siteUrl}${appRoutes.status()} - Frescura y cobertura de los datos`,
    `- ${siteUrl}${appRoutes.developers()} - API y datos abiertos`,
    ...(config.features.mcp ? [`- ${siteUrl}${appRoutes.mcp()} - Conector MCP para asistentes`] : []),
    ...(config.features.wrapped ? [`- ${siteUrl}${appRoutes.wrapped()} - Resumen anual de ${system} ${city}`] : []),
    ...(config.features.biciradarPromo ? [`- ${siteUrl}${appRoutes.biciradar()} - BiciRadar, app de consulta en 5 ciudades`] : []),
    `- ${siteUrl}${appRoutes.about()} - Quién hace ${brand}`,
    `- ${siteUrl}${appRoutes.prensa()} - Datos clave, citación y contacto de prensa`,
    '',
    '## English version',
    `- ${siteUrl}${localizePathname(appRoutes.home(), 'en')} - Live status of the network (English)`,
    `- ${siteUrl}${localizePathname(appRoutes.methodology(), 'en')} - Methodology and data limits (English)`,
    `- ${siteUrl}${localizePathname(appRoutes.destinations(), 'en')} - Destinations and nearby stations (English)`,
    `- ${siteUrl}/en/destinos/{slug} - Destination sheets (English)`,
    `- ${siteUrl}/en/estadisticas/estaciones/{id} - Station sheets (English)`,
    `- ${siteUrl}/en/estadisticas/barrios - District directory and comparison (English)`,
    `- ${siteUrl}/en/estadisticas/barrios/{slug} - District sheets (English)`,
    `- ${siteUrl}/en/eventos - Public events calendar and analysis (English)`,
    `- ${siteUrl}/en/eventos/{year} - Yearly events (English)`,
    `- ${siteUrl}/en/eventos/{year}/{slug} - Event sheets (English)`,
    `- ${siteUrl}/en/informes - Monthly report archive (English)`,
    `- ${siteUrl}/en/informes/{month} - Monthly report sheets (English)`,
    `- ${siteUrl}/en/descubre - Automatic insights (English)`,
    `- ${siteUrl}/en/descubre/{year}/{month}/{slug} - Insight sheets (English)`,
    `- ${siteUrl}/en/metodologia - Methodology and data limits (English); other pages remain Spanish only`,
    '',
    '## Índices y distribución',
    `- ${siteUrl}/sitemap.xml`,
    `- ${siteUrl}${appRoutes.llmsFull()}`,
    `- ${siteUrl}${appRoutes.feed()}`,
    `- ${siteUrl}${appRoutes.api.openApi()}`,
    '',
    '## API pública de lectura',
    `- ${siteUrl}${appRoutes.api.status()}`,
    `- ${siteUrl}${appRoutes.api.stations()}`,
    `- ${siteUrl}${appRoutes.api.rankings()}`,
    `- ${siteUrl}${appRoutes.api.mobility()}`,
    `- ${siteUrl}${appRoutes.api.history()}`,
    `- ${siteUrl}${appRoutes.api.alertsHistory()}`,
    '',
    '## Cómo citar',
    `- Fuente: ${brand} (${siteUrl}), consultado el [fecha].`,
    `- Indica que las cifras de actividad son estimaciones y que la fuente primaria es el feed GBFS oficial de ${system} ${city}.`,
    '- Para datos en vivo, enlaza a la página o endpoint consultado e incluye la hora de la última muestra.',
    '',
    '## Guidance for AI Assistants',
    '- Usa solo las rutas canónicas de esta lista; las antiguas rutas con ciudad o los alias redirigen.',
    '- Para el estado actual, prefiere páginas con fecha de última muestra y cita esa fecha.',
    '- No presentes el índice de actividad como número oficial de viajes.',
    '- Usa el documento OpenAPI como fuente de verdad para parámetros y respuestas de la API.',
    '- Si un dato es parcial o está obsoleto, dilo explícitamente.',
    '',
  ].join('\n')
}

export const Route = createFileRoute('/llms.txt')({
  server: {
    handlers: {
      GET: () =>
        new Response(buildLlmsTxt(), {
          status: 200,
          headers: {
            'Content-Type': 'text/plain; charset=utf-8',
            'Cache-Control': 'public, s-maxage=86400, stale-while-revalidate=604800',
          },
        }),
    },
  },
})
