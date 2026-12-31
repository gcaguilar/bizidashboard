import { createFileRoute, notFound } from '@tanstack/react-router';
import { truncateText } from '@/lib/insights/copy';
import { localizeInsight } from '@/lib/i18n/insights';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { translateInsight } from '@/lib/insights/ui-copy';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import { growthOgPath } from '@/lib/growth-og';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
} from '@/lib/site';
import { getInsightDetailData } from '@/server-functions/insights';
import {
  InsightDetailErrorView,
  InsightDetailNotFoundView,
  InsightDetailView,
} from '@/app/descubre/insight-detail-view';

export {
  InsightDetailErrorView,
  InsightDetailNotFoundView,
  InsightDetailView,
};

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/descubre/$year/$month/$slug')({
  loader: async ({
    params,
    context,
  }: {
    params: { year: string; month: string; slug: string };
    context?: { locale?: Locale };
  }) => {
    const locale = context?.locale ?? DEFAULT_LOCALE;
    const data = await getInsightDetailData({
      data: {
        year: params.year,
        month: params.month,
        slug: params.slug,
        locale,
      },
    });
    if (!data?.insight) {
      throw notFound({
        data: {
          description: translateInsight(locale, 'insight.detail.notFound.body', {
            slug: params.slug ?? '',
            month: `${params.year ?? ''}-${params.month ?? ''}`,
          }),
        },
      });
    }
    return data;
  },
  head: ({ params, loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const insight = loaderData?.insight;
    const path = appRoutes.insight(
      params.year ?? '',
      params.month ?? '',
      params.slug ?? ''
    );
    const brand = getBrandName();
    const city = getCityName();
    if (!insight) {
      return buildSeoHead({
        title: translateInsight(locale, 'insight.meta.seo.detail.notFoundTitle', {
          brand,
        }),
        description: translateInsight(
          locale,
          'insight.meta.seo.detail.notFoundDescription',
          { city }
        ),
        path,
        locale,
        robots: 'noindex, follow',
        socialImagePath: getDefaultSocialImagePath(),
      });
    }
    const localized = localizeInsight(insight, locale);
    const description = truncateText(localized.summary, 155);
    return buildSeoHead({
      title: `${truncateText(localized.title, 78)} | ${brand}`,
      description,
      path,
      locale,
      socialTitle: localized.title,
      socialDescription: description,
      robots: insight.indexable ? undefined : 'noindex, follow',
      socialImagePath: growthOgPath(
        'insight',
        `${params.year ?? ''}/${params.month ?? ''}/${insight.slug}`,
        locale
      ),
      ogType: 'article',
      extraMeta: [
        { property: 'article:published_time', content: insight.publishedAt },
        { property: 'article:modified_time', content: insight.updatedAt },
        { property: 'article:section', content: localized.typeLabel },
      ],
    });
  },
  errorComponent: InsightDetailErrorPage,
  notFoundComponent: InsightDetailNotFoundPage,
  component: InsightDetailPage,
});

function InsightDetailPage() {
  const data = Route.useLoaderData();
  return <InsightDetailView data={data} />;
}

function InsightDetailNotFoundPage() {
  const { year, month, slug } = Route.useParams();
  return <InsightDetailNotFoundView year={year} month={month} slug={slug} />;
}

function InsightDetailErrorPage({ error }: { error: unknown }) {
  return <InsightDetailErrorView error={error} />;
}
