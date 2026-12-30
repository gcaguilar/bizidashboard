import { notFound } from '@tanstack/react-router';
import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { httpError } from '@/lib/http-error';
import {
  getInsightTypeDescription,
  getInsightTypeLabel,
} from '@/lib/i18n/insights';
import { DEFAULT_LOCALE, LOCALES, type Locale } from '@/lib/i18n/locales';
import {
  getCachedPublicInsights,
  getInsightsCatalog,
} from '@/lib/insights/catalog';
import { getArchivedInsight } from '@/lib/insights/archive';
import { parseInsightsConfig, isInsightTypeEnabled } from '@/lib/insights/config';
import {
  isMonthWithinReportWindow,
  isReportMonthSealable,
  isValidMonthKey,
} from '@/lib/months';
import {
  INSIGHT_TYPES,
  isInsightType,
  type Insight,
  type InsightsCatalog,
  type InsightType,
} from '@/lib/insights/types';
import { inputValidator } from '@/server-functions/input-validator';

export type InsightTypeFacet = {
  type: InsightType;
  label: string;
  description: string;
  count: number;
  indexableCount: number;
};

export type InsightsIndexData = {
  catalog: InsightsCatalog;
  insights: Insight[];
  featured: Insight | null;
  facets: InsightTypeFacet[];
  selectedType: InsightType | null;
  monthKey: string;
  generatedAt: string;
  degraded: boolean;
  hasAnyInsights: boolean;
};

export type InsightDetailData = {
  insight: Insight;
  monthKey: string;
  relatedInsights: Insight[];
  generatedAt: string;
};

const IndexInputSchema = z
  .object({
    type: z.enum(INSIGHT_TYPES).optional(),
    locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
  })
  .prefault({});

const DetailInputSchema = z.object({
  year: z.string().regex(/^\d{4}$/u),
  month: z.string().regex(/^(0[1-9]|1[0-2])$/u),
  slug: z.string().trim().min(1).max(160),
  locale: z.enum(LOCALES).default(DEFAULT_LOCALE),
});

export const getInsightsIndexData = createServerFn({ method: 'GET' })
  .validator(inputValidator(IndexInputSchema))
  .handler(
  async ({
    data,
  }: {
    data: { type?: InsightType; locale?: Locale };
  }): Promise<InsightsIndexData> => {
    const locale = data?.locale ?? DEFAULT_LOCALE;
    const catalog = await getInsightsCatalog();
    const degraded = Boolean(catalog.degraded);
    const publicCatalog: InsightsCatalog = degraded
      ? {
          ...catalog,
          insights: [],
          stats: { total: 0, indexable: 0, byType: {} },
        }
      : catalog;
    const selectedType =
      data?.type && isInsightType(data.type) ? data.type : null;
    const insights = selectedType
      ? publicCatalog.insights.filter((insight) => insight.type === selectedType)
      : publicCatalog.insights;
    const featured = insights.find((insight) => insight.indexable) ?? null;
    const facets: InsightTypeFacet[] = INSIGHT_TYPES.map((type) => {
      const items = publicCatalog.insights.filter((insight) => insight.type === type);
      return {
        type,
        label: getInsightTypeLabel(locale, type),
        description: getInsightTypeDescription(locale, type),
        count: items.length,
        indexableCount: items.filter((insight) => insight.indexable).length,
      };
    });

    return {
      catalog: publicCatalog,
      insights,
      featured,
      facets,
      selectedType,
      monthKey: publicCatalog.targetMonthKey,
      generatedAt: publicCatalog.generatedAt,
      degraded,
      hasAnyInsights: !degraded && publicCatalog.insights.length > 0,
    };
  });

