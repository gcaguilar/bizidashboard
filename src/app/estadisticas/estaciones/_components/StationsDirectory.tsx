'use client';

import { useEffect, useMemo, useRef } from 'react';
import { useLocation } from '@tanstack/react-router';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationFavoriteButton } from '@/components/StationFavoriteButton';
import { Badge, type BadgeVariant } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Progress } from '@/components/ui/progress';
import {
  buildFilterChangeEvent,
  buildFilterClearEvent,
  buildQualityEvent,
  buildSortChangeEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
} from '@/lib/analytics';
import { formatDecimal, formatInteger, formatPercent } from '@/lib/format';
import { useT } from '@/lib/i18n/use-locale';
import { getCitizenStatus } from '@/lib/map-colors';
import { appRoutes } from '@/lib/routes';
import { useFavoriteStations } from '@/lib/use-favorite-stations';
import type { StationDirectoryEntry } from './stations-directory-model';
import {
  MAX_COMPARE_SELECTION,
  buildCompareSelectionHref,
  buildDirectoryFilterCounts,
  enrichDirectoryStations,
  filterDirectoryStations,
  getAvailableSortKeys,
  getDirectoryDistrictOptions,
  getValidStationHistory,
  hasValidHistoryData,
  sortDirectoryStations,
  toggleCompareSelection,
  type DirectoryFilterKey,
  type DirectorySortKey,
  type DirectoryStation,
} from './stations-directory-model';
import { getStationsDirectoryCopy, type StationsDirectoryCopy } from './stations-directory-copy';
import { useStationsDirectoryState } from './stations-directory-state';

type StationsDirectoryProps = {
  stationRows: StationDirectoryEntry[];
};

type StationBadge = {
  icon: string;
  label: string;
  variant: BadgeVariant;
  description: string;
};

function getStationBadge(
  station: DirectoryStation,
  copy: StationsDirectoryCopy,
  locale: 'es' | 'en',
): StationBadge {
  const citizen = getCitizenStatus(station.station, locale);
  const { station: snapshot } = station;

  if (snapshot.capacity <= 0) {
    return {
      icon: citizen.icon,
      label: copy.statusNoData,
      variant: 'muted',
      description: citizen.description,
    };
  }
  if (snapshot.bikesAvailable <= 0) {
    return {
      icon: citizen.icon,
      label: copy.statusEmpty,
      variant: 'danger',
      description: citizen.description,
    };
  }
  if (snapshot.anchorsFree <= 0) {
    return {
      icon: citizen.icon,
      label: copy.statusFull,
      variant: 'warning',
      description: citizen.description,
    };
  }

  const history = getValidStationHistory(station);
  if (history && history.activity > 0.8) {
    return {
      icon: citizen.icon,
      label: copy.statusHighTurnover,
      variant: 'warning',
      description: citizen.description,
    };
  }

  return {
    icon: citizen.icon,
    label: copy.statusNoIssues,
    variant: 'success',
    description: citizen.description,
  };
}

const SORT_LABEL_KEYS: Record<DirectorySortKey, keyof StationsDirectoryCopy['sortLabels']> = {
  bicis: 'bicis',
  huecos: 'huecos',
  usadas: 'usadas',
  problematicas: 'problematicas',
  ocupacion: 'ocupacion',
  nombre: 'nombre',
};

const ACTIVE_CHIP_CLASS =
  'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)] shadow-sm hover:border-[var(--primary)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)]';

