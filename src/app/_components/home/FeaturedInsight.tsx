import { TrackedLink } from '@/app/_components/TrackedLink';
import { localizeInsight } from '@/lib/i18n/insights';
import { useT } from '@/lib/i18n/use-locale';
import {
  createInsightTranslator,
  formatCoverageSummaryLocalized,
  formatInsightMetricValueLocalized,
  formatInsightVariationLocalized,
  localizeInsightChart,
} from '@/lib/insights/ui-copy';
import type { Insight, InsightChart } from '@/lib/insights/types';
import { appRoutes } from '@/lib/routes';

export type FeaturedInsightProps = {
  insight: Insight;
  monthKey: string;
};

function insightDetailHref(insight: Insight, monthKey: string): string {
  const monthMatch = /^(\d{4})-(0[1-9]|1[0-2])$/u.exec(monthKey ?? '');
  if (monthMatch) {
    return appRoutes.insight(monthMatch[1]!, monthMatch[2]!, insight.slug);
  }
  const periodMatch = /^(\d{4})-(0[1-9]|1[0-2])/u.exec(insight.periodStart ?? '');
  return appRoutes.insight(periodMatch?.[1] ?? '', periodMatch?.[2] ?? '', insight.slug);
}

function formatPeriodRange(insight: Insight): string {
  const start = typeof insight.periodStart === 'string' ? insight.periodStart.slice(0, 10) : '';
  const end = typeof insight.periodEnd === 'string' ? insight.periodEnd.slice(0, 10) : '';
  if (!start && !end) return '';
  return `${start} → ${end}`;
}

function sanitizeChart(chart: InsightChart | null | undefined): InsightChart | null {
  if (!chart || (chart.kind !== 'bar' && chart.kind !== 'line')) return null;
  if (!Array.isArray(chart.points)) return null;

  const points = chart.points.filter(
    (point) =>
      point &&
      typeof point.label === 'string' &&
      Number.isFinite(point.value) &&
      (point.baseline === undefined ||
        point.baseline === null ||
        Number.isFinite(point.baseline))
  );
  if (points.length < 2) return null;

  return {
    ...chart,
    points,
  };
}

function MiniInsightChart({
  chart,
  ariaLabel,
}: {
  chart: InsightChart;
  ariaLabel: string;
}) {
  const width = 280;
  const height = 88;
  const paddingX = 6;
  const paddingY = 8;
  const innerWidth = width - paddingX * 2;
  const innerHeight = height - paddingY * 2;
  const points = chart.points;
  const allValues = points.flatMap((point) => [
    point.value,
    ...(point.baseline === null || point.baseline === undefined ? [] : [point.baseline]),
  ]);
  const rawMin = Math.min(...allValues, 0);
  const rawMax = Math.max(...allValues, 0);
  const span = rawMax - rawMin || 1;
  const yFor = (value: number) =>
    paddingY + innerHeight - ((value - rawMin) / span) * innerHeight;
  const slotWidth = innerWidth / points.length;
  const xFor = (index: number) =>
    points.length <= 1
      ? paddingX + innerWidth / 2
      : paddingX + (index / (points.length - 1)) * innerWidth;
  const hasBaseline = points.some(
    (point) => point.baseline !== null && point.baseline !== undefined
  );
  const linePoints = points
    .map((point, index) => `${xFor(index)},${yFor(point.value)}`)
    .join(' ');

  return (
    <figure className="mt-3">
      <figcaption className="text-xs font-semibold text-[var(--muted)]">
        {chart.title}
      </figcaption>
      <svg
        role="img"
        aria-label={ariaLabel}
        viewBox={`0 0 ${width} ${height}`}
        className="mt-1 h-auto w-full overflow-visible"
        preserveAspectRatio="xMidYMid meet"
      >
        <line
          x1={paddingX}
          x2={width - paddingX}
          y1={paddingY + innerHeight}
          y2={paddingY + innerHeight}
          stroke="var(--border)"
          strokeWidth="1"
        />
        {chart.kind === 'bar'
          ? points.map((point, index) => {
              const center = paddingX + slotWidth * (index + 0.5);
              const barWidth = Math.max(3, slotWidth * 0.55);
              const baselineY =
                point.baseline === null || point.baseline === undefined
                  ? null
                  : yFor(point.baseline);
              return (
                <g key={`${point.label}-${index}`}>
                  <rect
                    x={center - barWidth / 2}
                    y={yFor(point.value)}
                    width={barWidth}
                    height={Math.max(1, paddingY + innerHeight - yFor(point.value))}
                    rx="2"
                    fill="var(--primary)"
                  />
                  {hasBaseline && baselineY !== null ? (
                    <line
                      x1={center - barWidth}
                      x2={center + barWidth}
                      y1={baselineY}
                      y2={baselineY}
                      stroke="var(--muted)"
                      strokeWidth="1.5"
                      opacity="0.65"
                    />
                  ) : null}
                </g>
              );
            })
          : null}
        {chart.kind === 'line' ? (
          <>
            <polyline
              points={linePoints}
              fill="none"
              stroke="var(--primary)"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {points.map((point, index) => (
              <circle
                key={`${point.label}-${index}`}
                cx={xFor(index)}
                cy={yFor(point.value)}
                r="2.5"
                fill="var(--primary)"
              />
            ))}
          </>
        ) : null}
      </svg>
    </figure>
  );
}

