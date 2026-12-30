import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  getInsightTypeDescription,
  getInsightTypeLabel,
  localizeInsight,
} from '@/lib/i18n/insights';
import {
  buildInsightsCatalog,
} from '@/lib/insights/catalog';
import { withInsightsConfig } from '@/lib/insights/config';
import {
  formatCoverageSummaryLocalized,
  formatInsightDateTimeLabel,
  formatInsightMetricValueLocalized,
  formatInsightPeriodLocalized,
  formatInsightVariationLocalized,
  insightMessages,
  localizeInsightChart,
  localizeInsightRelatedLabel,
  localizeInsightWindowLabel,
  translateInsight,
} from '@/lib/insights/ui-copy';
import {
  INSIGHT_TYPES,
  type Insight,
  type InsightDailyRow,
  type InsightEpisodeSummary,
  type InsightHourlyRow,
  type InsightHourlySignalRow,
  type InsightMonthlyRow,
  type InsightStation,
  type InsightStationMetric,
  type InsightsDataset,
} from '@/lib/insights/types';
import { monthDayCount } from '@/lib/months';

const NOW = '2026-04-05T12:00:00.000Z';
const TARGET = '2026-03';
const REFERENCE = '2026-02';

function daysOfMonth(monthKey: string): string[] {
  return Array.from(
    { length: monthDayCount(monthKey) },
    (_, index) => `${monthKey}-${String(index + 1).padStart(2, '0')}`
  );
}

function isWeekend(day: string): boolean {
  const weekday = new Date(`${day}T00:00:00.000Z`).getUTCDay();
  return weekday === 0 || weekday === 6;
}

function metric(
  stationId: string,
  demandScore: number,
  activeDays: number
): InsightStationMetric {
  return {
    stationId,
    demandScore,
    avgOccupancy: 0.5,
    emptyHours: 0,
    fullHours: 0,
    totalHours: activeDays * 24,
    activeDays,
  };
}

function buildAllTypesDataset(): InsightsDataset {
  const stations: InsightStation[] = [
    { id: 'a', name: 'Station A', isActive: true, districtName: 'Centro', districtSlug: 'centro' },
    { id: 'b', name: 'Station B', isActive: true, districtName: 'Centro', districtSlug: 'centro' },
    { id: 'c', name: 'Station C', isActive: true, districtName: 'Centro', districtSlug: 'centro' },
    { id: 'd', name: 'Station D', isActive: true, districtName: 'Norte', districtSlug: 'norte' },
  ];

  const referenceRows: InsightDailyRow[] = daysOfMonth(REFERENCE).map((day, index) => ({
    day,
    demandScore: 1000,
    avgOccupancy: 0.5,
    balanceIndex: index === 9 ? 0.7 : 0.55,
    sampleCount: 200,
  }));
  const targetRows: InsightDailyRow[] = daysOfMonth(TARGET).map((day) => ({
    day,
    demandScore: day === '2026-03-15' ? 5000 : isWeekend(day) ? 500 : 1000,
    avgOccupancy: 0.5,
    balanceIndex: day === '2026-03-15' ? 0.9 : 0.55,
    sampleCount: 200,
  }));

  const episodes: InsightEpisodeSummary[] = [
    {
      stationId: 'a',
      avgEmptyEpisodeMinutes: 60,
      avgFullEpisodeMinutes: 20,
      maxEmptyEpisodeMinutes: 180,
      maxFullEpisodeMinutes: 30,
      episodeCount: 3,
    },
    {
      stationId: 'b',
      avgEmptyEpisodeMinutes: 20,
      avgFullEpisodeMinutes: 60,
      maxEmptyEpisodeMinutes: 30,
      maxFullEpisodeMinutes: 240,
      episodeCount: 2,
    },
    {
      stationId: 'c',
      avgEmptyEpisodeMinutes: 30,
      avgFullEpisodeMinutes: 30,
      maxEmptyEpisodeMinutes: 60,
      maxFullEpisodeMinutes: 60,
      episodeCount: 2,
    },
  ];

  const hourlyProfile = (peakHour: number): InsightHourlyRow[] =>
    Array.from({ length: 24 }, (_, hour) => ({
      hour,
      avgOccupancy: hour === peakHour ? 0.9 : 0.5,
      avgBikesAvailable: 5,
      sampleCount: 100,
    }));

  const hourlySignals = (nightMovement: number, dayMovement: number): InsightHourlySignalRow[] =>
    Array.from({ length: 24 }, (_, hour) => {
      const night = hour >= 22 || hour < 6;
      const movement = night ? nightMovement : dayMovement;
      return {
        hour,
        departures: movement / 2,
        arrivals: movement / 2,
        sampleCount: 100,
      };
    });

  const monthlySeries: InsightMonthlyRow[] = [
    { monthKey: '2024-03', demandScore: 3100, avgOccupancy: 0.5, sampleCount: 1000 },
    { monthKey: '2025-03', demandScore: 3100, avgOccupancy: 0.5, sampleCount: 1000 },
  ];

  return {
    cityId: 'zaragoza',
    nowIso: NOW,
    targetMonthKey: TARGET,
    stations,
    dailySystem: [...referenceRows, ...targetRows],
    stationMetricsCurrent: [
      metric('a', 4000, 31),
      metric('b', 4000, 31),
      metric('c', 4000, 31),
      metric('d', 2000, 31),
    ],
    stationMetricsReference: [
      metric('a', 3000, 28),
      metric('b', 3000, 28),
      metric('c', 3000, 28),
      metric('d', 3000, 28),
    ],
    episodesCurrent: episodes,
    hourlyProfileCurrent: hourlyProfile(19),
    hourlyProfileReference: hourlyProfile(17),
    hourlySignalsCurrent: hourlySignals(50, 100),
    hourlySignalsReference: hourlySignals(20, 100),
    monthlySeries,
    serviceCalendar: {
      holidays: [],
      events: [
        {
          from: '2026-03-15',
          to: '2026-03-15',
          kind: 'event',
          label: 'Test Marathon',
        },
      ],
    },
  };
}

