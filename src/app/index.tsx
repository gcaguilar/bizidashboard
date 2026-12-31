import { createFileRoute } from '@tanstack/react-router';
import { PageShell } from '@/components/layout/page-shell';
import { HomeExploreSection } from '@/app/_components/HomeExploreSection';
import { HomeStatusHero } from '@/app/_components/HomeStatusHero';
import { HomeLiveSection } from '@/app/_components/home/HomeLiveSection';
import { NearbyBikesCta } from '@/app/_components/home/NearbyBikesCta';
import { DistrictOverview } from '@/app/_components/home/DistrictOverview';
import { FeaturedInsight } from '@/app/_components/home/FeaturedInsight';
import { ActivityTrend } from '@/app/_components/home/ActivityTrend';
import { LatestMonthlyReport } from '@/app/_components/home/LatestMonthlyReport';
import { OpenDataSection } from '@/app/_components/home/OpenDataSection';
import { HomeFAQ } from '@/app/_components/home/HomeFAQ';
import { HomeVisibilityTracker } from '@/app/_components/home/HomeVisibilityTracker';
import { NetworkBriefingViewTracker } from '@/app/dashboard/_components/NetworkBriefingViewTracker';
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { appRoutes } from '@/lib/routes';
import { buildSeoHead } from '@/lib/seo-head';
import { localizedUrl } from '@/lib/i18n/seo';
import { translate } from '@/lib/i18n/messages';
import { useT } from '@/lib/i18n/use-locale';
import type { Locale } from '@/lib/i18n/locales';
import {
  getBrandName,
  getCityName,
  getDefaultSocialImagePath,
  getSiteUrl,
  getSystemName,
} from '@/lib/site';
import { getHomePageData } from '@/server-functions/home';
import { buildHomeFaqStructuredData } from '@/lib/home-faq';
import { toJsonLdScript } from '@/lib/structured-data';

export const HOME_CACHE_CONTROL =
  'public, max-age=60, s-maxage=120, stale-while-revalidate=120';

/** JSON-LD FAQPage de la home: mismas nueve preguntas y copy que `HomeFAQ`. */
export function buildHomeFaqPage(locale: Locale) {
  return {
    '@type': 'FAQPage',
    inLanguage: locale,
    mainEntity: buildHomeFaqStructuredData(locale),
  };
}

/** Título y descripción SEO localizados y resueltos con la ciudad y el sistema activos. */
function getHomeSeoCopy(locale: Locale) {
  const params = {
    city: getCityName(),
    system: getSystemName(),
    brand: getBrandName(),
  };

  return {
    title: translate(locale, 'home.seo.title', params),
    description: translate(locale, 'home.seo.description', params),
  };
}

/** La raíz canónica lleva barra final, igual que la entrada `/` del sitemap. */
function getHomeUrl(locale: Locale): string {
  return localizedUrl('/', locale);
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
  const data = Route.useLoaderData();
  const {
    mostUsedStations,
    problemStations,
    bikesAvailable,
    activeStationsCount,
    briefing,
    anchorsFreeTotal,
    criticalStationsCount,
    health,
    topCriticalDistricts,
    districts,
    featuredInsight,
    featuredInsightMonthKey,
  } = data;
  const { locale, t } = useT();
  const cityParams = { city: getCityName() };
  const seoCopy = getHomeSeoCopy(locale);
  const introTitle =
    t('home.intro.title', cityParams) || t('home.hero.title', cityParams);
  const introSubtitle =
    t('home.intro.subtitle', cityParams) || t('home.hero.subtitle');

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
      <HomeLiveSection
        stationsTotal={activeStationsCount}
        districts={districts}
        problemStations={problemStations}
        mostUsedStations={mostUsedStations}
        intro={
          <header>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-4xl">
                <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                  {t('home.hero.eyebrow', cityParams)}
                </p>
                <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-5xl">
                  {introTitle}
                </h1>
                <p className="mt-3 text-sm text-[var(--muted)] md:text-base">
                  {introSubtitle}
                </p>
              </div>
            </div>

          </header>
        }
        nearby={
          <>
            <details className="text-sm text-[var(--muted)]">
              <summary className="cursor-pointer py-2 font-semibold">
                {t('home.intro.nearby')}
              </summary>
              <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-start">
                <NearbyBikesCta />
                <NearbyBikesCta mode="anchors" />
              </div>
            </details>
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
          </>
        }
        districtOverview={<DistrictOverview />}
      >
        <HomeStatusHero
          briefing={briefing}
          health={health}
          bikesAvailable={bikesAvailable}
          anchorsFreeTotal={anchorsFreeTotal}
          activeStationsCount={activeStationsCount}
          criticalStationsCount={criticalStationsCount}
          topCriticalDistricts={topCriticalDistricts}
          distribution={data.distribution}
          generatedAt={data.lastSampleAt ?? ''}
        />
        <NetworkBriefingViewTracker />
        <PublicPageViewTracker routeKey="home" pageType="home" template="home" />
        <HomeVisibilityTracker />

        {featuredInsight && featuredInsightMonthKey ? (
          <FeaturedInsight insight={featuredInsight} monthKey={featuredInsightMonthKey} />
        ) : null}

        <HomeExploreSection />
      </HomeLiveSection>

      <ActivityTrend />
      <LatestMonthlyReport />
      <OpenDataSection />
      <HomeFAQ />
    </PageShell>
  );
}
