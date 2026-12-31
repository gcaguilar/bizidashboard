import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader } from '@/components/layout/interior';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { createInsightTranslator } from '@/lib/insights/ui-copy';
import {
  getInsightTypeDescription,
  getInsightTypeLabel,
} from '@/lib/i18n/insights';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { useT } from '@/lib/i18n/use-locale';
import { isInsightType, type InsightType } from '@/lib/insights/types';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSystemName,
} from '@/lib/site';
import { getInsightsIndexData } from '@/server-functions/insights';
import {
  filterInsightList,
  isInsightCategory,
  selectFeaturedInsight,
  type InsightCategory,
} from '@/app/descubre/insight-filters';
import { InsightsIndexView } from '@/app/descubre/insights-index-view';

export { InsightsIndexView };

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

const PERIOD_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/u;

export const Route = createFileRoute('/descubre/')({
  validateSearch: (
    search: Record<string, unknown>
  ): {
    tipo?: InsightType;
    categoria?: InsightCategory;
    periodo?: string;
  } => {
    const result: {
      tipo?: InsightType;
      categoria?: InsightCategory;
      periodo?: string;
    } = {
      tipo: isInsightType(search.tipo) ? search.tipo : undefined,
    };
    if (isInsightCategory(search.categoria)) {
      result.categoria = search.categoria;
    }
    if (typeof search.periodo === 'string' && PERIOD_PATTERN.test(search.periodo)) {
      result.periodo = search.periodo;
    }
    return result;
  },
  loaderDeps: ({ search }) => ({
    type: search.tipo ?? null,
    category: search.categoria ?? null,
    period: search.periodo ?? null,
  }),
  loader: async ({
    deps,
    context,
  }: {
    deps: {
      type?: InsightType | null;
      category?: InsightCategory | null;
      period?: string | null;
    };
    context?: { locale?: Locale };
  }) => {
    const data = await getInsightsIndexData({
      data: {
        type: deps.type ?? undefined,
        locale: context?.locale ?? DEFAULT_LOCALE,
      },
    });
    const selectedCategory = deps.category ?? null;
    const selectedPeriod = deps.period ?? null;
    const filteredInsights = filterInsightList(data?.insights ?? [], {
      type: deps.type ?? undefined,
      category: selectedCategory ?? undefined,
      period: selectedPeriod ?? undefined,
    });
    return {
      ...data,
      insights: filteredInsights,
      featured: selectFeaturedInsight(filteredInsights, data?.featured),
      selectedCategory,
      selectedPeriod,
    };
  },
  head: ({ loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createInsightTranslator(locale);
    const city = getCityName();
    const system = getSystemName();
    const brand = getBrandName();
    const filtered = Boolean(
      loaderData?.selectedType ||
        loaderData?.selectedCategory ||
        loaderData?.selectedPeriod
    );
    const degraded = Boolean(loaderData?.degraded);
    const hasIndexableInsights = Boolean(loaderData?.featured?.indexable);
    const baseTitle = t('insight.meta.seo.index.baseTitle', {
      system,
      city,
      brand,
    });
    const selectedType = loaderData?.selectedType;
    const title = selectedType
      ? t('insight.meta.seo.index.filterTitle', {
          type: getInsightTypeLabel(locale, selectedType),
          system,
          city,
          brand,
        })
      : baseTitle;
    const description = selectedType
      ? t('insight.meta.seo.index.filterDescription', {
          description: getInsightTypeDescription(locale, selectedType),
          system,
          city,
        })
      : t('insight.meta.seo.index.description', { system, city });
    return buildSeoHead({
      title,
      description,
      path: appRoutes.insights(),
      locale,
      robots:
        filtered || degraded || !hasIndexableInsights
          ? 'noindex, follow'
          : undefined,
      socialImagePath: getDefaultSocialImagePath(),
    });
  },
  errorComponent: InsightsIndexErrorPage,
  component: InsightsIndexPage,
});

function InsightsIndexPage() {
  const data = Route.useLoaderData();
  return <InsightsIndexView data={data} />;
}

function InsightsIndexErrorPage({ error }: { error: unknown }) {
  const { locale } = useT();
  const t = createInsightTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.insights.index" />
      <InteriorHeader
        title={t('insight.index.error.title')}
        description={<p>{t('insight.index.error.body')}</p>}
        actions={
          <>
            <TrackedLink className="ui-primary-button" href={appRoutes.reports()}>
              {t('insight.action.viewReports')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.status()}>
              {t('insight.action.viewStatus')}
            </TrackedLink>
          </>
        }
      />
    </PageShell>
  );
}
