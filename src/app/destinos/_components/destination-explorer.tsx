'use client';

import { useId, useMemo, useState } from 'react';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationStatusBadge } from '@/components/ui/station-status';
import {
  destinationPath,
  destinationPlannerPath,
  filterDestinationIndexItems,
  formatDestinationDistance,
  getDestinationCategoryOptions,
  hasStationAvailabilityData,
  isDestinationDataStateCurrent,
  type DestinationCategory,
  type DestinationsIndexItem,
} from '@/lib/destinations';
import { formatInteger } from '@/lib/format';
import {
  createDestinationTranslator,
  formatDestinationDateTimeLabel,
} from '@/lib/i18n/destinations';
import type { Locale } from '@/lib/i18n/locales';

type DestinationExplorerProps = {
  items: DestinationsIndexItem[];
  stationDataUnavailable: boolean;
  locale: Locale;
};

type CategoryFilter = DestinationCategory | 'all';

function filterButtonClass(active: boolean): string {
  return [
    'inline-flex min-h-11 items-center gap-2 rounded-xl border px-3 py-2 text-xs font-bold transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40',
    active
      ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--foreground)]'
      : 'border-[var(--border)] bg-[var(--background)] text-[var(--muted)] hover:border-[var(--primary)]/50 hover:text-[var(--foreground)]',
  ].join(' ');
}

/**
 * Buscador, filtros por categorías reales y tarjetas de disponibilidad del
 * índice de destinos. Filtra en cliente sobre los datos ya cargados; el HTML
 * inicial mantiene todos los destinos publicados para no alterar el SEO.
 */
