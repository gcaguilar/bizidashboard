import { createFileRoute } from '@tanstack/react-router';
import { buildSeoHead } from '@/lib/seo-head'
import { PublicPageViewTracker } from '@/app/_components/PublicPageViewTracker';
import { PublicSearchForm } from '@/app/_components/PublicSearchForm';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { formatMonthLabel } from '@/lib/months';
import { appRoutes } from '@/lib/routes';
import { getCityName } from '@/lib/site';
import { PageShell } from '@/components/layout/page-shell';
import {
  getApiVersionLabel,
  getCoverageLabel,
  getDatasetVersionLabel,
  getHealthLabel,
  getHealthToneClasses,
  getObservedCadenceLabel,
} from '@/lib/system-status';
import { getMethodologyPageData } from '@/server-functions/metodologia';
import { toJsonLdScript } from '@/lib/structured-data';
import type { Locale } from '@/lib/i18n/locales';
import { translate } from '@/lib/i18n/messages';
import { useT } from '@/lib/i18n/use-locale';
import { localizeStructuredData } from '@/lib/i18n/seo';
import { MetricRegistrySection } from '@/app/metodologia/_components/MetricRegistrySection';
import { MethodologySectionNav } from '@/app/metodologia/_components/MethodologySectionNav';
import {
  getMethodologyCopy,
  getMethodologyRelatedLinks,
  METHODOLOGY_ANCHORS,
} from '@/app/metodologia/_components/methodology-copy';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';

export const Route = createFileRoute('/metodologia')({
  head: ({ match }) =>
    buildSeoHead({
      title: translate(match.context.locale, 'methodology.seo.title'),
      description: translate(match.context.locale, 'methodology.seo.description'),
      path: appRoutes.methodology(),
      locale: match.context.locale,
    }),
  // `context.locale` comes from the root `beforeLoad`. The parameter is typed
  // by hand: contextual typing of `context` here makes `useLoaderData()`
  // collapse to `undefined` (circular route-context inference).
  loader: ({ context }: { context: { locale: Locale } }) =>
    getMethodologyPageData({ data: { locale: context.locale } }),
  component: MethodologyPage,
});

