import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/layout/page-shell';
import { HomeExploreSection } from '@/app/_components/HomeExploreSection';
import { HomeLiveSection } from '@/app/_components/home/HomeLiveSection';
import { NearbyBikesCta } from '@/app/_components/home/NearbyBikesCta';
import { HomeStatusHero } from '@/app/_components/HomeStatusHero';
import { NetworkBriefingViewTracker } from '@/app/dashboard/_components/NetworkBriefingViewTracker';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import { localizedUrl } from '@/lib/i18n/seo';
import { translate } from '@/lib/i18n/messages';
import { localizeInsight } from '@/lib/i18n/insights';
import { useT } from '@/lib/i18n/use-locale';
import type { Locale } from '@/lib/i18n/locales';
import type { Insight } from '@/lib/insights/types';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSeoHomeDescription,
  getSeoHomeTitle,
  getSiteUrl,
} from '@/lib/site';
import { getHomePageData } from '@/server-functions/home';
import { toJsonLdScript } from '@/lib/structured-data';

export const HOME_CACHE_CONTROL =
  'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600';

function getHomeFaq(locale: Locale) {
  const params = { city: getCityName() };
  return [
    {
      question: translate(locale, 'home.faq.nearest.question', params),
      answer: translate(locale, 'home.faq.nearest.answer', params),
    },
    {
      question: translate(locale, 'home.faq.mostBikes.question', params),
      answer: translate(locale, 'home.faq.mostBikes.answer', params),
    },
    {
      question: translate(locale, 'home.faq.updates.question', params),
      answer: translate(locale, 'home.faq.updates.answer', params),
    },
  ];
}

/** JSON-LD FAQPage de la home: mismo idioma que el texto visible (`getHomeFaq`). */
export function buildHomeFaqPage(locale: Locale) {
  return {
    '@type': 'FAQPage',
    inLanguage: locale,
    mainEntity: getHomeFaq(locale).map((item) => ({
      '@type': 'Question',
      name: item.question,
      acceptedAnswer: { '@type': 'Answer', text: item.answer },
    })),
  };
}

/** Título y descripción SEO: en español siguen viniendo de `site.ts`. */
function getHomeSeoCopy(locale: Locale) {
  return locale === 'es'
    ? { title: getSeoHomeTitle(), description: getSeoHomeDescription() }
    : {
        title: translate(locale, 'home.seo.title', { city: getCityName() }),
        description: translate(locale, 'home.seo.description', { city: getCityName() }),
      };
}

/** La raíz canónica lleva barra final, igual que la entrada `/` del sitemap. */
function getHomeUrl(locale: Locale): string {
  return localizedUrl('/', locale);
}

/** Copy del destacado en el idioma activo; si falta la traducción, cae al texto base. */
function getFeaturedInsightCopy(insight: Insight, locale: Locale) {
  const fallback = {
    title: insight.title,
    summary: insight.summary,
    coverage: insight.coverage.label,
  };

  if (locale === 'es') {
    return fallback;
  }

  const localized = localizeInsight(insight, locale);
  return {
    title: localized.title?.trim() ? localized.title : fallback.title,
    summary: localized.summary?.trim() ? localized.summary : fallback.summary,
    coverage: localized.coverageLabel?.trim() ? localized.coverageLabel : fallback.coverage,
  };
}

export const Route = createFileRoute('/')({
  headers: () => ({
    'Cache-Control': HOME_CACHE_CONTROL,
  }),
  head: ({ match }) => {
    const locale = match.context.locale;
    const { title, description } = getHomeSeoCopy(locale);
    return buildSeoHead({
      title,
      description,
      path: '/',
      locale,
      socialImagePath: getDefaultSocialImagePath(),
      ogType: 'website',
    });
  },
  loader: ({ context }: { context: { locale: Locale } }) => getHomePageData({ data: { locale: context.locale } }),
  component: Home,
});

