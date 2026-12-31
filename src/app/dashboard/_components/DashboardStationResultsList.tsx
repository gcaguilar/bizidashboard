'use client';

import { useMemo, useRef, type KeyboardEvent } from 'react';
import { StationStatusLabel } from '@/components/ui/station-status';
import type { StationSnapshot } from '@/lib/api-types';
import { getCitizenStatus } from '@/lib/map-colors';
import { useT } from '@/lib/i18n/use-locale';
import { getDashboardCopy } from './dashboard-copy';
import { rankDashboardStations } from './dashboard-workspace-model';

type StationTrend = 'up' | 'down' | 'flat';

export type DashboardStationResultsListProps = {
  stations: StationSnapshot[];
  query: string;
  selectedStationId: string;
  favoriteStationIds: string[];
  districtByStationId?: Readonly<Record<string, string>>;
  trendByStationId?: Record<string, StationTrend>;
  onSelectStation: (stationId: string) => void;
  onToggleFavorite: (stationId: string) => void;
  limit?: number;
};

export function DashboardStationResultsList({
  stations,
  query,
  selectedStationId,
  favoriteStationIds,
  districtByStationId = {},
  trendByStationId,
  onSelectStation,
  onToggleFavorite,
  limit = 50,
}: DashboardStationResultsListProps) {
  const { locale } = useT();
  const copy = getDashboardCopy(locale).workspace;
  const listRef = useRef<HTMLUListElement | null>(null);
  const favoriteSet = useMemo(() => new Set(favoriteStationIds), [favoriteStationIds]);
  const results = useMemo(
    () =>
      rankDashboardStations(
        stations,
        query,
        favoriteStationIds,
        districtByStationId,
        limit
      ),
    [districtByStationId, favoriteStationIds, limit, query, stations]
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLUListElement>) => {
    const keys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];
    if (!keys.includes(event.key)) {
      return;
    }

    const buttons = Array.from(
      listRef.current?.querySelectorAll<HTMLButtonElement>('button[data-station-result-select]') ?? []
    );
    if (buttons.length === 0) {
      return;
    }

    event.preventDefault();
    const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
    let next = current;
    if (event.key === 'ArrowDown') next = Math.min(buttons.length - 1, current + 1);
    if (event.key === 'ArrowUp') next = Math.max(0, current - 1);
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = buttons.length - 1;
    buttons[next]?.focus();
  };

  if (results.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-[var(--border)] bg-[var(--secondary)]/50 px-3 py-4 text-sm text-[var(--muted)]">
        {query.trim() ? copy.resultsEmpty : copy.resultsEmptyFiltered}
      </p>
    );
  }

  return (
    <ul
      ref={listRef}
      aria-label={copy.resultsListLabel}
      onKeyDown={handleKeyDown}
      className="space-y-2"
    >
      {results.map(({ station, district }) => {
        const isSelected = station.id === selectedStationId;
        const isFavorite = favoriteSet.has(station.id);
        const trend = trendByStationId?.[station.id];

        return (
          <li
            key={station.id}
            className={`flex items-stretch gap-1 rounded-xl border transition ${
              isSelected
                ? 'border-[var(--primary)] bg-[var(--primary)]/8 shadow-[var(--shadow-soft)]'
                : 'border-[var(--border)] bg-[var(--card)] hover:border-[var(--primary)]/35'
            }`}
          >
            <button
              type="button"
              data-station-result-select="true"
              aria-current={isSelected ? 'true' : undefined}
              onClick={() => onSelectStation(station.id)}
              className="min-w-0 flex-1 rounded-l-xl px-3 py-2.5 text-left outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
            >
              <span className="flex items-start justify-between gap-2">
                <span className="truncate text-sm font-bold text-[var(--foreground)]">
                  {station.name}
                </span>
                <span className="shrink-0 text-[11px] font-semibold text-[var(--muted)]">
                  {trend === 'up' ? '↑' : trend === 'down' ? '↓' : trend === 'flat' ? '→' : null}
                  {isSelected ? ` · ${copy.selectedBadge}` : ''}
                </span>
              </span>
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-[var(--muted)]">
                <span>ID {station.id}</span>
                {district ? <span>· {district}</span> : null}
                <span>
                  · {copy.bikesLabel} {station.bikesAvailable} · {copy.anchorsLabel} {station.anchorsFree}
                </span>
              </span>
              <StationStatusLabel
                status={getCitizenStatus(station, locale)}
                className="mt-1.5"
              />
            </button>
            <button
              type="button"
              onClick={() => onToggleFavorite(station.id)}
              aria-pressed={isFavorite}
              aria-label={copy.favoriteAria(station.name, isFavorite)}
              title={isFavorite ? copy.favoriteRemove : copy.favoriteAdd}
              className={`min-h-10 min-w-10 self-center rounded-lg border px-2 text-base transition outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)] ${
                isFavorite
                  ? 'border-[var(--warning)]/50 bg-[var(--warning)]/15 text-[var(--warning)]'
                  : 'border-transparent text-[var(--muted)] hover:border-[var(--border)] hover:text-[var(--foreground)]'
              }`}
            >
              <span aria-hidden="true">{isFavorite ? '★' : '☆'}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
