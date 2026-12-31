'use client';

import type { RedistributionCopy } from './redistribution-copy';

export type RedistributionStat = {
  label: string;
  value: string;
  detail: string;
};

type RedistributionReadonlyStats = readonly RedistributionStat[];

const MISSING_VALUES = new Set(['', 'sin datos', 'no data', '—', '-']);

export function isMissingMetricValue(value: string | null | undefined): boolean {
  if (typeof value !== 'string') {
    return true;
  }
  return MISSING_VALUES.has(value.trim().toLowerCase());
}

export function RedistributionMetrics({
  stats,
  copy,
}: {
  stats: RedistributionReadonlyStats;
  copy: RedistributionCopy;
}) {
  const metrics = copy.metrics.map((metric, index) => {
    const rawValue = stats[index]?.value?.trim() ?? '';
    const missing = isMissingMetricValue(rawValue);
    return {
      ...metric,
      value: missing ? copy.metricMissing : rawValue,
      missing,
    };
  });

  return (
    <section className="ui-section-card" aria-labelledby="redistribution-metrics-title">
      <div className="max-w-4xl">
        <h2
          id="redistribution-metrics-title"
          className="text-xl font-black text-[var(--foreground)]"
        >
          {copy.metricsTitle}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[var(--muted)]">
          {copy.metricsIntro}
        </p>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        {metrics.map((metric) => (
          <article key={metric.label} className="ui-metric-card">
            <p className="stat-label">{metric.label}</p>
            <p
              className={`stat-value tabular-nums ${
                metric.missing ? 'text-[var(--muted)]' : 'text-[var(--foreground)]'
              }`}
            >
              {metric.value}
            </p>
            <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">{metric.detail}</p>
          </article>
        ))}
      </div>

      <p className="text-xs leading-relaxed text-[var(--muted)]">{copy.metricSourceNote}</p>
    </section>
  );
}
