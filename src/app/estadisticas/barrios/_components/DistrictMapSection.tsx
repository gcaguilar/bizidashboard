'use client';

import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { StationStatusBadge } from '@/components/ui/station-status';
import { formatInteger } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createDistrictTranslator } from '@/lib/i18n/districts';
import { appRoutes } from '@/lib/routes';
import type { DistrictMapStationRow } from '@/lib/district-directory';

const MapEngineLazy = lazy(() =>
  import('@/app/dashboard/_components/MapEngine').then((module) => ({
    default: module.MapEngine,
  })),
);

type DistrictMapSectionProps = {
  rows: DistrictMapStationRow[];
  title: string;
  description: string;
  tableTitle?: string;
  caption?: string;
  unavailableMessage?: string;
  showDistrictColumn?: boolean;
  locale?: Locale;
};

export function DistrictMapSection({
  rows,
  title,
  description,
  tableTitle,
  caption,
  unavailableMessage,
  showDistrictColumn = false,
  locale = DEFAULT_LOCALE,
}: DistrictMapSectionProps) {
  const t = createDistrictTranslator(locale);
  const stations = rows.map((row) => row.station);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const [isMapVisible, setIsMapVisible] = useState(false);

  useEffect(() => {
    if (isMapVisible || rows.length === 0) {
      return;
    }
    const node = mapContainerRef.current;
    if (!node || typeof IntersectionObserver === 'undefined') {
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setIsMapVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: '0px', threshold: 0.25 },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [isMapVisible, rows.length]);

  if (rows.length === 0) {
    return unavailableMessage ? (
      <section className="ui-section-card" aria-labelledby="district-map-heading">
        <h2 id="district-map-heading" className="text-xl font-black text-[var(--foreground)]">
          {title}
        </h2>
        <p className="mt-2 text-sm text-[var(--muted)]" role="status">
          {unavailableMessage}
        </p>
      </section>
    ) : null;
  }

  return (
    <section className="ui-section-card" aria-labelledby="district-map-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="district-map-heading" className="text-xl font-black text-[var(--foreground)]">
            {title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{description}</p>
        </div>
        <span className="ui-chip">
          {formatInteger(rows.length, locale)} {t('district.hub.directory.col.stations').toLowerCase()}
        </span>
      </div>

      <div
        ref={mapContainerRef}
        className="relative mt-4 h-[280px] overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--card)] sm:h-[340px]"
      >
        {isMapVisible ? (
          <Suspense
            fallback={
              <div
                role="status"
                aria-busy="true"
                className="flex h-full items-center justify-center px-4 text-center text-sm text-[var(--muted)]"
              >
                {t('district.map.loading')}
              </div>
            }
          >
            <MapEngineLazy stations={stations} colorScale="citizen" />
          </Suspense>
        ) : (
          <div
            role="status"
            className="flex h-full flex-col items-center justify-center gap-3 px-6 text-center text-sm text-[var(--muted)]"
          >
            <p>{t('district.map.deferred')}</p>
            <button
              type="button"
              className="ui-inline-action min-h-11"
              onClick={() => setIsMapVisible(true)}
            >
              {t('district.map.load')}
            </button>
          </div>
        )}
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[640px] border-collapse text-left text-xs">
          <caption className="sr-only">
            {caption ?? t('district.map.tableCaption')}
          </caption>
          <thead>
            <tr className="border-b border-[var(--border)] text-[11px] font-bold uppercase tracking-[0.1em] text-[var(--muted)]">
              <th scope="col" className="py-2 pr-3">
                {t('district.map.col.station')}
              </th>
              {showDistrictColumn ? (
                <th scope="col" className="py-2 pr-3">
                  {t('district.map.col.district')}
                </th>
              ) : null}
              <th scope="col" className="py-2 pr-3">
                {t('district.map.col.bikes')}
              </th>
              <th scope="col" className="py-2 pr-3">
                {t('district.map.col.anchors')}
              </th>
              <th scope="col" className="py-2">
                {t('district.map.col.status')}
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.station.id} className="border-b border-[var(--border)]/60">
                <th scope="row" className="py-2 pr-3 font-semibold text-[var(--foreground)]">
                  <TrackedLink
                    href={appRoutes.stationDetail(row.station.id)}
                    className="underline decoration-[var(--border)] underline-offset-2 hover:text-[var(--primary)]"
                    navigationEvent={{
                      source: 'district_map_table',
                      destination: 'station_detail',
                      sourceRole: 'detail',
                      destinationRole: 'detail',
                      transitionKind: 'within_public',
                    }}
                  >
                    {row.station.name}
                  </TrackedLink>
                </th>
                {showDistrictColumn ? (
                  <td className="py-2 pr-3 text-[var(--muted)]">
                    <TrackedLink
                      href={appRoutes.districtDetail(row.districtSlug)}
                      className="hover:text-[var(--primary)]"
                      navigationEvent={{
                        source: 'district_map_table',
                        destination: 'district_detail',
                        sourceRole: 'detail',
                        destinationRole: 'detail',
                        transitionKind: 'within_public',
                      }}
                    >
                      {row.districtName}
                    </TrackedLink>
                  </td>
                ) : null}
                <td className="py-2 pr-3 text-[var(--foreground)]">
                  {formatInteger(row.station.bikesAvailable, locale)}
                </td>
                <td className="py-2 pr-3 text-[var(--foreground)]">
                  {formatInteger(row.station.anchorsFree, locale)}
                </td>
                <td className="py-2">
                  <StationStatusBadge station={row.station} locale={locale} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tableTitle ? <p className="mt-2 text-xs text-[var(--muted)]">{tableTitle}</p> : null}
    </section>
  );
}
