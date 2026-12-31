import { notFound } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { combineDataStates } from '@/lib/data-state'
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales'
import { translateDistrict } from '@/lib/i18n/districts'
import { inputValidator } from '@/server-functions/input-validator'

// Missing ids reach the handler so the page-data endpoint answers 404 (not a
// 500) when a client calls it without the required parameter.
const IdInputSchema = z.string().trim().max(64).optional()

const DistrictDetailInputSchema = z
  .union([
    z.string().trim().max(64),
    z.object({
      slug: z.string().trim().max(64).optional(),
      locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
    }),
  ])
  .optional()
  .transform((input) => {
    if (typeof input === 'string') {
      return { slug: input, locale: DEFAULT_LOCALE }
    }
    return {
      slug: input?.slug,
      locale: input?.locale ?? DEFAULT_LOCALE,
    }
  })

const DistrictHubInputSchema = z
  .object({ locale: z.enum(LOCALES).default(DEFAULT_LOCALE) })
  .prefault({})

export const getPublicStationPageData = createServerFn({ method: 'GET' })
  .validator(inputValidator(IdInputSchema))
  .handler(async ({ data: stationId }: { data: string | undefined }) => {
    if (!stationId) {
      throw notFound()
    }
    const { getStationSeoPageData } = await import('@/lib/seo-stations')
    return getStationSeoPageData(stationId).catch(() => null)
  })

export const getPublicDistrictPageData = createServerFn({ method: 'GET' })
  .validator(inputValidator(DistrictDetailInputSchema))
  .handler(async ({ data }: { data: { slug: string | undefined; locale: Locale } }) => {
    const { slug: districtSlug, locale } = data
    if (!districtSlug) {
      throw notFound()
    }
    const seoDistricts = await import('@/lib/seo-districts')
    const { compactDistrictRows } = await import('@/lib/district-directory')
    const getSnapshot = (
      seoDistricts as typeof seoDistricts & {
        getDistrictSeoSnapshot?: () => Promise<{
          rows: Awaited<ReturnType<typeof seoDistricts.getDistrictSeoRows>>;
          generatedAt: string | null;
          recordedAt: string | null;
          dataState: Parameters<typeof combineDataStates>[0][number];
          districtCollectionAvailable: boolean;
        }>;
      }
    ).getDistrictSeoSnapshot

    if (typeof getSnapshot !== 'function') {
      // Compatibilidad con consumidores/mocks antiguos del módulo.
      const [district, districts] = await Promise.all([
        seoDistricts.getDistrictSeoRowBySlug(districtSlug).catch(() => null),
        seoDistricts.getDistrictSeoRows().catch(() => []),
      ])
      if (!district) {
        return {
          district: null,
          districts: compactDistrictRows(districts),
          analytics: null,
          dataState: 'ok' as const,
          generatedAt: null,
          recordedAt: null,
          locale,
        }
      }
      const { loadDistrictProfileAnalytics } = await import('@/lib/district-reliability-server')
      const analytics = await loadDistrictProfileAnalytics({
        rows: districts,
        districtSlug: district.slug,
        ...(locale !== DEFAULT_LOCALE ? { locale } : {}),
      }).catch(() => null)
      return {
        district,
        districts: compactDistrictRows(districts),
        analytics,
        dataState: analytics?.dataState ?? ('ok' as const),
        generatedAt: analytics?.generatedAt ?? null,
        recordedAt: analytics?.recordedAt ?? null,
        locale,
      }
    }

    const snapshot = await getSnapshot()

    // Un fallo de la fuente de datos no es un 404: debe llegar al error de la
    // ruta para no confundir «barrio inexistente» con «datos no disponibles».
    if (
      snapshot.dataState === 'error' ||
      snapshot.dataState === 'loading' ||
      (!snapshot.districtCollectionAvailable && snapshot.rows.length === 0)
    ) {
      throw new Error(translateDistrict(locale, 'district.loader.error.load'))
    }

    const district = snapshot.rows.find((row) => row.slug === districtSlug) ?? null
    if (!district) {
      if (snapshot.dataState === 'empty' || snapshot.dataState === 'no_coverage') {
        throw new Error(translateDistrict(locale, 'district.loader.error.empty'))
      }
      return {
        district: null,
        districts: compactDistrictRows(snapshot.rows),
        analytics: null,
        dataState: snapshot.dataState,
        generatedAt: snapshot.generatedAt,
        recordedAt: snapshot.recordedAt,
        locale,
      }
    }

    const { loadDistrictProfileAnalytics } = await import('@/lib/district-reliability-server')
    const analytics = await loadDistrictProfileAnalytics({
      rows: snapshot.rows,
      districtSlug: district.slug,
      ...(locale !== DEFAULT_LOCALE ? { locale } : {}),
    }).catch(() => null)
    const dataState = combineDataStates([
      snapshot.dataState,
      analytics?.dataState ?? 'no_coverage',
    ])
    return {
      district,
      districts: compactDistrictRows(snapshot.rows),
      analytics,
      dataState,
      generatedAt: snapshot.generatedAt ?? analytics?.generatedAt ?? null,
      recordedAt: snapshot.recordedAt ?? analytics?.recordedAt ?? null,
      locale,
    }
  })

