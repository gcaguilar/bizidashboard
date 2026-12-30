import { createFileRoute } from '@tanstack/react-router';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { PageShell } from '@/components/layout/page-shell';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import {
  formatCityEventDateRange,
  getCityEventPath,
  getCityEventYearNotes,
  getCityEventYearPath,
  groupCityEventsByCategory,
  type CityEvent,
} from '@/lib/city-events';
import type { Locale } from '@/lib/i18n/locales';
import { DEFAULT_LOCALE } from '@/lib/i18n/locales';
import {
  createEventTranslator,
  getEventStatusLabel,
  type EventTranslator,
} from '@/lib/i18n/events';
import { localizeCityEvents } from '@/lib/i18n/events-editorial';
import { localizedUrl } from '@/lib/i18n/seo';
import { useLocale } from '@/lib/i18n/use-locale';
import { isCityEventsHubIndexable } from '@/lib/growth-indexability';
import { appRoutes } from '@/lib/routes';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import { buildSeoHead } from '@/lib/seo-head';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSystemName,
} from '@/lib/site';
import { buildItemListStructuredData, toJsonLdScript } from '@/lib/structured-data';
import { getCityEventsIndexData, type CityEventsIndexData } from '@/server-functions/events';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/eventos/')({
  loader: ({ context }: { context?: { locale?: Locale } }) =>
    getCityEventsIndexData({ data: { locale: context?.locale ?? DEFAULT_LOCALE } }),
  head: ({ loaderData, match }) => {
    const locale = resolveRouteLocale(match);
    const t = createEventTranslator(locale);
    const city = getCityName();
    const system = getSystemName();
    const brand = getBrandName();
    const events = loaderData?.years.flatMap((year) => year.events) ?? [];
    const indexable = isCityEventsHubIndexable(events, {
      hasCalendar: loaderData?.hasCalendar,
    });
    return buildSeoHead({
      title: t('event.index.seo.title', { city, brand }),
      description: t('event.index.seo.description', { city, system }),
      path: appRoutes.events(),
      locale,
      robots: indexable ? undefined : 'noindex, follow',
      socialImagePath: getDefaultSocialImagePath(),
    });
  },
  errorComponent: EventsIndexErrorPage,
  component: EventsIndexPage,
});

