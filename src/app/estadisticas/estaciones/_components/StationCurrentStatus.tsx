import type { StationSnapshot } from '@/lib/api-types';
import { useInstanceConfig } from '@/lib/instance-context';
import { useT } from '@/lib/i18n/use-locale';
import { formatPercent } from '@/lib/format';
import { formatStationDateTime } from '@/lib/station-detail';
import { StationStatusBadge } from '@/components/ui/station-status';

type StationCurrentStatusProps = {
  station: StationSnapshot & { recordedAt?: string | null };
  currentOccupancy: number;
  occupancyDeltaDescription: string;
  actionableMessage: string;
  summaryBody: string;
};

export function StationCurrentStatus({
  station,
  currentOccupancy,
  occupancyDeltaDescription,
  actionableMessage,
  summaryBody,
}: StationCurrentStatusProps) {
  const { locale, t } = useT();
  const { timezone } = useInstanceConfig();
  const observedAt = formatStationDateTime(station.recordedAt, locale, timezone);
  const occupancyPercent = formatPercent(currentOccupancy);
  const alertMessage =
    station.bikesAvailable <= 0
      ? t('station.alert.empty')
      : station.anchorsFree <= 0
        ? t('station.alert.full')
        : t('station.alert.good', {
            bikes: station.bikesAvailable,
            anchors: station.anchorsFree,
          });
  const alertTone =
    station.bikesAvailable <= 0
      ? 'border-[var(--danger)]/40 bg-[var(--danger)]/12'
      : station.anchorsFree <= 0
        ? 'border-[var(--warning)]/40 bg-[var(--warning)]/12'
        : 'border-[var(--success)]/40 bg-[var(--success)]/12';

  return (
    <section
      className="ui-section-card"
      aria-labelledby="station-current-heading"
      data-testid="station-current-status"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2
          id="station-current-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('station.current.heading')}
        </h2>
        <div className="flex flex-wrap items-center gap-2">
          <StationStatusBadge station={station} locale={locale} />
          <span className="ui-chip">
            {observedAt
              ? t('station.current.updated', { time: observedAt })
              : t('station.current.updatedUnknown')}
          </span>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <article className="ui-metric-card">
          <p className="stat-label">{t('station.stat.bikes')}</p>
          <p className="stat-value text-3xl">{station.bikesAvailable}</p>
        </article>
        <article className="ui-metric-card">
          <p className="stat-label">{t('station.stat.anchors')}</p>
          <p className="stat-value text-3xl">{station.anchorsFree}</p>
        </article>
        <article className="ui-metric-card">
          <p className="stat-label">{t('station.stat.capacity')}</p>
          <p className="stat-value">{station.capacity}</p>
        </article>
        <article className="ui-metric-card">
          <p className="stat-label">{t('station.stat.occupancy')}</p>
          <p className="stat-value">{occupancyPercent}</p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            {occupancyDeltaDescription}
          </p>
        </article>
      </div>

      <div
        className="h-2 w-full overflow-hidden rounded-full bg-[var(--secondary)]"
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(Math.min(1, Math.max(0, currentOccupancy)) * 100)}
        aria-label={t('station.current.progressLabel', { percent: occupancyPercent })}
      >
        <div
          className="h-full rounded-full bg-[var(--primary)] transition-[width]"
          style={{ width: occupancyPercent }}
        />
      </div>

      <div
        role="status"
        className={`rounded-xl border px-3 py-2 text-sm font-semibold text-[var(--foreground)] ${alertTone}`}
      >
        {alertMessage}
      </div>

      <div className="space-y-2 text-sm leading-6 text-[var(--muted)]">
        <p>{actionableMessage}</p>
        <p>{summaryBody}</p>
      </div>
    </section>
  );
}