const FORBIDDEN_SPANISH =
  /[¿«»]|\b(?:de|del|la|el|los|las|que|con|para|por|frente|desde|hasta|según|día|días|actividad|estación|barrio|récord|semana|mes|periodo|sin|más|menos|estuvo|gana|pierde|supone|fue|tiene|media|cada|entre|sobre|como|una|unos|unas|al|en|es|son|ha|han|su|sus|cuando|donde|este|esta|estos|estas|ese|esa|ser|tuvo)\b/iu;

function expectEnglish(value: string, field: string): void {
  expect(value.trim().length, field).toBeGreaterThan(0);
  expect(value, field).not.toMatch(FORBIDDEN_SPANISH);
}

describe('insights UI dictionary', () => {
  it('keeps English keys complete and placeholder parity with Spanish', () => {
    const es = insightMessages.es as Record<string, string>;
    const en = insightMessages.en as Record<string, string>;
    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const [key, spanish] of Object.entries(es)) {
      expect(en[key], key).toBeTruthy();
      const placeholders = (value: string) =>
        (value.match(/\{\w+\}/g) ?? []).sort();
      expect(placeholders(en[key]!), key).toEqual(placeholders(spanish));
    }
  });

  it('preserves the Spanish copy and serves English copy', () => {
    expect(translateInsight('es', 'insight.index.hero.title', {
      system: 'bici pública',
      city: 'Zaragoza',
    })).toBe('Descubrimientos de bici pública en Zaragoza');
    expect(translateInsight('en', 'insight.index.hero.title', {
      system: 'bici pública',
      city: 'Zaragoza',
    })).toBe('Discoveries from bici pública in Zaragoza');
    expect(translateInsight('en', 'insight.detail.notFound.title')).toBe(
      'We could not find this discovery'
    );
  });

  it('translates every English UI string and keeps page files free of fixed Spanish copy', () => {
    for (const [key, value] of Object.entries(
      insightMessages.en as Record<string, string>
    )) {
      expect(value.trim(), key).toBeTruthy();
      expectEnglish(value, key);
    }
    for (const file of [
      'src/app/descubre/index.tsx',
      'src/app/descubre.$year.$month.$slug.tsx',
    ]) {
      const source = readFileSync(file, 'utf8');
      expect(source, file).not.toMatch(
        /No se pudo cargar|Descubrimientos|Ver descubrimiento|Cobertura y metodología|Lectura provisional|Contexto de la red|Otros descubrimientos|Entidades y contexto|Sin hallazgos|Datos insuficientes/
      );
    }
  });
});

