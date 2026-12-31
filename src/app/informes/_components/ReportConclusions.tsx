import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { createReportTranslator } from '@/lib/i18n/reports';
import type { MonthlyReport } from '@/lib/monthly-report';
import { getActivityIndexUnits } from '@/lib/product-copy';
import { uniqueStrings } from '@/app/informes/_components/report-model';

type ReportConclusionsProps = {
  report: MonthlyReport;
  locale?: Locale;
  id?: string;
};

export function ReportConclusions({ report, locale = DEFAULT_LOCALE, id = 'conclusiones' }: ReportConclusionsProps) {
  const { recommendations, highlights, weekdayWeekendProfile, monthlyConclusions } = report;
  const t = createReportTranslator(locale);
  const activityIndexUnits = getActivityIndexUnits(locale);

  const weekPattern =
    weekdayWeekendProfile.dominantPeriod === 'weekday'
      ? t('report.conclusions.weekPattern.weekday', {
          weekday: weekdayWeekendProfile.weekday.avgDemand.toFixed(1),
          weekend: weekdayWeekendProfile.weekend.avgDemand.toFixed(1),
          unit: activityIndexUnits.perDay,
        })
      : weekdayWeekendProfile.dominantPeriod === 'weekend'
        ? t('report.conclusions.weekPattern.weekend', {
            weekday: weekdayWeekendProfile.weekday.avgDemand.toFixed(1),
            weekend: weekdayWeekendProfile.weekend.avgDemand.toFixed(1),
            unit: activityIndexUnits.perDay,
          })
        : null;

  // Primero las conclusiones concretas del mes (franja, barrio, día atípico),
  // después el patrón semanal y por último las recomendaciones generales.
  const conclusions = uniqueStrings([
    ...monthlyConclusions,
    ...(weekPattern ? [weekPattern] : []),
    ...recommendations,
  ]);

  return (
    <section id={id} className="grid scroll-mt-24 gap-4 xl:grid-cols-2">
      <article className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.conclusions.title')}</h2>
        <p className="mt-1 text-sm text-[var(--muted)]">
          {t('report.conclusions.intro')}
        </p>

        {conclusions.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--muted)]">{t('report.conclusions.empty')}</p>
        ) : (
          <ol className="mt-4 space-y-3 text-sm text-[var(--muted)]">
            {conclusions.map((conclusion, index) => (
              <li
                key={`${conclusion}-${index}`}
                className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-4 py-3"
              >
                <span className="mr-2 inline-flex h-5 w-5 items-center justify-center rounded-full bg-[var(--primary)]/15 text-[10px] font-bold text-[var(--primary)]">
                  {index + 1}
                </span>
                {conclusion}
              </li>
            ))}
          </ol>
        )}
      </article>

      <article className="ui-section-card">
        <h2 className="text-xl font-black text-[var(--foreground)]">{t('report.conclusions.highlightsTitle')}</h2>
        {highlights.length === 0 ? (
          <p className="mt-4 text-sm text-[var(--muted)]">{t('report.conclusions.highlightsEmpty')}</p>
        ) : (
          <div className="mt-4 space-y-3">
            {highlights.map((item) => (
              <article
                key={`${item.title}-${item.detail}`}
                className="rounded-lg border border-[var(--border)] bg-[var(--secondary)] px-4 py-3"
              >
                <p className="text-sm font-semibold text-[var(--foreground)]">{item.title}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">{item.detail}</p>
              </article>
            ))}
          </div>
        )}
      </article>
    </section>
  );
}