/**
 * Sección destacada de la portada extraída de `src/app/index.tsx`.
 * Conserva los enlaces, la analítica y los textos localizados es/en, y añade
 * la cifra y el minigráfico solo cuando el hallazgo trae datos reales.
 */
export function FeaturedInsight({ insight, monthKey }: FeaturedInsightProps) {
  const { locale, t } = useT();
  const insightT = createInsightTranslator(locale);
  const copy = localizeInsight(insight, locale);
  const title = copy.title?.trim() ? copy.title : insight.title;
  const summary = copy.summary?.trim() ? copy.summary : insight.summary;
  const coverageLabel = copy.coverageLabel?.trim()
    ? copy.coverageLabel
    : insight.coverage.label;
  const detailHref = insightDetailHref(insight, monthKey);
  const period = formatPeriodRange(insight);

  const hasValue = typeof insight.value === 'number' && Number.isFinite(insight.value);
  const hasVariation =
    typeof insight.variation === 'number' && Number.isFinite(insight.variation);
  const hasMetric = hasValue || hasVariation;

  const localizedChart = insight.chart && Array.isArray(insight.chart.points)
    ? localizeInsightChart(insight, locale)
    : null;
  const chart = sanitizeChart(localizedChart);
  const chartAriaLabel = chart
    ? insightT('insight.chart.aria', {
        title: chart.title,
        count: chart.points.length,
      })
    : '';

  return (
    <section className="ui-section-card" aria-labelledby="home-insight-title">
      <div
        className={
          hasMetric || chart
            ? 'grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,18rem)] lg:items-start'
            : undefined
        }
      >
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--muted)]">
            {t('home.insight.kicker')}
          </p>
          <h2
            id="home-insight-title"
            className="mt-2 text-xl font-black text-[var(--foreground)]"
          >
            {title}
          </h2>
          <p className="mt-2 text-sm leading-6 text-[var(--muted)]">{summary}</p>
          <p className="mt-2 text-xs text-[var(--muted)]">
            {t('home.insight.period', { period })}
            {' · '}
            {t('home.insight.coverage', { coverage: coverageLabel })}
          </p>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">
            {formatCoverageSummaryLocalized(insight.coverage, locale)}
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <TrackedLink
              className="ui-primary-button"
              href={detailHref}
              ctaEvent={{
                source: 'home_featured_insight',
                ctaId: 'open_insight',
                destination: 'insight_detail',
                sourceRole: 'home',
                destinationRole: 'detail',
                transitionKind: 'within_public',
              }}
            >
              {t('home.insight.more')}
            </TrackedLink>
            <TrackedLink
              className="ui-inline-action"
              href={appRoutes.insights()}
              ctaEvent={{
                source: 'home_featured_insight',
                ctaId: 'open_insights_index',
                destination: 'insights_index',
                sourceRole: 'home',
                destinationRole: 'hub',
                transitionKind: 'within_public',
              }}
            >
              {t('home.explore.city.link.insights')}
            </TrackedLink>
          </div>
        </div>

        {hasMetric || chart ? (
          <div className="flex min-w-0 flex-col gap-2">
            {hasMetric ? (
              <div
                className={
                  hasValue && hasVariation
                    ? 'grid gap-2 sm:grid-cols-2 lg:grid-cols-1'
                    : 'grid gap-2'
                }
              >
                {hasValue ? (
                  <div className="ui-surface-block">
                    <p className="stat-label">{insightT('insight.card.featuredData')}</p>
                    <p className="stat-value">
                      {formatInsightMetricValueLocalized(
                        insight.value,
                        insight.unit,
                        locale
                      )}
                    </p>
                  </div>
                ) : null}
                {hasVariation ? (
                  <div className="ui-surface-block">
                    <p className="stat-label">{insightT('insight.card.variation')}</p>
                    <p className="text-base font-semibold text-[var(--foreground)]">
                      {formatInsightVariationLocalized(
                        {
                          variation: insight.variation,
                          variationKind: insight.variationKind,
                          unit: insight.unit,
                        },
                        locale
                      )}
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
            {chart ? <MiniInsightChart chart={chart} ariaLabel={chartAriaLabel} /> : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