describe('insight localization API', () => {
  it('translates labels and descriptions for all 14 types', () => {
    for (const type of INSIGHT_TYPES) {
      const labelEs = getInsightTypeLabel('es', type);
      const labelEn = getInsightTypeLabel('en', type);
      const descriptionEs = getInsightTypeDescription('es', type);
      const descriptionEn = getInsightTypeDescription('en', type);
      expect(labelEn, type).not.toBe(labelEs);
      expect(descriptionEn, type).not.toBe(descriptionEs);
      expectEnglish(labelEn, `${type}.label`);
      expectEnglish(descriptionEn, `${type}.description`);
    }
  });

  it('localizes old snapshots without copyEn into real English and prefers bilingual fields', () => {
    const base: Insight = {
      id: 'zaragoza:2026-03:weekend-pattern-2026-03',
      cityId: 'zaragoza',
      slug: 'weekend-pattern-2026-03',
      type: 'weekend_pattern',
      title: 'Título español',
      summary: 'Resumen español',
      interpretation: 'Interpretación española',
      methodology: 'Metodología española',
      entityType: 'network',
      entityId: 'zaragoza',
      entityName: 'zaragoza',
      districtSlug: null,
      metric: 'weekend_weekday_activity_gap',
      value: 100,
      baselineValue: 200,
      variation: -0.5,
      variationKind: 'ratio',
      unit: 'index',
      periodStart: '2026-03-01T00:00:00.000Z',
      periodEnd: '2026-03-31T23:59:59.999Z',
      comparisonStart: null,
      comparisonEnd: null,
      coverage: {
        coveredDays: 31,
        expectedDays: 31,
        sampleCount: 6200,
        isComplete: true,
        label: 'periodo completo',
      },
      relevanceScore: 70,
      noveltyScore: 60,
      magnitudeScore: 42,
      methodologyVersion: 'insights-v1',
      dataVersion: 'abc',
      status: 'published',
      generatedAt: NOW,
      publishedAt: NOW,
      updatedAt: NOW,
      indexable: true,
      chart: null,
      related: [],
      windowLabel: null,
    };

    const legacy = localizeInsight(base, 'en');
    expect(legacy).toEqual({
      title: 'Weekends have 50% less daily activity than weekdays',
      summary:
        'The median daily activity at weekends is 100, against 200 on weekdays (-50%). The comparison uses the daily median, not weekly totals, and 1 March 2026 to 31 March 2026.',
      interpretation:
        'The pattern shows 50% less daily activity at weekends. The median reduces the effect of extreme days; the result describes the observed pattern and does not establish a cause.',
      methodology:
        'Compares the median daily activity of weekdays and weekends, excluding holidays from the configured calendar. Days with missing samples are not counted as zero. Daily medians are compared between weekdays and weekends for March 2026. Days are calendar days in the instance time zone and clock changes do not create or remove days from the period. Days without samples are excluded and figures are aggregated estimates, not official trips.',
      coverageLabel: 'complete period',
      typeLabel: 'Weekend pattern',
      typeDescription: 'Difference in activity between weekdays and weekends.',
    });
    expect(Object.keys(legacy).sort()).toEqual([
      'coverageLabel',
      'interpretation',
      'methodology',
      'summary',
      'title',
      'typeDescription',
      'typeLabel',
    ]);
    for (const [key, value] of Object.entries(legacy)) {
      if (key === 'typeLabel' || key === 'typeDescription') continue;
      expectEnglish(value, `legacy.${key}`);
    }
    expect(legacy.title).not.toBe(base.title);

    const bilingual: Insight = {
      ...base,
      title: 'Título español',
      summary: 'Resumen español',
      interpretation: 'Interpretación española',
      methodology: 'Metodología española',
      coverage: { ...base.coverage, labelEn: 'complete period' },
      copyEn: {
        title: 'English title',
        summary: 'English summary',
        interpretation: 'English interpretation',
        methodology: 'English methodology',
      },
    };
    expect(localizeInsight(bilingual, 'en')).toEqual({
      title: 'English title',
      summary: 'English summary',
      interpretation: 'English interpretation',
      methodology: 'English methodology',
      coverageLabel: 'complete period',
      typeLabel: 'Weekend pattern',
      typeDescription: 'Difference in activity between weekdays and weekends.',
    });
    expect(localizeInsight(bilingual, 'es')).toEqual({
      title: 'Título español',
      summary: 'Resumen español',
      interpretation: 'Interpretación española',
      methodology: 'Metodología española',
      coverageLabel: 'periodo completo',
      typeLabel: 'Patrón de fin de semana',
      typeDescription: 'Diferencia de actividad entre laborables y fin de semana.',
    });
  });

  it('rebuilds English for every legacy field when copyEn, labelEn and titleEn are absent', () => {
    const catalog = buildInsightsCatalog(
      buildAllTypesDataset(),
      withInsightsConfig(),
      { nowIso: NOW }
    );
    expect(new Set(catalog.insights.map((insight) => insight.type))).toEqual(
      new Set(INSIGHT_TYPES)
    );

    for (const generated of catalog.insights) {
      const { copyEn: _copyEn, ...withoutCopy } = generated;
      const legacy: Insight = {
        ...withoutCopy,
        title: `Título español ${generated.type}`,
        summary: `Resumen español ${generated.type}`,
        interpretation: `Interpretación española ${generated.type}`,
        methodology: `Metodología española ${generated.type}`,
        coverage: { ...generated.coverage, labelEn: undefined },
        chart: generated.chart
          ? {
              ...generated.chart,
              titleEn: undefined,
              points: generated.chart.points.map((point) => ({
                ...point,
                labelEn: undefined,
              })),
            }
          : null,
        related: generated.related.map((related) => ({
          ...related,
          labelEn: undefined,
        })),
      };

      const localized = localizeInsight(legacy, 'en');
      for (const key of [
        'title',
        'summary',
        'interpretation',
        'methodology',
        'coverageLabel',
      ] as const) {
        expectEnglish(localized[key], `${legacy.type}.${key}`);
      }
      expect(localized.title).not.toContain('español');
      expect(localized.summary).not.toContain('español');
      expect(localized.interpretation).not.toContain('español');
      expect(localized.methodology).not.toContain('español');

      const windowLabel = localizeInsightWindowLabel(legacy, 'en');
      if (legacy.windowLabel) {
        expect(windowLabel, `${legacy.type}.windowLabel`).toBeTruthy();
        expectEnglish(windowLabel!, `${legacy.type}.windowLabel`);
        expect(windowLabel).not.toBe(legacy.windowLabel);
      } else {
        expect(windowLabel).toBeNull();
      }

      const chart = localizeInsightChart(legacy, 'en');
      if (legacy.chart) {
        expect(chart, `${legacy.type}.chart`).not.toBeNull();
        expectEnglish(chart!.title, `${legacy.type}.chart.title`);
        expect(chart!.title).not.toBe(legacy.chart.title);
        for (const point of chart!.points) {
          expectEnglish(point.label, `${legacy.type}.chart.point`);
        }
      } else {
        expect(chart).toBeNull();
      }

      for (const related of legacy.related) {
        expectEnglish(
          localizeInsightRelatedLabel(related, 'en'),
          `${legacy.type}.related`
        );
      }

      const spanish = localizeInsight(legacy, 'es');
      expect(spanish.title).toBe(legacy.title);
      expect(spanish.summary).toBe(legacy.summary);
      expect(spanish.interpretation).toBe(legacy.interpretation);
      expect(spanish.methodology).toBe(legacy.methodology);
      expect(localizeInsightChart(legacy, 'es')).toEqual(legacy.chart);
      expect(localizeInsightWindowLabel(legacy, 'es')).toBe(legacy.windowLabel);
    }
  });

  it('keeps English chart titles and chart point labels free of Spanish for all 14 types', () => {
    const catalog = buildInsightsCatalog(
      buildAllTypesDataset(),
      withInsightsConfig(),
      { nowIso: NOW }
    );
    const chartTitles = new Set<string>();
    for (const insight of catalog.insights) {
      if (!insight.chart) continue;
      const legacy: Insight = {
        ...insight,
        copyEn: undefined,
        chart: {
          ...insight.chart,
          titleEn: undefined,
          points: insight.chart.points.map((point) => ({
            ...point,
            labelEn: undefined,
          })),
        },
      };
      const chart = localizeInsightChart(legacy, 'en')!;
      expectEnglish(chart.title, `${legacy.type}.chart.title`);
      expect(chart.title).not.toBe(insight.chart.title);
      chartTitles.add(chart.title);
      for (const point of chart.points) {
        expectEnglish(point.label, `${legacy.type}.chart.point`);
      }
    }
    expect(chartTitles.size).toBeGreaterThanOrEqual(10);
  });

  it('localizes generated metrics, variations, periods, dates and coverage', () => {
    expect(formatInsightMetricValueLocalized(null, 'minutes', 'en')).toBe('No data');
    expect(formatInsightMetricValueLocalized(180, 'minutes', 'en')).toBe('180 min');
    expect(formatInsightMetricValueLocalized(180, 'minutes', 'es')).toBe('180 min');
    expect(
      formatInsightVariationLocalized(
        { variation: null, variationKind: 'ratio' },
        'en'
      )
    ).toBe('No comparable reference');
    expect(
      formatInsightPeriodLocalized(
        {
          periodStart: '2026-03-01T00:00:00.000Z',
          periodEnd: '2026-03-31T23:59:59.999Z',
        },
        'en'
      )
    ).toBe('1 March 2026 to 31 March 2026');
    expect(
      formatCoverageSummaryLocalized(
        {
          coveredDays: 31,
          expectedDays: 31,
          sampleCount: 6200,
          isComplete: true,
          label: 'periodo completo',
        },
        'en'
      )
    ).toBe('31 of 31 days with data (100%). 6,200 aggregated samples.');
    expect(formatInsightDateTimeLabel('2026-04-05T12:00:00.000Z', 'en')).not.toContain(
      'Sin datos'
    );
    expect(formatInsightDateTimeLabel('not-a-date', 'en')).toBe('No data');
  });
});

