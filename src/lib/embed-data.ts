import {
  describeInsightVariation,
  formatCoverageSummary,
  formatInsightMetricValue,
  formatInsightPeriod,
  formatInsightVariation,
  INSIGHT_TYPE_LABELS,
} from '@/lib/insights/copy';
import { getArchivedInsight } from '@/lib/insights/archive';
import { isInsightTypeEnabled, parseInsightsConfig } from '@/lib/insights/config';
import type { Insight } from '@/lib/insights/types';
import { formatDecimal, formatInteger, formatPercent } from '@/lib/format';
import { formatMonthLabel, isValidMonthKey } from '@/lib/months';
import type { EmbedPageModel } from '@/lib/embed';

function cleanParam(value: string | null | undefined, maxLength: number): string | null {
  if (typeof value !== 'string') return null;
  const candidate = value.trim();
  if (!candidate || candidate.length > maxLength) return null;
  // eslint-disable-next-line no-control-regex
  if (/[\u0000-\u001f\u007f/\\]/u.test(candidate)) return null;
  return candidate;
}

function isPublicInsight(insight: Insight): boolean {
  return insight.status === 'published' && insight.indexable === true;
}

async function isPubliclyVisibleInsight(
  insight: Insight,
  monthKey: string,
): Promise<boolean> {
  if (!isPublicInsight(insight)) return false;
  const config = parseInsightsConfig();
  if (!isInsightTypeEnabled(insight.type, config)) return false;
  const archived = await getArchivedInsight({
    cityId: insight.cityId,
    monthKey,
    slug: insight.slug,
    config,
  }).catch(() => null);
  if (!archived) return true;
  return (
    archived.status !== 'retired' &&
    archived.status !== 'disabled' &&
    archived.status !== 'invalid'
  );
}

export async function loadEmbedStation(
  stationId: string | null | undefined,
): Promise<EmbedPageModel | null> {
  const id = cleanParam(stationId, 64);
  if (!id) return null;

  const { getStationSeoRowById } = await import('@/lib/seo-stations');
  const row = await getStationSeoRowById(id).catch(() => null);
  if (!row) return null;

  const station = row.station;
  const occupancy = station.capacity > 0 ? station.bikesAvailable / station.capacity : 0;
  const occupiedLabel = formatPercent(occupancy);

  return {
    kind: 'station',
    eyebrow: 'Estación',
    title: station.name,
    subtitle: row.districtName ? `Barrio: ${row.districtName}` : 'Red pública',
    badge: station.bikesAvailable <= 0 ? 'Sin bicis' : station.anchorsFree <= 0 ? 'Sin huecos' : 'Disponible',
    stats: [
      { label: 'Bicis disponibles', value: formatInteger(station.bikesAvailable) },
      { label: 'Huecos libres', value: formatInteger(station.anchorsFree) },
      { label: 'Capacidad', value: formatInteger(station.capacity) },
      { label: 'Ocupación', value: occupiedLabel },
    ],
    summary: `${formatInteger(station.bikesAvailable)} bicis y ${formatInteger(station.anchorsFree)} huecos en ${station.name}.`,
    canonicalPath: `/estadisticas/estaciones/${encodeURIComponent(station.id)}`,
    updatedAt: station.recordedAt,
  };
}

export async function loadEmbedDistrict(
  districtSlug: string | null | undefined,
): Promise<EmbedPageModel | null> {
  const slug = cleanParam(districtSlug, 96);
  if (!slug) return null;

  const { getDistrictSeoRowBySlug } = await import('@/lib/seo-districts');
  const district = await getDistrictSeoRowBySlug(slug).catch(() => null);
  if (!district) return null;

  return {
    kind: 'district',
    eyebrow: 'Barrio',
    title: district.name,
    badge: `${formatInteger(district.stationCount)} estaciones`,
    stats: [
      { label: 'Estaciones', value: formatInteger(district.stationCount) },
      { label: 'Bicis disponibles', value: formatInteger(district.bikesAvailable) },
      { label: 'Huecos libres', value: formatInteger(district.anchorsFree) },
      {
        label: 'Índice de actividad medio',
        value: formatDecimal(district.avgTurnover),
        detail: 'escala estimada, no viajes oficiales',
      },
      {
        label: 'Riesgo de disponibilidad',
        value: formatDecimal(district.avgAvailabilityRisk),
      },
    ],
    summary: `${district.name} reúne ${formatInteger(district.stationCount)} estaciones con ${formatInteger(district.bikesAvailable)} bicis y ${formatInteger(district.anchorsFree)} huecos libres.`,
    note: 'La actividad es una estimación comparativa; no equivale al número oficial de viajes.',
    canonicalPath: `/estadisticas/barrios/${encodeURIComponent(district.slug)}`,
    updatedAt: new Date().toISOString(),
  };
}

