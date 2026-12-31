import { TrackedLink } from '@/app/_components/TrackedLink';
import { formatInteger, formatPercent } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';
import { appRoutes } from '@/lib/routes';
import type { MonthlyReport } from '@/lib/monthly-report';
import { getActivityIndexUnits } from '@/lib/product-copy';

type ReportRedistributionProps = {
  report: MonthlyReport;
  locale?: Locale;
  id?: string;
};

/**
 * Proxy mensual de la eficacia de la redistribucion. La base de datos no
 * registra los movimientos de los operarios, asi que senalamos las estaciones
 * con mucha rotacion que siguen acumulando horas sin servicio: son las que la
 * redistribucion (natural u operada) no esta resolviendo.
 */
export function ReportRedistribution({
  report,
  locale = DEFAULT_LOCALE,
  id = 'redistribucion',
}: ReportRedistributionProps) {
  const { redistribution } = report;
  const t = createReportTranslator(locale);
  const activityIndexUnits = getActivityIndexUnits(locale);
  const frictionHours = redistribution.emptyHours + redistribution.fullHours;
  const emptyRate =
    frictionHours > 0 ? (redistribution.emptyHours / frictionHours) * redistribution.networkFrictionRate : 0;
  const fullRate =
    frictionHours > 0 ? (redistribution.fullHours / frictionHours) * redistribution.networkFrictionRate : 0;

  return (
    <section id={id} className="ui-section-card scroll-mt-24">
      <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.redistribution.title')}</h2>
      <p className="mt-1 text-sm text-[var(--muted)]">
        {t('report.redistribution.summary', {
          rate: formatPercent(redistribution.networkFrictionRate),
          empty: formatPercent(emptyRate),
          full: formatPercent(fullRate),
          rotation: formatInteger(redistribution.rotation, locale),
          units: activityIndexUnits.total,
        })}
      </p>
      <p className="mt-1 text-xs text-[var(--muted)]">{redistribution.note}</p>

      {redistribution.ineffectiveStations.length === 0 ? (
        <p className="mt-4 text-sm text-[var(--muted)]">
          {t('report.redistribution.empty')}
        </p>
      ) : (
        <ul className="mt-4 grid gap-2 md:grid-cols-2">
          {redistribution.ineffectiveStations.map((spot, index) => (
            <li
              key={spot.stationId}
              className="flex items-center justify-between gap-3 rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-4 py-3"
            >
              <div className="flex min-w-0 items-center gap-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[var(--primary)]/15 text-[11px] font-bold text-[var(--primary)]">
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <TrackedLink
                    href={appRoutes.dashboardStation(spot.stationId)}
                    className="block truncate text-sm font-semibold text-[var(--foreground)] hover:underline"
                  >
                    {spot.stationName}
                  </TrackedLink>
                  <p className="mt-0.5 text-[11px] text-[var(--muted)]">
                    {spot.district ? `${spot.district} · ` : ''}
                    {t('report.redistribution.item', {
                      rotation: formatInteger(spot.rotation, locale),
                      units: activityIndexUnits.total,
                      rate: formatPercent(spot.frictionRate),
                    })}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-bold text-[var(--foreground)]">
                {formatInteger(spot.frictionHours, locale)} h
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
