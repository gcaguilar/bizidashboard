import { validatePressInsight, selectStories } from '@/lib/press-selection';
import { describe, expect, it } from 'vitest';
import {
  buildClosedReportSummary,
  buildPressBriefing,
  buildPressBriefingPlaceholder,
  buildPressCitation,
  buildPressInsightItems,
  pressYearForDate,
  selectLatestClosedReportMonth,
  type PressInsightsIndexInput,
  type PressReportMonthInput,
} from '@/lib/press-briefing';
import type { Insight } from '@/lib/insights/types';
import type { MonthlyReport } from '@/lib/monthly-report-types';

function insight(overrides: Partial<Insight> = {}): Insight {
  return {
    id: 'insight-1',
    cityId: 'zaragoza',
    slug: 'mejora-plaza',
    type: 'station_improvement',
    title: 'Mejora en Plaza España',
    summary: 'La actividad creció frente al periodo equivalente.',
    interpretation: 'Interpretación',
    methodology: 'Metodología',
    entityType: 'station',
    entityId: '101',
    entityName: 'Plaza España',
    districtSlug: 'centro',
    metric: 'activity',
    value: 120,
    baselineValue: 100,
    variation: 0.2,
    variationKind: 'ratio',
    unit: 'index',
    periodStart: '2026-10-01T00:00:00.000Z',
    periodEnd: '2026-10-31T00:00:00.000Z',
    comparisonStart: '2026-09-01T00:00:00.000Z',
    comparisonEnd: '2026-09-30T00:00:00.000Z',
    coverage: {
      coveredDays: 31,
      expectedDays: 31,
      sampleCount: 1200,
      isComplete: true,
      label: 'mes completo',
    },
    relevanceScore: 80,
    noveltyScore: 80,
    magnitudeScore: 80,
    methodologyVersion: 'v1',
    dataVersion: 'd1',
    status: 'published',
    generatedAt: '2026-11-02T00:00:00.000Z',
    publishedAt: '2026-11-02T00:00:00.000Z',
    updatedAt: '2026-11-02T00:00:00.000Z',
    indexable: true,
    chart: null,
    related: [],
    windowLabel: null,
    ...overrides,
  };
}

function reportMonthInput(
  overrides: Partial<PressReportMonthInput> = {},
): PressReportMonthInput {
  const report = {
    monthKey: '2026-11',
    generatedAt: '2026-12-01T05:10:00.000Z',
    hasReport: true,
    coverage: {
      monthKey: '2026-11',
      startAt: '2026-11-01T00:00:00.000Z',
      endAt: '2026-11-30T23:59:59.999Z',
      coveredDays: 30,
      expectedDays: 30,
      sampleCount: 5000,
      isClosed: true,
      isComplete: true,
      label: 'mes completo',
    },
    comparison: {
      isComparable: true,
      periodLabel: 'mes completo',
      reason: 'Ambos meses están cerrados.',
      normalizedDemandRatio: 0.04,
      trend: 'mejora',
      previousMonthKey: '2026-10',
    },
    balance: {
      tone: 'up',
      headline: 'La red ganó actividad',
      detail: 'Comparado con octubre.',
    },
    headline: {
      demandScore: 3200,
      avgOccupancy: 0.47,
      activeStations: 250,
      sampleCount: 5000,
      demandDeltaRatio: 0.04,
      occupancyDeltaRatio: 0.01,
      peakHour: 8,
      coveredDays: 30,
      expectedDays: 30,
    },
    summary: 'En noviembre la red mantuvo su actividad.',
  } as unknown as MonthlyReport;

  return {
    month: '2026-11',
    report,
    monthRow: { monthKey: '2026-11' },
    dataState: 'ok',
    coverageState: {
      state: 'complete',
      label: 'Completo',
      description: 'Cobertura completa del mes.',
    },
    ...overrides,
  };
}

