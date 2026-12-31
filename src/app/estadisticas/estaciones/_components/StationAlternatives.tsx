import type { StationSnapshot } from '@/lib/api-types';
import type { NearbyStationSummary } from '@/lib/seo-stations';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationStatusBadge } from '@/components/ui/station-status';
import { formatDestinationDistance } from '@/lib/destinations';
import { formatInteger } from '@/lib/format';
import { localizePath } from '@/lib/i18n/locales';
import { useT } from '@/lib/i18n/use-locale';
import { appRoutes } from '@/lib/routes';

type StationAlternativesProps = {
  station: Pick<
    StationSnapshot,
    'id' | 'name' | 'bikesAvailable' | 'anchorsFree' | 'capacity'
  >;
  alternatives: NearbyStationSummary[];
};

export function StationAlternatives({
  station,
  alternatives,
}: StationAlternativesProps) {
  const { locale, t } = useT();
  const isStationEmpty = station.bikesAvailable <= 0;
  const isStationFull = station.anchorsFree <= 0;

  return (
    <section
      className="ui-section-card"
      aria-labelledby="station-alternatives-heading"
      data-testid="station-alternatives"
    >
      <div>
        <h2
          id="station-alternatives-heading"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {t('station.related.title')}
        </h2>
        <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
          {t('station.related.intro')}
        </p>
      </div>

      {isStationEmpty || isStationFull ? (
        <p
          role="status"
          className="rounded-xl border border-[var(--warning)]/40 bg-[var(--warning)]/12 px-3 py-2 text-sm text-[var(--foreground)]"
        >
          {isStationEmpty
            ? t('station.related.emptyStationHint')
            : t('station.related.fullStationHint')}
        </p>
      ) : null}

      {alternatives.length === 0 ? (
        <div
          role="status"
          className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-4 py-4 text-sm text-[var(--muted)]"
        >
          <p className="font-semibold text-[var(--foreground)]">
            {t('station.related.emptyTitle')}
          </p>
          <p className="mt-1">{t('station.related.emptyBody')}</p>
        </div>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          {alternatives.map(({ station: alternative, distanceMeters }) => (
            <li key={alternative.id} className="min-w-0">
              <TrackedLink
                className="ui-metric-card ui-surface-block-interactive block h-full"
                href={localizePath(appRoutes.stationDetail(alternative.id), locale)}
                entitySelectEvent={{
                  source: 'station_alternatives',
                  entityType: 'station',
                  module: 'station_alternatives',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <p className="text-sm font-semibold leading-tight text-[var(--foreground)]">
                    {alternative.name}
                  </p>
                  <StationStatusBadge station={alternative} locale={locale} />
                </div>
                <p className="mt-2 text-xs font-semibold text-[var(--muted)]">
                  {t('station.related.distance', {
                    distance: formatDestinationDistance(distanceMeters, locale),
                  })}
                </p>
                <p className="mt-1 text-sm text-[var(--foreground)]">
                  {t('station.related.availability', {
                    bikes: formatInteger(alternative.bikesAvailable, locale),
                    anchors: formatInteger(alternative.anchorsFree, locale),
                  })}
                </p>
              </TrackedLink>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
