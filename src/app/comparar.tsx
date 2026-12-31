import { createFileRoute } from '@tanstack/react-router';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { buildSeoHead } from '@/lib/seo-head';
import { PublicSearchForm } from '@/app/_components/PublicSearchForm';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { CompareHubContent } from '@/app/comparar/_components/CompareHubContent';
import { compareSearchSchema, parseCompareSearch } from '@/app/comparar/_components/compare-model';
import { appRoutes } from '@/lib/routes';
import { PageShell } from '@/components/layout/page-shell';
import { getCompareHubLoaderData } from '@/server-functions/comparar';
import { ObservatoryEventTracker } from '@/app/_components/ObservatoryEventTracker';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { toJsonLdScript } from '@/lib/structured-data';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { createCompareTranslator } from '@/lib/i18n/compare';
import { localizeGrowthPublicPath, localizeGrowthSeoHead } from '@/lib/i18n/compare-routes';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { useLocale } from '@/lib/i18n/use-locale';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/comparar')({
  ssr: 'data-only',
  validateSearch: compareSearchSchema,
  head: ({ match }) => {
    const locale = resolveRouteLocale(match);
    const t = createCompareTranslator(locale);
    const system = getSystemName();
    const city = getCityName();
    const brand = getBrandName();
    return localizeGrowthSeoHead(
      buildSeoHead({
        title: t('compare.seo.title', { system, city }),
        socialTitle: t('compare.seo.socialTitle', { system, city, brand }),
        description: t('compare.seo.description', { system, city }),
        path: appRoutes.compare(),
        locale,
        robots: 'noindex, follow',
      }),
      appRoutes.compare(),
      locale,
    );
  },
  loader: ({ context }: { context?: { locale?: Locale } }) =>
    getCompareHubLoaderData({ data: { locale: context?.locale ?? DEFAULT_LOCALE } }),
  errorComponent: CompareErrorPage,
  component: ComparePage,
});

export function CompareErrorPage({ error }: { error: unknown }) {
  const locale = useLocale();
  const t = createCompareTranslator(locale);
  const localize = (path: string) => localizeGrowthPublicPath(path, locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.compare" />
      <ObservatoryEventTracker name="comparison_validated_viewed" source="comparison_hub" routeKey="compare" />
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('compare.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {t('compare.error.title')}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          {t('compare.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink href={localize(appRoutes.status())} className="ui-primary-button">
            {t('compare.error.status')}
          </TrackedLink>
          <TrackedLink href={localize(appRoutes.explore())} className="ui-inline-action">
            {t('compare.error.explore')}
          </TrackedLink>
        </div>
      </header>
    </PageShell>
  );
}

type ComparePageContentProps = {
  breadcrumbs: Array<{ label: string; href: string | null }>;
  structuredData: unknown;
  comparisonData: Parameters<typeof CompareHubContent>[0]['data'];
  search: {
    dimension?: string;
    left?: string;
    right?: string;
    scope?: string;
  };
  locale: Locale;
};

export function ComparePageContent({
  breadcrumbs,
  structuredData,
  comparisonData,
  search,
  locale,
}: ComparePageContentProps) {
  const t = createCompareTranslator(locale);
  const localize = (path: string) => localizeGrowthPublicPath(path, locale);
  const normalizedSearch = parseCompareSearch(search);
  const initialQuery = {
    dimensionId: normalizedSearch.dimension ?? null,
    leftId: normalizedSearch.left ?? null,
    rightId: normalizedSearch.right ?? null,
    scopeId: normalizedSearch.scope ?? null,
  };

  return (
    <PageShell>
      <PublicPageViewTracker routeKey="compare" pageType="compare_hub" template="compare_hub" />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript(structuredData),
        }}
      />

      <header className="ui-page-hero">
        <SiteBreadcrumbs items={breadcrumbs} />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-4xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t('compare.panel.eyebrow')}
            </p>
            <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
              {t('compare.panel.title')}
            </h1>
            <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
              {t('compare.panel.intro')}
            </p>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="flex flex-wrap gap-3">
            <TrackedLink
              href={localize(appRoutes.dashboardView('research'))}
              className="ui-primary-button"
            >
              {t('compare.page.viewMap')}
            </TrackedLink>
            <TrackedLink href={localize(appRoutes.explore())} className="ui-inline-action">
              {t('compare.page.exploreTools')}
            </TrackedLink>
          </div>
          <PublicSearchForm />
        </div>
      </header>

      <CompareHubContent initialQuery={initialQuery} data={comparisonData} locale={locale} />
    </PageShell>
  );
}

export function ComparePage() {
  const { breadcrumbs, structuredData, comparisonData } = Route.useLoaderData();
  const search = Route.useSearch();
  const locale = useLocale();
  return (
    <ComparePageContent
      breadcrumbs={breadcrumbs}
      structuredData={structuredData}
      comparisonData={comparisonData}
      search={search}
      locale={locale}
    />
  );
}
