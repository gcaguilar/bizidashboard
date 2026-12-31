'use client';

import { TrackedLink } from '@/app/_components/TrackedLink';
import { ShareButton } from '@/app/_components/ShareButton';
import { Progress } from '@/components/ui/progress';
import { StationStatusLabel } from '@/components/ui/station-status';
import type { StationSnapshot } from '@/lib/api-types';
import { formatDistanceMeters } from '@/lib/geo';
import { useInstanceConfig } from '@/lib/instance-context';
import { useT } from '@/lib/i18n/use-locale';
import { getCitizenStatus } from '@/lib/map-colors';
import { appRoutes } from '@/lib/routes';
import { getDashboardCopy } from './dashboard-copy';
import { buildSafeStationShareUrl } from './dashboard-workspace-model';

type DashboardStationCardProps = {
  station: StationSnapshot | null;
  favoriteStationIds: string[];
  onToggleFavorite: (stationId: string) => void;
  districtName?: string | null;
  nearestStationId?: string | null;
  nearestDistanceMeters?: number | null;
  className?: string;
};

export function DashboardStationCard({
  station,
  favoriteStationIds,
  onToggleFavorite,
  districtName = null,
  nearestStationId = null,
  nearestDistanceMeters = null,
  className = '',
}: DashboardStationCardProps) {
  const { locale } = useT();
  const instance = useInstanceConfig();
  const copy = getDashboardCopy(locale).workspace;

  if (!station) {
    return (
      <section
        data-dashboard-station-card="empty"
        className={`rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-[var(--shadow-soft)] [&_button]:scroll-mb-24 [&_a]:scroll-mb-24 lg:[&_button]:scroll-mb-0 lg:[&_a]:scroll-mb-0 ${className}`}
      >
        <h2 className="text-sm font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
          {copy.selectedTitle}
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]">{copy.selectedEmpty}</p>
      </section>
    );
  }

  const isFavorite = favoriteStationIds.includes(station.id);
  const occupancy =
    Number.isFinite(station.capacity) && station.capacity > 0
      ? Math.max(0, Math.min(1, station.bikesAvailable / station.capacity))
      : null;
  const occupancyPercent = occupancy === null ? null : Math.round(occupancy * 100);
  const shareUrl = buildSafeStationShareUrl(station.id, locale);
  const detailPath = appRoutes.dashboardStation(station.id);
  const publicPath = appRoutes.stationDetail(station.id);
  const isNearest = station.id === nearestStationId && nearestDistanceMeters !== null;

  return (
    <section
      data-dashboard-station-card="selected"
      aria-labelledby="dashboard-selected-station-title"
      className={`rounded-xl border border-[var(--border)] bg-[var(--card)] p-4 shadow-[var(--shadow-soft)] [&_button]:scroll-mb-24 [&_a]:scroll-mb-24 lg:[&_button]:scroll-mb-0 lg:[&_a]:scroll-mb-0 ${className}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            {copy.selectedTitle}
          </p>
          <h2
            id="dashboard-selected-station-title"
            className="truncate text-base font-black text-[var(--foreground)]"
          >
            {station.name}
          </h2>
          <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--muted)]">
            <span>ID {station.id}</span>
            {districtName ? <span>· {districtName}</span> : null}
            {isNearest ? (
              <span>
                · {copy.nearestLabel}: {formatDistanceMeters(nearestDistanceMeters)}
              </span>
            ) : null}
          </p>
        </div>
        <button
          type="button"
          onClick={() => onToggleFavorite(station.id)}
          aria-pressed={isFavorite}
          aria-label={copy.favoriteAria(station.name, isFavorite)}
          title={isFavorite ? copy.favoriteRemove : copy.favoriteAdd}
          className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border text-base transition outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
            isFavorite
              ? 'border-[var(--warning)]/50 bg-[var(--warning)]/15 text-[var(--warning)]'
              : 'border-[var(--border)] bg-[var(--secondary)] text-[var(--muted)] hover:text-[var(--foreground)]'
          }`}
        >
          <span aria-hidden="true">{isFavorite ? '★' : '☆'}</span>
        </button>
      </div>

      <div className="mt-2">
        <StationStatusLabel status={getCitizenStatus(station, locale)} />
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
        <p className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-3 py-2">
          <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">
            {copy.bikesLabel}
          </span>
          <span className="text-xl font-black tabular-nums text-[var(--foreground)]">
            {station.bikesAvailable}
          </span>
        </p>
        <p className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-3 py-2">
          <span className="block text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">
            {copy.anchorsLabel}
          </span>
          <span className="text-xl font-black tabular-nums text-[var(--foreground)]">
            {station.anchorsFree}
          </span>
        </p>
      </div>

      {occupancyPercent !== null ? (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[11px] text-[var(--muted)]">
            <span>{copy.occupancyLabel}</span>
            <span className="font-bold tabular-nums text-[var(--foreground)]">{occupancyPercent}%</span>
          </div>
          <Progress
            value={occupancyPercent}
            className="bg-[var(--border)]"
            indicatorClassName="bg-[var(--primary)]"
            aria-label={`${copy.occupancyLabel}: ${occupancyPercent}%`}
          />
        </div>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <TrackedLink
          href={detailPath}
          className="ui-primary-button min-h-10 px-3 py-2 text-xs"
        >
          {copy.detailLink}
        </TrackedLink>
        <TrackedLink
          href={publicPath}
          className="ui-secondary-button min-h-10 px-3 py-2 text-xs"
        >
          {copy.publicDetailLink}
        </TrackedLink>
        {shareUrl ? (
          <ShareButton
            url={shareUrl}
            title={station.name}
            text={copy.shareText(station.name, instance.systemName, instance.cityName)}
            source="dashboard_station_card"
            locale={locale}
            entityType="station"
          />
        ) : null}
      </div>
    </section>
  );
}
