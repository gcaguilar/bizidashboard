import { DataStateNotice } from '@/app/_components/DataStateNotice';
import type { StationReliabilitySummary } from '@/lib/seo-stations';
import { formatInteger, formatPercent } from '@/lib/format';
import { useInstanceConfig } from '@/lib/instance-context';
import { useT } from '@/lib/i18n/use-locale';
import { formatStationPeriod } from '@/lib/station-detail';

type StationReliabilityCardProps = {
  reliability: StationReliabilitySummary | null | undefined;
};

function isFiniteShare(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

export function StationReliabilityCard({ reliability }: StationReliabilityCardProps) {
  const { locale, t } = useT();
  const { timezone } = useInstanceConfig();
  const subject = t('station.reliability.subject');
  const hasEmptyShare = isFiniteShare(reliability?.emptyShare);
  const hasFullShare = isFiniteShare(reliability?.fullShare);
  const hasAnyShare = hasEmptyShare || hasFullShare;
  const period = formatStationPeriod(
    reliability?.windowStart,
    reliability?.windowEnd,
    locale,
    timezone,
  );
  const totalHours =
    typeof reliability?.totalHours === 'number' &&
    Number.isFinite(reliability.totalHours) &&
    reliability.totalHours > 0
      ? reliability.totalHours
      : null;

  return (
    <section
      className="ui-section-card"
      aria-labelledby="station-reliability-heading"
      data-testid="station-reliability"
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h2
          id="station-reliability-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('station.reliability.heading')}
        </h2>
        {period ? (
          <span className="ui-chip">
            {t('station.reliability.period', { period })}
          </span>
        ) : null}
      </div>

      {!hasAnyShare ? (
        <DataStateNotice
          className="mt-2"
          compact
          locale={locale}
          state="empty"
          subject={subject}
          title={t('station.reliability.emptyTitle')}
          description={t('station.reliability.emptyDescription')}
        />
      ) : (
        <>
          {!hasEmptyShare || !hasFullShare ? (
            <DataStateNotice
              className="mt-2"
              compact
              locale={locale}
              state="partial"
              subject={subject}
              description={t('station.reliability.partialDescription')}
            />
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            <article className="ui-metric-card">
              <p className="stat-label">
                {t('station.insights.district.metric.emptyShare')}
              </p>
              <p className="stat-value">
                {hasEmptyShare
                  ? formatPercent(reliability?.emptyShare)
                  : t('station.reliability.noData')}
              </p>
            </article>
            <article className="ui-metric-card">
              <p className="stat-label">
                {t('station.insights.district.metric.fullShare')}
              </p>
              <p className="stat-value">
                {hasFullShare
                  ? formatPercent(reliability?.fullShare)
                  : t('station.reliability.noData')}
              </p>
            </article>
          </div>
          {totalHours !== null ? (
            <p className="text-xs text-[var(--muted)]">
              {t('station.reliability.hours', {
                hours: formatInteger(totalHours, locale),
              })}
            </p>
          ) : null}
          <p className="text-xs leading-5 text-[var(--muted)]">
            {t('station.reliability.note')}
          </p>
        </>
      )}
    </section>
  );
}