function detailMessages(locale: Locale) {
  if (locale === 'en') {
    return {
      outsideWindow:
        'This discovery is outside the public window of published months.',
      unsealedMonth:
        'The month is not complete yet and its discoveries have not been published.',
      retired:
        'The discovery does not exist or has been removed from publication.',
      archiveUnavailable:
        'The discoveries archive is temporarily unavailable. Please try again in a few minutes.',
      catalogUnavailable:
        'The discoveries catalogue is temporarily unavailable. Please try again in a few minutes.',
      missing:
        'No published sheet exists for that slug in the selected month.',
    };
  }
  return {
    outsideWindow:
      'Este descubrimiento está fuera de la ventana pública de meses publicados.',
    unsealedMonth:
      'El mes todavía no está completo y sus descubrimientos aún no se han publicado.',
    retired:
      'El descubrimiento no existe o ha sido retirado de la publicación.',
    archiveUnavailable:
      'El archivo de descubrimientos no está disponible temporalmente. Inténtalo de nuevo en unos minutos.',
    catalogUnavailable:
      'El catálogo de descubrimientos no está disponible temporalmente. Inténtalo de nuevo en unos minutos.',
    missing:
      'No hay ninguna ficha publicada con ese slug en el mes indicado.',
  };
}

export const getInsightDetailData = createServerFn({ method: 'GET' })
  .validator(inputValidator(DetailInputSchema))
  .handler(
    async ({
      data,
    }: {
      data: { year: string; month: string; slug: string; locale?: Locale };
    }): Promise<InsightDetailData> => {
      const locale = data.locale ?? DEFAULT_LOCALE;
      const messages = detailMessages(locale);
      const monthKey = `${data.year}-${data.month}`;
      const nowIso = new Date().toISOString();
      if (!isValidMonthKey(monthKey) || !isMonthWithinReportWindow(monthKey, nowIso)) {
        throw notFound({
          data: {
            description: messages.outsideWindow,
          },
        });
      }
      if (monthKey < nowIso.slice(0, 7) && !isReportMonthSealable(monthKey, nowIso)) {
        throw notFound({
          data: {
            description: messages.unsealedMonth,
          },
        });
      }
      const config = parseInsightsConfig();
      // El detalle es de solo lectura: nunca regenera ni archiva meses en frío.
      const catalog = await getInsightsCatalog({ monthKey, readOnly: true });
      const archived = await getArchivedInsight({
        monthKey,
        slug: data.slug,
        config,
      });

      const liveInsight = catalog.degraded
        ? null
        : catalog.insights.find(
            (item) =>
              item.slug === data.slug &&
              item.status === 'published' &&
              isInsightTypeEnabled(item.type, config)
          ) ?? null;

      if (archived.status === 'retired' || archived.status === 'disabled') {
        throw notFound({
          data: {
            description: messages.retired,
          },
        });
      }

      const cachedInsight =
        archived.status === 'found' ? archived.insight : null;
      const insight = liveInsight ?? cachedInsight;

      if (!insight) {
        if (archived.status === 'unavailable') {
          // No se puede confirmar si el slug existió: fallo temporal, no 404.
          throw httpError(503, messages.archiveUnavailable);
        }
        if (catalog.degraded) {
          throw httpError(503, messages.catalogUnavailable);
        }
        throw notFound({
          data: {
            description: messages.missing,
          },
        });
      }

      const relatedSource = catalog.degraded ? [] : catalog.insights;
      const relatedInsights = relatedSource
        .filter(
          (item) =>
            item.id !== insight.id &&
            item.status === 'published' &&
            isInsightTypeEnabled(item.type, config) &&
            ((item.entityType === insight.entityType &&
              item.entityId === insight.entityId) ||
              (insight.districtSlug !== null &&
                item.districtSlug === insight.districtSlug) ||
              item.type === insight.type)
        )
        .slice(0, 4);

      return {
        insight,
        monthKey,
        relatedInsights,
        generatedAt: catalog.degraded ? insight.updatedAt : catalog.generatedAt,
      };
    }
  );

/** Destacado para integraciones (portada, buscador, boletines): solo caché. */
export const getFeaturedInsightData = createServerFn({ method: 'GET' }).handler(
  async (): Promise<Insight | null> => {
    const catalog = await getCachedPublicInsights();
    return catalog?.insights.find((insight) => insight.indexable) ?? null;
  }
);
