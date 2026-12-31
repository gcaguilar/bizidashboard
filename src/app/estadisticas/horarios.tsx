import { createFileRoute, useNavigate } from '@tanstack/react-router';
import { z } from 'zod';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { buildSeoHead } from '@/lib/seo-head';
import { fetchSeoLandingData } from '@/server-functions/seo-landing';
import { getHourlyPatternsData } from '@/server-functions/hourly-patterns';
import { PageShell } from '@/components/layout/page-shell';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import { formatDateLabel } from '@/lib/format';
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes';
import { toJsonLdScript } from '@/lib/structured-data';
import { useT } from '@/lib/i18n/use-locale';
import { resolveRouteKeyFromPathname } from '@/lib/analytics/events';
import {
  buildHourlyQuestions,
  getHourlyCopy,
  getHourlyRelatedLinks,
} from './horarios/_components/hourly-copy';
import { HourlyPatternsView } from './horarios/_components/HourlyPatternsView';
import type { HourlyPeriodDays } from './horarios/_components/hourly-model';

const hourlySearchSchema = z.object({
  periodo: z.enum(['7', '14', '30']).optional(),
});

function resolvePeriod(value: string | undefined): HourlyPeriodDays {
  return value === '7' ? 7 : value === '30' ? 30 : 14;
}

export const Route = createFileRoute('/estadisticas/horarios')({
  validateSearch: hourlySearchSchema,
  loaderDeps: ({ search }) => ({
    periodo: resolvePeriod(search.periodo),
  }),
  loader: async ({ deps }) => {
    const [seo, hourly] = await Promise.all([
      fetchSeoLandingData({ data: { slug: 'uso-bizi-por-hora' } }),
      getHourlyPatternsData({ data: { periodo: String(deps.periodo) as '7' | '14' | '30' } }),
    ]);
    return { ...seo, hourly };
  },
  head: ({ loaderData }) =>
    buildSeoHead({
      title: `Horarios de uso de ${getSystemName()} ${getCityName()} | ${getBrandName()}`,
      description: `Descubre a qué horas hay más actividad y cómo cambia la disponibilidad de ${getSystemName()} ${getCityName()} durante el día.`,
      path: appRoutes.statsHorarios(),
      robots: loaderData?.indexability.indexable ? undefined : 'noindex, follow',
    }),
  component: HorariosPage,
});

function HorariosPage() {
  const { config, content, hourly } = Route.useLoaderData();
  const search = Route.useSearch();
  const navigate = useNavigate({ from: '/estadisticas/horarios' });
  const { locale } = useT();
  const copy = getHourlyCopy(locale);
  const canonicalPath = '/estadisticas/horarios';
  const breadcrumbs = createRootBreadcrumbs({ label: config.title, href: canonicalPath });
  const questions = buildHourlyQuestions(hourly, copy, locale);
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
      ...(hourly.hasData
        ? [
            {
              '@type': 'FAQPage',
              mainEntity: questions.map((item) => ({
                '@type': 'Question',
                name: item.question,
                acceptedAnswer: { '@type': 'Answer', text: item.answer },
              })),
            },
          ]
        : []),
    ],
  };
  const selectedPeriod = resolvePeriod(search.periodo);

  return (
    <PageShell>
      <PublicPageViewTracker pageType="seo_hub" template="statistics_subpage" pageSlug="uso-bizi-por-hora" />
      <script type="application/ld+json" suppressHydrationWarning dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }} />
      <SiteBreadcrumbs items={breadcrumbs} />

      <InteriorHeader
        title={config.title}
        description={content.summary}
        meta={
          <>
            <span className="ui-chip">{config.heroKicker}</span>
            <span className="ui-chip">{config.cadenceLabel}</span>
            <span className="ui-chip">{copy.updatedAt(formatDateLabel(content.generatedAt))}</span>
            {hourly.coverage.isPartial ? (
              <span className="ui-chip" data-state="warning">{copy.partialTitle}</span>
            ) : null}
          </>
        }
        actions={
          <>
            <TrackedLink
              href={appRoutes.advancedMap()}
              ctaEvent={{
                source: 'horarios_page',
                ctaId: 'open_map',
                destination: 'stats_map',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-primary-button"
            >
              {copy.ctaMap}
            </TrackedLink>
            <TrackedLink
              href={appRoutes.statsEstaciones()}
              ctaEvent={{
                source: 'horarios_page',
                ctaId: 'browse_stations',
                destination: 'stats_estaciones',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-inline-action"
            >
              {copy.ctaStations}
            </TrackedLink>
          </>
        }
      />

      {!hourly.hasData && content.emptyReason ? (
        <section className="rounded-2xl border border-[var(--warning)]/30 bg-[var(--warning)]/12 px-4 py-3 text-sm text-[var(--foreground)] shadow-[var(--shadow-soft)]">
          <p className="font-semibold">Datos parciales</p>
          <p className="mt-1 text-xs text-[var(--muted)]">{content.emptyReason}</p>
        </section>
      ) : null}

      <HourlyPatternsView
        model={hourly}
        copy={copy}
        locale={locale}
        selectedPeriod={selectedPeriod}
        onSelectPeriod={(period) => {
          void navigate({
            replace: true,
            resetScroll: false,
            search: (previous) => ({
              ...previous,
              periodo: period === 7 ? '7' : period === 30 ? '30' : '14',
            }),
          });
        }}
      />

      {!hourly.hasData && content.stats.length > 0 ? (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">{copy.fallbackStatsTitle}</h2>
          <div className="mt-3 grid gap-4 md:grid-cols-3">
            {content.stats.map((stat) => (
              <article key={stat.label} className="ui-surface-block">
                <p className="stat-label">{stat.label}</p>
                <p className="stat-value">{stat.value}</p>
                <p className="text-xs text-[var(--muted)]">{stat.detail}</p>
              </article>
            ))}
          </div>
        </section>
      ) : null}

      {!hourly.hasData && content.sectionItems.length > 0 ? (
        <section className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">{copy.fallbackItemsTitle}</h2>
          <div className="mt-2 grid gap-3 md:grid-cols-2">
            {content.sectionItems.map((item) => {
              const body = (
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-[var(--foreground)]">{item.title}</p>
                  <p className="mt-1 text-[11px] text-[var(--muted)]">{item.detail}</p>
                </div>
              );
              if (!item.href) {
                return (
                  <div key={`${item.title}-${item.detail}`} className="ui-surface-block">
                    {body}
                  </div>
                );
              }
              return (
                <TrackedLink
                  key={`${item.title}-${item.href}`}
                  href={item.href}
                  navigationEvent={{
                    source: 'horarios_page_items',
                    destination: resolveRouteKeyFromPathname(item.href),
                    sourceRole: 'hub',
                    destinationRole: 'hub',
                    transitionKind: 'within_public',
                  }}
                  className="ui-surface-block ui-surface-block-interactive block"
                >
                  {body}
                </TrackedLink>
              );
            })}
          </div>
        </section>
      ) : null}

      <RelatedContent title={copy.relatedTitle} links={getHourlyRelatedLinks(locale)} />
    </PageShell>
  );
}
