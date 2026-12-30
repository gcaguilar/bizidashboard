import { createFileRoute, notFound, Outlet, redirect, useLocation } from '@tanstack/react-router';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { PageShell } from '@/components/layout/page-shell';
import { EventSource } from '@/components/EventSource';
import { buildBreadcrumbStructuredData, createRootBreadcrumbs } from '@/lib/breadcrumbs';
import {
  formatCityEventDateRange,
  getCityEventPath,
  getCityEventYearPath,
  parseCityEventYear,
  type CityEvent,
} from '@/lib/city-events';
import {
  createEventTranslator,
  getEventCategoryLabel,
  getEventStatusLabel,
  type EventTranslator,
} from '@/lib/i18n/events';
import {
  localizeCityEvents,
  localizeEventArchivePeriods,
} from '@/lib/i18n/events-editorial';
import { DEFAULT_LOCALE, localizePathname, type Locale } from '@/lib/i18n/locales';
import { localizedUrl } from '@/lib/i18n/seo';
import { useLocale } from '@/lib/i18n/use-locale';
import { isCityEventYearIndexable } from '@/lib/growth-indexability';
import { formatMonthLabel, isValidMonthKey } from '@/lib/months';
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
import {
  getCityEventYearData,
  type CityEventYearData,
} from '@/server-functions/events';

function parseYearParam(raw: string | undefined): { year: number; canonical: string } | null {
  const match = /^0*(\d{4})$/.exec((raw ?? '').trim());
  if (!match) return null;
  const year = parseCityEventYear(match[1]);
  if (year === null) return null;
  return { year, canonical: String(year) };
}

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/eventos/$year')({
  loader: async ({
    params,
    context,
  }: {
    params: { year: string };
    context?: { locale?: Locale };
  }) => {
    const locale = context?.locale ?? DEFAULT_LOCALE;
    const parsed = parseYearParam(params.year);
    if (!parsed) {
      throw notFound();
    }
    if (params.year !== parsed.canonical) {
      throw redirect({
        href: localizePathname(getCityEventYearPath(parsed.year), locale),
        statusCode: 308,
        replace: true,
      });
    }
    return getCityEventYearData({ data: { year: parsed.year, locale } });
  },
  head: (opts) => {
    const matches = 'matches' in opts ? opts.matches : [];
    const hasChildRoute = matches.some(
      (match) => 'routeId' in match && String(match.routeId) === '/eventos/$year/$slug',
    );
    if (hasChildRoute) {
      return {};
    }

    const locale = resolveRouteLocale('match' in opts ? opts.match : undefined);
    const t = createEventTranslator(locale);
    const loaderData = opts.loaderData;
    const year =
      loaderData?.year !== undefined && loaderData?.year !== null
        ? String(loaderData.year)
        : opts.params.year ?? '';
    const city = getCityName();
    const system = getSystemName();
    const brand = getBrandName();
    const hasCalendar = loaderData?.hasCalendar === true;
    const indexable =
      hasCalendar && isCityEventYearIndexable(year, loaderData?.events ?? []);
    const title = hasCalendar
      ? t('event.year.seo.title', { city, year, brand })
      : t('event.year.seo.titleEmpty', { year, brand });
    const description = hasCalendar
      ? t('event.year.seo.description', { year, city, system })
      : t('event.year.seo.descriptionEmpty', { year, city });

    return buildSeoHead({
      title,
      description,
      path: getCityEventYearPath(year),
      locale,
      robots: indexable ? undefined : 'noindex, follow',
      socialImagePath: getDefaultSocialImagePath(),
    });
  },
  errorComponent: CityEventYearErrorPage,
  component: CityEventYearRoute,
});

function CityEventYearRoute() {
  const pathname = useLocation().pathname;
  const { year } = Route.useParams();
  const normalized = pathname.replace(/\/+$/, '');
  if (normalized !== getCityEventYearPath(year)) {
    return <Outlet />;
  }
  return <CityEventYearPage />;
}

