import { MetricEvidence } from '@/app/_components/MetricEvidence';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { buildObservatoryEvent } from '@/lib/analytics';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  createReportTranslator,
  localizeComparisonPeriodLabel,
  localizeCoverageLabel,
} from '@/lib/i18n/reports';
import {
  evaluateCoverage,
  type CoverageEvaluation,
} from '@/lib/metric-registry-coverage';
import { formatMonthLabel } from '@/lib/months';
import type { MonthlyReport } from '@/lib/monthly-report';
import { appRoutes } from '@/lib/routes';

type ReportSummaryProps = {
  report: MonthlyReport;
  locale?: Locale;
  coverageState?: Pick<CoverageEvaluation, 'state' | 'label' | 'description'>;
  id?: string;
};

const TONE_CLASSES: Record<MonthlyReport['balance']['tone'], string> = {
  up: 'border-[var(--success)]/40 bg-[var(--success)]/10',
  down: 'border-[var(--warning)]/40 bg-[var(--warning)]/10',
  neutral: 'border-[var(--border)] bg-[var(--secondary)]',
  unknown: 'border-[var(--border)] bg-[var(--secondary)]',
};

export function ReportSummary({
  report,
  locale = DEFAULT_LOCALE,
  coverageState,
  id = 'resumen',
}: ReportSummaryProps) {
  const t = createReportTranslator(locale);
  const monthLabel = formatMonthLabel(report.monthKey, locale);
  const { balance, comparison, coverage, headline } = report;
  const resolvedCoverageState =
    coverageState ??
    evaluateCoverage(
      {
        coveredDays: coverage.coveredDays,
        expectedDays: coverage.expectedDays,
        sampleCount: headline.sampleCount,
        activeStations: headline.activeStations,
        isClosed: coverage.isClosed,
      },
      { locale },
    );
  const coverageNote =
    coverage.expectedDays > 0
      ? t('report.summary.coverage', {
          covered: coverage.coveredDays,
          expected: coverage.expectedDays,
          label: localizeCoverageLabel(coverage.label, locale),
        })
      : t('report.summary.noCoverageDays');
  const comparisonPeriod = localizeComparisonPeriodLabel(comparison.periodLabel, locale);
  const narrativeKey = (value: string) => value.trim().toLocaleLowerCase();
  const summaryIsDuplicate =
    narrativeKey(report.summary) === narrativeKey(balance.headline) ||
    narrativeKey(report.summary) === narrativeKey(balance.detail);

  return (
    <section id={id} className="ui-section-card scroll-mt-24">
      <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
        {t('report.summary.eyebrow')}
      </p>
      <h2 className="mt-2 text-xl font-black text-[var(--foreground)]">
        {t('report.summary.title', { month: monthLabel })}
      </h2>

      <div className={`mt-4 rounded-xl border px-4 py-3 ${TONE_CLASSES[balance.tone]}`}>
        <p className="text-base font-bold text-[var(--foreground)]">{balance.headline}</p>
        <p className="mt-1 text-xs text-[var(--muted)]">{balance.detail}</p>
      </div>

      {!summaryIsDuplicate ? (
        <p className="mt-4 text-sm leading-6 text-[var(--muted)]">{report.summary}</p>
      ) : null}
      <p className="mt-2 text-xs text-[var(--muted)]">
        {coverageNote}
        {comparison.isComparable
          ? t('report.summary.comparison', { period: comparisonPeriod })
          : ''}
      </p>

      {resolvedCoverageState.state === 'insufficient' ||
      resolvedCoverageState.state === 'provisional' ? (
        <div
          role="status"
          className="mt-4 rounded-lg border border-[var(--warning)]/50 bg-[var(--warning)]/10 px-4 py-3"
        >
          <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
            {t('report.coverageState.title')}
          </p>
          <p className="mt-1 text-sm font-semibold text-[var(--foreground)]">
            {resolvedCoverageState.label}
          </p>
          <p className="mt-1 text-xs text-[var(--muted)]">
            {resolvedCoverageState.description}
          </p>
        </div>
      ) : null}

      {locale === DEFAULT_LOCALE ? (
        <MetricEvidence
          type="estimado"
          coverage={`${coverage.coveredDays} de ${coverage.expectedDays} días`}
          window={monthLabel}
          limitation="Índice para comparar actividad entre meses; no equivale a viajes oficiales."
        />
      ) : (
        <p className="mt-3 text-xs leading-relaxed text-[var(--muted)]">
          <span className="font-semibold text-[var(--foreground)]">
            {t('report.summary.evidence.type')}.
          </span>{' '}
          {t('report.summary.evidence.text', {
            coverage: t('report.summary.evidence.coverage', {
              covered: coverage.coveredDays,
              expected: coverage.expectedDays,
            }),
            window: monthLabel,
          })}{' '}
          {t('report.summary.evidence.limitation')}{' '}
          <TrackedLink
            href={appRoutes.methodology()}
            trackingEvent={buildObservatoryEvent('observatory_evidence_opened', {
              surface: 'public',
              routeKey: 'metric_evidence',
              source: 'metric_evidence',
            })}
            className="underline underline-offset-2 hover:text-[var(--foreground)]"
          >
            {t('report.summary.evidence.methodology')}
          </TrackedLink>
        </p>
      )}
    </section>
  );
}