export async function loadEmbedReport(
  month: string | null | undefined,
): Promise<EmbedPageModel | null> {
  const monthKey = cleanParam(month, 7);
  if (!monthKey || !isValidMonthKey(monthKey)) return null;

  const { buildMonthlyReport } = await import('@/lib/monthly-report');
  const nowIso = new Date().toISOString();
  const report = await buildMonthlyReport(monthKey, nowIso).catch(() => null);
  if (!report) return null;

  const monthLabel = formatMonthLabel(monthKey);
  const stats = report.hasReport
    ? [
        {
          label: 'Índice de actividad',
          value: formatInteger(Math.round(report.headline.demandScore)),
        },
        {
          label: 'Ocupación media',
          value: formatPercent(report.headline.avgOccupancy),
        },
        {
          label: 'Estaciones activas',
          value: formatInteger(Math.round(report.headline.activeStations)),
        },
        {
          label: 'Cobertura',
          value: `${report.coverage.coveredDays}/${report.coverage.expectedDays}`,
          detail: 'días con datos',
        },
      ]
    : [];

  return {
    kind: 'report',
    eyebrow: 'Informe mensual',
    title: `Informe ${monthLabel}`,
    badge: report.hasReport ? report.coverage.label : 'Sin datos suficientes',
    stats,
    summary: report.hasReport
      ? `${report.balance.headline}. ${report.summary}`
      : `Todavía no hay datos suficientes para publicar el informe de ${monthLabel}.`,
    note: 'Resumen público del informe mensual; consulta la metodología para interpretar las estimaciones.',
    canonicalPath: `/informes/${encodeURIComponent(monthKey)}`,
    updatedAt: report.generatedAt,
  };
}

export async function loadEmbedInsight(
  slug: string | null | undefined,
  options: { monthKey?: string | null } = {},
): Promise<EmbedPageModel | null> {
  const cleanSlug = cleanParam(slug, 160);
  if (!cleanSlug) return null;

  const catalogModule = await import('@/lib/insights/catalog');
  let insight: Insight | null = null;
  let monthKey: string | null = null;

  const requestedMonth = options.monthKey?.trim();
  if (requestedMonth && isValidMonthKey(requestedMonth)) {
    const lookup = await catalogModule
      .getInsightBySlug({ slug: cleanSlug, monthKey: requestedMonth })
      .catch(() => null);
    const candidateMonth = lookup?.catalog.targetMonthKey ?? requestedMonth;
    if (
      lookup &&
      !lookup.catalog.degraded &&
      (await isPubliclyVisibleInsight(lookup.insight, candidateMonth))
    ) {
      insight = lookup.insight;
      monthKey = candidateMonth;
    }
  } else {
    const catalog = await catalogModule.getCachedPublicInsights().catch(() => null);
    const candidate = catalog?.insights.find((item) => item.slug === cleanSlug) ?? null;
    if (
      catalog &&
      !catalog.degraded &&
      candidate &&
      (await isPubliclyVisibleInsight(candidate, catalog.targetMonthKey))
    ) {
      insight = candidate;
      monthKey = catalog.targetMonthKey;
    }
  }

  if (!insight) return null;

  const resolvedMonth = monthKey ?? insight.periodStart.slice(0, 7);
  const pathMonth = isValidMonthKey(resolvedMonth)
    ? resolvedMonth
    : insight.periodStart.slice(0, 7);
  const year = pathMonth.slice(0, 4);
  const month = pathMonth.slice(5, 7);
  const period = formatInsightPeriod(insight);
  const coverage = `${insight.coverage.coveredDays}/${insight.coverage.expectedDays} días`;

  return {
    kind: 'insight',
    eyebrow: 'Descubrimiento',
    title: insight.title,
    subtitle: insight.entityName,
    badge: INSIGHT_TYPE_LABELS[insight.type],
    stats: [
      {
        label: 'Valor',
        value: formatInsightMetricValue(insight.value, insight.unit),
      },
      {
        label: 'Variación',
        value: formatInsightVariation({
          variation: insight.variation,
          variationKind: insight.variationKind,
          unit: insight.unit,
        }),
        detail: describeInsightVariation({
          variation: insight.variation,
          variationKind: insight.variationKind,
          unit: insight.unit,
        }),
      },
      {
        label: 'Periodo',
        value: period || pathMonth,
      },
      {
        label: 'Cobertura',
        value: coverage,
        detail: formatCoverageSummary(insight.coverage),
      },
    ],
    summary: insight.summary,
    note: insight.interpretation,
    canonicalPath: `/descubre/${encodeURIComponent(year)}/${encodeURIComponent(month)}/${encodeURIComponent(insight.slug)}`,
    updatedAt: insight.updatedAt || insight.generatedAt,
  };
}