function CityEventYearErrorPage({ error }: { error: unknown }) {
  const locale = useLocale();
  const t = createEventTranslator(locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.events.year" />
      <section className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('event.year.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black text-[var(--foreground)]">
          {t('event.year.error.title')}
        </h1>
        <p className="mt-3 text-sm leading-6 text-[var(--muted)]">
          {t('event.year.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink
            className="ui-primary-button"
            href={appRoutes.events()}
            ctaEvent={{
              source: 'events_year_error',
              ctaId: 'back_to_events',
              destination: 'events',
              sourceRole: 'utility',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.year.error.back')}
          </TrackedLink>
        </div>
      </section>
    </PageShell>
  );
}

function CityEventCard({
  event,
  locale,
  t,
}: {
  event: CityEvent;
  locale: Locale;
  t: EventTranslator;
}) {
  return (
    <article className="ui-surface-block">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
            {formatCityEventDateRange(event, locale)}
          </p>
          <h3 className="mt-1 text-base font-black leading-snug text-[var(--foreground)]">
            {event.title}
          </h3>
        </div>
        <span className="ui-chip">{getEventCategoryLabel(event.category, locale)}</span>
      </div>
      <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{event.summary}</p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        {event.isPublicHoliday ? (
          <span className="ui-chip">{t('event.year.card.holiday')}</span>
        ) : (
          <span className="ui-chip">{t('event.year.card.event')}</span>
        )}
        <span className="ui-chip" data-state={event.status === 'cancelled' ? 'error' : undefined}>
          {getEventStatusLabel(event.status, locale)}
        </span>
        {event.verification === 'pending' ? (
          <span className="ui-chip" data-state="warning">
            {t('event.year.card.pending')}
          </span>
        ) : null}
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        <TrackedLink
          className="ui-inline-action"
          href={getCityEventPath(event.year, event.slug)}
          ctaEvent={{
            source: 'events_year',
            ctaId: 'open_event',
            destination: 'event_detail',
            sourceRole: 'hub',
            destinationRole: 'detail',
            transitionKind: 'within_public',
          }}
        >
          {t('event.year.card.open', { title: event.title })}
        </TrackedLink>
      </div>
    </article>
  );
}

function groupEventsByMonth(events: readonly CityEvent[]): Array<{ month: string; events: CityEvent[] }> {
  const groups = new Map<string, CityEvent[]>();
  for (const event of events) {
    const month = event.from.slice(0, 7);
    const list = groups.get(month) ?? [];
    list.push(event);
    groups.set(month, list);
  }
  return [...groups.entries()].map(([month, monthEvents]) => ({
    month,
    events: monthEvents,
  }));
}

export function CityEventYearView({ data }: { data: CityEventYearData }) {
  const locale = useLocale();
  const t = createEventTranslator(locale);
  const city = getCityName();
  const system = getSystemName();
  const events = localizeCityEvents(data.events, locale);
  const archivePeriods = localizeEventArchivePeriods(data.archivePeriods, locale);
  const resolvedYear = data.year !== null ? String(data.year) : data.requestedYear || '';
  const yearLabel = resolvedYear || t('event.year.fallbackLabel');
  const breadcrumbs = createRootBreadcrumbs({
    label: t('event.breadcrumb.events'),
    href: appRoutes.events(),
  }).map((item, index) =>
    index === 0 ? { ...item, label: t('event.breadcrumb.home') } : item,
  );
  breadcrumbs.push(
    { label: yearLabel, href: appRoutes.eventYear(resolvedYear || yearLabel) },
  );

  if (!data.hasCalendar || events.length === 0) {
    return (
      <PageShell>
        <PublicPageViewTracker
          pageType="events_year"
          template="events_year_empty"
          pageSlug={yearLabel}
        />
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: toJsonLdScript({
              '@context': 'https://schema.org',
              '@graph': [buildBreadcrumbStructuredData(breadcrumbs, locale)],
            }),
          }}
        />
        <div className="mx-auto w-full max-w-[1280px]">
          <SiteBreadcrumbs items={breadcrumbs} />
        </div>
        <header className="ui-page-hero">
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            {t('event.year.empty.eyebrow')}
          </p>
          <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
            {t('event.year.empty.title', { year: yearLabel })}
          </h1>
          <p className="mt-3 text-sm leading-6 text-[var(--muted)] md:text-base">
            {t('event.year.empty.body')}
          </p>
          <div className="flex flex-wrap gap-2">
            {data.availableYears.map((year) => (
              <TrackedLink
                key={year}
                className="ui-inline-action"
                href={getCityEventYearPath(year)}
                ctaEvent={{
                  source: 'events_year_empty',
                  ctaId: 'open_available_year',
                  destination: 'events_year',
                  sourceRole: 'utility',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                {t('event.year.empty.viewYear', { year })}
              </TrackedLink>
            ))}
          </div>
          <div className="flex flex-wrap gap-3">
            <TrackedLink
              className="ui-primary-button"
              href={appRoutes.events()}
              ctaEvent={{
                source: 'events_year_empty',
                ctaId: 'back_to_events',
                destination: 'events',
                sourceRole: 'utility',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              {t('event.year.empty.back')}
            </TrackedLink>
          </div>
        </header>
      </PageShell>
    );
  }

  const monthGroups = groupEventsByMonth(events);
  const structuredData = {
    '@context': 'https://schema.org',
    '@graph': [
      buildBreadcrumbStructuredData(breadcrumbs, locale),
      {
        '@type': 'CollectionPage',
        name: t('event.year.ld.name', { city, year: yearLabel }),
        description:
          data.note ??
          t('event.year.ld.descriptionFallback', { city, year: yearLabel }),
        url: localizedUrl(appRoutes.eventYear(resolvedYear || yearLabel), locale),
        inLanguage: locale,
      },
      buildItemListStructuredData(
        t('event.year.ld.itemListName', { city, year: yearLabel }),
        events.map((event) => ({
          name: `${event.title} (${formatCityEventDateRange(event, locale)})`,
          url: localizedUrl(getCityEventPath(event.year, event.slug), locale),
        })),
      ),
    ],
  };

  return (
    <PageShell>
      <PublicPageViewTracker
        pageType="events_year"
        template="events_year"
        pageSlug={yearLabel}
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
          {t('event.year.hero.eyebrow', { year: yearLabel })}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {t('event.year.hero.title', { city, year: yearLabel })}
        </h1>
        {data.note ? (
          <p className="text-sm leading-6 text-[var(--muted)] md:text-base">{data.note}</p>
        ) : null}
        <p className="text-sm leading-6 text-[var(--muted)]">
          {t('event.year.hero.intro', { system })}
        </p>
        <div className="flex flex-wrap gap-2">
          <span className="ui-chip">
            {t('event.year.chip.entries', { count: events.length })}
          </span>
          <span className="ui-chip">
            {t('event.year.chip.holidays', {
              count: events.filter((event) => event.isPublicHoliday).length,
            })}
          </span>
          {events.some((event) => event.verification === 'pending') ? (
            <span className="ui-chip" data-state="warning">
              {t('event.year.chip.pending', {
                count: events.filter((event) => event.verification === 'pending').length,
              })}
            </span>
          ) : null}
        </div>
        <div className="flex flex-wrap gap-3">
          <TrackedLink
            className="ui-inline-action"
            href={appRoutes.events()}
            ctaEvent={{
              source: 'events_year',
              ctaId: 'back_to_events',
              destination: 'events',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('event.year.action.allYears')}
          </TrackedLink>
          {data.availableYears
            .filter((year) => year !== data.year)
            .map((year) => (
              <TrackedLink
                key={year}
                className="ui-inline-action"
                href={getCityEventYearPath(year)}
                ctaEvent={{
                  source: 'events_year',
                  ctaId: 'switch_year',
                  destination: 'events_year',
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
              >
                {t('event.year.action.viewYear', { year })}
              </TrackedLink>
            ))}
        </div>
      </header>

      <div className="space-y-4">
        {monthGroups.map((group) => (
          <section
            key={group.month}
            className="ui-section-card"
            aria-labelledby={`events-month-${group.month}`}
          >
            <h2
              id={`events-month-${group.month}`}
              className="text-xl font-black text-[var(--foreground)]"
            >
              {isValidMonthKey(group.month)
                ? formatMonthLabel(group.month, locale)
                : group.month}
            </h2>
            <div className="grid gap-3 md:grid-cols-2">
              {group.events.map((event) => (
                <CityEventCard key={event.id} event={event} locale={locale} t={t} />
              ))}
            </div>
          </section>
        ))}
      </div>

      {archivePeriods.length > 0 ? (
        <section className="ui-section-card" aria-labelledby="events-archive-heading">
          <h2 id="events-archive-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('event.year.archive.title', { year: yearLabel })}
          </h2>
          <p className="text-sm leading-6 text-[var(--muted)]">
            {t('event.year.archive.body')}
          </p>
          <ul className="divide-y divide-[var(--border)] text-sm">
            {archivePeriods.map((period) => (
              <li
                key={`${period.from}|${period.to}|${period.label}|${period.url ?? ''}`}
                className="flex flex-wrap justify-between gap-2 py-3"
              >
                <div className="min-w-0">
                  <p className="font-semibold text-[var(--foreground)]">{period.label}</p>
                  <p className="text-xs text-[var(--muted)]">
                    {formatCityEventDateRange(period, locale)} · {period.category} ·{' '}
                    <EventSource event={period} locale={locale} />
                  </p>
                </div>
                <span className="ui-chip">{period.category}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </PageShell>
  );
}

function CityEventYearPage() {
  return <CityEventYearView data={Route.useLoaderData()} />;
}
