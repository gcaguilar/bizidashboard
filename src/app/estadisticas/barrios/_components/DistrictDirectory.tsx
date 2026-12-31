'use client';

import { TrackedLink } from '@/app/_components/TrackedLink';
import { EmptyStateCard } from '@/components/ui/empty-state-card';
import {
  buildDistrictDirectorySortHref,
  filterAndSortDistrictDirectory,
  parseDistrictDirectorySearch,
  type DistrictDirectoryRow,
  type DistrictDirectorySearch,
  type DistrictDirectorySort,
} from '@/lib/district-directory';
import { formatDecimal, formatInteger } from '@/lib/format';
import { DEFAULT_LOCALE, localizePath, localizePathname, type Locale } from '@/lib/i18n/locales';
import { createDistrictTranslator } from '@/lib/i18n/districts';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { appRoutes } from '@/lib/routes';
import type { DistrictSeoRow } from '@/lib/seo-districts';

type DistrictDirectoryProps = {
  rows: readonly DistrictSeoRow[];
  search?: DistrictDirectorySearch;
  locale?: Locale;
};

function valueOrNoData(value: number | null, formatter: () => string, t: ReturnType<typeof createDistrictTranslator>): string {
  return value === null ? t('district.format.noData') : formatter();
}

export function DistrictDirectory({
  rows,
  search: rawSearch,
  locale = DEFAULT_LOCALE,
}: DistrictDirectoryProps) {
  const t = createDistrictTranslator(locale);
  const units = getActivityIndexUnits(locale);
  const search = parseDistrictDirectorySearch(rawSearch as Record<string, unknown> | undefined);
  const basePath = appRoutes.statsBarrios();
  const localizedBasePath = localizePathname(basePath, locale);
  const sorted = filterAndSortDistrictDirectory(rows, search);
  const activeSort = search.sort ?? 'activityPerStation';
  const activeDirection = search.dir ?? (activeSort === 'name' ? 'asc' : 'desc');
  const hasActiveFilters = Boolean(search.q || search.sort || search.dir);
  const compareHref = (slug: string) =>
    localizePath(
      `${appRoutes.compare()}?dimension=districts&left=${encodeURIComponent(slug)}&right=city-average`,
      locale,
    );

  const renderSortHeader = (key: DistrictDirectorySort, label: string, className = '') => {
    const state = buildDistrictDirectorySortHref(basePath, search, key);
    const isActive = state.active;
    const direction = isActive
      ? activeDirection
      : key === 'name'
        ? 'asc'
        : 'desc';
    const ariaSort = isActive
      ? direction === 'asc'
        ? 'ascending'
        : 'descending'
      : 'none';
    const nextLabel = state.nextDirection === 'asc'
      ? t('district.hub.directory.sortAsc')
      : t('district.hub.directory.sortDesc');
    return (
      <th
        scope="col"
        aria-sort={ariaSort}
        className={`py-2 pr-3 align-bottom ${className}`}
      >
        <TrackedLink
          href={localizePath(state.href, locale)}
          className="inline-flex items-center gap-1 font-bold uppercase tracking-[0.1em] text-[var(--muted)] hover:text-[var(--foreground)]"
          navigationEvent={{
            source: 'district_directory_sort',
            destination: 'stats_barrios',
            sourceRole: 'hub',
            destinationRole: 'hub',
            transitionKind: 'within_public',
          }}
          aria-label={t('district.hub.directory.sortBy', { column: label })}
          title={`${label} · ${nextLabel}`}
        >
          <span>{label}</span>
          <span aria-hidden="true">{isActive ? (direction === 'asc' ? '↑' : '↓') : '↕'}</span>
        </TrackedLink>
      </th>
    );
  };

  const mobileLabel = t('district.hub.directory.sort.label');

  return (
    <section className="ui-section-card" aria-labelledby="district-directory-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-3xl">
          <h2 id="district-directory-heading" className="text-xl font-black text-[var(--foreground)]">
            {t('district.hub.directory.heading')}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">
            {t('district.hub.directory.intro')}
          </p>
        </div>
        <span className="ui-chip" role="status" aria-live="polite">
          {t(
            sorted.length === 1
              ? 'district.hub.directory.results.one'
              : 'district.hub.directory.results.other',
            { count: formatInteger(sorted.length, locale) },
          )}
        </span>
      </div>

      <form
        method="get"
        action={localizedBasePath}
        className="mt-4 grid gap-3 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/50 p-3 sm:grid-cols-2 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_minmax(0,1.1fr)_auto]"
        role="search"
      >
        <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          {t('district.hub.directory.search.label')}
          <input
            type="search"
            name="q"
            defaultValue={search.q ?? ''}
            maxLength={80}
            placeholder={t('district.hub.directory.search.placeholder')}
            className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          />
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          {mobileLabel}
          <select
            name="sort"
            defaultValue={activeSort}
            className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            {(
              [
                'activityPerStation',
                'activityTotal',
                'activityPer100Anchors',
                'stations',
                'bikes',
                'anchors',
                'problems',
                'name',
              ] as const
            ).map((key) => (
              <option key={key} value={key}>
                {t(`district.hub.sort.${key === 'activityPer100Anchors' ? 'activityPer100Anchors' : key}`)}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-col gap-1 text-xs font-semibold text-[var(--muted)]">
          {t('district.hub.directory.dir.label')}
          <select
            name="dir"
            defaultValue={activeDirection}
            className="min-h-11 w-full rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-sm text-[var(--foreground)] outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
          >
            <option value="desc">{t('district.hub.directory.dir.desc')}</option>
            <option value="asc">{t('district.hub.directory.dir.asc')}</option>
          </select>
        </label>
        <div className="flex flex-wrap items-end gap-2">
          <button type="submit" className="ui-primary-button min-h-11">
            {t('district.hub.directory.apply')}
          </button>
          {hasActiveFilters ? (
            <TrackedLink
              href={localizedBasePath}
              className="ui-inline-action min-h-11"
              navigationEvent={{
                source: 'district_directory_clear',
                destination: 'stats_barrios',
                sourceRole: 'hub',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              {t('district.hub.directory.search.clear')}
            </TrackedLink>
          ) : null}
        </div>
      </form>

      {sorted.length === 0 ? (
        <EmptyStateCard
          title={t('district.hub.directory.empty.title')}
          description={t('district.hub.directory.empty.body')}
          actionSlot={
            <TrackedLink href={localizedBasePath} className="ui-inline-action">
              {t('district.hub.directory.empty.clear')}
            </TrackedLink>
          }
        />
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[1080px] border-collapse text-left text-xs">
            <caption className="sr-only">
              {t('district.hub.directory.caption')}
            </caption>
            <thead>
              <tr className="border-b border-[var(--border)] text-[11px] text-[var(--muted)]">
                <th scope="col" className="py-2 pr-3 align-bottom font-bold uppercase tracking-[0.1em]">
                  {t('district.hub.directory.col.rank')}
                </th>
                <th scope="col" className="py-2 pr-3 align-bottom">
                  <TrackedLink
                    href={localizePath(
                      buildDistrictDirectorySortHref(basePath, search, 'name').href,
                      locale,
                    )}
                    className="inline-flex items-center gap-1 font-bold uppercase tracking-[0.1em] text-[var(--muted)] hover:text-[var(--foreground)]"
                    navigationEvent={{
                      source: 'district_directory_sort',
                      destination: 'stats_barrios',
                      sourceRole: 'hub',
                      destinationRole: 'hub',
                      transitionKind: 'within_public',
                    }}
                  >
                    <span>{t('district.hub.directory.col.district')}</span>
                    <span aria-hidden="true" className={activeSort === 'name' ? '' : 'opacity-50'}>
                      {activeSort === 'name' ? (activeDirection === 'asc' ? '↑' : '↓') : '↕'}
                    </span>
                  </TrackedLink>
                </th>
                {renderSortHeader('stations', t('district.hub.directory.col.stations'))}
                {renderSortHeader('bikes', t('district.hub.directory.col.bikes'))}
                {renderSortHeader('anchors', t('district.hub.directory.col.anchors'))}
                {renderSortHeader('problems', t('district.hub.directory.col.problems'))}
                {renderSortHeader('activityPerStation', t('district.hub.directory.col.activityPerStation'))}
                {renderSortHeader('activityTotal', t('district.hub.directory.col.activityTotal'))}
                {renderSortHeader('activityPer100Anchors', t('district.hub.directory.col.activityPer100'))}
                <th scope="col" className="py-2 pr-3 align-bottom font-bold uppercase tracking-[0.1em]">
                  {t('district.hub.directory.col.occupancy')}
                </th>
                <th scope="col" className="py-2 align-bottom font-bold uppercase tracking-[0.1em]">
                  {t('district.hub.directory.col.actions')}
                </th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((entry, index) => (
                <DistrictDirectoryTableRow
                  key={entry.row.slug}
                  entry={entry}
                  rank={index + 1}
                  locale={locale}
                  compareHref={compareHref(entry.row.slug)}
                  unitsPerDay={units.perDay}
                />
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function DistrictDirectoryTableRow({
  entry,
  rank,
  locale,
  compareHref,
  unitsPerDay,
}: {
  entry: DistrictDirectoryRow;
  rank: number;
  locale: Locale;
  compareHref: string;
  unitsPerDay: string;
}) {
  const t = createDistrictTranslator(locale);
  const formatActivity = (value: number | null) =>
    valueOrNoData(
      value,
      () => `${formatDecimal(value, locale)} ${unitsPerDay}`,
      t,
    );
  return (
    <tr className="border-b border-[var(--border)]/60 align-middle">
      <td className="py-3 pr-3 tabular-nums text-[var(--muted)]">{rank}</td>
      <th scope="row" className="py-3 pr-3 font-semibold text-[var(--foreground)]">
        <TrackedLink
          href={localizePath(appRoutes.districtDetail(entry.row.slug), locale)}
          className="hover:text-[var(--primary)]"
          navigationEvent={{
            source: 'district_directory',
            destination: 'district_detail',
            sourceRole: 'hub',
            destinationRole: 'detail',
            transitionKind: 'within_public',
          }}
        >
          {entry.row.name}
        </TrackedLink>
        <span className="mt-0.5 block text-[11px] font-normal text-[var(--muted)]">
          {entry.row.slug}
        </span>
      </th>
      <td className="py-3 pr-3 tabular-nums text-[var(--foreground)]">
        {formatInteger(entry.row.stationCount, locale)}
      </td>
      <td className="py-3 pr-3 tabular-nums text-[var(--foreground)]">
        {formatInteger(entry.row.bikesAvailable, locale)}
      </td>
      <td className="py-3 pr-3 tabular-nums text-[var(--foreground)]">
        {formatInteger(entry.row.anchorsFree, locale)}
      </td>
      <td className="py-3 pr-3 tabular-nums text-[var(--foreground)]">
        {valueOrNoData(
          entry.availabilityRisk,
          () => `${formatDecimal(entry.availabilityRisk, locale)} h`,
          t,
        )}
      </td>
      <td className="py-3 pr-3 tabular-nums text-[var(--foreground)]">
        {formatActivity(entry.activityPerStation)}
      </td>
      <td className="py-3 pr-3 tabular-nums text-[var(--foreground)]">
        {formatActivity(entry.activityTotal)}
      </td>
      <td className="py-3 pr-3 tabular-nums text-[var(--foreground)]">
        {valueOrNoData(
          entry.activityPer100Anchors,
          () => `${formatDecimal(entry.activityPer100Anchors, locale)} ${unitsPerDay}`,
          t,
        )}
      </td>
      <td className="py-3 pr-3 tabular-nums text-[var(--foreground)]">
        {valueOrNoData(
          entry.occupancy,
          () => `${formatDecimal((entry.occupancy ?? 0) * 100, locale)}%`,
          t,
        )}
      </td>
      <td className="py-3">
        <div className="flex flex-wrap gap-2">
          <TrackedLink
            href={localizePath(appRoutes.districtDetail(entry.row.slug), locale)}
            className="ui-inline-action min-h-0 px-2.5 py-1.5 text-[11px]"
            navigationEvent={{
              source: 'district_directory',
              destination: 'district_detail',
              sourceRole: 'hub',
              destinationRole: 'detail',
              transitionKind: 'within_public',
            }}
          >
            {t('district.hub.directory.actions.view')}
          </TrackedLink>
          <TrackedLink
            href={compareHref}
            className="ui-inline-action min-h-0 px-2.5 py-1.5 text-[11px]"
            navigationEvent={{
              source: 'district_directory',
              destination: 'compare',
              sourceRole: 'hub',
              destinationRole: 'hub',
              transitionKind: 'within_public',
            }}
          >
            {t('district.hub.directory.actions.compare')}
          </TrackedLink>
        </div>
      </td>
    </tr>
  );
}
