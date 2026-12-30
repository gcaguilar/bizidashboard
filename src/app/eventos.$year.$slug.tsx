import { createFileRoute, notFound, redirect } from '@tanstack/react-router';
import { ActivityIndexHint } from '@/app/_components/ActivityIndexHint';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { ShareButton } from '@/app/_components/ShareButton';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { EventSource } from '@/components/EventSource';
import { PageShell } from '@/components/layout/page-shell';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import {
  formatCityEventDate,
  formatCityEventDateRange,
  getCityEventPath,
  getCityEventYearPath,
  isValidCityEventSlug,
  parseCityEventYear,
  type CityEvent,
} from '@/lib/city-events';
import type {
  CityEventAnalysis,
  CityEventHourlyAnalysis,
} from '@/lib/city-event-analysis';
import {
  formatDecimal,
  formatHourRange,
  formatRatioDelta,
} from '@/lib/format';
import {
  createEventTranslator,
  getEventCategoryLabel,
  getEventHolidayScopeLabel,
  getEventStatusLabel,
  type EventTranslator,
} from '@/lib/i18n/events';
import {
  localizeCityEvent,
  localizeCityEvents,
  localizeEventArchivePeriods,
} from '@/lib/i18n/events-editorial';
import { DEFAULT_LOCALE, localizePathname, type Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { useLocale } from '@/lib/i18n/use-locale';
import { isCityEventPubliclyIndexable } from '@/lib/growth-indexability';
import { growthOgPath } from '@/lib/growth-og';
import { formatMonthLabel } from '@/lib/months';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { appRoutes } from '@/lib/routes';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { buildSeoHead } from '@/lib/seo-head';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSystemName,
} from '@/lib/site';
import { toJsonLdScript } from '@/lib/structured-data';
import {
  getCityEventDetailData,
  type CityEventDetailData,
} from '@/server-functions/events';
import { resolveEventCoverageDataState } from '@/app/eventos/_components/event-data-state';

function normalizeEventRouteParams(params: {
  year?: string;
  slug?: string;
}): { year: number; slug: string; yearKey: string } | null {
  const yearMatch = /^0*(\d{4})$/.exec((params.year ?? '').trim());
  if (!yearMatch) return null;
  const year = parseCityEventYear(yearMatch[1]);
  const slug = (params.slug ?? '').trim().toLowerCase();
  if (year === null || !isValidCityEventSlug(slug)) return null;
  return { year, slug, yearKey: String(year) };
}

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/eventos/$year/$slug')({
  loader: async ({
    params,
    context,
  }: {
    params: { year?: string; slug?: string };
    context?: { locale?: Locale };
  }) => {
    const locale = context?.locale ?? DEFAULT_LOCALE;
    const normalized = normalizeEventRouteParams(params);
    if (!normalized) {
      throw notFound();
    }
    const data = await getCityEventDetailData({
      data: { year: normalized.year, slug: normalized.slug, locale },
    });
    if (!data?.event) {
      throw notFound();
    }
    if (params.year !== String(data.event.year) || params.slug !== data.event.slug) {
      throw redirect({
        href: localizePathname(
          getCityEventPath(data.event.year, data.event.slug),
          locale,
        ),
        statusCode: 308,
        replace: true,
      });
    }
    return data;
  },
  head: ({ params, loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createEventTranslator(locale);
    const normalized = normalizeEventRouteParams(params);
    const fallbackPath = appRoutes.event(
      normalized?.yearKey ?? params.year ?? '',
      normalized?.slug ?? params.slug ?? '',
    );
    const brand = getBrandName();
    const city = getCityName();
    const system = getSystemName();
    const rawEvent = loaderData?.event;
    const event = rawEvent ? localizeCityEvent(rawEvent, locale) : null;

    if (!event) {
      return buildSeoHead({
        title: t('event.detail.seo.notFoundTitle', { brand }),
        description: t('event.detail.seo.notFoundDescription', { city }),
        path: fallbackPath,
        locale,
        robots: 'noindex, follow',
        socialImagePath: getDefaultSocialImagePath(),
      });
    }

    const indexable = isCityEventPubliclyIndexable(event);
    const title = t('event.detail.seo.title', {
      title: event.title,
      city,
      range: formatCityEventDateRange(event, locale),
      brand,
    });
    const description = t('event.detail.seo.description', {
      summary: event.summary,
      system,
      city,
    });
    const canonicalPath = getCityEventPath(event.year, event.slug);

    return buildSeoHead({
      title,
      description,
      path: canonicalPath,
      locale,
      robots: indexable ? undefined : 'noindex, follow',
      socialImagePath: growthOgPath('event', `${event.year}/${event.slug}`, locale),
    });
  },
  notFoundComponent: CityEventNotFoundPage,
  errorComponent: CityEventErrorPage,
  component: CityEventDetailPage,
});