describe('press briefing helpers', () => {
  it('resolves the archive year from the date query and falls back to the UTC year', () => {
    expect(pressYearForDate('2025-03-09', '2026-12-31T23:00:00.000Z')).toBe(
      2025,
    );
    expect(pressYearForDate(undefined, '2026-12-31T23:00:00.000Z')).toBe(2026);
    expect(pressYearForDate('bad', '2026-12-31T23:00:00.000Z')).toBe(2026);
  });

  it('selects only a closed, sealable month and ignores the current month', () => {
    expect(
      selectLatestClosedReportMonth(
        ['2026-12', '2026-11', '2026-10', 'bad'],
        '2026-12-31T12:00:00.000Z',
      ),
    ).toBe('2026-11');

    // 1 December 02:00 UTC is still inside the 4h seal grace for November.
    expect(
      selectLatestClosedReportMonth(
        ['2026-11', '2026-10'],
        '2026-12-01T02:00:00.000Z',
      ),
    ).toBe('2026-10');
    expect(
      selectLatestClosedReportMonth([], '2026-12-31T12:00:00.000Z'),
    ).toBeNull();
  });

  it('builds citable insights from published indexable findings and caps the list', () => {
    const input: PressInsightsIndexInput = {
      monthKey: '2026-11',
      generatedAt: '2026-12-02T00:00:00.000Z',
      degraded: false,
      insights: [
        insight({ id: 'a', slug: 'uno' }),
        insight({ id: 'b', slug: 'oculto', indexable: false }),
        insight({ id: 'c', slug: 'borrador', status: 'draft' }),
        insight({
          id: 'd',
          slug: 'dos',
          entityId: '102',
          title: 'Segundo hallazgo',
        }),
        insight({ id: 'e', slug: 'tres' }),
        insight({ id: 'f', slug: 'cuatro' }),
        insight({ id: 'g', slug: 'cinco' }),
      ],
    };

    const result = buildPressInsightItems(input);
    expect(result.status).toBe('ok');
    expect(result.monthKey).toBe('2026-11');
    expect(result.items).toHaveLength(2);
    expect(result.items.map((item) => item.href)).toEqual([
      '/descubre/2026/11/uno',
      '/descubre/2026/11/dos',
    ]);
    expect(result.items[0]).toMatchObject({
      title: 'Mejora en Plaza España',
      typeLabel: 'Mejora en estación',
      periodLabel: '2026-10-01 a 2026-10-31',
      valueLabel: '120',
      variationLabel: '+20%',
      coverageLabel: 'mes completo',
    });

    expect(buildPressInsightItems({ ...input, insights: [] }).status).toBe(
      'empty',
    );
    expect(buildPressInsightItems({ ...input, degraded: true })).toMatchObject({
      status: 'degraded',
      items: [],
    });
    expect(buildPressInsightItems(null)).toMatchObject({
      status: 'unavailable',
      items: [],
    });
  });

  it('only builds a closed report summary when real closed data is available', () => {
    const valid = reportMonthInput();
    expect(buildClosedReportSummary(valid)).toMatchObject({
      month: '2026-11',
      href: '/informes/2026-11',
      exports: {
        pdf: '/api/reports?month=2026-11&format=pdf',
        csv: '/api/reports?month=2026-11&format=csv',
        json: '/api/reports?month=2026-11',
      },
    });

    expect(
      buildClosedReportSummary(reportMonthInput({ dataState: 'error' })),
    ).toBeNull();
    expect(
      buildClosedReportSummary(
        reportMonthInput({
          report: { ...valid.report, hasReport: false } as MonthlyReport,
        }),
      ),
    ).toBeNull();
    expect(
      buildClosedReportSummary(
        reportMonthInput({
          report: {
            ...valid.report,
            coverage: {
              ...valid.report.coverage,
              isClosed: false,
              coveredDays: 0,
            },
          } as MonthlyReport,
        }),
      ),
    ).toBeNull();
  });

  it('builds deterministic loading and error placeholders', () => {
    expect(
      buildPressBriefingPlaceholder('loading', '2026-12-31T12:00:00.000Z'),
    ).toEqual({
      generatedAt: '2026-12-31T12:00:00.000Z',
      insights: {
        status: 'loading',
        monthKey: null,
        generatedAt: null,
        items: [],
      },
      closedReport: null,
      closedReportState: 'loading',
    });
    expect(
      buildPressBriefingPlaceholder('error', '2026-12-31T12:00:00.000Z'),
    ).toMatchObject({
      closedReportState: 'error',
      insights: { status: 'unavailable' },
    });
  });

  it('summarises briefing states without inventing a closed report', () => {
    const briefing = buildPressBriefing({
      nowIso: '2026-12-31T12:00:00.000Z',
      reportsIndex: { months: ['2026-12', '2026-11'] },
      insightsIndex: {
        monthKey: '2026-11',
        generatedAt: '2026-12-02T00:00:00.000Z',
        degraded: false,
        insights: [insight()],
      },
      closedReportData: reportMonthInput(),
    });

    expect(briefing).toMatchObject({
      closedReportState: 'available',
      insights: { status: 'ok' },
      closedReport: { month: '2026-11' },
    });

    expect(
      buildPressBriefing({
        nowIso: '2026-12-31T12:00:00.000Z',
        reportsIndex: null,
        insightsIndex: null,
        closedReportData: null,
      }),
    ).toMatchObject({
      closedReport: null,
      closedReportState: 'error',
      insights: { status: 'unavailable' },
    });

    expect(
      buildPressBriefing({
        nowIso: '2026-12-31T12:00:00.000Z',
        reportsIndex: { months: ['2026-12'] },
        insightsIndex: null,
        closedReportData: null,
      }),
    ).toMatchObject({
      closedReport: null,
      closedReportState: 'empty',
    });
  });

  it('builds stable citations with explicit access date and URL', () => {
    expect(
      buildPressCitation({
        brandName: 'DatosBizi',
        systemName: 'Bizi Zaragoza',
        cityName: 'Zaragoza',
        year: 2026,
        accessedDateLabel: '31/12/2026 10:00',
        url: 'https://datosbizi.com/prensa?fecha=2026-11-30',
      }),
    ).toBe(
      'DatosBizi (2026). Observatorio independiente de Bizi Zaragoza Zaragoza. Consultado el 31/12/2026 10:00 en https://datosbizi.com/prensa?fecha=2026-11-30',
    );

    expect(
      buildPressCitation({
        brandName: 'DatosBizi',
        systemName: 'Bizi',
        cityName: 'Zaragoza',
        year: 2026,
        accessedDateLabel: '31/12/2026',
        url: 'https://datosbizi.com/informes/2026-11',
        subject: 'Informe mensual de noviembre de 2026',
      }),
    ).toContain(
      'DatosBizi (2026). Informe mensual de noviembre de 2026. Consultado el 31/12/2026 en https://datosbizi.com/informes/2026-11',
    );
  });
});