function MethodologyPage() {
  const { historyMeta, dataset, status, latestMonth, breadcrumbs, faqItems, structuredData } = Route.useLoaderData();
  const cityName = getCityName();
  const { locale, t } = useT();
  const copy = getMethodologyCopy(locale);

  return (
    <PageShell>
      <PublicPageViewTracker pageType="methodology" template="methodology_hub" pageSlug="metodologia" />

      <script
        type="application/ld+json"
        suppressHydrationWarning
        dangerouslySetInnerHTML={{ __html: toJsonLdScript(localizeStructuredData(structuredData, locale)) }}
      />

      <InteriorHeader
        title={t('methodology.hero.title', { city: cityName })}
        breadcrumbs={breadcrumbs.map((item) => ({
          label: item.label,
          href: item.href ?? undefined,
        }))}
        description={
          <>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
              {t('methodology.hero.eyebrow')}
            </p>
            <p className="mt-2">{t('methodology.hero.intro')}</p>
          </>
        }
        meta={
          <>
            <span className="ui-chip">{t('methodology.chip.days', { count: historyMeta.coverage.totalDays })}</span>
            <span className="ui-chip">{t('methodology.chip.stations', { count: historyMeta.coverage.totalStations })}</span>
            <span className={`inline-flex items-center rounded-full border px-3 py-1 text-xs font-semibold ${getHealthToneClasses(status.pipeline.healthStatus)}`}>
              {getHealthLabel(status.pipeline.healthStatus, locale)}
            </span>
          </>
        }
        actions={
          <div className="grid w-full gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="flex flex-wrap items-start gap-3">
              <TrackedLink
                href={appRoutes.developers()}
                ctaEvent={{
                  source: 'methodology_hero',
                  ctaId: 'api_open',
                  destination: 'developers',
                  entityType: 'api',
                  sourceRole: 'utility',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
                className="ui-inline-action"
              >
                {t('methodology.cta.api')}
              </TrackedLink>
              <TrackedLink
                href={appRoutes.status()}
                navigationEvent={{
                  source: 'methodology_hero',
                  destination: 'status',
                  sourceRole: 'utility',
                  destinationRole: 'utility',
                  transitionKind: 'within_public',
                }}
                className="ui-inline-action"
              >
                {t('methodology.cta.status')}
              </TrackedLink>
            </div>
            <PublicSearchForm eventSource="methodology" />
          </div>
        }
      />

      <MethodologySectionNav locale={locale} />

      <section
        id={METHODOLOGY_ANCHORS.kinds}
        aria-label={copy.nav.kinds}
        className="grid scroll-mt-28 gap-4 md:grid-cols-4"
      >
        <article className="ui-section-card">
          <p className="stat-label">{t('methodology.source.label')}</p>
          <p className="text-sm font-semibold leading-snug text-[var(--foreground)]">
            {historyMeta.source.provider}
          </p>
          <p className="text-xs text-[var(--muted)]">{t('methodology.source.note')}</p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('methodology.coverage.label')}</p>
          <p className="text-sm font-semibold leading-snug text-[var(--foreground)]">
            {getCoverageLabel(dataset, locale)}
          </p>
          <p className="text-xs text-[var(--muted)]">{t('methodology.coverage.note')}</p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('methodology.cadence.label')}</p>
          <p className="stat-value">{getObservedCadenceLabel(status, locale)}</p>
          <p className="text-xs text-[var(--muted)]">{t('methodology.cadence.note')}</p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('methodology.versions.label')}</p>
          <p className="text-sm font-semibold leading-snug text-[var(--foreground)]">
            {getDatasetVersionLabel(dataset, locale)} · API v{getApiVersionLabel()}
          </p>
          <p className="text-xs text-[var(--muted)]">
            {latestMonth ? t('methodology.versions.latestReport', { month: formatMonthLabel(latestMonth, locale) }) : t('methodology.versions.noReport')}
          </p>
        </article>
      </section>

      <section
        id={METHODOLOGY_ANCHORS.source}
        className="ui-section-card scroll-mt-28"
        aria-labelledby="methodology-origin-title"
      >
        <div className="max-w-5xl space-y-3 text-sm leading-7 text-[var(--muted)] md:text-base">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
              {t('methodology.origin.eyebrow')}
            </p>
            <h2
              id="methodology-origin-title"
              className="text-xl font-black leading-tight text-[var(--foreground)]"
            >
              {t('methodology.origin.title')}
            </h2>
          </div>
          <p>{t('methodology.origin.body', { city: cityName })}</p>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <article className="ui-section-card">
          <p className="stat-label">{t('methodology.current.eyebrow')}</p>
          <h2 className="mt-2 text-lg font-black text-[var(--foreground)]">{t('methodology.current.title')}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {t('methodology.current.body')}
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('methodology.history.eyebrow')}</p>
          <h2 className="mt-2 text-lg font-black text-[var(--foreground)]">{t('methodology.history.title')}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {t('methodology.history.body')}
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('methodology.activity.eyebrow')}</p>
          <h2 className="mt-2 text-lg font-black text-[var(--foreground)]">{t('methodology.activity.title')}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {t('methodology.activity.body')}
          </p>
        </article>
        <article className="ui-section-card">
          <p className="stat-label">{t('methodology.prediction.eyebrow')}</p>
          <h2 className="mt-2 text-lg font-black text-[var(--foreground)]">{t('methodology.prediction.title')}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            {t('methodology.prediction.body')}
          </p>
        </article>
      </section>

      <MetricRegistrySection locale={locale} />

      <section
        id={METHODOLOGY_ANCHORS.faq}
        className="ui-section-card scroll-mt-28"
        aria-labelledby="methodology-faq-title"
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            {t('methodology.faq.eyebrow')}
          </p>
          <h2
            id="methodology-faq-title"
            className="text-xl font-black text-[var(--foreground)]"
          >
            {t('methodology.faq.title')}
          </h2>
        </div>

        <div className="mt-2 grid gap-3 md:grid-cols-2">
          {faqItems.slice(0, 4).map((item) => (
            <article
              key={item.id}
              className="ui-surface-block"
            >
              <p className="text-sm font-semibold text-[var(--foreground)]">{item.question}</p>
              <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">{item.answer}</p>
            </article>
          ))}
        </div>
      </section>

      <RelatedContent links={getMethodologyRelatedLinks(locale)} />
    </PageShell>
  );
}
