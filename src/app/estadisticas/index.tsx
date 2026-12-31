import type { ReactNode } from 'react';
import { createFileRoute } from '@tanstack/react-router';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import { PageShell } from '@/components/layout/page-shell';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs, navBreadcrumb } from '@/lib/breadcrumbs';
import { formatInteger } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { localizeStructuredData } from '@/lib/i18n/seo';
import { createStatsTranslator } from '@/lib/i18n/stats';
import { useLocale } from '@/lib/i18n/use-locale';
import { getInstanceConfig } from '@/lib/instance-config';
import { appRoutes, toAbsoluteRouteUrl } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import { toJsonLdScript } from '@/lib/structured-data';
import { formatStatusDateTime } from '@/lib/system-status';
import type { StatsHubSnapshot } from '@/lib/stats-hub';
import { getStatsHubData } from '@/server-functions/stats-hub';

export const Route = createFileRoute('/estadisticas/')({
  loader: () => getStatsHubData(),
  head: () => {
    const t = createStatsTranslator(DEFAULT_LOCALE);
    return buildSeoHead({
      title: t('statsHub.seo.title'),
      description: t('statsHub.seo.description'),
      path: appRoutes.statsHub(),
    });
  },
  component: EstadisticasHubPage,
});

function EstadisticasHubPage() {
  const snapshot = Route.useLoaderData();
  const locale = useLocale();
  const showDistricts = Boolean(getInstanceConfig().districts);

  return (
    <StatsHubContent
      snapshot={snapshot}
      locale={locale}
      showDistricts={showDistricts}
    />
  );
}

type HubCard = {
  key: string;
  href: string;
  title: string;
  description: string;
  ctaEvent: {
    source: string;
    ctaId: string;
    destination: string;
    sourceRole: 'hub';
    destinationRole: 'hub';
    transitionKind: 'within_public';
  };
};

const DEFAULT_SNAPSHOT: StatsHubSnapshot = {
  observedAt: null,
  stationCount: null,
  dataState: 'empty',
  isFresh: null,
};