export function DestinationsExplorer({
  items,
  stationDataUnavailable,
  locale,
}: DestinationExplorerProps) {
  const t = createDestinationTranslator(locale);
  const searchId = `destination-search-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('all');

  const categories = useMemo(() => getDestinationCategoryOptions(items), [items]);
  const filteredItems = useMemo(
    () => filterDestinationIndexItems(items, { query, category }),
    [items, query, category],
  );
  const hasActiveFilters = query.trim().length > 0 || category !== 'all';

  const clearFilters = () => {
    setQuery('');
    setCategory('all');
  };

  return (
    <div className="space-y-4">
      <section className="ui-section-card" aria-labelledby={`${searchId}-heading`}>
        <h2 id={`${searchId}-heading`} className="text-lg font-black text-[var(--foreground)]">
          {t('destination.index.search.label')}
        </h2>
        <div className="mt-3">
          <label htmlFor={searchId} className="stat-label">
            {t('destination.index.search.label')}
          </label>
          <div className="mt-1 flex flex-wrap gap-2">
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder={t('destination.index.search.placeholder')}
              autoComplete="off"
              className="min-h-11 min-w-0 flex-1 rounded-xl border border-[var(--border)] bg-[var(--background)] px-3 py-2 text-sm text-[var(--foreground)] outline-none placeholder:text-[var(--muted)] focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40"
            />
            {query ? (
              <button
                type="button"
                className="ui-secondary-button min-h-11"
                onClick={() => setQuery('')}
              >
                {t('destination.index.search.clear')}
              </button>
            ) : null}
          </div>
        </div>

        <div
          role="group"
          aria-label={t('destination.index.category.label')}
          className="mt-4 flex flex-wrap gap-2"
        >
          <button
            type="button"
            aria-pressed={category === 'all'}
            className={filterButtonClass(category === 'all')}
            onClick={() => setCategory('all')}
          >
            <span>{t('destination.index.category.all')}</span>
            <span aria-hidden="true">({formatInteger(items.length, locale)})</span>
          </button>
          {categories.map((option) => (
            <button
              key={option.category}
              type="button"
              aria-pressed={category === option.category}
              className={filterButtonClass(category === option.category)}
              onClick={() => setCategory(option.category)}
            >
              <span>{option.label}</span>
              <span aria-hidden="true">({formatInteger(option.count, locale)})</span>
            </button>
          ))}
        </div>

        <p role="status" aria-live="polite" className="mt-3 text-xs text-[var(--muted)]">
          {t(
            filteredItems.length === 1
              ? 'destination.index.results.one'
              : 'destination.index.results.other',
            { count: formatInteger(filteredItems.length, locale) },
          )}
        </p>
      </section>

      {filteredItems.length === 0 ? (
        <section className="ui-section-card" role="status">
          <h2 className="text-xl font-black text-[var(--foreground)]">
            {t('destination.index.filter.empty.title')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('destination.index.filter.empty.body')}
          </p>
          {hasActiveFilters ? (
            <div className="mt-3">
              <button
                type="button"
                className="ui-secondary-button min-h-11"
                onClick={clearFilters}
              >
                {t('destination.index.filter.clear')}
              </button>
            </div>
          ) : null}
        </section>
      ) : (
        <section className="grid gap-4 md:grid-cols-2">
          {filteredItems.map((item) => {
            const { destination, availability, nearestStation, recordedAt, dataState } =
              item;
            const itemIsStale = dataState === 'stale' || dataState === 'provisional';
            const itemIsCurrent = isDestinationDataStateCurrent(dataState);
            const itemUnavailable =
              stationDataUnavailable ||
              dataState === 'error' ||
              dataState === 'no_coverage' ||
              dataState === 'loading' ||
              dataState === 'empty' ||
              dataState === 'insufficient';
            const staleReference = nearestStation
              ? t('destination.index.card.stale.reference', {
                  stationName: nearestStation.name,
                  distance: formatDestinationDistance(
                    nearestStation.distanceMeters,
                    locale,
                  ),
                })
              : '';
            const staleDateLabel = recordedAt
              ? formatDestinationDateTimeLabel(recordedAt, locale)
              : t('destination.index.card.stale.invalidDate');

            return (
              <article key={destination.slug} className="ui-section-card">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="ui-chip">{destination.categoryLabel}</span>
                  {destination.districtName ? (
                    <span className="ui-chip">{destination.districtName}</span>
                  ) : null}
                </div>
                <div>
                  <h2 className="text-xl font-black leading-tight text-[var(--foreground)]">
                    {destination.name}
                  </h2>
                  <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
                    {destination.description}
                  </p>
                </div>
                {itemIsStale && !stationDataUnavailable ? (
                  <div className="ui-surface-block">
                    <p className="text-sm font-semibold text-[var(--foreground)]">
                      {t('destination.index.card.stale.title')}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                      {t('destination.index.card.stale.body', {
                        reference: staleReference,
                        date: staleDateLabel,
                      })}
                    </p>
                  </div>
                ) : itemUnavailable || !itemIsCurrent ? (
                  <p className="ui-surface-block text-xs leading-5 text-[var(--muted)]">
                    {t('destination.index.card.unavailable')}
                  </p>
                ) : nearestStation ? (
                  <div className="ui-surface-block">
                    <p className="text-sm font-semibold text-[var(--foreground)]">
                      {nearestStation.name}
                    </p>
                    <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
                      {t(
                        availability.stationCount === 1
                          ? 'destination.index.card.summary.one'
                          : 'destination.index.card.summary.other',
                        {
                          distance: formatDestinationDistance(
                            nearestStation.distanceMeters,
                            locale,
                          ),
                          count: formatInteger(availability.stationCount, locale),
                          radius: destination.searchRadius,
                          bikes: formatInteger(availability.bikesAvailable, locale),
                          anchors: formatInteger(availability.anchorsFree, locale),
                        },
                      )}
                    </p>
                    <dl className="mt-3 grid grid-cols-2 gap-2">
                      <div>
                        <dt className="stat-label">{t('destination.stat.bikes')}</dt>
                        <dd className="stat-value">
                          {formatInteger(availability.bikesAvailable, locale)}
                        </dd>
                      </div>
                      <div>
                        <dt className="stat-label">{t('destination.stat.anchors')}</dt>
                        <dd className="stat-value">
                          {formatInteger(availability.anchorsFree, locale)}
                        </dd>
                      </div>
                    </dl>
                    {hasStationAvailabilityData(nearestStation) ? (
                      <div className="mt-2">
                        <StationStatusBadge station={nearestStation} locale={locale} />
                      </div>
                    ) : null}
                  </div>
                ) : (
                  <p className="ui-surface-block text-xs leading-5 text-[var(--muted)]">
                    {t('destination.index.card.noStations', {
                      radius: destination.searchRadius,
                    })}
                  </p>
                )}
                <div className="flex flex-wrap gap-3">
                  <TrackedLink
                    className="ui-inline-action"
                    href={destinationPath(destination.slug)}
                    ctaEvent={{
                      source: 'destinations_index',
                      ctaId: 'open_destination',
                      destination: 'destination_detail',
                      sourceRole: 'hub',
                      destinationRole: 'detail',
                      transitionKind: 'within_public',
                    }}
                  >
                    {t('destination.index.card.detailLink', { name: destination.name })}
                  </TrackedLink>
                  <TrackedLink
                    className="ui-inline-action"
                    href={destinationPlannerPath(destination.slug)}
                    ctaEvent={{
                      source: 'destinations_index',
                      ctaId: 'plan_destination',
                      destination: 'planner',
                      sourceRole: 'hub',
                      destinationRole: 'utility',
                      transitionKind: 'within_public',
                    }}
                  >
                    {t('destination.index.card.plan', { name: destination.name })}
                  </TrackedLink>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
