import { formatInteger } from '@/lib/format';
import type { Locale } from '@/lib/i18n/locales';
import {
  createInsightTranslator,
  formatInsightMetricValueLocalized,
} from '@/lib/insights/ui-copy';
import type {
  InsightChart,
  InsightChartPoint,
  InsightMetricUnit,
} from '@/lib/insights/types';

/**
 * Un gráfico solo se muestra cuando trae puntos reales suficientes. Los puntos
 * sin etiqueta o con valores no finitos se descartan; con menos de dos puntos
 * no hay serie que representar y se devuelve `null`.
 */
export function sanitizeInsightChart(
  chart: InsightChart | null | undefined,
  minPoints = 2
): InsightChart | null {
  if (!chart) return null;
  if (chart.kind !== 'bar' && chart.kind !== 'line') return null;
  if (!Array.isArray(chart.points)) return null;

  const points: InsightChartPoint[] = [];
  for (const point of chart.points) {
    if (!point || typeof point.label !== 'string') continue;
    const label = point.label.trim();
    if (!label) continue;
    if (!Number.isFinite(point.value)) continue;
    const hasBaseline = point.baseline !== null && point.baseline !== undefined;
    if (hasBaseline && !Number.isFinite(point.baseline)) continue;
    points.push({
      ...point,
      label,
      value: Number(point.value),
      ...(hasBaseline ? { baseline: Number(point.baseline) } : {}),
    });
  }

  if (points.length < Math.max(1, minPoints)) return null;
  return { ...chart, points };
}

function shortValue(
  value: number,
  unit: InsightMetricUnit | undefined,
  locale: Locale
): string {
  if (!Number.isFinite(value)) return '—';
  if (unit === 'ratio') return `${Math.round(value * 100)}%`;
  if (unit === 'minutes' || unit === 'hour') {
    return formatInteger(Math.round(value), locale);
  }
  const abs = Math.abs(value);
  if (abs >= 100) return formatInteger(Math.round(value), locale);
  return Number.isInteger(value) ? formatInteger(value, locale) : value.toFixed(1);
}

