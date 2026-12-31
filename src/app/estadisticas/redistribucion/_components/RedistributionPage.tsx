'use client';

import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { InteriorHeader, RelatedContent } from '@/components/layout/interior';
import type { InteriorBreadcrumb } from '@/components/layout/interior';
import { localizePath, type Locale } from '@/lib/i18n/locales';
import { appRoutes } from '@/lib/routes';
import { getCityName, getSystemName } from '@/lib/site';
import { RedistributionGuide } from './RedistributionGuide';
import { isMissingMetricValue, RedistributionMetrics } from './RedistributionMetrics';
import {
  formatRedistributionCopy,
  formatRedistributionDateLabel,
  getRedistributionCopy,
  getRedistributionRelatedLinks,
} from './redistribution-copy';

export type RedistributionLoaderContent = {
  generatedAt: string;
  summary: string;
  stats: Array<{ label: string; value: string; detail: string }>;
  sectionTitle: string;
  sectionItems: Array<{ title: string; detail: string; href?: string; badge?: string }>;
  emptyReason?: string;
};

type RedistributionLoaderConfig = {
  title: string;
  heroKicker: string;
  cadenceLabel: string;
};

export function RedistributionPage({
  config,
  content,
  locale,
  breadcrumbs,
}: {
  config: RedistributionLoaderConfig;
  content: RedistributionLoaderContent;
  locale: Locale;
  breadcrumbs: InteriorBreadcrumb[];
}) {
  const copy = getRedistributionCopy(locale);
  const systemName = getSystemName();
  const cityName = getCityName();
  const stats = content.stats ?? [];
  const hasAnyData = stats.some((stat) => !isMissingMetricValue(stat.value));
  const hasMissingValue =
    stats.length === 0 || stats.some((stat) => isMissingMetricValue(stat.value));
  const noticeState = content.emptyReason
    ? 'partial'
    : !hasAnyData
      ? 'empty'
      : hasMissingValue
        ? 'partial'
        : null;
  const noticeTitle =
    noticeState === 'empty' ? copy.emptyTitle : copy.partialTitle;
  const noticeDescription = content.emptyReason
    ? locale === 'es'
      ? content.emptyReason
      : copy.partialDefaultDescription
    : noticeState === 'empty'
      ? copy.emptyDescription
      : copy.partialDefaultDescription;
  const updatedLabel = content.generatedAt
    ? formatRedistributionCopy(copy.metaUpdatedAt, {
        date: formatRedistributionDateLabel(content.generatedAt, locale),
      })
    : copy.metaNoObservation;

  return (
    <>
      <InteriorHeader
        title={config.title}
        breadcrumbs={breadcrumbs}
        description={
          <p>
            {formatRedistributionCopy(copy.description, {
              system: systemName,
              city: cityName,
            })}
          </p>
        }
        meta={
          <>
            <span className="ui-chip">{copy.eyebrow}</span>
            <span className="ui-chip">{copy.metaCadence}</span>
            <span className="ui-chip">{copy.metaWindow}</span>
            <span className="ui-chip">{updatedLabel}</span>
          </>
        }
        actions={
          <>
            <TrackedLink
              href={localizePath(appRoutes.dashboardRedistribucion(), locale)}
              ctaEvent={{
                source: 'redistribucion_page',
                ctaId: 'view_full_analysis',
                destination: 'dashboard_redistribucion',
                sourceRole: 'hub',
                destinationRole: 'dashboard',
                transitionKind: 'to_dashboard',
              }}
              className="ui-primary-button"
            >
              {copy.ctaAdvanced}
            </TrackedLink>
            <TrackedLink
              href={localizePath(appRoutes.statsEstaciones(), locale)}
              ctaEvent={{
                source: 'redistribucion_page',
                ctaId: 'view_problem_stations',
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

      {noticeState ? (
        <DataStateNotice
          state={noticeState}
          locale={locale}
          title={noticeTitle}
          description={noticeDescription}
          href={localizePath(appRoutes.status(), locale)}
          actionLabel={copy.dataNoteStatus}
        />
      ) : null}

      <RedistributionMetrics stats={stats} copy={copy} />
      <RedistributionGuide copy={copy} locale={locale} />
      <RelatedContent
        title={copy.relatedTitle}
        links={getRedistributionRelatedLinks(locale)}
      />
    </>
  );
}
