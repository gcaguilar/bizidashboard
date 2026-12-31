import { createFileRoute } from '@tanstack/react-router';
import { buildSeoHead } from '@/lib/seo-head';
import { getPublicDistrictHubPageData } from '@/server-functions/seo-details';
import { PageShell } from '@/components/layout/page-shell';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes';
import { Card } from '@/components/ui/card';
import { toJsonLdScript } from '@/lib/structured-data';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { DEFAULT_LOCALE, localizePath, type Locale } from '@/lib/i18n/locales';
import { localizeStructuredData } from '@/lib/i18n/seo';
import {
  createDistrictTranslator,
  formatDistrictDateLabel,
  formatDistrictDateTimeLabel,
} from '@/lib/i18n/districts';
import { useT } from '@/lib/i18n/use-locale';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { shouldShowDataStateNotice } from '@/lib/data-state';
import {
  buildDistrictMapStationRows,
  parseDistrictDirectorySearch,
  type DistrictDirectorySearch,
} from '@/lib/district-directory';
import { DistrictDirectory } from '@/app/estadisticas/barrios/_components/DistrictDirectory';
import { DistrictMapSection } from '@/app/estadisticas/barrios/_components/DistrictMapSection';

/**
 * Destino estable para analítica: nunca deriva el slug del href. Así los
 * eventos de navegación no reciben identificadores ni rutas con barrio.
 */