function ChartTable({
  chart,
  locale,
  caption,
}: {
  chart: InsightChart;
  locale: Locale;
  caption: string;
}) {
  const t = createInsightTranslator(locale);
  const unit = chart.unit ?? 'index';
  const hasBaseline = chart.points.some(
    (point) => point.baseline !== null && point.baseline !== undefined
  );
  return (
    <details className="mt-3 rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
      <summary className="cursor-pointer text-xs font-semibold text-[var(--foreground)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--primary)]/40 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--background)]">
        {t('insight.chart.details')}
      </summary>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full min-w-[16rem] border-collapse text-left text-xs">
          <caption className="sr-only">{caption}</caption>
          <thead>
            <tr className="border-b border-[var(--border)] text-[var(--muted)]">
              <th scope="col" className="py-1 pr-3 font-semibold">
                {t('insight.chart.point')}
              </th>
              <th scope="col" className="py-1 pr-3 font-semibold">
                {t('insight.chart.value')}
              </th>
              {hasBaseline ? (
                <th scope="col" className="py-1 font-semibold">
                  {t('insight.chart.reference')}
                </th>
              ) : null}
            </tr>
          </thead>
          <tbody>
            {chart.points.map((point, index) => (
              <tr
                key={`${point.label}-${index}`}
                className="border-b border-[var(--border)]/60 last:border-b-0"
              >
                <th scope="row" className="py-1 pr-3 font-medium text-[var(--foreground)]">
                  {point.label}
                </th>
                <td className="py-1 pr-3 text-[var(--foreground)]">
                  {formatInsightMetricValueLocalized(point.value, unit, locale)}
                </td>
                {hasBaseline ? (
                  <td className="py-1 text-[var(--muted)]">
                    {point.baseline === null || point.baseline === undefined
                      ? '—'
                      : formatInsightMetricValueLocalized(point.baseline, unit, locale)}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

/**
 * Gráfico SVG accesible de la ficha. Usa variables del tema para mantener
 * contraste en claro y oscuro, y ofrece siempre una tabla de valores.
 */
export function InsightChartView({
  chart,
  locale,
}: {
  chart: InsightChart;
  locale: Locale;
}) {
  const t = createInsightTranslator(locale);
  const safeChart = sanitizeInsightChart(chart);
  if (!safeChart) return null;
  const points = safeChart.points;

  const width = 640;
  const height = 248;
  const margin = { top: 20, right: 18, bottom: 46, left: 48 };
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.top - margin.bottom;
  const allValues = points.flatMap((point) => [
    point.value,
    ...(point.baseline === null || point.baseline === undefined
      ? []
      : [point.baseline]),
  ]);
  const rawMax = Math.max(...allValues, 0);
  const rawMin = Math.min(...allValues, 0);
  const yMax = rawMax > 0 ? rawMax * 1.08 : 1;
  const yMin = rawMin < 0 ? rawMin * 1.1 : 0;
  const span = yMax - yMin || 1;
  const bottomY = margin.top + innerHeight;
  const yFor = (value: number) =>
    margin.top + innerHeight - ((value - yMin) / span) * innerHeight;
  const hasBaseline = points.some(
    (point) => point.baseline !== null && point.baseline !== undefined
  );
  const xCenterFor = (index: number) => {
    if (points.length <= 1) return margin.left + innerWidth / 2;
    return margin.left + (index / (points.length - 1)) * innerWidth;
  };
  const slotWidth = points.length > 0 ? innerWidth / points.length : innerWidth;
  const showLabel = (index: number) => {
    if (points.length <= 12) return true;
    if (index === 0 || index === points.length - 1) return true;
    return index % Math.ceil(points.length / 6) === 0;
  };
  const ticks = [yMin, yMin + span / 2, yMax];
  const caption = t('insight.chart.tableCaption', { title: safeChart.title });

  return (
    <figure className="ui-section-card">
      <figcaption className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <span className="text-lg font-black text-[var(--foreground)]">
          {safeChart.title}
        </span>
        {hasBaseline ? (
          <span className="flex flex-wrap items-center gap-3 text-xs text-[var(--muted)]">
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-3 rounded-sm bg-[var(--primary)]"
              />
              {t('insight.chart.current')}
            </span>
            <span className="inline-flex items-center gap-1">
              <span
                aria-hidden="true"
                className="inline-block h-2 w-3 rounded-sm bg-[var(--muted)] opacity-60"
              />
              {t('insight.chart.reference')}
            </span>
          </span>
        ) : null}
      </figcaption>
      <svg
        role="img"
        aria-label={t('insight.chart.aria', {
          title: safeChart.title,
          count: points.length,
        })}
        viewBox={`0 0 ${width} ${height}`}
        className="h-auto w-full overflow-visible"
        preserveAspectRatio="xMidYMid meet"
      >
        <desc>{caption}</desc>
        {ticks.map((tick) => {
          const y = yFor(tick);
          return (
            <g key={`tick-${tick}`}>
              <line
                x1={margin.left}
                x2={width - margin.right}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeWidth="1"
              />
              <text
                x={margin.left - 8}
                y={y + 4}
                textAnchor="end"
                fontSize="11"
                fill="var(--muted)"
              >
                {shortValue(tick, safeChart.unit, locale)}
              </text>
            </g>
          );
        })}

        {safeChart.kind === 'bar'
          ? points.map((point, index) => {
              const center = margin.left + slotWidth * (index + 0.5);
              const valueHeight = Math.max(1, bottomY - yFor(point.value));
              const baselineHeight =
                point.baseline === null || point.baseline === undefined
                  ? 0
                  : Math.max(1, bottomY - yFor(point.baseline));
              if (hasBaseline) {
                const barWidth = Math.max(4, slotWidth * 0.3);
                return (
                  <g key={`${point.label}-${index}`}>
                    <rect
                      x={center - barWidth - 1}
                      y={yFor(point.value)}
                      width={barWidth}
                      height={valueHeight}
                      rx="2"
                      fill="var(--primary)"
                    />
                    {point.baseline !== null && point.baseline !== undefined ? (
                      <rect
                        x={center + 1}
                        y={yFor(point.baseline)}
                        width={barWidth}
                        height={baselineHeight}
                        rx="2"
                        fill="var(--muted)"
                        opacity="0.55"
                      />
                    ) : null}
                  </g>
                );
              }
              const barWidth = Math.max(4, Math.min(46, slotWidth * 0.62));
              return (
                <rect
                  key={`${point.label}-${index}`}
                  x={center - barWidth / 2}
                  y={yFor(point.value)}
                  width={barWidth}
                  height={valueHeight}
                  rx="2"
                  fill="var(--primary)"
                />
              );
            })
          : null}

        {safeChart.kind === 'line'
          ? (() => {
              const valuePoints = points
                .map(
                  (point, index) =>
                    `${xCenterFor(index)},${yFor(point.value)}`
                )
                .join(' ');
              const baselinePoints = hasBaseline
                ? points
                    .map((point, index) =>
                      point.baseline === null || point.baseline === undefined
                        ? null
                        : `${xCenterFor(index)},${yFor(point.baseline)}`
                    )
                    .filter(Boolean)
                    .join(' ')
                : '';
              return (
                <g>
                  {baselinePoints ? (
                    <polyline
                      points={baselinePoints}
                      fill="none"
                      stroke="var(--muted)"
                      strokeWidth="2"
                      strokeDasharray="5 5"
                      opacity="0.65"
                    />
                  ) : null}
                  <polyline
                    points={valuePoints}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="2.5"
                  />
                  {points.length <= 31
                    ? points.map((point, index) => (
                        <circle
                          key={`${point.label}-${index}`}
                          cx={xCenterFor(index)}
                          cy={yFor(point.value)}
                          r="2.6"
                          fill="var(--primary)"
                        />
                      ))
                    : null}
                </g>
              );
            })()
          : null}

        {points.map((point, index) => {
          if (!showLabel(index)) return null;
          const x =
            safeChart.kind === 'bar'
              ? margin.left + slotWidth * (index + 0.5)
              : xCenterFor(index);
          return (
            <text
              key={`label-${point.label}-${index}`}
              x={x}
              y={height - 16}
              textAnchor="middle"
              fontSize="10.5"
              fill="var(--muted)"
            >
              {point.label}
            </text>
          );
        })}
      </svg>
      <p className="mt-2 text-xs leading-5 text-[var(--muted)]">
        {t('insight.chart.caption')}
      </p>
      <ChartTable chart={safeChart} locale={locale} caption={caption} />
    </figure>
  );
}

/**
 * Minigráfico para tarjetas. Misma regla: solo aparece con dos o más puntos
 * reales y mantiene alternativa textual en tabla.
 */
export function InsightChartPreview({
  chart,
  locale,
}: {
  chart: InsightChart;
  locale: Locale;
}) {
  const t = createInsightTranslator(locale);
  const safeChart = sanitizeInsightChart(chart);
  if (!safeChart) return null;
  const points = safeChart.points;
  const width = 280;
  const height = 88;
  const paddingX = 6;
  const paddingY = 8;
  const innerWidth = width - paddingX * 2;
  const innerHeight = height - paddingY * 2;
  const allValues = points.flatMap((point) => [
    point.value,
    ...(point.baseline === null || point.baseline === undefined
      ? []
      : [point.baseline]),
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
  const caption = t('insight.chart.tableCaption', { title: safeChart.title });

  return (
    <figure className="mt-3">
      <figcaption className="text-xs font-semibold text-[var(--muted)]">
        {safeChart.title}
      </figcaption>
      <svg
        role="img"
        aria-label={t('insight.chart.aria', {
          title: safeChart.title,
          count: points.length,
        })}
        viewBox={`0 0 ${width} ${height}`}
        className="mt-1 h-auto w-full overflow-visible"
        preserveAspectRatio="xMidYMid meet"
      >
        <desc>{caption}</desc>
        <line
          x1={paddingX}
          x2={width - paddingX}
          y1={paddingY + innerHeight}
          y2={paddingY + innerHeight}
          stroke="var(--border)"
          strokeWidth="1"
        />
        {safeChart.kind === 'bar'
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
        {safeChart.kind === 'line'
          ? (() => {
              const baselinePoints = hasBaseline
                ? points
                    .map((point, index) =>
                      point.baseline === null || point.baseline === undefined
                        ? null
                        : `${xFor(index)},${yFor(point.baseline)}`
                    )
                    .filter(Boolean)
                    .join(' ')
                : '';
              return (
                <g>
                  {baselinePoints ? (
                    <polyline
                      points={baselinePoints}
                      fill="none"
                      stroke="var(--muted)"
                      strokeWidth="1.5"
                      strokeDasharray="4 4"
                      opacity="0.65"
                    />
                  ) : null}
                  <polyline
                    points={linePoints}
                    fill="none"
                    stroke="var(--primary)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {points.length <= 31
                    ? points.map((point, index) => (
                        <circle
                          key={`${point.label}-${index}`}
                          cx={xFor(index)}
                          cy={yFor(point.value)}
                          r="2.2"
                          fill="var(--primary)"
                        />
                      ))
                    : null}
                </g>
              );
            })()
          : null}
      </svg>
      <ChartTable chart={safeChart} locale={locale} caption={caption} />
    </figure>
  );
}
