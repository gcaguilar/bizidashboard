'use client';

import { useMemo } from 'react';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationFavoriteButton } from '@/components/StationFavoriteButton';
import type { StationSnapshot } from '@/lib/api-types';
import { formatHourMinute } from '@/lib/format';
import { buildStationCurrentLabel } from '@/lib/home-diagnosis';
import { StationStatusLabel } from '@/components/ui/station-status';
import { useT } from '@/lib/i18n/use-locale';
import { getCitizenStatus, getCitizenStatusDetail } from '@/lib/map-colors';
import { appRoutes } from '@/lib/routes';
import { useFavoriteStations } from '@/lib/use-favorite-stations';

export type HomeFavoriteStationsProps = {
  stations: StationSnapshot[];
  /** La red aún se está pidiendo a /api/stations. */
  isLoading?: boolean;
  /** ISO de la última respuesta de /api/stations; null si aún no hay. */
  refreshedAt?: string | null;
  /** Presentación compacta para integrarla en el hero de portada. */
  compact?: boolean;
  className?: string;
};

/**
 * "Mis estaciones": favoritas guardadas solo en este navegador. En servidor y
 * durante la hidratación no hay favoritas, por lo que se muestra el estado
 * vacío y luego se rellena sin desajustes de hidratación.
 */
export function HomeFavoriteStations({
  stations,
  isLoading = false,
  refreshedAt = null,
  compact = false,
  className,
}: HomeFavoriteStationsProps) {
  const { locale, t } = useT();
  const { favoriteStationIds } = useFavoriteStations();

  const favoriteStations = useMemo(() => {
    const byId = new Map(stations.map((station) => [station.id, station]));

    return favoriteStationIds
      .map((id) => byId.get(id))
      .filter((station): station is StationSnapshot => station !== undefined);
  }, [stations, favoriteStationIds]);

  const showSkeleton = isLoading && favoriteStationIds.length > 0 && favoriteStations.length === 0;
  const listClassName = compact
    ? 'mt-2 grid gap-1.5 sm:grid-cols-2'
    : 'mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3';
  const cardClassName = compact
    ? 'ui-surface-block ui-surface-block-interactive block min-h-0 p-2.5 pr-11'
    : 'ui-surface-block ui-surface-block-interactive block min-h-[5.5rem] pr-14';

  return (
    <section className={className} aria-labelledby="home-favorites-title">
      <h2
        id="home-favorites-title"
        className={
          compact
            ? 'text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]'
            : 'text-xl font-black text-[var(--foreground)]'
        }
      >
        {t('home.favorites.title')}
      </h2>

      {showSkeleton ? (
        <div aria-busy="true">
          <p className={`${compact ? 'mt-1 text-[11px]' : 'mt-1 text-xs'} text-[var(--muted)]`}>
            {t('home.favorites.updating')}
          </p>
          <ul className={listClassName}>
            {favoriteStationIds.slice(0, 6).map((id) => (
              <li
                key={id}
                className={
                  compact
                    ? 'ui-surface-block min-h-[3.5rem] animate-pulse'
                    : 'ui-surface-block min-h-[5.5rem] animate-pulse'
                }
                aria-hidden="true"
              />
            ))}
          </ul>
        </div>
      ) : favoriteStations.length === 0 ? (
        <p className={`${compact ? 'mt-1 text-xs' : 'mt-2 text-sm'} text-[var(--muted)]`}>
          {t('home.favorites.empty')}
        </p>
      ) : (
        <>
          <p className={`${compact ? 'mt-1 text-[11px]' : 'mt-1 text-xs'} text-[var(--muted)]`}>
            {t('home.favorites.saved')}{' '}
            {refreshedAt ? (
              <>
                {t('home.favorites.updatedAt')}<time dateTime={refreshedAt}>{formatHourMinute(refreshedAt, undefined, locale)}</time>.
              </>
            ) : (
              t('home.favorites.lastSample')
            )}
          </p>
          <ul className={listClassName}>
            {favoriteStations.map((station) => (
              <li key={station.id} className="relative">
                <TrackedLink
                  href={appRoutes.stationDetail(station.id)}
                  entitySelectEvent={{
                    source: 'home_favorites',
                    entityType: 'station',
                    module: 'home_favorites',
                  }}
                  className={cardClassName}
                >
                  <p
                    className={
                      compact
                        ? 'truncate text-xs font-semibold text-[var(--foreground)]'
                        : 'text-sm font-semibold text-[var(--foreground)]'
                    }
                  >
                    {station.name}
                  </p>
                  <StationStatusLabel
                    status={{ ...getCitizenStatus(station, locale), label: getCitizenStatusDetail(station, locale) }}
                    className="mt-1"
                  />
                  {compact ? (
                    <p className="mt-0.5 truncate text-[11px] text-[var(--muted)]">
                      {buildStationCurrentLabel(station, locale)}
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {buildStationCurrentLabel(station, locale)}
                    </p>
                  )}
                </TrackedLink>
                <StationFavoriteButton
                  stationId={station.id}
                  stationName={station.name}
                  variant="icon"
                  source="home_favorites"
                  className={compact ? 'absolute right-2 top-2' : 'absolute right-3 top-3'}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