export function StatsHubContent({
  snapshot = DEFAULT_SNAPSHOT,
  locale = DEFAULT_LOCALE,
  showDistricts = true,
}: {
  snapshot?: StatsHubSnapshot;
  locale?: Locale;
  showDistricts?: boolean;
}) {
  const t = createStatsTranslator(locale);
  const canonicalPath = appRoutes.statsHub();
  const breadcrumbs = createRootBreadcrumbs(navBreadcrumb('stats'));
  const headerBreadcrumbs = breadcrumbs.map((item) => ({
    label: item.label,
    href: item.href ?? undefined,
  }));
  const observationDate = snapshot.observedAt
    ? formatStatusDateTime(snapshot.observedAt, locale)
    : null;
  const quickSummary = observationDate
    ? snapshot.stationCount !== null
      ? t('statsHub.quick.summaryWithCount', {
          date: observationDate,
          count: formatInteger(snapshot.stationCount, locale),
        })
      : t('statsHub.quick.summaryWithoutCount', { date: observationDate })
    : t('statsHub.quick.summaryEmpty');
  const chipState = !observationDate
    ? 'warning'
    : snapshot.dataState === 'error' || snapshot.dataState === 'no_coverage'
      ? 'error'
      : snapshot.isFresh === false || snapshot.dataState !== 'ok'
        ? 'warning'
        : 'success';

  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs),
      {
        '@type': 'CollectionPage',
        name: t('statsHub.ld.name'),
        description: t('statsHub.ld.description'),
        url: toAbsoluteRouteUrl(canonicalPath),
      },
    ],
  };

  const needsCards: HubCard[] = [
    {
      key: 'map',
      href: appRoutes.advancedMap(),
      title: t('statsHub.needs.map.title'),
      description: t('statsHub.needs.map.description'),
      ctaEvent: {
        source: 'stats_hub_needs_bike',
        ctaId: 'open_map',
        destination: 'stats_map',
        sourceRole: 'hub',
        destinationRole: 'hub',
        transitionKind: 'within_public',
      },
    },
    {
      key: 'stations',
      href: appRoutes.statsEstaciones(),
      title: t('statsHub.needs.stations.title'),
      description: t('statsHub.needs.stations.description'),
      ctaEvent: {
        source: 'stats_hub_needs_bike',
        ctaId: 'browse_stations',
        destination: 'stats_estaciones',
        sourceRole: 'hub',
        destinationRole: 'hub',
        transitionKind: 'within_public',
      },
    },
  ];

  const analyzeCards: HubCard[] = [
    {
      key: 'ranking',
      href: appRoutes.statsEstaciones(),
      title: t('statsHub.analyze.ranking.title'),
      description: t('statsHub.analyze.ranking.description'),
      ctaEvent: {
        source: 'stats_hub_analyze',
        ctaId: 'station_ranking',
        destination: 'stats_estaciones',
        sourceRole: 'hub',
        destinationRole: 'hub',
        transitionKind: 'within_public',
      },
    },
    ...(showDistricts
      ? [
          {
            key: 'districts',
            href: appRoutes.statsBarrios(),
            title: t('statsHub.analyze.districts.title'),
            description: t('statsHub.analyze.districts.description'),
            ctaEvent: {
              source: 'stats_hub_analyze' as const,
              ctaId: 'districts',
              destination: 'stats_barrios',
              sourceRole: 'hub' as const,
              destinationRole: 'hub' as const,
              transitionKind: 'within_public' as const,
            },
          },
        ]
      : []),
    {
      key: 'hours',
      href: appRoutes.statsHorarios(),
      title: t('statsHub.analyze.hours.title'),
      description: t('statsHub.analyze.hours.description'),
      ctaEvent: {
        source: 'stats_hub_analyze',
        ctaId: 'horarios',
        destination: 'stats_horarios',
        sourceRole: 'hub',
        destinationRole: 'hub',
        transitionKind: 'within_public',
      },
    },
    {
      key: 'redistribution',
      href: appRoutes.statsRedistribucion(),
      title: t('statsHub.analyze.redistribution.title'),
      description: t('statsHub.analyze.redistribution.description'),
      ctaEvent: {
        source: 'stats_hub_analyze',
        ctaId: 'redistribucion',
        destination: 'stats_redistribucion',
        sourceRole: 'hub',
        destinationRole: 'hub',
        transitionKind: 'within_public',
      },
    },
  ];

  const evolutionCards: HubCard[] = [
    {
      key: 'timelapse',
      href: appRoutes.statsEvolucion(),
      title: t('statsHub.evolution.timelapse.title'),
      description: t('statsHub.evolution.timelapse.description'),
      ctaEvent: {
        source: 'stats_hub_evolution',
        ctaId: 'evolucion',
        destination: 'stats_evolucion',
        sourceRole: 'hub',
        destinationRole: 'hub',
        transitionKind: 'within_public',
      },
    },
    {
      key: 'trips',
      href: appRoutes.statsViajes(),
      title: t('statsHub.evolution.trips.title'),
      description: t('statsHub.evolution.trips.description'),
      ctaEvent: {
        source: 'stats_hub_evolution',
        ctaId: 'viajes',
        destination: 'stats_viajes',
        sourceRole: 'hub',
        destinationRole: 'hub',
        transitionKind: 'within_public',
      },
    },
  ];

  const relatedLinks = [
    {
      href: appRoutes.cuantasEstaciones(),
      label: t('statsHub.related.count.label'),
      description: t('statsHub.related.count.description'),
    },
    {
      href: appRoutes.status(),
      label: t('statsHub.related.status.label'),
      description: t('statsHub.related.status.description'),
    },
    {
      href: appRoutes.methodology(),
      label: t('statsHub.related.methodology.label'),
      description: t('statsHub.related.methodology.description'),
    },
    {
      href: appRoutes.faq(),
      label: t('statsHub.related.faq.label'),
      description: t('statsHub.related.faq.description'),
    },
  ];

  return (
    <PageShell>
      <PublicPageViewTracker
        routeKey="stats_hub"
        pageType="seo_hub"
        template="statistics_hub"
        pageSlug="estadisticas"
      />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript(localizeStructuredData(structuredData, locale)),
        }}
      />

      <InteriorHeader
        title={t('statsHub.hero.title')}
        description={t('statsHub.hero.description')}
        breadcrumbs={headerBreadcrumbs}
        meta={
          <>
            <span className="ui-chip">{t('statsHub.meta.publicData')}</span>
            <span className="ui-chip" data-state={chipState}>
              {observationDate
                ? t('statsHub.meta.lastObservation', { date: observationDate })
                : t('statsHub.meta.noObservation')}
            </span>
          </>
        }
        actions={
          <>
            <TrackedLink
              href={appRoutes.advancedMap()}
              ctaEvent={{
                source: 'stats_hub_hero',
                ctaId: 'open_map',
                destination: 'stats_map',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-primary-button"
            >
              {t('statsHub.hero.openMap')}
            </TrackedLink>
            <TrackedLink
              href={appRoutes.statsEstaciones()}
              ctaEvent={{
                source: 'stats_hub_hero',
                ctaId: 'browse_stations',
                destination: 'stats_estaciones',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="ui-inline-action"
            >
              {t('statsHub.hero.searchStation')}
            </TrackedLink>
          </>
        }
      />

      <section className="ui-section-card" aria-labelledby="stats-quick-answer">
        <div className="max-w-4xl">
          <h2
            id="stats-quick-answer"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('statsHub.quick.title')}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-[var(--foreground)]">
            {quickSummary}
          </p>
          {observationDate ? (
            <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
              {t('statsHub.quick.context')}
            </p>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-3">
          <TrackedLink
            href={appRoutes.cuantasEstaciones()}
            navigationEvent={{
              source: 'stats_hub_quick_answer',
              destination: 'stats_count',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
            className="ui-inline-action"
          >
            {t('statsHub.quick.countLink')}
          </TrackedLink>
          <TrackedLink
            href={appRoutes.status()}
            navigationEvent={{
              source: 'stats_hub_quick_answer',
              destination: 'status',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
            className="ui-inline-action"
          >
            {t('statsHub.quick.statusLink')}
          </TrackedLink>
        </div>

        {observationDate && snapshot.dataState !== 'ok' ? (
          <DataStateNotice
            state={snapshot.dataState}
            locale={locale}
            compact
            title={t('statsHub.quick.dataNoticeTitle')}
            description={t('statsHub.quick.dataNoticeDescription')}
            href={appRoutes.status()}
            actionLabel={t('statsHub.quick.statusLink')}
          />
        ) : null}
      </section>

      <HubSection
        id="stats-needs-bike"
        title={t('statsHub.needs.title')}
        intro={t('statsHub.needs.intro')}
      >
        {needsCards.map((card) => (
          <HubCardLink key={card.key} card={card} />
        ))}
      </HubSection>

      <HubSection
        id="stats-analyze"
        title={t('statsHub.analyze.title')}
        intro={t('statsHub.analyze.intro')}
      >
        {analyzeCards.map((card) => (
          <HubCardLink key={card.key} card={card} />
        ))}
      </HubSection>

      <HubSection
        id="stats-evolution"
        title={t('statsHub.evolution.title')}
        intro={t('statsHub.evolution.intro')}
      >
        {evolutionCards.map((card) => (
          <HubCardLink key={card.key} card={card} />
        ))}
      </HubSection>

      <RelatedContent title={t('statsHub.related.title')} links={relatedLinks} />
    </PageShell>
  );
}

function HubSection({
  id,
  title,
  intro,
  children,
}: {
  id: string;
  title: string;
  intro: string;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={id} className="space-y-4">
      <div className="max-w-3xl">
        <h2
          id={id}
          className="text-xl font-black text-[var(--foreground)] md:text-2xl"
        >
          {title}
        </h2>
        <p className="mt-1 text-sm leading-relaxed text-[var(--muted)]">{intro}</p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">{children}</div>
    </section>
  );
}

function HubCardLink({ card }: { card: HubCard }) {
  return (
    <TrackedLink
      href={card.href}
      ctaEvent={card.ctaEvent}
      className="ui-surface-block ui-surface-block-interactive flex h-full flex-col gap-2"
    >
      <h3 className="text-base font-black text-[var(--foreground)]">{card.title}</h3>
      <p className="text-sm leading-relaxed text-[var(--muted)]">{card.description}</p>
    </TrackedLink>
  );
}