function Home() {
  const {
    mostUsedStations,
    problemStations,
    bikesAvailable,
    activeStationsCount,
    generatedAt,
    briefing,
    anchorsFreeTotal,
    criticalStationsCount,
    health,
    topCriticalDistricts,
    districts,
    featuredInsight,
    featuredInsightMonthKey,
  } = Route.useLoaderData();
  const { locale, t } = useT();
  const cityParams = { city: getCityName() };
  const HOME_FAQ = getHomeFaq(locale);
  const seoCopy = getHomeSeoCopy(locale);
  const featuredInsightCopy = featuredInsight
    ? getFeaturedInsightCopy(featuredInsight, locale)
    : null;

  return (
    <PageShell>
      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{
          __html: toJsonLdScript({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'WebPage',
                name: seoCopy.title,
                description: seoCopy.description,
                url: getHomeUrl(locale),
                inLanguage: locale,
                isAccessibleForFree: true,
                publisher: {
                  '@type': 'Organization',
                  name: getBrandName(),
                  url: getSiteUrl(),
                },
              },
              buildHomeFaqPage(locale),
            ],
          }),
        }}
      />
      <header className="ui-page-hero">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-4xl">
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t('home.hero.eyebrow', cityParams)}
            </p>
            <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-5xl">
              {t('home.hero.title', cityParams)}
            </h1>
            <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
              {t('home.hero.subtitle')}
            </p>
          </div>
        </div>

        <div className="mt-4 flex flex-col gap-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
            <NearbyBikesCta />
            <NearbyBikesCta mode="anchors" />
          </div>
          <p className="text-sm text-[var(--muted)]">
            <TrackedLink
              href={appRoutes.dashboard()}
              ctaEvent={{ source: 'home_hero', ctaId: 'open_network_summary', destination: 'dashboard', sourceRole: 'home', destinationRole: 'hub', transitionKind: 'within_public' }}
              className="underline underline-offset-2 hover:text-[var(--foreground)]"
            >
              {t('home.hero.networkStatus')}
            </TrackedLink>
            {' · '}
            <TrackedLink
              href={appRoutes.reports()}
              ctaEvent={{ source: 'home_hero', ctaId: 'open_reports', destination: 'reports', sourceRole: 'home', destinationRole: 'hub', transitionKind: 'within_public' }}
              className="underline underline-offset-2 hover:text-[var(--foreground)]"
            >
              {t('home.hero.monthlyReports')}
            </TrackedLink>
          </p>
        </div>
      </header>

      <HomeStatusHero
        briefing={briefing}
        health={health}
        bikesAvailable={bikesAvailable}
        anchorsFreeTotal={anchorsFreeTotal}
        activeStationsCount={activeStationsCount}
        criticalStationsCount={criticalStationsCount}
        topCriticalDistricts={topCriticalDistricts}
        generatedAt={generatedAt}
      />
      <NetworkBriefingViewTracker />
      <PublicPageViewTracker routeKey="home" pageType="home" template="home" />

      {featuredInsight && featuredInsightMonthKey && featuredInsightCopy ? (
        <section className="ui-section-card" aria-labelledby="home-insight-title">
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            {t('home.insight.kicker')}
          </p>
          <h2 id="home-insight-title" className="mt-2 text-xl font-black text-[var(--foreground)]">
            {featuredInsightCopy.title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{featuredInsightCopy.summary}</p>
          <p className="mt-2 text-xs text-[var(--muted)]">
            {t('home.insight.period', {
              period: `${featuredInsight.periodStart.slice(0, 10)} → ${featuredInsight.periodEnd.slice(0, 10)}`,
            })}
            {' · '}
            {t('home.insight.coverage', { coverage: featuredInsightCopy.coverage })}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <TrackedLink
              className="ui-primary-button"
              href={appRoutes.insight(
                featuredInsightMonthKey.slice(0, 4),
                featuredInsightMonthKey.slice(5, 7),
                featuredInsight.slug,
              )}
              ctaEvent={{
                source: 'home_featured_insight',
                ctaId: 'open_insight',
                destination: 'insight_detail',
                sourceRole: 'home',
                destinationRole: 'detail',
                transitionKind: 'within_public',
              }}
            >
              {t('home.insight.more')}
            </TrackedLink>
            <TrackedLink className="ui-inline-action" href={appRoutes.insights()}>
              {t('home.explore.city.link.insights')}
            </TrackedLink>
          </div>
        </section>
      ) : null}

      <HomeLiveSection
        stationsTotal={activeStationsCount}
        districts={districts}
        problemStations={problemStations}
        mostUsedStations={mostUsedStations}
      />

      <section className="ui-section-card" aria-labelledby="home-faq-title">
        <h2 id="home-faq-title" className="text-xl font-black text-[var(--foreground)]">{t('home.faq.title')}</h2>
        <div className="mt-3 space-y-4">
          {HOME_FAQ.map((item) => (
            <article key={item.question}>
              <h3 className="text-sm font-semibold text-[var(--foreground)]">{item.question}</h3>
              <p className="mt-1 text-sm text-[var(--muted)]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <HomeExploreSection />
    </PageShell>
  );
}