function resolveDistrictHubDestinationToken(href: string): string {
  const pathname = href.split(/[?#]/, 1)[0] ?? '';
  if (pathname.startsWith('/estadisticas/barrios/')) return 'district_detail';
  if (pathname === appRoutes.statsBarrios()) return 'stats_barrios';
  if (pathname.startsWith('/estadisticas/estaciones/')) return 'station_detail';
  if (pathname === appRoutes.statsEstaciones()) return 'stats_estaciones';
  if (pathname === appRoutes.advancedMap()) return 'stats_map';
  if (pathname.startsWith('/destinos/')) return 'destination_detail';
  if (pathname === appRoutes.destinations()) return 'destinations';
  return 'public_page';
}

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/estadisticas/barrios/')({
  validateSearch: (search: Record<string, unknown>): DistrictDirectorySearch =>
    parseDistrictDirectorySearch(search),
  loader: async ({ context }: { context?: { locale?: Locale } }) => {
    const locale = context?.locale ?? DEFAULT_LOCALE;
    return getPublicDistrictHubPageData({ data: { locale } });
  },
  head: ({ loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createDistrictTranslator(locale);
    return buildSeoHead({
      title: t('district.hub.seo.title', {
        system: getSystemName(),
        city: getCityName(),
        brand: getBrandName(),
      }),
      description: t('district.hub.seo.description', {
        city: getCityName(),
        system: getSystemName(),
      }),
      path: appRoutes.statsBarrios(),
      locale,
      robots: loaderData?.indexability.indexable ? undefined : 'noindex, follow',
    });
  },
  errorComponent: BarriosErrorPage,
  component: BarriosPage,
});

function BarriosErrorPage({ error }: { error: unknown }) {
  const { locale } = useT();
  const t = createDistrictTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.stats.districts" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('district.hub.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('district.hub.error.title')}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)]">
          {t('district.hub.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink className="ui-primary-button" href={appRoutes.status()}>
            {t('district.detail.error.secondary')}
          </TrackedLink>
          <TrackedLink className="ui-inline-action" href={appRoutes.statsEstaciones()}>
            {t('district.hub.cta.stations')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

type DistrictHubLoaderData = Awaited<ReturnType<typeof getPublicDistrictHubPageData>>;

function BarriosPage() {
  const data = Route.useLoaderData();
  const search = Route.useSearch();
  const { locale } = useT();
  return <DistrictHubContent data={data} locale={locale} search={search} />;
}

export function DistrictHubContent({
  data,
  locale = DEFAULT_LOCALE,
  search = {},
}: {
  data: DistrictHubLoaderData | Record<string, unknown>;
  locale?: Locale;
  search?: DistrictDirectorySearch;
}) {
  const { config, content } = data as DistrictHubLoaderData;
  const districts =
    Array.isArray((data as { districts?: unknown }).districts)
      ? ((data as { districts: DistrictHubLoaderData['districts'] }).districts)
      : undefined;
  const meta = (data as { meta?: DistrictHubLoaderData['meta'] }).meta;
  const compactMapStations = (data as { mapStations?: ReturnType<typeof buildDistrictMapStationRows> })
    .mapStations;
  const t = createDistrictTranslator(locale);
  const canonicalPath = appRoutes.statsBarrios();
  const breadcrumbs = createRootBreadcrumbs({ label: config.title, href: canonicalPath }).map(
    (item, index) =>
      index === 0 ? { ...item, label: t('district.breadcrumb.home') } : item,
  );
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'CollectionPage',
        name: config.title,
        description: config.description,
        url: toAbsoluteRouteUrl(canonicalPath),
        dateModified: content.generatedAt,
      },
    ],
  };
  const mapRows = compactMapStations ?? (districts ? buildDistrictMapStationRows(districts) : []);
  const generatedAt = meta?.generatedAt ?? content.generatedAt;
  const recordedAt = meta?.recordedAt ?? null;
  const dataState = meta?.dataState;

  return (
    <PageShell>
      <PublicPageViewTracker pageType="seo_hub" template="statistics_subpage" pageSlug="barrios-bizi-zaragoza" />
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(localizeStructuredData(structuredData, locale)) }} />
      <SiteBreadcrumbs items={breadcrumbs} />

      <InteriorHeader
        title={config.title}
        description={content.summary}
        meta={
          <>
            <span className="ui-chip">{config.heroKicker}</span>
            <span className="ui-chip">{config.cadenceLabel}</span>
            <span className="ui-chip">
              {t('district.hub.updatedAt', {
                date: formatDistrictDateLabel(generatedAt, locale),
              })}
            </span>
            {recordedAt ? (
              <span className="ui-chip">
                {t('district.hub.meta.recordedAt', {
                  date: formatDistrictDateTimeLabel(recordedAt, locale),
                })}
              </span>
            ) : null}
            {meta?.rankingPeriod?.start && meta?.rankingPeriod?.end ? (
              <span className="ui-chip">
                {t('district.hub.meta.ranking', {
                  start: formatDistrictDateLabel(meta.rankingPeriod.start, locale),
                  end: formatDistrictDateLabel(meta.rankingPeriod.end, locale),
                })}
              </span>
            ) : null}
            {meta && (meta.assignedStationCount ?? 0) > 0 && (meta.totalStationCount ?? 0) > 0 ? (
              <span className="ui-chip">
                {t('district.hub.meta.coverage', {
                  assigned: meta.assignedStationCount ?? 0,
                  total: meta.totalStationCount ?? 0,
                })}
              </span>
            ) : null}
          </>
        }
        actions={
          <>
            <TrackedLink
              href={localizePath(appRoutes.advancedMap(), locale)}
              ctaEvent={{
                source: 'barrios_page',
                ctaId: 'view_map',
                destination: 'stats_map',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-primary-button"
            >
              {t('district.hub.cta.map')}
            </TrackedLink>
            <TrackedLink
              href={localizePath(appRoutes.statsEstaciones(), locale)}
              ctaEvent={{
                source: 'barrios_page',
                ctaId: 'explore_stations',
                destination: 'stats_estaciones',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-inline-action"
            >
              {t('district.hub.cta.stations')}
            </TrackedLink>
          </>
        }
      />

      {dataState && shouldShowDataStateNotice(dataState) ? (
        <DataStateNotice
          state={dataState}
          locale={locale}
          subject={t('district.dataState.subject.hub')}
          description={
            dataState === 'stale'
              ? t('district.dataState.staleDescription')
              : dataState === 'partial'
                ? t('district.dataState.partialDescription')
                : undefined
          }
          href={appRoutes.status()}
          actionLabel={t('district.dataState.action')}
        />
      ) : null}

      {content.emptyReason ? (
        <section
          role="status"
          className="rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning)]/12 px-4 py-3 text-sm text-[var(--foreground)] shadow-[var(--shadow-soft)]"
        >
          <p className="font-semibold">{t('district.hub.partial.title')}</p>
          <p className="mt-1 text-xs text-[var(--muted)]">{content.emptyReason}</p>
        </section>
      ) : null}

      {content.stats.length > 0 && (
        <section className="grid gap-4 md:grid-cols-3">
          {content.stats.map((stat) => (
            <article key={stat.label} className="ui-section-card">
              <p className="stat-label">{stat.label}</p>
              <p className="stat-value">{stat.value}</p>
              <p className="text-xs text-[var(--muted)]">{stat.detail}</p>
            </article>
          ))}
        </section>
      )}

      {districts && districts.length > 0 ? (
        <DistrictDirectory rows={districts} search={search} locale={locale} />
      ) : null}

      {districts && districts.length > 0 && mapRows.length > 0 ? (
        <DistrictMapSection
          rows={mapRows}
          title={t('district.hub.map.title')}
          description={t('district.hub.map.description')}
          showDistrictColumn
          locale={locale}
        />
      ) : null}

      {content.sectionItems.length > 0 && (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">{content.sectionTitle}</h2>
          <div className="mt-2 grid gap-3 md:grid-cols-2">
            {content.sectionItems.map((item) => {
              const body = (
                <>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--foreground)]">{item.title}</p>
                    <p className="mt-1 text-[11px] text-[var(--muted)]">{item.detail}</p>
                  </div>
                </>
              );
              if (!item.href) {
                return <Card key={`${item.title}-${item.detail}`} variant="stat" className="flex-row items-center justify-between gap-3 px-4 py-3">{body}</Card>;
              }
              return (
                <TrackedLink
                  key={`${item.title}-${item.href}`}
                  href={localizePath(item.href, locale)}
                  navigationEvent={{
                    source: 'barrios_page_items',
                    destination: resolveDistrictHubDestinationToken(item.href),
                    sourceRole: 'hub',
                    destinationRole: 'hub',
                    transitionKind: 'within_public',
                  }}
                  className="group block transition hover:-translate-y-0.5"
                >
                  <Card variant="stat" className="flex-row items-center justify-between gap-3 px-4 py-3 transition-colors group-hover:border-[var(--primary)]/40">{body}</Card>
                </TrackedLink>
              );
            })}
          </div>
        </section>
      )}

      <RelatedContent
        title={t('district.hub.related.title')}
        links={[
          {
            href: `${appRoutes.compare()}?dimension=districts`,
            label: t('district.hub.related.compare'),
            description: t('district.hub.related.compareDesc'),
          },
          {
            href: appRoutes.statsEstaciones(),
            label: t('district.hub.related.stations'),
            description: t('district.hub.related.stationsDesc'),
          },
          {
            href: appRoutes.advancedMap(),
            label: t('district.hub.related.map'),
            description: t('district.hub.related.mapDesc'),
          },
          {
            href: appRoutes.methodology(),
            label: t('district.hub.related.methodology'),
            description: t('district.hub.related.methodologyDesc'),
          },
        ]}
      />
    </PageShell>
  );
}
