import { createFileRoute } from '@tanstack/react-router';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { buildSeoHead } from '@/lib/seo-head';
import { fetchSeoLandingData } from '@/server-functions/seo-landing';
import { PageShell } from '@/components/layout/page-shell';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import {
  buildBreadcrumbStructuredData,
  createRootBreadcrumbs,
  navBreadcrumb,
} from '@/lib/breadcrumbs';
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes';
import { toJsonLdScript } from '@/lib/structured-data';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { useLocale } from '@/lib/i18n/use-locale';
import { RedistributionPage } from './redistribucion/_components/RedistributionPage';
import { getRedistributionCopy } from './redistribucion/_components/redistribution-copy';

export const REDISTRIBUCION_CACHE_CONTROL =
  'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600';

export const Route = createFileRoute('/estadisticas/redistribucion')({
  headers: () => ({
    'Cache-Control': REDISTRIBUCION_CACHE_CONTROL,
  }),
  loader: () => fetchSeoLandingData({ data: { slug: 'redistribucion' } }),
  head: ({ loaderData }) =>
    buildSeoHead({
      title: `Redistribución ${getSystemName()} ${getCityName()} - ${getBrandName()}`,
      description: `Entiende el equilibrio de la red de ${getSystemName()} ${getCityName()}: faltas y acumulaciones recurrentes, ventana de 15 días, límites de los datos y diagnóstico operativo avanzado.`,
      path: appRoutes.statsRedistribucion(),
      robots: loaderData?.indexability.indexable ? undefined : 'noindex, follow',
    }),
  errorComponent: RedistribucionErrorPage,
  component: RedistribucionPage,
});

function RedistribucionErrorPage({ error }: { error: unknown }) {
  const locale = useLocale();
  const copy = getRedistributionCopy(locale);

  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.stats.redistribution" />
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {copy.errorEyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {copy.errorTitle}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">{copy.errorBody}</p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink href={appRoutes.status()} className="ui-primary-button">
            {copy.errorStatus}
          </TrackedLink>
          <TrackedLink href={appRoutes.statsHub()} className="ui-inline-action">
            {copy.errorBack}
          </TrackedLink>
        </div>
      </header>
    </PageShell>
  );
}

function RedistribucionPage() {
  const { config, content } = Route.useLoaderData();
  const locale = useLocale();
  const copy = getRedistributionCopy(locale);
  const canonicalPath = appRoutes.statsRedistribucion();
  const breadcrumbs = createRootBreadcrumbs(navBreadcrumb('stats'), {
    label: copy.breadcrumbCurrent,
    href: canonicalPath,
  }).map((item, index) => {
    if (index === 0) {
      return { ...item, label: copy.breadcrumbHome };
    }
    if (index === 1) {
      return { ...item, label: copy.breadcrumbStats };
    }
    return item;
  });
  const headerBreadcrumbs = breadcrumbs.map((item) => ({
    label: item.label,
    href: item.href ?? undefined,
  }));
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'CollectionPage',
        name: config.title,
        description: config.description,
        url: toAbsoluteRouteUrl(canonicalPath),
        dateModified: content.generatedAt,
      },
    ],
  };

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="seo_hub"
        template="statistics_subpage"
        pageSlug="redistribucion"
      />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />
      <RedistributionPage
        config={config}
        content={content}
        locale={locale}
        breadcrumbs={headerBreadcrumbs}
      />
    </PageShell>
  );
}
