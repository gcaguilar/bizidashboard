import { useId } from 'react';
import type { NearbyStationSummary } from '@/lib/seo-stations';
import { useT } from '@/lib/i18n/use-locale';
import { formatDestinationDistance } from '@/lib/destinations';

type MapStation = {
  id: string;
  name: string;
  lat: number;
  lon: number;
};

export type StationMapPoint = {
  id: string;
  name: string;
  kind: 'station' | 'alternative';
  index: number | null;
  x: number;
  y: number;
};

export type StationMapLayout = {
  width: number;
  height: number;
  points: StationMapPoint[];
};

const MAP_WIDTH = 320;
const MAP_HEIGHT = 200;
const MAP_PADDING = 28;
const MIN_SPAN = 0.0015;

function finiteCoordinate(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

/** Proyección esquemática y determinista de la estación y sus alternativas. */
export function buildStationMapLayout(
  station: MapStation,
  alternatives: NearbyStationSummary[],
): StationMapLayout | null {
  if (!finiteCoordinate(station.lat, station.lon)) {
    return null;
  }

  const entries: Array<{
    id: string;
    name: string;
    lat: number;
    lon: number;
    kind: 'station' | 'alternative';
    index: number | null;
  }> = [
    {
      id: station.id,
      name: station.name,
      lat: station.lat,
      lon: station.lon,
      kind: 'station',
      index: null,
    },
  ];

  alternatives.forEach((alternative) => {
    const { station: candidate } = alternative;
    if (
      candidate.id !== station.id &&
      finiteCoordinate(candidate.lat, candidate.lon)
    ) {
      entries.push({
        id: candidate.id,
        name: candidate.name,
        lat: candidate.lat,
        lon: candidate.lon,
        kind: 'alternative',
        index: entries.length,
      });
    }
  });

  const lats = entries.map((entry) => entry.lat);
  const lons = entries.map((entry) => entry.lon);
  const minLat = Math.min(...lats);
  const maxLat = Math.max(...lats);
  const minLon = Math.min(...lons);
  const maxLon = Math.max(...lons);
  const centerLat = (minLat + maxLat) / 2;
  const centerLon = (minLon + maxLon) / 2;
  const latSpan = Math.max(maxLat - minLat, MIN_SPAN);
  const lonSpan = Math.max(maxLon - minLon, MIN_SPAN);
  const plotWidth = MAP_WIDTH - MAP_PADDING * 2;
  const plotHeight = MAP_HEIGHT - MAP_PADDING * 2;

  const points = entries.map((entry) => ({
    id: entry.id,
    name: entry.name,
    kind: entry.kind,
    index: entry.index,
    x: MAP_PADDING + ((entry.lon - (centerLon - lonSpan / 2)) / lonSpan) * plotWidth,
    y:
      MAP_PADDING +
      plotHeight -
      ((entry.lat - (centerLat - latSpan / 2)) / latSpan) * plotHeight,
  }));

  return { width: MAP_WIDTH, height: MAP_HEIGHT, points };
}

type StationLocalMapProps = {
  station: MapStation;
  alternatives: NearbyStationSummary[];
};

export function StationLocalMap({ station, alternatives }: StationLocalMapProps) {
  const { locale, t } = useT();
  const titleId = `station-map-title-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const descId = `station-map-desc-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const layout = buildStationMapLayout(station, alternatives);

  if (!layout) {
    return (
      <p
        role="status"
        className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] px-4 py-3 text-sm text-[var(--muted)]"
      >
        {t('station.map.noCoords')}
      </p>
    );
  }

  const alternativesInMap = layout.points.filter(
    (point) => point.kind === 'alternative',
  );
  const descriptionParts = layout.points.map((point) =>
    point.kind === 'station'
      ? `${point.name} (${t('station.map.stationLabel')})`
      : `${point.index}. ${point.name}`,
  );

  return (
    <figure className="space-y-3">
      <div className="overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--secondary)]">
        <svg
          viewBox={`0 0 ${layout.width} ${layout.height}`}
          role="img"
          aria-labelledby={titleId}
          aria-describedby={descId}
          className="h-auto w-full"
        >
          <title id={titleId}>{t('station.map.title')}</title>
          <desc id={descId}>
            {`${t('station.map.aria', {
              name: station.name,
              count: alternativesInMap.length,
            })}: ${descriptionParts.join(' · ')}`}
          </desc>
          <rect
            x="0"
            y="0"
            width={layout.width}
            height={layout.height}
            fill="var(--secondary)"
          />
          {[80, 160, 240].map((x) => (
            <line
              key={`x-${x}`}
              x1={x}
              x2={x}
              y1="10"
              y2={layout.height - 10}
              stroke="var(--border)"
              strokeDasharray="3 5"
            />
          ))}
          {[66, 133].map((y) => (
            <line
              key={`y-${y}`}
              x1="10"
              x2={layout.width - 10}
              y1={y}
              y2={y}
              stroke="var(--border)"
              strokeDasharray="3 5"
            />
          ))}
          {layout.points.map((point) => {
            const isStation = point.kind === 'station';
            const radius = isStation ? 11 : 9;
            return (
              <g key={point.id}>
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={radius}
                  fill={isStation ? 'var(--primary)' : 'var(--card)'}
                  stroke={isStation ? 'var(--primary-foreground)' : 'var(--foreground)'}
                  strokeWidth={isStation ? 2 : 1.5}
                />
                <text
                  x={point.x}
                  y={point.y + 4}
                  textAnchor="middle"
                  fontSize={isStation ? 12 : 10}
                  fontWeight="800"
                  fill={isStation ? 'var(--primary-foreground)' : 'var(--foreground)'}
                >
                  {isStation ? '★' : point.index}
                </text>
              </g>
            );
          })}
        </svg>
      </div>
      <figcaption className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
        <span className="inline-flex items-center gap-1.5">
          <span
            aria-hidden="true"
            className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[var(--primary)] text-[9px] text-[var(--primary-foreground)]"
          >
            ★
          </span>
          {t('station.map.stationLabel')}: {station.name}
        </span>
        {alternativesInMap.map((point) => (
          <span key={point.id} className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="inline-flex h-4 w-4 items-center justify-center rounded-full border border-[var(--foreground)] bg-[var(--card)] text-[9px] font-bold text-[var(--foreground)]"
            >
              {point.index}
            </span>
            {point.name}
          </span>
        ))}
      </figcaption>
      {alternativesInMap.length > 0 ? (
        <p className="text-[11px] leading-5 text-[var(--muted)]">
          {alternativesInMap
            .map((point) => {
              const alternative = alternatives.find(
                (item) => item.station.id === point.id,
              );
              return alternative
                ? `${point.index}. ${point.name} · ${formatDestinationDistance(
                    alternative.distanceMeters,
                    locale,
                  )}`
                : null;
            })
            .filter(Boolean)
            .join(' · ')}
        </p>
      ) : null}
    </figure>
  );
}