export const getPublicDistrictHubPageData = createServerFn({ method: 'GET' })
  .validator(inputValidator(DistrictHubInputSchema))
  .handler(async ({ data }: { data: { locale: Locale } }) => {
    const locale = data?.locale ?? DEFAULT_LOCALE
    const seoDistricts = await import('@/lib/seo-districts')
    const { appRoutes } = await import('@/lib/routes')
    const { buildDistrictHubLocalizedContent } = seoDistricts
    const { buildDistrictMapStationRows, compactDistrictRows } = await import(
      '@/lib/district-directory'
    )
    const { evaluatePageIndexability } = await import('@/lib/seo-policy')
    const t = (await import('@/lib/i18n/districts')).createDistrictTranslator(locale)
    const { getBrandName, getCityName, getSystemName } = await import('@/lib/site')

    const getSnapshot = (
      seoDistricts as typeof seoDistricts & {
        getDistrictSeoSnapshot?: () => Promise<{
          rows: Awaited<ReturnType<typeof seoDistricts.getDistrictSeoRows>>;
          generatedAt: string | null;
          recordedAt: string | null;
          dataState: Parameters<typeof combineDataStates>[0][number];
          districtCollectionAvailable: boolean;
          rankingPeriod?: { start: string | null; end: string | null } | null;
          totalStationCount?: number;
          assignedStationCount?: number;
        }>;
      }
    ).getDistrictSeoSnapshot
    const snapshot =
      typeof getSnapshot === 'function'
        ? await getSnapshot()
        : {
            rows: await seoDistricts.getDistrictSeoRows().catch(() => []),
            generatedAt: null,
            recordedAt: null,
            dataState: 'ok' as const,
            districtCollectionAvailable: true,
            rankingPeriod: null,
            totalStationCount: 0,
            assignedStationCount: 0,
          }
    const rows = snapshot.rows
    const path = appRoutes.statsBarrios()
    const generatedAt =
      snapshot.generatedAt ?? snapshot.recordedAt ?? new Date().toISOString()
    const content = buildDistrictHubLocalizedContent({
      rows,
      generatedAt,
      locale,
    })
    const indexability = evaluatePageIndexability({
      path,
      canonicalPath: path,
      pageType: 'data_hub',
      hasMeaningfulContent: true,
      hasData: rows.length > 0,
      requiresStrongCoverage: true,
      thresholds: [
        {
          label: 'section-items',
          current: Math.min(rows.length, 8),
          minimum: 3,
        },
      ],
    })
    return {
      path,
      config: {
        slug: 'barrios-bizi-zaragoza',
        title: t('district.hub.hero.title', {
          city: getCityName(),
          system: getSystemName(),
        }),
        description: t('district.hub.seo.description', {
          city: getCityName(),
          system: getSystemName(),
        }),
        keywords: [],
        heroKicker: t('district.hub.hero.eyebrow'),
        cadenceLabel: t('district.hub.cadence'),
        primaryCta: {
          href: appRoutes.advancedMap(),
          label: t('district.hub.cta.map'),
          destination: 'stats_map',
        },
        brand: getBrandName(),
      },
      content,
      indexability,
      districts: compactDistrictRows(rows),
      mapStations: buildDistrictMapStationRows(rows),
      meta: {
        generatedAt: snapshot.generatedAt ?? null,
        recordedAt: snapshot.recordedAt ?? null,
        dataState: snapshot.dataState ?? 'ok',
        districtCollectionAvailable: snapshot.districtCollectionAvailable ?? true,
        rankingPeriod: snapshot.rankingPeriod ?? null,
        totalStationCount: snapshot.totalStationCount ?? 0,
        assignedStationCount:
          snapshot.assignedStationCount ??
          rows.reduce((sum, row) => sum + row.stationCount, 0),
      },
      locale,
    }
  })

export const getUtilityLandingPageData = createServerFn({ method: 'GET' }).handler(async () => {
  const { getUtilityLandingData } = await import('@/lib/acquisition-landings')
  return getUtilityLandingData()
})

export const getInsightsLandingPageData = createServerFn({ method: 'GET' }).handler(async () => {
  const { getInsightsLandingData } = await import('@/lib/acquisition-landings')
  return getInsightsLandingData()
})