describe('press quality gates', () => {
  const at = '2026-12-01T00:00:00Z';
  it.each<Partial<Insight>>([
    { baselineValue: 0 },
    { periodEnd: '2027-01-01' },
    { variationKind: 'percentage_points' },
    { variation: 2.75 },
    { comparisonStart: '2026-10-12' },
    { metric: 'raw_count', comparisonStart: '2026-09-10' },
    { slug: '' },
    { coverage: { ...insight().coverage, sampleCount: 0 } },
    { coverage: { ...insight().coverage, coveredDays: 20 } },
    {
      type: 'unusual_day',
      slug: 'unusual-day-2026-11-02',
      value: 30794,
      baselineValue: 8220,
      variation: 2.7462,
    },
  ])('rejects unsafe candidate %#', (patch) => {
    expect(validatePressInsight(insight(patch), at).canPublishInPress).toBe(
      false,
    );
  });
  it('keeps normalized full months across a year change and honors exclusions', () => {
    const jan = insight({
      periodStart: '2026-01-01',
      periodEnd: '2026-01-31',
      comparisonStart: '2025-12-01',
      comparisonEnd: '2025-12-31',
    });
    expect(selectStories([jan], at)).toHaveLength(1);
    expect(
      selectStories([jan], at, undefined, { excluded: [jan.slug] }),
    ).toHaveLength(0);
  });
});
