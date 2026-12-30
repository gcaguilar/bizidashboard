import { createFileRoute, useLocation } from '@tanstack/react-router';
import { getBrandName, getCityName, getSystemName } from '@/lib/site';
import { useEffect } from 'react';
import { z } from 'zod';
import { PageShell } from '@/components/layout/page-shell';
import { SiteBreadcrumbs } from '@/app/_components/SiteBreadcrumbs';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { getExploreLoaderData } from '@/server-functions/explorar';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import type { GlobalSearchResponse } from '@/lib/global-search';
import { RouteErrorReporter } from '@/lib/route-error-reporting';
import {
  buildSearchNoResultsEvent,
  buildSearchResultSelectEvent,
  buildSearchResultsViewEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
} from '@/lib/analytics';
import { createExploreTranslator } from '@/lib/i18n/explore';
import { localizeExploreSeoHead } from '@/lib/i18n/explore-routes';
import { localizeGrowthPublicPath } from '@/lib/i18n/compare-routes';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { formatMonthLabel } from '@/lib/months';
import { useLocale } from '@/lib/i18n/use-locale';

function resolveRouteLocale(match: unknown): Locale {
  return (
    (match as { context?: { locale?: Locale } } | undefined)?.context?.locale ??
    DEFAULT_LOCALE
  );
}

export const Route = createFileRoute('/explorar')({
  ssr: 'data-only',
  validateSearch: z.object({
    q: z.string().trim().max(200).optional(),
  }),
  head: ({ match }) => {
    const locale = resolveRouteLocale(match);
    const t = createExploreTranslator(locale);
    const system = getSystemName();
    const city = getCityName();
    const brand = getBrandName();
    return localizeExploreSeoHead(
      buildSeoHead({
        title: t('explore.seo.title', { system, city, brand }),
        description: t('explore.seo.description', { system, city }),
        path: appRoutes.explore(),
        locale,
        robots: 'noindex, follow',
      }),
      appRoutes.explore(),
      locale,
    );
  },
  loaderDeps: ({ search }: { search: { q?: string } }) => ({ q: search.q }),
  loader: ({
    deps,
    context,
  }: {
    deps: { q?: string };
    context?: { locale?: Locale };
  }) =>
    getExploreLoaderData({
      data: {
        q: deps.q,
        locale: context?.locale ?? DEFAULT_LOCALE,
      },
    }),
  errorComponent: ExploreErrorPage,
  component: ExplorePage,
});

