import { useId } from 'react';
import type {
  ComparisonBand,
  ComparisonMetric,
  InteractiveComparisonOption,
} from '@/lib/comparison-hub';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { getComparePhase11Copy } from './compare-phase11-copy';

type BandSide = {
  option: InteractiveComparisonOption;
  side: 'A' | 'B';
  bands: ComparisonBand[];
};

function finiteValue(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function normalizedPercent(value: number | null, max: number): number {
  if (value === null || value <= 0 || max <= 0) {
    return 0;
  }
  return Math.max(0, Math.min(100, Math.round((value / max) * 100)));
}

function bandStatusMeta(status: ComparisonBand['status'], copy: ReturnType<typeof getComparePhase11Copy>) {
  switch (status) {
    case 'green':
      return { icon: '=', label: copy.statusGreen };
    case 'amber':
      return { icon: '!', label: copy.statusAmber };
    case 'red':
      return { icon: '×', label: copy.statusRed };
    default:
      return { icon: '?', label: copy.statusUnknown };
  }
}

function mergeBandSides(
  left: InteractiveComparisonOption,
  right: InteractiveComparisonOption,
): BandSide[] {
  return [
    { option: left, side: 'A', bands: left.bands ?? [] },
    { option: right, side: 'B', bands: right.bands ?? [] },
  ];
}

function getBandOrder(sides: BandSide[]): ComparisonBand[] {
  const byId = new Map<string, ComparisonBand>();
  for (const side of sides) {
    for (const band of side.bands) {
      if (!byId.has(band.id)) {
        byId.set(band.id, band);
      }
    }
  }
  return [...byId.values()];
}

function bandFor(side: BandSide, bandId: string): ComparisonBand | null {
  return side.bands.find((band) => band.id === bandId) ?? null;
}

function formatBandMetric(value: number | null, locale: Locale, fallback: string): string {
  if (value === null) return fallback;
  return new Intl.NumberFormat(locale === 'en' ? 'en-US' : 'es-ES', {
    maximumFractionDigits: 1,
  }).format(value);
}

function MetricsTable({
  left,
  right,
  copy,
}: {
  left: InteractiveComparisonOption;
  right: InteractiveComparisonOption;
  copy: ReturnType<typeof getComparePhase11Copy>;
}) {
  const leftMetrics = new Map((left.metrics ?? []).map((metric) => [metric.key, metric]));
  const rightMetrics = new Map((right.metrics ?? []).map((metric) => [metric.key, metric]));
  const keys = [
    ...(left.metrics ?? []).map((metric) => metric.key),
    ...(right.metrics ?? [])
      .map((metric) => metric.key)
      .filter((key) => !leftMetrics.has(key)),
  ];
  const hasMetrics = keys.length > 0;
  const hasReliability = left.reliabilityScore != null || right.reliabilityScore != null;
  const hasPrimary = left.primaryValue !== null || right.primaryValue !== null;

  if (!hasMetrics && !hasReliability && !hasPrimary) {
    return null;
  }

  const primaryLabel = left.primaryLabel || right.primaryLabel;
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[34rem] border-collapse text-left text-xs">
        <caption className="sr-only">{copy.metricsTableCaption}</caption>
        <thead>
          <tr className="border-b border-[var(--border)] text-[var(--muted)]">
            <th scope="col" className="py-2 pr-3 font-bold">
              {copy.metricColumn}
            </th>
            <th scope="col" className="py-2 pr-3 font-bold">
              {copy.sideAColumn}: {left.label}
            </th>
            <th scope="col" className="py-2 font-bold">
              {copy.sideBColumn}: {right.label}
            </th>
          </tr>
        </thead>
        <tbody>
          {hasPrimary ? (
            <tr className="border-b border-[var(--border)]/60 align-top">
              <th scope="row" className="py-2 pr-3 font-semibold text-[var(--foreground)]">
                {primaryLabel}
              </th>
              <td className="py-2 pr-3 text-[var(--foreground)]">
                {left.primaryValue === null ? copy.noData : left.primaryDisplay}
              </td>
              <td className="py-2 text-[var(--foreground)]">
                {right.primaryValue === null ? copy.noData : right.primaryDisplay}
              </td>
            </tr>
          ) : null}
          {hasReliability ? (
            <tr className="border-b border-[var(--border)]/60 align-top">
              <th scope="row" className="py-2 pr-3 font-semibold text-[var(--foreground)]">
                {copy.reliabilityLabel}
              </th>
              <td className="py-2 pr-3 text-[var(--foreground)]">
                {left.reliabilityScore == null
                  ? copy.noData
                  : `${Math.round(left.reliabilityScore * 100)}%`}
              </td>
              <td className="py-2 text-[var(--foreground)]">
                {right.reliabilityScore == null
                  ? copy.noData
                  : `${Math.round(right.reliabilityScore * 100)}%`}
              </td>
            </tr>
          ) : null}
          {keys.map((key) => {
            const leftMetric: ComparisonMetric | undefined = leftMetrics.get(key);
            const rightMetric: ComparisonMetric | undefined = rightMetrics.get(key);
            const label = leftMetric?.label ?? rightMetric?.label ?? key;
            return (
              <tr key={key} className="border-b border-[var(--border)]/60 align-top last:border-b-0">
                <th scope="row" className="py-2 pr-3 font-semibold text-[var(--foreground)]">
                  {label}
                  {(leftMetric?.hint ?? rightMetric?.hint) ? (
                    <span className="mt-0.5 block text-[11px] font-normal text-[var(--muted)]">
                      {leftMetric?.hint ?? rightMetric?.hint}
                    </span>
                  ) : null}
                </th>
                <td className="py-2 pr-3 text-[var(--foreground)]">
                  {leftMetric?.value ?? copy.noData}
                </td>
                <td className="py-2 text-[var(--foreground)]">
                  {rightMetric?.value ?? copy.noData}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

export function CompareVisualComparison({
  left,
  right,
  locale = DEFAULT_LOCALE,
}: {
  left: InteractiveComparisonOption;
  right: InteractiveComparisonOption;
  locale?: Locale;
}) {
  const copy = getComparePhase11Copy(locale);
  const headingId = `compare-visual-${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const primaryLabel = left.primaryLabel || right.primaryLabel;

  const primaryValues = [finiteValue(left.primaryValue), finiteValue(right.primaryValue)];
  const maxPrimary = Math.max(0, ...primaryValues.filter((value): value is number => value !== null));
  const hasPrimary = primaryValues.some((value) => value !== null);

  const reliabilityValues = [
    finiteValue(left.reliabilityScore),
    finiteValue(right.reliabilityScore),
  ];
  const hasReliability = reliabilityValues.some((value) => value !== null);

  const sides = mergeBandSides(left, right);
  const bandOrder = getBandOrder(sides);
  const hasEvolution = bandOrder.some((band) =>
    sides.some((side) => {
      const current = bandFor(side, band.id);
      return (
        current !== null &&
        current.sampleCount > 0 &&
        (finiteValue(current.avgBikes) !== null || finiteValue(current.avgAnchors) !== null)
      );
    }),
  );
  const maxBandBikes = Math.max(
    0,
    ...sides.flatMap((side) =>
      side.bands
        .map((band) => finiteValue(band.avgBikes))
        .filter((value): value is number => value !== null),
    ),
  );

  return (
    <section className="ui-section-card gap-4" aria-labelledby={headingId} data-testid="compare-visual">
      <div>
        <h3 id={headingId} className="text-lg font-black text-[var(--foreground)]">
          {copy.visualTitle}
        </h3>
        <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{copy.visualIntro}</p>
      </div>

      {hasPrimary ? (
        <figure className="space-y-3">
          <figcaption className="text-sm font-bold text-[var(--foreground)]">
            {copy.primaryChartTitle(primaryLabel)}
          </figcaption>
          <div
            role="img"
            aria-label={`${copy.primaryChartTitle(primaryLabel)}. ${copy.primaryChartDesc}`}
            className="space-y-3"
          >
            {[
              { option: left, side: 'A', value: primaryValues[0], display: left.primaryDisplay },
              { option: right, side: 'B', value: primaryValues[1], display: right.primaryDisplay },
            ].map((entry) => {
              const percent = normalizedPercent(entry.value, maxPrimary);
              return (
                <div key={entry.side}>
                  <div className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-[var(--foreground)]">
                      {entry.side} · {entry.option.label}
                    </span>
                    <span className="text-[var(--muted)]">
                      {entry.value === null ? copy.noData : entry.display}
                    </span>
                  </div>
                  <div className="mt-1 h-3 overflow-hidden rounded-full bg-[var(--border)]">
                    <div
                      className={
                        entry.side === 'A'
                          ? 'h-full rounded-full bg-[var(--primary)]'
                          : 'h-full rounded-full bg-[var(--foreground)] opacity-70'
                      }
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
          {hasReliability ? (
            <div className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
              <p className="text-xs font-bold text-[var(--foreground)]">
                {copy.reliabilityLabel}
              </p>
              <p className="mt-1 text-[11px] text-[var(--muted)]">{copy.reliabilityHint}</p>
              <div
                role="img"
                aria-label={`${copy.reliabilityLabel}: ${left.label} ${left.reliabilityScore == null ? copy.noData : `${Math.round(left.reliabilityScore * 100)}%`}, ${right.label} ${right.reliabilityScore == null ? copy.noData : `${Math.round(right.reliabilityScore * 100)}%`}`}
                className="mt-3 space-y-2"
              >
                {[
                  { side: 'A', option: left, value: reliabilityValues[0] },
                  { side: 'B', option: right, value: reliabilityValues[1] },
                ].map((entry) => {
                  const percent =
                    entry.value === null
                      ? 0
                      : Math.max(0, Math.min(100, Math.round(entry.value * 100)));
                  return (
                    <div key={entry.side}>
                      <div className="flex items-baseline justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--foreground)]">
                          {entry.side} · {entry.option.label}
                        </span>
                        <span className="text-[var(--muted)]">
                          {entry.value === null ? copy.noData : `${percent}%`}
                        </span>
                      </div>
                      <div className="mt-1 h-2 overflow-hidden rounded-full bg-[var(--border)]">
                        <div
                          className={
                            entry.side === 'A'
                              ? 'h-full rounded-full bg-[var(--primary)]'
                              : 'h-full rounded-full bg-[var(--foreground)] opacity-70'
                          }
                          style={{ width: `${percent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </figure>
      ) : null}

      <MetricsTable left={left} right={right} copy={copy} />

      <div className="border-t border-[var(--border)] pt-4">
        <h3 className="text-base font-black text-[var(--foreground)]">
          {copy.evolutionTitle}
        </h3>
        <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{copy.evolutionIntro}</p>
        {hasEvolution ? (
          <>
            <figure className="mt-3 space-y-3">
              <figcaption className="text-sm font-bold text-[var(--foreground)]">
                {copy.evolutionChartTitle(left.label, right.label)}
              </figcaption>
              <div className="flex flex-wrap gap-3 text-xs text-[var(--muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--primary)]" />
                  A · {left.label}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span aria-hidden="true" className="inline-block h-2.5 w-2.5 rounded-sm bg-[var(--foreground)] opacity-70" />
                  B · {right.label}
                </span>
              </div>
              <div
                role="img"
                aria-label={`${copy.evolutionChartTitle(left.label, right.label)}. ${copy.evolutionChartDesc}`}
                className="overflow-x-auto"
              >
                <div
                  className="grid min-w-[30rem] gap-2"
                  style={{ gridTemplateColumns: `repeat(${bandOrder.length}, minmax(4rem, 1fr))` }}
                >
                  {bandOrder.map((band) => (
                    <div key={band.id} className="flex min-w-0 flex-col items-stretch gap-1">
                      <div className="flex h-32 items-end justify-center gap-1">
                        {sides.map((side) => {
                          const current = bandFor(side, band.id);
                          const value = finiteValue(current?.avgBikes);
                          const percent = normalizedPercent(value, maxBandBikes);
                          return (
                            <div
                              key={side.side}
                              className="flex h-full w-1/3 items-end"
                              title={
                                current
                                  ? `${side.side} · ${band.label}: ${
                                      value === null ? copy.noData : formatBandMetric(value, locale, copy.noData)
                                    } ${copy.evolutionBikesLeft(side.side)}`
                                  : undefined
                              }
                            >
                              <div
                                className={
                                  side.side === 'A'
                                    ? 'w-full rounded-t-sm bg-[var(--primary)]'
                                    : 'w-full rounded-t-sm bg-[var(--foreground)] opacity-70'
                                }
                                style={{ height: `${percent}%` }}
                              />
                            </div>
                          );
                        })}
                      </div>
                      <span className="text-center text-[11px] font-semibold text-[var(--muted)]">
                        {band.label}
                      </span>
                      <span className="text-center text-[10px] text-[var(--muted)]">
                        {band.rangeLabel}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </figure>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[38rem] border-collapse text-left text-xs">
                <caption className="sr-only">
                  {copy.evolutionChartTitle(left.label, right.label)}
                </caption>
                <thead>
                  <tr className="border-b border-[var(--border)] text-[var(--muted)]">
                    <th scope="col" className="py-2 pr-3 font-bold">
                      {copy.evolutionBandColumn}
                    </th>
                    <th scope="col" className="py-2 pr-3 font-bold">
                      {copy.sideAColumn}: {left.label}
                    </th>
                    <th scope="col" className="py-2 font-bold">
                      {copy.sideBColumn}: {right.label}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bandOrder.map((band) => (
                    <tr key={band.id} className="border-b border-[var(--border)]/60 align-top last:border-b-0">
                      <th scope="row" className="py-2 pr-3 font-semibold text-[var(--foreground)]">
                        {band.label}
                        <span className="block text-[10px] font-normal text-[var(--muted)]">
                          {band.rangeLabel}
                        </span>
                      </th>
                      {sides.map((side) => {
                        const current = bandFor(side, band.id);
                        const status = bandStatusMeta(current?.status ?? 'unknown', copy);
                        const bikes = finiteValue(current?.avgBikes);
                        const anchors = finiteValue(current?.avgAnchors);
                        return (
                          <td key={side.side} className="py-2 pr-3 text-[var(--foreground)]">
                            <span className="block">
                              {copy.evolutionBikesLeft(side.side)}:{' '}
                              {bikes === null ? copy.noData : formatBandMetric(bikes, locale, copy.noData)}
                            </span>
                            <span className="block">
                              {copy.evolutionDocksLeft(side.side)}:{' '}
                              {anchors === null ? copy.noData : formatBandMetric(anchors, locale, copy.noData)}
                            </span>
                            <span className="mt-0.5 inline-flex items-center gap-1 text-[var(--muted)]">
                              <span aria-hidden="true">{status.icon}</span>
                              {copy.evolutionStatusLeft(side.side)}: {status.label}
                            </span>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : (
          <p className="mt-2 rounded-xl border border-dashed border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)]">
            {copy.evolutionUnavailable}
          </p>
        )}
      </div>

      <div className="grid gap-3 border-t border-[var(--border)] pt-4 md:grid-cols-3">
        <article className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
          <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--foreground)]">
            {copy.normalizationTitle}
          </h4>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{copy.normalizationBody}</p>
        </article>
        <article className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
          <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--foreground)]">
            {copy.directionTitle}
          </h4>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{copy.directionBody}</p>
        </article>
        <article className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
          <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[var(--foreground)]">
            {copy.noWinnerTitle}
          </h4>
          <p className="mt-1 text-xs leading-5 text-[var(--muted)]">{copy.noWinnerBody}</p>
        </article>
      </div>
    </section>
  );
}
