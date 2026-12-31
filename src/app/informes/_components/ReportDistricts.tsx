import { formatInteger, formatPercent } from '@/lib/format';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';
import type { DistrictMonthSummary, MonthlyReport } from '@/lib/monthly-report';
import { getActivityIndexUnits } from '@/lib/product-copy';

type ReportDistrictsProps = {
  report: MonthlyReport;
  locale?: Locale;
  id?: string;
};

function maxOf(districts: DistrictMonthSummary[], selector: (district: DistrictMonthSummary) => number): number {
  return Math.max(1, ...districts.map((district) => selector(district)));
}

function DistrictList({
  districts,
  metric,
  metricLabel,
  detail,
  tone,
  locale,
}: {
  districts: DistrictMonthSummary[];
  metric: (district: DistrictMonthSummary) => number;
  metricLabel: (district: DistrictMonthSummary) => string;
  detail?: (district: DistrictMonthSummary) => string;
  tone: 'primary' | 'muted' | 'warning';
  locale: Locale;
}) {
  const t = createReportTranslator(locale);
  const max = maxOf(districts, metric);
  const indicatorClass =
    tone === 'primary' ? 'bg-[var(--primary)]' : tone === 'warning' ? 'bg-[var(--warning)]' : 'bg-[var(--muted)]';

  if (districts.length === 0) {
    return <p className="mt-4 text-sm text-[var(--muted)]">{t('report.districts.empty')}</p>;
  }

  return (
    <div className="mt-4 space-y-3">
      {districts.map((district) => (
        <div key={district.district}>
          <div className="mb-1 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[var(--foreground)]">{district.district}</span>
            <span className="font-bold text-[var(--muted)]">{metricLabel(district)}</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--secondary)]">
            <div
              className={`h-full rounded-full ${indicatorClass}`}
              style={{ width: `${Math.max(6, Math.round((metric(district) / max) * 100))}%` }}
            />
          </div>
          <p className="mt-1 text-[11px] text-[var(--muted)]">
            {t('report.districts.meta', {
              stations: district.stations,
              occupancy: formatPercent(district.avgOccupancy),
            })}
          </p>
          {detail ? (
            <p className="mt-0.5 text-[11px] text-[var(--muted)]">{detail(district)}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}

export function ReportDistricts({ report, locale = DEFAULT_LOCALE, id = 'barrios' }: ReportDistrictsProps) {
  const { mostActive, leastActive, undersupplied } = report.districts;
  const t = createReportTranslator(locale);
  const activityIndexUnits = getActivityIndexUnits(locale);

  return (
    <section id={id} className="grid scroll-mt-24 gap-4 xl:grid-cols-3">
      <article className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.districts.mostActive.title')}</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">{t('report.districts.mostActive.intro')}</p>
        <DistrictList
          districts={mostActive}
          locale={locale}
          metric={(district) => district.demandScore}
          metricLabel={(district) =>
            `${formatInteger(district.demandScore, locale)} ${activityIndexUnits.total}`
          }
          tone="primary"
        />
      </article>

      <article className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.districts.leastActive.title')}</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">{t('report.districts.leastActive.intro')}</p>
        <DistrictList
          districts={leastActive}
          locale={locale}
          metric={(district) => district.demandScore}
          metricLabel={(district) =>
            `${formatInteger(district.demandScore, locale)} ${activityIndexUnits.total}`
          }
          tone="muted"
        />
      </article>

      <article className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">
          {t('report.districts.undersupplied.title')}
        </h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('report.districts.undersupplied.intro')}
        </p>
        <DistrictList
          districts={undersupplied}
          locale={locale}
          metric={(district) => district.frictionRate}
          metricLabel={(district) =>
            t('report.districts.frictionMetric', {
              percent: formatPercent(district.frictionRate),
            })
          }
          detail={(district) => {
            const emptyRate = district.totalHours > 0 ? district.emptyHours / district.totalHours : 0;
            const fullRate = district.totalHours > 0 ? district.fullHours / district.totalHours : 0;
            return t('report.districts.frictionDetail', {
              empty: formatPercent(emptyRate),
              full: formatPercent(fullRate),
            });
          }}
          tone="warning"
        />
      </article>
    </section>
  );
}