export function ExploreErrorPage({ error }: { error: unknown }) {
  const locale = useLocale();
  const t = createExploreTranslator(locale);
  const localize = (path: string) => localizeGrowthPublicPath(path, locale);
  return (
    <PageShell>
      <RouteErrorReporter error={error} area="route.explore" />
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('explore.error.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {t('explore.error.title')}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          {t('explore.error.body')}
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <TrackedLink href={localize(appRoutes.status())} className="ui-primary-button">
            {t('explore.error.status')}
          </TrackedLink>
          <TrackedLink href={localize(appRoutes.statsHub())} className="ui-inline-action">
            {t('explore.error.stats')}
          </TrackedLink>
        </div>
      </header>
    </PageShell>
  );
}

export function ExploreSearchResults({
  searchQuery,
  searchResults,
  locale = DEFAULT_LOCALE,
}: {
  searchQuery: string;
  searchResults: GlobalSearchResponse;
  locale?: Locale;
}) {
  const t = createExploreTranslator(locale);
  const pathname = useLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const surface = pathname?.startsWith('/dashboard') ? ('dashboard' as const) : ('public' as const);
  const hasMatches = searchResults.totalMatches > 0;

  useEffect(() => {
    const base = {
      surface,
      routeKey,
      source: 'explore_search',
      searchType: 'global',
      section: 'explore_results',
    };

    if (hasMatches) {
      trackEvent(buildSearchResultsViewEvent({
        ...base,
        resultsCount: searchResults.totalMatches,
      }));
      return;
    }

    trackEvent(buildSearchNoResultsEvent({
      ...base,
      queryLength: searchQuery.length,
    }));
  }, [hasMatches, routeKey, searchQuery.length, searchResults.totalMatches, surface]);

  return (
    <section className="ui-section-card">
      <h2 className="text-xl font-black text-[var(--foreground)]">
        {t('explore.search.resultsTitle', { query: searchQuery })}
      </h2>
      {!hasMatches && (
        <p className="mt-2 text-sm text-[var(--muted)]">
          {t('explore.search.noResults')}
        </p>
      )}
      {searchResults.groups
        .filter((group) => group.results.length > 0)
        .map((group) => (
          <div key={group.id} className="mt-4">
            <h3 className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">{group.title}</h3>
            <div className="mt-2 grid gap-3 md:grid-cols-2">
              {group.results.map((result) => (
                <TrackedLink
                  key={result.id}
                  href={localizeGrowthPublicPath(result.href, locale)}
                  trackingEvent={buildSearchResultSelectEvent({
                    surface: 'public',
                    routeKey: 'explore',
                    source: 'explore_search',
                    searchType: 'global_search',
                    section: 'explore_hub',
                    action: 'open_result',
                  })}
                  className="ui-surface-block ui-surface-block-interactive flex items-center justify-between gap-3 px-4 py-3"
                >
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">{result.badge}</p>
                    <p className="mt-0.5 text-sm font-semibold text-[var(--foreground)]">{result.title}</p>
                    <p className="mt-0.5 text-[11px] text-[var(--muted)]">{result.description}</p>
                  </div>
                </TrackedLink>
              ))}
            </div>
          </div>
        ))}
    </section>
  );
}

type ExploreSectionItem = {
  id: string;
  title: string;
  eyebrow: string;
  description: string;
  href: string;
  destinationLabel: string;
};

type ExploreSection = {
  id: string;
  title: string;
  description: string;
  items: ExploreSectionItem[];
};

export function ExplorePageContent({
  sections,
  breadcrumbs,
  latestMonth,
  searchQuery,
  searchResults,
  locale,
}: {
  sections: ExploreSection[];
  breadcrumbs: Array<{ label: string; href: string | null }>;
  latestMonth: string | null;
  searchQuery: string;
  searchResults: GlobalSearchResponse | null;
  locale: Locale;
}) {
  const t = createExploreTranslator(locale);
  const system = getSystemName();
  const city = getCityName();
  const latestMonthLabel = latestMonth
    ? locale === DEFAULT_LOCALE
      ? latestMonth
      : formatMonthLabel(latestMonth, locale)
    : '';
  const latestMonthText = latestMonth
    ? t('explore.hero.latestMonth', { month: latestMonthLabel })
    : '';
  const localize = (path: string) => localizeGrowthPublicPath(path, locale);

  return (
    <PageShell>
      <PublicPageViewTracker routeKey="explore" pageType="explore_hub" template="explore_hub" />
      <SiteBreadcrumbs items={breadcrumbs} />

      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {t('explore.hero.eyebrow')}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {t('explore.hero.title', { system, city })}
        </h1>
        <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
          {t('explore.hero.intro', { system })}
          {latestMonthText}
        </p>
      </header>

      {searchQuery && searchResults && (
        <ExploreSearchResults
          searchQuery={searchQuery}
          searchResults={searchResults}
          locale={locale}
        />
      )}

      {sections.map((section) => (
        <section key={section.id} className="ui-section-card">
          <h2 className="text-xl font-black text-[var(--foreground)]">{section.title}</h2>
          <p className="mt-1 text-sm text-[var(--muted)]">{section.description}</p>
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {section.items.map((item) => (
              <TrackedLink
                key={item.id}
                href={localize(item.href)}
                navigationEvent={{
                  source: 'explore_hub',
                  destination: item.id,
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-surface-block ui-surface-block-interactive group flex items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[var(--primary)]">{item.eyebrow}</p>
                  <p className="mt-0.5 text-sm font-semibold text-[var(--foreground)]">{item.title}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">{item.description}</p>
                </div>
                <span className="shrink-0 text-xs font-bold text-[var(--primary)] group-hover:underline">{item.destinationLabel}</span>
              </TrackedLink>
            ))}
          </div>
        </section>
      ))}
    </PageShell>
  );
}

type ExploreLoaderData = {
  locale: Locale;
  searchQuery: string;
  searchResults: GlobalSearchResponse | null;
  latestMonth: string | null;
  sections: ExploreSection[];
  totalTools: number;
  breadcrumbs: Array<{ label: string; href: string | null }>;
};

export function ExplorePage() {
  const { sections, breadcrumbs, latestMonth, searchQuery, searchResults } =
    Route.useLoaderData() as ExploreLoaderData;
  const locale = useLocale();

  return (
    <ExplorePageContent
      sections={sections}
      breadcrumbs={breadcrumbs}
      latestMonth={latestMonth}
      searchQuery={searchQuery}
      searchResults={searchResults}
      locale={locale}
    />
  );
}