function StationCard({
  station,
  copy,
  locale,
  hasHistoryData,
  selected,
  selectionFull,
  onToggleCompare,
}: {
  station: DirectoryStation;
  copy: StationsDirectoryCopy;
  locale: 'es' | 'en';
  hasHistoryData: boolean;
  selected: boolean;
  selectionFull: boolean;
  onToggleCompare: (stationId: string) => void;
}) {
  const badge = getStationBadge(station, copy, locale);
  const history = getValidStationHistory(station);
  const occupancyPercent = Math.round(
    Math.max(0, Math.min(1, station.currentOccupancy)) * 100,
  );
  const occupancyText = formatPercent(station.currentOccupancy);
  const favoriteButtonId = station.station.id;

  return (
    <article
      className="ui-surface-block ui-surface-block-interactive ui-metric-card flex h-full flex-col gap-3 p-4 [contain-intrinsic-size:auto_12rem] [content-visibility:auto]"
      data-station-id={favoriteButtonId}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            {station.publicNumber ? (
              <span className="ui-chip">
                {copy.publicNumberPrefix} {station.publicNumber}
              </span>
            ) : null}
            <span
              className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--muted)]"
              title={copy.internalIdTitle}
            >
              {copy.internalIdPrefix} {favoriteButtonId}
            </span>
          </div>
          <TrackedLink
            href={appRoutes.stationDetail(favoriteButtonId)}
            entitySelectEvent={{
              entityType: 'station',
              source: 'stations_directory',
              module: 'station_card',
            }}
            className="block break-words text-sm font-semibold leading-tight text-[var(--foreground)] hover:text-[var(--primary)]"
          >
            {station.displayName}
          </TrackedLink>
          {station.street ? (
            <p className="break-words text-xs text-[var(--muted)]">{station.street}</p>
          ) : null}
        </div>
        <StationFavoriteButton
          stationId={favoriteButtonId}
          stationName={station.station.name}
          variant="icon"
          source="stations_directory"
          className="shrink-0"
        />
      </div>

      <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-[var(--muted)]">
        <span>
          {formatInteger(station.station.bikesAvailable, locale)} {copy.bikesUnit}
        </span>
        <span>
          {formatInteger(station.station.anchorsFree, locale)} {copy.anchorsUnit}
        </span>
        <span>
          {copy.capacityPrefix} {formatInteger(station.station.capacity, locale)}
        </span>
      </div>

      <div>
        <Progress
          value={occupancyPercent}
          className="h-2"
          style={{ background: 'var(--border)' }}
          aria-label={copy.occupancyAria(occupancyText)}
          aria-valuetext={copy.occupancyAria(occupancyText)}
        />
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
          <span className="text-xs text-[var(--muted)]">
            {copy.occupancyLabel} {occupancyText}
          </span>
          <Badge variant={badge.variant} title={badge.description} className="gap-1">
            <span aria-hidden="true">{badge.icon}</span>
            <span>{badge.label}</span>
          </Badge>
        </div>
      </div>

      {hasHistoryData ? (
        <p className="text-[11px] leading-4 text-[var(--muted)]">
          {history
            ? copy.historyLine(
                formatDecimal(history.activity, locale),
                formatDecimal(history.problemHours, locale),
              )
            : copy.noHistory}
        </p>
      ) : null}

      <div className="mt-auto flex flex-wrap items-center justify-between gap-2 pt-1">
        {station.districtName ? (
          station.districtSlug ? (
            <TrackedLink
              href={appRoutes.districtDetail(station.districtSlug)}
              navigationEvent={{
                source: 'stations_directory',
                destination: 'district_detail',
                module: 'station_card',
                transitionKind: 'within_public',
              }}
              className="text-xs font-semibold text-[var(--primary)] hover:underline"
              title={copy.districtLinkTitle(station.districtName)}
            >
              {station.districtName}
            </TrackedLink>
          ) : (
            <span className="text-xs text-[var(--muted)]">{station.districtName}</span>
          )
        ) : (
          <span />
        )}

        <label
          className={`inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold ${
            selectionFull && !selected ? 'cursor-not-allowed text-[var(--muted)]' : 'text-[var(--foreground)]'
          }`}
          title={selectionFull && !selected ? copy.compareMaxHint : undefined}
        >
          <Checkbox
            checked={selected}
            disabled={selectionFull && !selected}
            onChange={() => onToggleCompare(favoriteButtonId)}
            aria-label={copy.compareAria(station.displayName)}
          />
          <span>{copy.compareLabel}</span>
        </label>
      </div>
    </article>
  );
}

