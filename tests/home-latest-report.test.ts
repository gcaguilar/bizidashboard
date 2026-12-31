import { describe, expect, it } from 'vitest';
import {
  buildHomeLatestReportData,
  isUsableHomeLatestReport,
  reportPdfHref,
} from '@/lib/home-latest-report';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

const NOW = '2026-04-15T10:00:00.000Z';

function fixture(overrides: Parameters<typeof buildMonthlyReportFixture>[0] = {}) {
  return buildMonthlyReportFixture({
    monthlyConclusions: [
      'La franja de 08:00–09:00 es la de mayor ocupación media de la red (80% de ocupación media).',
      'El barrio con más horas con estaciones vacías o llenas es Delicias: 24% de las horas hubo estaciones vacías (sin bicis) y 20% llenas (sin huecos).',
      'El día más atípico fue el 19 mar 2026, con más uso del habitual · Festivo (Festivo local).',
      'Una cuarta conclusión que no debe aparecer en la portada.',
    ],
    ...overrides,
  });
}

describe('home latest monthly report helpers', () => {
  it('accepts a sealed closed report with enough coverage', () => {
    expect(isUsableHomeLatestReport(fixture(), '2026-03', NOW)).toBe(true);
  });

  it('rejects current months, unsealed reports and insufficient coverage', () => {
    expect(isUsableHomeLatestReport(fixture(), '2026-04', NOW)).toBe(false);

    expect(
      isUsableHomeLatestReport(
        fixture({ generatedAt: '2026-04-01T01:00:00.000Z' }),
        '2026-03',
        NOW,
      ),
    ).toBe(false);

    expect(
      isUsableHomeLatestReport(
        fixture({
          coverage: {
            ...fixture().coverage,
            coveredDays: 3,
          },
          headline: { ...fixture().headline, sampleCount: 12 },
        }),
        '2026-03',
        NOW,
      ),
    ).toBe(false);

    expect(
      isUsableHomeLatestReport(
        fixture({ coverage: { ...fixture().coverage, coveredDays: 3 } }),
        '2026-03',
        NOW,
      ),
    ).toBe(false);

    expect(isUsableHomeLatestReport(fixture({ hasReport: false }), '2026-03', NOW)).toBe(false);
  });

  it('builds a compact localized view with at most three real conclusions', () => {
    const data = buildHomeLatestReportData({
      report: fixture(),
      locale: 'es',
      nowIso: NOW,
      hasPdf: true,
      previousMonths: ['2026-02', '2026-01', '2025-12', '2026-04', '2026-03', 'bad'],
    });

    expect(data.monthKey).toBe('2026-03');
    expect(data.monthLabel).toBe('marzo de 2026');
    expect(data.currentMonth).toBe('2026-04');
    expect(data.currentMonthLabel).toBe('abril de 2026');
    expect(data.coverage).toMatchObject({
      coveredDays: 30,
      expectedDays: 31,
      label: 'periodo incompleto',
      isComplete: false,
    });
    expect(data.conclusions).toHaveLength(3);
    expect(data.conclusions).toEqual([
      'Los lunes entre las 09:00–10:00 es cuando la red está más llena (80% de ocupación media).',
      'El barrio con más horas con estaciones vacías o llenas es Delicias: 24% de las horas hubo estaciones vacías (sin bicis) y 20% llenas (sin huecos).',
      'El día más atípico fue el 19 mar 2026, con más uso del habitual · Festivo (Festivo local).',
    ]);
    expect(data.reportHref).toBe('/informes/2026-03');
    expect(data.archiveHref).toBe('/informes');
    expect(data.currentMonthHref).toBe('/informes/2026-04');
    expect(data.pdfHref).toBe('/api/reports?month=2026-03&format=pdf');
    expect(data.previousReports).toEqual([
      { monthKey: '2026-02', label: 'febrero de 2026', href: '/informes/2026-02' },
      { monthKey: '2026-01', label: 'enero de 2026', href: '/informes/2026-01' },
      { monthKey: '2025-12', label: 'diciembre de 2025', href: '/informes/2025-12' },
    ]);
  });

  it('localizes conclusions, coverage and PDF url in English', () => {
    const data = buildHomeLatestReportData({
      report: fixture(),
      locale: 'en',
      nowIso: NOW,
      hasPdf: true,
      previousMonths: ['2026-02'],
    });

    expect(data.monthLabel).toBe('March 2026');
    expect(data.currentMonthLabel).toBe('April 2026');
    expect(data.coverage.label).toBe('incomplete period');
    expect(data.conclusions).toEqual([
      'On Monday between 09:00–10:00 the network is fullest (80% average occupancy).',
      'The district with the most hours with empty or full stations is Delicias: 24% of the time there were empty stations (no bikes) and 20% full stations (no docks).',
      'The most atypical day was 19 Mar 2026, with more usage than usual · Holiday (Local holiday).',
    ]);
    expect(data.pdfHref).toBe('/api/reports?month=2026-03&format=pdf&locale=en');
    expect(data.previousReports[0]?.label).toBe('February 2026');
  });

  it('omits PDF and previous links when they are not available', () => {
    const data = buildHomeLatestReportData({
      report: fixture(),
      nowIso: NOW,
      hasPdf: false,
      previousMonths: [],
    });

    expect(data.pdfHref).toBeNull();
    expect(data.previousReports).toEqual([]);
    expect(reportPdfHref('2026-03')).toBe('/api/reports?month=2026-03&format=pdf');
  });
});