function CityEventNotFoundPage() {
  const locale = useLocale();
  const t = createEventTranslator(locale);
  return (
    <PageShell>
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('event.detail.notFound.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('event.detail.notFound.title')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {t('event.detail.notFound.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={appRoutes.events()}
            ctaEvent={{
              source: 'event_not_found',
              ctaId: 'back_to_events',
              destination: 'events',
              sourceRole: 'utility',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.detail.notFound.back')}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.prensa()}
            ctaEvent={{
              source: 'event_not_found',
              ctaId: 'open_press',
              destination: 'press',
              sourceRole: 'utility',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.detail.notFound.press')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function CityEventErrorPage({ error }: { error: unknown }) {
  const locale = useLocale();
  const t = createEventTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.events.detail" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('event.detail.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('event.detail.error.title')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {t('event.detail.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={appRoutes.events()}
            ctaEvent={{
              source: 'event_error',
              ctaId: 'back_to_events',
              destination: 'events',
              sourceRole: 'utility',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.detail.error.back')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function formatSignedDecimal(
  value: number | null | undefined,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  const magnitude = formatDecimal(Math.abs(value), locale);
  if (value > 0) return `+${magnitude}`;
  if (value < 0) return `-${magnitude}`;
  return magnitude;
}

function getStatusCopy(
  analysis: CityEventAnalysis,
  t: EventTranslator,
): { title: string; body: string } {
  if (analysis.kind === 'future') {
    return {
      title: t('event.detail.status.future.title'),
      body: t('event.detail.status.future.body'),
    };
  }
  if (analysis.kind === 'cancelled') {
    return {
      title: t('event.detail.status.cancelled.title'),
      body: t('event.detail.status.cancelled.body'),
    };
  }
  if (analysis.kind === 'ongoing') {
    return {
      title: t('event.detail.status.ongoing.title'),
      body: t('event.detail.status.ongoing.body'),
    };
  }
  return {
    title: t('event.detail.status.insufficient.title'),
    body: t('event.detail.status.insufficient.body'),
  };
}

function ComparisonBars({
  comparison,
  locale,
  t,
}: {
  comparison: NonNullable<CityEventAnalysis['comparison']>;
  locale: Locale;
  t: EventTranslator;
}) {
  const maxValue = Math.max(
    comparison.eventDailyAverage,
    comparison.baselineDailyAverage,
    1,
  );
  const eventWidth = Math.max(
    0,
    Math.min(100, (comparison.eventDailyAverage / maxValue) * 100),
  );
  const baselineWidth = Math.max(
    0,
    Math.min(100, (comparison.baselineDailyAverage / maxValue) * 100),
  );

  return (
    <div
      className="space-y-3"
      role="img"
      aria-label={t('event.detail.chart.aria', {
        event: formatDecimal(comparison.eventDailyAverage, locale),
        baseline: formatDecimal(comparison.baselineDailyAverage, locale),
      })}
    >
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--muted)]">
          <span>{t('event.detail.chart.eventAverage')}</span>
          <span>{formatDecimal(comparison.eventDailyAverage, locale)}</span>
        </div>
        <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
          <div
            className="h-full rounded-full bg-[var(--primary)]"
            style={{ width: `${eventWidth}%` }}
          />
        </div>
      </div>
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-[var(--muted)]">
          <span>{t('event.detail.chart.baselineAverage')}</span>
          <span>{formatDecimal(comparison.baselineDailyAverage, locale)}</span>
        </div>
        <div className="mt-1 h-3 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
          <div
            className="h-full rounded-full bg-[var(--muted)]"
            style={{ width: `${baselineWidth}%` }}
          />
        </div>
      </div>
    </div>
  );
}

function HourlyDistribution({
  hourly,
  locale,
  t,
}: {
  hourly: CityEventHourlyAnalysis;
  locale: Locale;
  t: EventTranslator;
}) {
  const maxValue = Math.max(
    0,
    ...hourly.points.flatMap((point) => [
      point.eventDemandAverage ?? 0,
      point.baselineDemandAverage ?? 0,
    ]),
  );
  const scaleMax = maxValue > 0 ? maxValue : 1;

  return (
    <section className="ui-section-card" aria-labelledby="event-hourly-heading">
      <h2 id="event-hourly-heading" className="text-xl font-black text-[var(--foreground)]">
        {t('event.detail.hourly.title')}
      </h2>
      <p className="text-sm leading-6 text-[var(--muted)]">
        {t('event.detail.hourly.body', { hours: hourly.hoursCompared })}
      </p>
      <div className="overflow-x-auto">
        <div
          className="flex min-w-[680px] items-end gap-1"
          role="img"
          aria-label={t('event.detail.hourly.aria', { hours: hourly.hoursCompared })}
        >
          {hourly.points.map((point) => {
            const eventHeight =
              point.eventDemandAverage === null
                ? 0
                : Math.max(2, (point.eventDemandAverage / scaleMax) * 100);
            const baselineHeight =
              point.baselineDemandAverage === null
                ? 0
                : Math.max(2, (point.baselineDemandAverage / scaleMax) * 100);
            return (
              <div key={point.hour} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex h-28 w-full items-end justify-center gap-0.5">
                  <div
                    className="w-1/2 max-w-[8px] rounded-t bg-[var(--primary)]"
                    style={{ height: `${eventHeight}%` }}
                    title={t('event.detail.chart.eventTooltip', {
                      hour: formatHourRange(point.hour),
                      value:
                        point.eventDemandAverage === null
                          ? t('event.detail.chart.noData')
                          : formatDecimal(point.eventDemandAverage, locale),
                    })}
                  />
                  <div
                    className="w-1/2 max-w-[8px] rounded-t bg-[var(--muted)]"
                    style={{ height: `${baselineHeight}%` }}
                    title={t('event.detail.chart.baselineTooltip', {
                      hour: formatHourRange(point.hour),
                      value:
                        point.baselineDemandAverage === null
                          ? t('event.detail.chart.noData')
                          : formatDecimal(point.baselineDemandAverage, locale),
                    })}
                  />
                </div>
                <span className="text-[10px] text-[var(--muted)]">
                  {point.hour % 3 === 0 ? String(point.hour).padStart(2, '0') : ''}
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-2 text-xs text-[var(--muted)]">
        <span className="ui-legend-item">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--primary)]" />
          {t('event.detail.hourly.legend.event')}
        </span>
        <span className="ui-legend-item">
          <span className="inline-block h-2 w-2 rounded-full bg-[var(--muted)]" />
          {t('event.detail.hourly.legend.baseline')}
        </span>
      </div>
      {hourly.missingHours.length > 0 ? (
        <p className="text-xs leading-5 text-[var(--muted)]">
          {t('event.detail.hourly.missing', {
            hours: hourly.missingHours
              .map((hour) => `${String(hour).padStart(2, '0')}:00`)
              .join(', '),
          })}
        </p>
      ) : null}
    </section>
  );
}

function SourceLink({ source, sourceKey }: { source: CityEvent['source']; sourceKey: string }) {
  return (
    <TrackedLink
      className="ui-source-url text-sm font-semibold text-[var(--primary)] underline"
      href={source.url}
      target="_blank"
      rel="noopener noreferrer"
      ctaEvent={{
        source: 'event_detail',
        ctaId: 'open_source',
        destination: 'source',
        module: sourceKey,
        isExternal: true,
        sourceRole: 'detail',
        destinationRole: 'utility',
        transitionKind: 'external',
      }}
    >
      {source.label}
    </TrackedLink>
  );
}

export function CityEventDetailView({ data }: { data: CityEventDetailData }) {
  const locale = useLocale();
  const t = createEventTranslator(locale);
  const event = localizeCityEvent(data.event, locale);
  const { analysis, reportMonths, generatedAt } = data;
  const related = localizeCityEvents(data.related, locale);
  const archiveEditions = localizeEventArchivePeriods(data.archiveEditions, locale);
  const city = getCityName();
  const system = getSystemName();
  const eventPath = getCityEventPath(event.year, event.slug);
  const eventUrl = localizedUrl(eventPath, locale);
  const yearPath = getCityEventYearPath(event.year);
  const breadcrumbs = createRootBreadcrumbs({
    label: t('event.breadcrumb.events'),
    href: appRoutes.events(),
  }).map((item, index) =>
    index === 0 ? { ...item, label: t('event.breadcrumb.home') } : item,
  );
  breadcrumbs.push(
    { label: String(event.year), href: yearPath },
    { label: event.title, href: eventPath },
  );
  const isVerified = event.verification === 'verified';
  const currentMonthKey = generatedAt.slice(0, 7);
  const availableReportMonths =
    analysis.kind === 'future'
      ? []
      : reportMonths.filter((month) => month <= currentMonthKey);
  const comparison = analysis.comparison;
  const posterior = analysis.posteriorComparison;
  const availability = analysis.availability;
  const hourly = analysis.hourly;
  const stations = analysis.stations;
  const districts = analysis.districts;
  const activityUnits = getActivityIndexUnits(locale);

  const structuredGraph: Array<Record<string, unknown>> = [
    buildBreadcrumbStructuredData(breadcrumbs, locale),
  ];
  if (isVerified && event.status !== 'cancelled') {
    const location = event.location;
    const hasCoordinates =
      typeof location?.latitude === 'number' &&
      Number.isFinite(location.latitude) &&
      typeof location?.longitude === 'number' &&
      Number.isFinite(location.longitude);
    if (location && hasCoordinates) {
      structuredGraph.push({
        '@type': 'Place',
        '@id': `${eventUrl}#place`,
        name: location.name,
        geo: {
          '@type': 'GeoCoordinates',
          latitude: location.latitude,
          longitude: location.longitude,
        },
        address: {
          '@type': 'PostalAddress',
          addressLocality: city,
          addressRegion: locale === 'en' ? 'Aragon' : 'Aragón',
          addressCountry: 'ES',
        },
      });
    }
    structuredGraph.push({
      '@type': 'Event',
      name: event.title,
      description: event.description,
      startDate: event.from,
      endDate: event.to,
      url: eventUrl,
      eventStatus: 'https://schema.org/EventScheduled',
      eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
      ...(location
        ? {
            location: hasCoordinates
              ? { '@id': `${eventUrl}#place` }
              : { '@type': 'Place', name: location.name },
          }
        : {}),
    });
  }
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': structuredGraph,
  };
  const statusCopy = getStatusCopy(analysis, t);
  const eventCoverageDataState = resolveEventCoverageDataState(analysis);
  const showAnalysis =
    analysis.kind === 'historical' && comparison !== null && analysis.isRetrospective;

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="event_detail"
        template="event_detail"
        pageSlug={event.slug}
      />
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(structuredData) }}
      />
      <div className="mx-auto w-full max-w-[1280px]">
        <SiteBreadcrumbs items={breadcrumbs} />
      </div>

      <header className="ui-page-hero">
        <div className="flex flex-wrap items-center gap-2">
          <span className="ui-chip">{getEventCategoryLabel(event.category, locale)}</span>
          {event.isPublicHoliday ? (
            <span className="ui-chip">{t('event.detail.card.holiday')}</span>
          ) : (
            <span className="ui-chip">{t('event.detail.card.event')}</span>
          )}
          {event.holidayScope ? (
            <span className="ui-chip">
              {getEventHolidayScopeLabel(event.holidayScope, locale)}
            </span>
          ) : null}
          <span
            className="ui-chip"
            data-state={event.status === 'cancelled' ? 'error' : undefined}
          >
            {getEventStatusLabel(event.status, locale)}
          </span>
          <span
            className="ui-chip"
            data-state={isVerified ? 'success' : 'warning'}
          >
            {isVerified
              ? t('event.detail.card.verified')
              : t('event.detail.card.pending')}
          </span>
        </div>
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('event.detail.eyebrow', { year: event.year })}
        </p>
        <h1 className="text-2xl font-black leading-tight text-[var(--foreground)] sm:text-3xl md:text-4xl">
          {event.title}
        </h1>
        <p className="text-sm font-semibold text-[var(--foreground)]">
          {formatCityEventDateRange(event, locale)}
          {event.location?.name ? ` · ${event.location.name}` : ''}
        </p>
        <p className="text-sm leading-6 text-[var(--muted)] md:text-base">{event.summary}</p>
        <p className="text-sm leading-6 text-[var(--muted)]">{event.description}</p>
        <div className="flex flex-wrap gap-3">
          <ShareButton
            title={event.title}
            url={eventUrl}
            text={`${event.title} · ${formatCityEventDateRange(event, locale)} · ${system} ${city}`}
            source="event_detail"
            locale={locale}
          />
          <TrackedLink
            className="ui-inline-action"
            href={yearPath}
            ctaEvent={{
              source: 'event_detail',
              ctaId: 'back_to_year',
              destination: 'events_year',
              sourceRole: 'detail',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.detail.action.backToYear', { year: event.year })}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.events()}
            ctaEvent={{
              source: 'event_detail',
              ctaId: 'back_to_events',
              destination: 'events',
              sourceRole: 'detail',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.detail.action.allYears')}
          </TrackedLink>
        </div>
      </header>

      {!isVerified ? (
        <section className="ui-surface-block" role="status">
          <p className="text-sm font-semibold text-[var(--foreground)]">
            {t('event.detail.pending.title')}
          </p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            {t('event.detail.pending.body', {
              note:
                event.source.note ?? t('event.detail.pending.fallbackNote'),
            })}
          </p>
        </section>
      ) : null}

      <section className="ui-section-card" aria-labelledby="event-source-heading">
        <h2
          id="event-source-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('event.detail.source.title')}
        </h2>
        <div className="grid gap-3 md:grid-cols-2">
          <div className="ui-surface-block">
            <p className="stat-label">{t('event.detail.source.calendar')}</p>
            <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">
              {formatCityEventDateRange(event, locale)}
            </p>
            <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
              {event.isPublicHoliday
                ? t('event.detail.source.holidayDescription', {
                    scope: event.holidayScope
                      ? getEventHolidayScopeLabel(event.holidayScope, locale, {
                          lower: true,
                        })
                      : t('event.detail.source.officialScope'),
                  })
                : t('event.detail.source.eventDescription')}
            </p>
            {event.location?.name ? (
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                {t('event.detail.source.location', { location: event.location.name })}
              </p>
            ) : null}
            {event.affectedDistricts && event.affectedDistricts.length > 0 ? (
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                {t('event.detail.source.districts', {
                  districts: event.affectedDistricts.join(', '),
                })}
              </p>
            ) : null}
          </div>
          <div className="ui-surface-block">
            <p className="stat-label">{t('event.detail.source.main')}</p>
            <div className="mt-1">
              <SourceLink source={event.source} sourceKey="main" />
            </div>
            <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
              {event.sourceVerifiedAt
                ? t('event.detail.source.lastVerified', {
                    date: formatCityEventDate(event.sourceVerifiedAt, locale),
                  })
                : t('event.detail.source.unverified')}
            </p>
            {event.source.note ? (
              <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{event.source.note}</p>
            ) : null}
          </div>
        </div>
        {event.additionalSources && event.additionalSources.length > 0 ? (
          <div className="ui-surface-block">
            <p className="stat-label">{t('event.detail.source.additional')}</p>
            <ul className="mt-2 space-y-2 text-xs leading-5 text-[var(--muted)]">
              {event.additionalSources.map((source, index) => (
                <li key={`${source.url}|${source.label}|${index}`}>
                  <SourceLink source={source} sourceKey={`additional-${index}`} />
                  {source.verifiedAt ? (
                    <span>
                      {' '}
                      ·{' '}
                      {t('event.detail.source.verifiedOn', {
                        date: formatCityEventDate(source.verifiedAt, locale),
                      })}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      <section className="space-y-4" aria-labelledby="event-analysis-heading">
        <h2
          id="event-analysis-heading"
          className="text-2xl font-black text-[var(--foreground)]"
        >
          {t('event.detail.analysis.heading', { system })}
        </h2>
        {!showAnalysis || !comparison ? (
          <div className="ui-section-card" role="status">
            <h3 className="text-xl font-black text-[var(--foreground)]">{statusCopy.title}</h3>
            <p className="text-sm leading-6 text-[var(--muted)]">{statusCopy.body}</p>
            {analysis.eventDays.length > 0 ? (
              <p className="text-xs leading-5 text-[var(--muted)]">
                {t('event.detail.analysis.days', {
                  days: analysis.eventDays.join(', '),
                  covered: analysis.coverage.coveredEventDays.length,
                  total: analysis.eventDays.length,
                })}
              </p>
            ) : null}
            {analysis.kind === 'historical' && eventCoverageDataState !== 'ok' ? (
              <DataStateNotice
                className="mt-3"
                compact
                locale={locale}
                state={eventCoverageDataState}
              />
            ) : null}
            {analysis.kind === 'ongoing' ? (
              <DataStateNotice
                className="mt-3"
                compact
                locale={locale}
                state={eventCoverageDataState}
              />
            ) : null}
          </div>
        ) : (
          <>
            <div className="flex flex-wrap gap-2">
              <span className="ui-chip">
                {t('event.detail.analysis.coverageChip', {
                  covered: analysis.coverage.coveredEventDays.length,
                  total: analysis.eventDays.length,
                })}
              </span>
              <span className="ui-chip">
                {t('event.detail.analysis.baselineChip', {
                  count: comparison.baselineDaysUsed,
                })}
              </span>
              {comparison.incompleteBaselineDates.length > 0 ? (
                <span className="ui-chip" data-state="warning">
                  {t('event.detail.analysis.incompleteChip', {
                    count: comparison.incompleteBaselineDates.length,
                  })}
                </span>
              ) : null}
              {comparison.excludedBaselineDates.length > 0 ? (
                <span className="ui-chip" data-state="warning">
                  {t('event.detail.analysis.excludedChip', {
                    count: comparison.excludedBaselineDates.length,
                  })}
                </span>
              ) : null}
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <article className="ui-section-card">
                <p className="stat-label">
                  {t('event.detail.analysis.stat.eventActivity')} <ActivityIndexHint />
                </p>
                <p className="stat-value">
                  {formatDecimal(comparison.eventDailyAverage, locale)}
                </p>
                <p className="text-xs text-[var(--muted)]">{activityUnits.perDay}</p>
              </article>
              <article className="ui-section-card">
                <p className="stat-label">
                  {t('event.detail.analysis.stat.baselineAverage')}
                </p>
                <p className="stat-value">
                  {formatDecimal(comparison.baselineDailyAverage, locale)}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {t('event.detail.analysis.stat.sameWeekDays', {
                    count: comparison.baselineDaysUsed,
                  })}
                </p>
              </article>
              <article className="ui-section-card">
                <p className="stat-label">
                  {t('event.detail.analysis.stat.absoluteDelta')}
                </p>
                <p className="stat-value">
                  {formatSignedDecimal(comparison.absoluteDelta, locale)}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {t('event.detail.analysis.stat.deltaCaption')}
                </p>
              </article>
              <article className="ui-section-card">
                <p className="stat-label">
                  {t('event.detail.analysis.stat.relativeDelta')}
                </p>
                <p className="stat-value">
                  {comparison.relativeDelta !== null
                    ? formatRatioDelta(comparison.relativeDelta)
                    : t('event.detail.analysis.relative.undefined')}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {comparison.relativeDelta === null
                    ? t('event.detail.analysis.relative.zeroBase')
                    : t('event.detail.analysis.relative.onBase', {
                        value: formatDecimal(comparison.baselineActivity, locale),
                      })}
                </p>
              </article>
            </div>

            {availability ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <article className="ui-section-card">
                  <p className="stat-label">
                    {t('event.detail.analysis.availability.bikes')}
                  </p>
                  <p className="stat-value">
                    {formatDecimal(availability.bikesAvailable.eventAverage, locale)}
                  </p>
                  <p className="text-xs leading-5 text-[var(--muted)]">
                    {t('event.detail.analysis.availability.summary', {
                      baseline: formatDecimal(
                        availability.bikesAvailable.baselineAverage,
                        locale,
                      ),
                      delta: formatSignedDecimal(
                        availability.bikesAvailable.absoluteDelta,
                        locale,
                      ),
                      relative:
                        availability.bikesAvailable.relativeDelta !== null
                          ? formatRatioDelta(availability.bikesAvailable.relativeDelta)
                          : t('event.detail.analysis.availability.noPercentage'),
                    })}
                  </p>
                </article>
                <article className="ui-section-card">
                  <p className="stat-label">
                    {t('event.detail.analysis.availability.anchors')}
                  </p>
                  <p className="stat-value">
                    {formatDecimal(availability.anchorsAvailable.eventAverage, locale)}
                  </p>
                  <p className="text-xs leading-5 text-[var(--muted)]">
                    {t('event.detail.analysis.availability.summary', {
                      baseline: formatDecimal(
                        availability.anchorsAvailable.baselineAverage,
                        locale,
                      ),
                      delta: formatSignedDecimal(
                        availability.anchorsAvailable.absoluteDelta,
                        locale,
                      ),
                      relative:
                        availability.anchorsAvailable.relativeDelta !== null
                          ? formatRatioDelta(availability.anchorsAvailable.relativeDelta)
                          : t('event.detail.analysis.availability.noPercentage'),
                    })}
                  </p>
                </article>
              </div>
            ) : null}

            <section className="ui-section-card" aria-labelledby="event-comparison-heading">
              <h3
                id="event-comparison-heading"
                className="text-xl font-black text-[var(--foreground)]"
              >
                {t('event.detail.analysis.comparison.title')}
              </h3>
              <p className="text-sm leading-6 text-[var(--muted)]">
                {t('event.detail.analysis.comparison.body')}
              </p>
              <ComparisonBars comparison={comparison} locale={locale} t={t} />
              {posterior ? (
                <div className="ui-surface-block">
                  <p className="text-sm font-semibold text-[var(--foreground)]">
                    {t('event.detail.analysis.comparison.posterior.title')}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                    {t('event.detail.analysis.comparison.posterior.body', {
                      average: formatDecimal(posterior.baselineDailyAverage, locale),
                      days: posterior.baselineDaysUsed,
                      delta: formatSignedDecimal(posterior.absoluteDelta, locale),
                      relative:
                        posterior.relativeDelta !== null
                          ? formatRatioDelta(posterior.relativeDelta)
                          : t('event.detail.analysis.comparison.posterior.relativeUndefined'),
                    })}
                  </p>
                </div>
              ) : (
                <p className="text-xs leading-5 text-[var(--muted)]">
                  {t('event.detail.analysis.comparison.noPosterior')}
                </p>
              )}
            </section>

            {hourly ? <HourlyDistribution hourly={hourly} locale={locale} t={t} /> : null}

            {stations && stations.length > 0 ? (
              <section className="ui-section-card" aria-labelledby="event-stations-heading">
                <h3
                  id="event-stations-heading"
                  className="text-xl font-black text-[var(--foreground)]"
                >
                  {t('event.detail.analysis.stations.title')}
                </h3>
                <p className="text-sm leading-6 text-[var(--muted)]">
                  {t('event.detail.analysis.stations.body')}
                </p>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {stations.map((station) => (
                    <TrackedLink
                      key={station.id}
                      className="ui-surface-block ui-surface-block-interactive block"
                      href={appRoutes.stationDetail(station.id)}
                      entitySelectEvent={{
                        source: 'event_detail',
                        entityType: 'station',
                        module: 'event_stations',
                      }}
                    >
                      <p className="text-sm font-semibold text-[var(--foreground)]">
                        {station.name}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                        {t('event.detail.analysis.stations.item', {
                          event: formatDecimal(station.eventDailyAverage, locale),
                          baseline: formatDecimal(station.baselineDailyAverage, locale),
                        })}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                        {t('event.detail.analysis.stations.difference', {
                          delta: formatSignedDecimal(station.absoluteDelta, locale),
                        })}
                        {station.relativeDelta !== null
                          ? ` (${formatRatioDelta(station.relativeDelta)})`
                          : ''}
                      </p>
                    </TrackedLink>
                  ))}
                </div>
              </section>
            ) : null}

            {districts && districts.length > 0 ? (
              <section className="ui-section-card" aria-labelledby="event-districts-heading">
                <h3
                  id="event-districts-heading"
                  className="text-xl font-black text-[var(--foreground)]"
                >
                  {t('event.detail.analysis.districts.title')}
                </h3>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {districts.map((district) => (
                    <div key={district.id} className="ui-surface-block">
                      <p className="text-sm font-semibold text-[var(--foreground)]">
                        {district.name}
                      </p>
                      <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                        {t('event.detail.analysis.districts.item', {
                          event: formatDecimal(district.eventDailyAverage, locale),
                          baseline: formatDecimal(district.baselineDailyAverage, locale),
                          delta: formatSignedDecimal(district.absoluteDelta, locale),
                        })}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </>
        )}
      </section>

      <section className="ui-section-card" aria-labelledby="event-limitations-heading">
        <h2
          id="event-limitations-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('event.detail.limitations.title')}
        </h2>
        <ul className="list-disc space-y-2 pl-5 text-sm leading-6 text-[var(--muted)]">
          {analysis.limitations.map((limitation) => (
            <li key={limitation}>{limitation}</li>
          ))}
          <li>{t('event.detail.limitations.index', { units: activityUnits.total })}</li>
          <li>{t('event.detail.limitations.incomplete')}</li>
        </ul>
      </section>

      {archiveEditions.length > 0 ? (
        <section className="ui-section-card" aria-labelledby="event-archive-heading">
          <h2
            id="event-archive-heading"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('event.detail.archive.title')}
          </h2>
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('event.detail.archive.body')}
          </p>
          <ul className="divide-y divide-[var(--border)] text-sm">
            {archiveEditions.map((period) => (
              <li
                key={`${period.from}|${period.to}|${period.label}|${period.url ?? ''}`}
                className="py-3"
              >
                <p className="font-semibold text-[var(--foreground)]">
                  {period.label} · {formatCityEventDateRange(period, locale)}
                </p>
                <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                  <EventSource event={period} locale={locale} />
                </p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {availableReportMonths.length > 0 ? (
        <section className="ui-section-card" aria-labelledby="event-report-heading">
          <h2 id="event-report-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('event.detail.reports.title')}
          </h2>
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('event.detail.reports.body')}
          </p>
          <div className="flex flex-wrap gap-2">
            {availableReportMonths.map((month) => (
              <TrackedLink
                key={month}
                className="ui-inline-action"
                href={appRoutes.reportMonth(month)}
                ctaEvent={{
                  source: 'event_detail',
                  ctaId: 'open_report',
                  destination: 'monthly_report',
                  entityType: 'report',
                  monthPresent: true,
                  sourceRole: 'detail',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                {formatMonthLabel(month, locale)}
              </TrackedLink>
            ))}
          </div>
        </section>
      ) : null}

      {related.length > 0 ? (
        <section className="ui-section-card" aria-labelledby="event-related-heading">
          <h2
            id="event-related-heading"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('event.detail.related.title')}
          </h2>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((item) => (
              <TrackedLink
                key={item.id}
                className="ui-surface-block ui-surface-block-interactive block"
                href={getCityEventPath(item.year, item.slug)}
                ctaEvent={{
                  source: 'event_detail',
                  ctaId: 'related_event',
                  destination: 'event_detail',
                  sourceRole: 'detail',
                  destinationRole: 'detail',
                  transitionKind: 'within_public',
                }}
              >
                <p className="text-xs text-[var(--muted)]">
                  {item.year} · {formatCityEventDateRange(item, locale)}
                </p>
                <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">
                  {item.title}
                </p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {getEventCategoryLabel(item.category, locale)}
                </p>
              </TrackedLink>
            ))}
          </div>
        </section>
      ) : null}
    </PageShell>
  );
}

function CityEventDetailPage() {
  return <CityEventDetailView data={Route.useLoaderData()} />;
}