export function StationsDirectory({ stationRows }: StationsDirectoryProps) {
  const { locale } = useT();
  const copy = getStationsDirectoryCopy(locale);
  const pathname = useLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const [state, updateState] = useStationsDirectoryState();
  const { favoriteStationIds } = useFavoriteStations();

  const stations = useMemo(() => enrichDirectoryStations(stationRows), [stationRows]);
  const stationIdSet = useMemo(
    () => new Set(stations.map((station) => station.station.id)),
    [stations],
  );
  const hasHistoryData = useMemo(() => hasValidHistoryData(stations), [stations]);
  const availableSortKeys = useMemo(() => getAvailableSortKeys(hasHistoryData), [hasHistoryData]);
  const effectiveSort = availableSortKeys.includes(state.sort) ? state.sort : 'bicis';
  const districtOptions = useMemo(
    () => getDirectoryDistrictOptions(stations, locale),
    [stations, locale],
  );
  const effectiveDistrict =
    state.district === 'all' || districtOptions.some((option) => option.name === state.district)
      ? state.district
      : 'all';
  const filterCounts = useMemo(
    () =>
      buildDirectoryFilterCounts(stations, {
        query: state.query,
        district: effectiveDistrict,
        favoriteIds: favoriteStationIds,
      }),
    [stations, state.query, effectiveDistrict, favoriteStationIds],
  );

  const filteredStations = useMemo(
    () =>
      filterDirectoryStations(stations, {
        query: state.query,
        filter: state.filter,
        district: effectiveDistrict,
        favoriteIds: favoriteStationIds,
      }),
    [stations, state.query, state.filter, effectiveDistrict, favoriteStationIds],
  );
  const sortedStations = useMemo(
    () => sortDirectoryStations(filteredStations, effectiveSort, locale),
    [filteredStations, effectiveSort, locale],
  );

  const validSelectedIds = useMemo(
    () => state.selectedIds.filter((id) => stationIdSet.has(id)).slice(0, MAX_COMPARE_SELECTION),
    [state.selectedIds, stationIdSet],
  );
  const compareHref = useMemo(() => buildCompareSelectionHref(validSelectedIds), [validSelectedIds]);

  const emptyStateTrackedRef = useRef(false);
  useEffect(() => {
    if (sortedStations.length > 0) {
      emptyStateTrackedRef.current = false;
      return;
    }
    if (emptyStateTrackedRef.current) {
      return;
    }
    emptyStateTrackedRef.current = true;
    trackEvent(
      buildQualityEvent('empty_state_view', {
        surface: 'public',
        routeKey,
        source: 'stations_directory',
        module: 'stations_directory',
        feature: 'station_filters',
        result: 'empty',
      }),
    );
  }, [sortedStations.length, routeKey]);

  const hasActiveFilters =
    state.query.trim().length > 0 ||
    state.filter !== 'todas' ||
    effectiveDistrict !== 'all' ||
    effectiveSort !== 'bicis';

  const clearFilters = () => {
    if (hasActiveFilters) {
      trackEvent(
        buildFilterClearEvent({
          surface: 'public',
          routeKey,
          source: 'stations_directory',
          module: 'stations_directory',
          filterCategory: 'station_availability',
        }),
      );
    }
    updateState((current) => ({
      ...current,
      query: '',
      filter: 'todas',
      district: 'all',
      sort: 'bicis',
    }));
  };

  const selectFilter = (nextFilter: DirectoryFilterKey) => {
    const wasAll = state.filter === 'todas';
    updateState((current) => ({ ...current, filter: nextFilter }));

    if (nextFilter === 'todas' && !wasAll) {
      trackEvent(
        buildFilterClearEvent({
          surface: 'public',
          routeKey,
          source: 'stations_directory',
          module: 'stations_directory',
          filterCategory: 'station_availability',
        }),
      );
      return;
    }

    trackEvent(
      buildFilterChangeEvent({
        surface: 'public',
        routeKey,
        module: 'stations_directory',
        source: 'filter',
        destination: nextFilter,
        resultCount: filterCounts[nextFilter],
      }),
    );
  };

  const changeSort = (nextSort: DirectorySortKey) => {
    updateState((current) => ({ ...current, sort: nextSort }));
    trackEvent(
      buildSortChangeEvent({
        surface: 'public',
        routeKey,
        source: 'stations_directory',
        sortKey: nextSort,
        module: 'stations_directory',
        section: 'station_list',
      }),
    );
  };

  const toggleCompare = (stationId: string) => {
    updateState((current) => {
      const valid = current.selectedIds.filter((id) => stationIdSet.has(id));
      const nextSelectedIds = toggleCompareSelection(valid, stationId);
      if (nextSelectedIds === current.selectedIds) {
        return current;
      }
      return { ...current, selectedIds: nextSelectedIds };
    });
  };

  const clearSelection = () => {
    updateState((current) => ({ ...current, selectedIds: [] }));
  };

  return (
    <div className="space-y-6">
      <section className="ui-section-card gap-4" aria-label={copy.viewSwitchLabel}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <nav
            aria-label={copy.viewSwitchLabel}
            className="inline-flex items-center rounded-full border border-[var(--border)] bg-[var(--secondary)] p-1"
          >
            <span
              aria-current="page"
              className="inline-flex min-h-9 items-center rounded-full bg-[var(--primary)] px-3 text-xs font-bold text-[var(--primary-foreground)]"
            >
              {copy.listLabel}
            </span>
            <TrackedLink
              href={appRoutes.advancedMap()}
              ctaEvent={{
                source: 'stations_directory',
                ctaId: 'open_map',
                destination: 'stats_map',
                module: 'stations_directory',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
              className="inline-flex min-h-9 items-center rounded-full px-3 text-xs font-bold text-[var(--foreground)] hover:bg-[var(--card)]"
            >
              {copy.mapLabel}
            </TrackedLink>
          </nav>
          <p
            className="text-sm text-[var(--muted)]"
            role="status"
            aria-live="polite"
            data-testid="stations-directory-count"
          >
            {copy.resultsSummary(
              formatInteger(sortedStations.length, locale),
              formatInteger(stations.length, locale),
            )}
          </p>
        </div>

        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_minmax(0,14rem)_minmax(0,14rem)]">
          <div className="min-w-0">
            <label htmlFor="stations-directory-search" className="stat-label text-[11px]">
              {copy.searchLabel}
            </label>
            <Input
              id="stations-directory-search"
              type="search"
              value={state.query}
              onChange={(event) =>
                updateState((current) => ({ ...current, query: event.target.value }))
              }
              placeholder={copy.searchPlaceholder}
              className="mt-1 min-h-11 bg-[var(--card)]"
              autoComplete="off"
            />
          </div>

          <div className="min-w-0">
            <label htmlFor="stations-district-filter" className="stat-label text-[11px]">
              {copy.districtLabel}
            </label>
            {districtOptions.length > 0 ? (
              <select
                id="stations-district-filter"
                value={effectiveDistrict}
                onChange={(event) =>
                  updateState((current) => ({ ...current, district: event.target.value }))
                }
                className="mt-1 min-h-11 w-full rounded-lg border border-[var(--input)] bg-[var(--card)] px-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)]/45"
              >
                <option value="all">{copy.districtAll}</option>
                {districtOptions.map((option) => (
                  <option key={option.name} value={option.name}>
                    {option.name}
                  </option>
                ))}
              </select>
            ) : (
              <p className="mt-1 flex min-h-11 items-center rounded-lg border border-dashed border-[var(--border)] px-3 text-xs text-[var(--muted)]">
                {copy.districtNoData}
              </p>
            )}
          </div>

          <div className="min-w-0">
            <label htmlFor="stations-sort" className="stat-label text-[11px]">
              {copy.sortLabel}
            </label>
            <select
              id="stations-sort"
              value={effectiveSort}
              onChange={(event) => changeSort(event.target.value as DirectorySortKey)}
              className="mt-1 min-h-11 w-full rounded-lg border border-[var(--input)] bg-[var(--card)] px-3 text-sm text-[var(--foreground)] outline-none transition focus:border-[var(--primary)]/45"
            >
              {availableSortKeys.map((sortKey) => (
                <option key={sortKey} value={sortKey}>
                  {copy.sortLabels[SORT_LABEL_KEYS[sortKey]]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2" role="group" aria-label={copy.filtersLabel}>
          {(
            [
              'todas',
              'con-bicis',
              'con-huecos',
              'casi-vacias',
              'casi-llenas',
              'favoritas',
            ] as const
          ).map((filterKey) => {
            const isActive = state.filter === filterKey;
            const count = filterCounts[filterKey];

            return (
              <Button
                key={filterKey}
                type="button"
                variant="chip"
                size="sm"
                aria-pressed={isActive}
                aria-label={`${copy.filterLabels[filterKey]} (${formatInteger(count, locale)})`}
                onClick={() => selectFilter(filterKey)}
                className={`min-h-10 gap-1.5 ${isActive ? ACTIVE_CHIP_CLASS : ''}`}
              >
                <span>{copy.filterLabels[filterKey]}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] leading-none ${
                    isActive
                      ? 'bg-[var(--primary-foreground)]/20 text-[var(--primary-foreground)]'
                      : 'bg-[var(--card)] text-[var(--foreground)]'
                  }`}
                >
                  {formatInteger(count, locale)}
                </span>
              </Button>
            );
          })}
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={clearFilters}
            disabled={!hasActiveFilters}
            className="min-h-10"
          >
            {copy.resetLabel}
          </Button>
        </div>
      </section>

      {validSelectedIds.length > 0 ? (
        <section
          className="ui-section-card flex flex-wrap items-center justify-between gap-3 py-3"
          aria-label={copy.compareBarLabel}
        >
          <div className="min-w-0">
            <p className="text-sm font-semibold text-[var(--foreground)]">
              {copy.compareSelection(validSelectedIds.length, MAX_COMPARE_SELECTION)}
            </p>
            <p className="text-xs text-[var(--muted)]">
              {compareHref ? copy.compareReady : copy.compareIncomplete}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {compareHref ? (
              <TrackedLink
                href={compareHref}
                ctaEvent={{
                  source: 'stations_directory',
                  ctaId: 'compare_selection',
                  destination: 'compare',
                  module: 'stations_directory',
                  sourceRole: 'hub',
                  destinationRole: 'hub',
                  transitionKind: 'within_public',
                }}
                className="ui-primary-button min-h-10 px-4 py-2 text-sm"
              >
                {copy.compareCta}
              </TrackedLink>
            ) : (
              <Button type="button" disabled className="min-h-10">
                {copy.compareCta}
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={clearSelection}
              className="min-h-10"
            >
              {copy.compareClear}
            </Button>
          </div>
        </section>
      ) : null}

      {sortedStations.length === 0 ? (
        <section
          role="status"
          className="ui-section-card items-center gap-2 text-center"
          data-testid="stations-directory-empty"
        >
          <p className="text-base font-semibold text-[var(--foreground)]">
            {stations.length === 0 ? copy.emptyNetworkTitle : copy.emptyFilteredTitle}
          </p>
          <p className="text-sm text-[var(--muted)]">
            {stations.length === 0 ? copy.emptyNetworkDescription : copy.emptyFilteredDescription}
          </p>
          {stations.length === 0 ? (
            <TrackedLink href={appRoutes.status()} className="ui-inline-action mt-2">
              {copy.viewStatus}
            </TrackedLink>
          ) : (
            <Button type="button" variant="outline" size="sm" onClick={clearFilters} className="mt-2 min-h-10">
              {copy.resetLabel}
            </Button>
          )}
        </section>
      ) : (
        <ul
          className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
          aria-label={copy.eyebrow}
        >
          {sortedStations.map((station) => {
            const selected = validSelectedIds.includes(station.station.id);
            return (
              <li key={station.station.id} className="min-w-0">
                <StationCard
                  station={station}
                  copy={copy}
                  locale={locale}
                  hasHistoryData={hasHistoryData}
                  selected={selected}
                  selectionFull={validSelectedIds.length >= MAX_COMPARE_SELECTION}
                  onToggleCompare={toggleCompare}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