function EventsIndexErrorPage({ error }: { error: unknown }) {
  const locale = useLocale();
  const t = createEventTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.events.index" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('event.index.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('event.index.error.title')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {t('event.index.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={appRoutes.events()}
            ctaEvent={{
              source: 'events_error',
              ctaId: 'back_to_events',
              destination: 'events',
              sourceRole: 'utility',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.index.error.back')}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.reports()}
            ctaEvent={{
              source: 'events_error',
              ctaId: 'open_reports',
              destination: 'monthly_report',
              sourceRole: 'utility',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.index.error.reports')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function EventIndexCard({
  event,
  locale,
  t,
}: {
  event: CityEvent;
  locale: Locale;
  t: EventTranslator;
}) {
  return (
    <li>
      <TrackedLink
        className="ui-surface-block ui-surface-block-interactive block"
        href={getCityEventPath(event.year, event.slug)}
        ctaEvent={{
          source: 'events_index',
          ctaId: 'open_event',
          destination: 'event_detail',
          sourceRole: 'hub',
          destinationRole: 'detail',
          transitionKind: 'within_public',
        }}
      >
        <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
          <span>{formatCityEventDateRange(event, locale)}</span>
          {event.isPublicHoliday ? (
            <span className="ui-chip">{t('event.index.card.holiday')}</span>
          ) : null}
          {event.verification === 'pending' ? (
            <span className="ui-chip" data-state="warning">
              {t('event.index.card.pending')}
            </span>
          ) : null}
          {event.status === 'cancelled' ? (
            <span className="ui-chip" data-state="error">
              {getEventStatusLabel(event.status, locale)}
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">{event.title}</p>
        <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{event.summary}</p>
      </TrackedLink>
    </li>
  );
}

function YearCalendarSection({
  year,
  locale,
  t,
}: {
  year: CityEventsIndexData['years'][number];
  locale: Locale;
  t: EventTranslator;
}) {
  const city = getCityName();
  const groups = groupCityEventsByCategory(year.events, locale);
  return (
    <section className="ui-section-card" aria-labelledby={`events-year-${year.year}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            {t('event.index.year.eyebrow', { year: year.year })}
          </p>
          <h2
            id={`events-year-${year.year}`}
            className="mt-1 text-2xl font-black leading-tight text-[var(--foreground)]"
          >
            {t('event.index.year.title', { year: year.year, city })}
          </h2>
          {year.note ? (
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--muted)]">{year.note}</p>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-2">
          <span className="ui-chip">
            {t('event.index.year.entries', { count: year.events.length })}
          </span>
          <span className="ui-chip">
            {t('event.index.year.holidays', { count: year.publicHolidayCount })}
          </span>
          {year.pendingVerificationCount > 0 ? (
            <span className="ui-chip" data-state="warning">
              {t('event.index.year.pending', { count: year.pendingVerificationCount })}
            </span>
          ) : null}
        </div>
      </div>

      <div>
        <TrackedLink
          className="ui-primary-button"
          href={getCityEventYearPath(year.year)}
          ctaEvent={{
            source: 'events_index',
            ctaId: 'open_year',
            destination: 'events_year',
            sourceRole: 'hub',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
        >
          {t('event.index.year.open', { year: year.year })}
        </TrackedLink>
      </div>

      <div className="space-y-5">
        {groups.map((group) => (
          <div key={group.category}>
            <h3 className="text-sm font-black uppercase tracking-[0.08em] text-[var(--foreground)]">
              {group.label}{' '}
              <span className="font-semibold text-[var(--muted)]">({group.events.length})</span>
            </h3>
            <ul className="mt-2 grid gap-2 md:grid-cols-2">
              {group.events.map((event) => (
                <EventIndexCard key={event.id} event={event} locale={locale} t={t} />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}

export function EventsIndexView({ data }: { data: CityEventsIndexData }) {
  const locale = useLocale();
  const t = createEventTranslator(locale);
  const city = getCityName();
  const system = getSystemName();
  const years = data.years.map((year) => ({
    ...year,
    note: getCityEventYearNotes(year.year, locale) ?? year.note,
    events: localizeCityEvents(year.events, locale),
  }));
  const breadcrumbs = createRootBreadcrumbs({
    label: t('event.breadcrumb.events'),
    href: appRoutes.events(),
  }).map((item, index) =>
    index === 0 ? { ...item, label: t('event.breadcrumb.home') } : item,
  );
  const totalEvents = years.reduce((sum, year) => sum + year.events.length, 0);
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'CollectionPage',
        name: t('event.index.ld.name', { city }),
        description: t('event.index.ld.description', { city }),
        url: localizedUrl(appRoutes.events(), locale),
        inLanguage: locale,
      },
      buildItemListStructuredData(
        t('event.index.ld.itemListName', { city }),
        years.map((year) => ({
          name: t('event.index.ld.yearItemName', { year: year.year, city }),
          url: localizedUrl(getCityEventYearPath(year.year), locale),
        })),
      ),
    ],
  };

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="events_index"
        template="events_index"
        pageSlug="eventos"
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
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('event.index.hero.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {t('event.index.hero.title', { city })}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)] md:text-base">
          {t('event.index.hero.intro', { system })}
        </p>
        <div className="flex flex-wrap gap-2">
          <span className="ui-chip">
            {t('event.index.chip.years', { count: years.length })}
          </span>
          <span className="ui-chip">
            {t('event.index.chip.entries', { count: totalEvents })}
          </span>
          <span className="ui-chip">{t('event.index.chip.separated')}</span>
        </div>
        <div className="flex flex-wrap gap-3">
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.prensa()}
            ctaEvent={{
              source: 'events_index',
              ctaId: 'open_press',
              destination: 'press',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.index.action.press')}
          </TrackedLink>
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.methodology()}
            ctaEvent={{
              source: 'events_index',
              ctaId: 'open_methodology',
              destination: 'methodology',
              sourceRole: 'hub',
              destinationRole: 'utility',
              transitionKind: 'within_public',
            }}
          >
            {t('event.index.action.methodology')}
          </TrackedLink>
        </div>
      </header>

      {!data.hasCalendar || years.length === 0 ? (
        <section className="ui-section-card" role="status">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('event.index.empty.title')}
          </h2>
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('event.index.empty.body')}
          </p>
          <div>
            <TrackedLink
              className="ui-inline-action"
              href={appRoutes.prensa()}
              ctaEvent={{
                source: 'events_index_empty',
                ctaId: 'open_press',
                destination: 'press',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              {t('event.index.empty.link')}
            </TrackedLink>
          </div>
        </section>
      ) : (
        years.map((year) => (
          <YearCalendarSection key={year.year} year={year} locale={locale} t={t} />
        ))
      )}

      <section className="ui-section-card" aria-labelledby="events-methodology-heading">
        <h2
          id="events-methodology-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('event.index.methodology.title')}
        </h2>
        <div className="space-y-3 text-sm leading-6 text-[var(--muted)]">
          <p>
            <strong className="text-[var(--foreground)]">
              {t('event.index.methodology.holiday.lead')}
            </strong>{' '}
            {t('event.index.methodology.holiday.body')}
          </p>
          <p>
            <strong className="text-[var(--foreground)]">
              {t('event.index.methodology.sources.lead')}
            </strong>{' '}
            {t('event.index.methodology.sources.body')}
          </p>
          <p>
            <strong className="text-[var(--foreground)]">
              {t('event.index.methodology.limits.lead')}
            </strong>{' '}
            {t('event.index.methodology.limits.body')}
          </p>
          <p>
            <strong className="text-[var(--foreground)]">
              {t('event.index.methodology.archive.lead')}
            </strong>{' '}
            {t('event.index.methodology.archive.body')}
          </p>
        </div>
      </section>
    </PageShell>
  );
}

function EventsIndexPage() {
  return <EventsIndexView data={Route.useLoaderData()} />;
}