describe('generated English copy for all 14 insight rules', () => {
  it('produces translated bilingual copy for every type and chart labels', () => {
    const catalog = buildInsightsCatalog(
      buildAllTypesDataset(),
      withInsightsConfig(),
      { nowIso: NOW }
    );
    const types = new Set(catalog.insights.map((insight) => insight.type));
    expect(Array.from(types).sort()).toEqual([...INSIGHT_TYPES].sort());

    for (const insight of catalog.insights) {
      expect(insight.copyEn, insight.type).toBeDefined();
      const copyEn = insight.copyEn!;
      expectEnglish(copyEn.title, `${insight.type}.title`);
      expectEnglish(copyEn.summary, `${insight.type}.summary`);
      expectEnglish(copyEn.interpretation, `${insight.type}.interpretation`);
      expectEnglish(copyEn.methodology, `${insight.type}.methodology`);
      expect(copyEn.title).not.toBe(insight.title);
      expect(insight.coverage.labelEn, `${insight.type}.coverage`).toBeTruthy();
      expectEnglish(insight.coverage.labelEn!, `${insight.type}.coverage`);
      if (insight.windowLabel) {
        expect(copyEn.windowLabel).toBeTruthy();
        expectEnglish(copyEn.windowLabel!, `${insight.type}.windowLabel`);
        expect(copyEn.windowLabel).not.toBe(insight.windowLabel);
      }
      if (insight.chart) {
        expect(insight.chart.titleEn, `${insight.type}.chart.title`).toBeTruthy();
        expectEnglish(insight.chart.titleEn!, `${insight.type}.chart.title`);
        for (const point of insight.chart.points) {
          if (point.labelEn) {
            expectEnglish(point.labelEn, `${insight.type}.chart.point`);
          }
        }
      }
      for (const related of insight.related) {
        if (related.kind === 'report') {
          expect(related.labelEn, `${insight.type}.related`).toBeTruthy();
          expectEnglish(related.labelEn!, `${insight.type}.related`);
        }
      }

      const localized = localizeInsight(insight, 'en');
      expect(localized.title).toBe(copyEn.title);
      expect(localized.summary).toBe(copyEn.summary);
      expect(localized.interpretation).toBe(copyEn.interpretation);
      expect(localized.methodology).toBe(copyEn.methodology);
      expect(localized.coverageLabel).toBe(insight.coverage.labelEn);
      expect(localized.typeLabel).toBe(getInsightTypeLabel('en', insight.type));
      expect(localized.typeDescription).toBe(
        getInsightTypeDescription('en', insight.type)
      );
    }
  });
});
