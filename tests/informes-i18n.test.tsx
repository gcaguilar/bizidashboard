import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ href, children }: { href?: string; children: React.ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));
vi.mock('@/app/_components/WhatsAppShareLink', () => ({
  WhatsAppShareLink: ({ url, text }: { url: string; text: string }) => (
    <a href={url} data-share-text={text}>
      WhatsApp
    </a>
  ),
}));

import { ReportAnomalies } from '@/app/informes/_components/ReportAnomalies';
import { ReportCharts } from '@/app/informes/_components/ReportCharts';
import { ReportConclusions } from '@/app/informes/_components/ReportConclusions';
import { ReportDemandFlow } from '@/app/informes/_components/ReportDemandFlow';
import { ReportDistricts } from '@/app/informes/_components/ReportDistricts';
import { ReportExportBar } from '@/app/informes/_components/ReportExportBar';
import { ReportProblems } from '@/app/informes/_components/ReportProblems';
import { ReportRedistribution } from '@/app/informes/_components/ReportRedistribution';
import { ReportSummary } from '@/app/informes/_components/ReportSummary';
import { localizeMonthlyReport } from '@/lib/i18n/reports';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

function englishReport() {
  return localizeMonthlyReport(
    buildMonthlyReportFixture({
      comparison: {
        isComparable: true,
        periodLabel: 'mismos días del mes anterior',
        reason: 'Mes en curso comparado con los mismos días disponibles del mes anterior.',
        normalizedDemandRatio: 0.05,
        trend: 'mejora',
        previousMonthKey: '2026-02',
      },
      balance: {
        tone: 'up',
        headline: 'El uso creció un 5% frente a febrero de 2026.',
        detail: 'Se movieron más bicis y huecos en las estaciones que el mes anterior.',
      },
      summary:
        'La demanda mensual se mueve +5% vs mes previo y la ocupacion media se situa en 55% (+2%).',
      highlights: [{ title: 'Cobertura histórica', detail: '400 días con datos y 120 estaciones activas cubiertas.' }],
      recommendations: ['La ocupación media se mantiene equilibrada; conviene centrar recursos en estaciones con picos abruptos de demanda.'],
      monthlyConclusions: [
        'El barrio con más horas con estaciones vacías o llenas es Delicias: 24% de las horas hubo estaciones vacías (sin bicis) y 20% llenas (sin huecos).',
      ],
      seasonality: {
        sameMonthYears: 2,
        previousYearsAvgDemand: 5000,
        ratioVsPreviousYears: 0.04,
        seriesAvgDemand: 5100,
        ratioVsSeries: 0.02,
        label: 'En marzo de años anteriores el índice de actividad medio fue 5000 puntos; este mes está un 4% por encima.',
      },
      redistribution: {
        networkFrictionRate: 0.12,
        emptyHours: 300,
        fullHours: 250,
        rotation: 5200,
        ineffectiveStations: [
          {
            stationId: '104',
            stationName: 'Estación 104',
            district: 'Centro',
            rotation: 300,
            frictionHours: 50,
            frictionRate: 0.1,
          },
        ],
        note: 'La base de datos no registra los movimientos de los operarios; medimos la redistribución por su efecto: cuánto movimiento hay en estaciones que siguen acumulando horas sin servicio.',
      },
    }),
    'en',
  );
}

describe('English report components', () => {
  it('translates the summary, evidence line and balance', () => {
    const html = renderToStaticMarkup(<ReportSummary report={englishReport()} locale="en" />);

    expect(html).toContain('Executive summary');
    expect(html).toContain('What happened in March 2026');
    expect(html).toContain('Usage grew by 5% compared with February 2026.');
    expect(html).toContain('30 of 31 days with data (incomplete period).');
    expect(html).toContain('Comparison: same days of the previous month.');
    expect(html).toContain('Estimated.');
    expect(html).toContain('Coverage: 30 of 31 days. Window: March 2026.');
    expect(html).toContain('Methodology');
    expect(html).not.toContain('Resumen ejecutivo');
  });

  it('shows insufficient and provisional coverage states in the report summary', () => {
    const insufficient = renderToStaticMarkup(
      <ReportSummary
        report={localizeMonthlyReport(
          buildMonthlyReportFixture({
            coverage: {
              monthKey: '2026-03',
              startAt: '2026-03-01T00:00:00.000Z',
              endAt: '2026-04-01T00:00:00.000Z',
              coveredDays: 3,
              expectedDays: 31,
              sampleCount: 12,
              isClosed: true,
              isComplete: false,
              label: 'periodo incompleto',
            },
            headline: {
              demandScore: 520,
              avgOccupancy: 0.5,
              activeStations: 4,
              sampleCount: 12,
              demandDeltaRatio: null,
              occupancyDeltaRatio: null,
              peakHour: 9,
              coveredDays: 3,
              expectedDays: 31,
            },
          }),
          'en',
        )}
        locale="en"
      />,
    );
    expect(insufficient).toContain('Coverage status');
    expect(insufficient).toContain('insufficient');
    expect(insufficient).toContain('fall below the minimum thresholds');
    expect(insufficient).not.toContain('Estado de cobertura');

    const provisional = renderToStaticMarkup(
      <ReportSummary
        report={localizeMonthlyReport(
          buildMonthlyReportFixture({
            coverage: {
              monthKey: '2026-03',
              startAt: '2026-03-01T00:00:00.000Z',
              endAt: '2026-04-01T00:00:00.000Z',
              coveredDays: 30,
              expectedDays: 31,
              sampleCount: 1200,
              isClosed: false,
              isComplete: false,
              label: 'periodo incompleto',
            },
          }),
          'en',
        )}
        locale="en"
      />,
    );
    expect(provisional).toContain('Coverage status');
    expect(provisional).toContain('provisional');
    expect(provisional).toContain('still in progress');
  });

  it('translates districts, problems, redistribution and anomalies', () => {
    const report = englishReport();
    const districts = renderToStaticMarkup(<ReportDistricts report={report} locale="en" />);
    expect(districts).toContain('Most active districts');
    expect(districts).toContain('Most undersupplied districts');
    expect(districts).toContain('24% empty (no bikes) · 20% full (no docks)');
    expect(districts).not.toContain('Barrios más dinámicos');

    const problems = renderToStaticMarkup(<ReportProblems report={report} locale="en" />);
    expect(problems).toContain('Stations with the most failures');
    expect(problems).toContain('40 h empty (no bikes) · 30 h full (no docks)');
    expect(problems).toContain('20% no bikes · 5% no docks · 100 morning hours');
    expect(problems).toContain('longest empty streak (no bikes) 1.5 h · full (no docks) 45 min · 7 episodes');

    const redistribution = renderToStaticMarkup(
      <ReportRedistribution report={report} locale="en" />,
    );
    expect(redistribution).toContain('Redistribution effectiveness');
    expect(redistribution).toContain('12% of network hours had empty or full stations: 7% empty (no bikes) and 5% full (no docks)');
    expect(redistribution).toContain('The database does not record operator movements');
    expect(redistribution).toContain('10% out of service');

    const anomalies = renderToStaticMarkup(<ReportAnomalies report={report} locale="en" />);
    expect(anomalies).toContain('Anomalous peaks this month');
    expect(anomalies).toContain('19 Mar 2026');
    expect(anomalies).toContain('Holiday (Local holiday)');
    expect(anomalies).not.toContain('Picos anómalos del mes');
  });

  it('translates practical conclusions and findings', () => {
    const html = renderToStaticMarkup(<ReportConclusions report={englishReport()} locale="en" />);

    expect(html).toContain('Practical conclusions');
    expect(html).toContain('The district with the most hours with empty or full stations is Delicias');
    expect(html).toContain('Average occupancy remains balanced');
    expect(html).toContain('Monthly findings');
    expect(html).toContain('400 days with data and 120 active stations covered.');
    expect(html).not.toContain('Conclusiones prácticas');
  });

  it('translates the export bar and is hidden when printing', () => {
    const html = renderToStaticMarkup(
      <ReportExportBar month="2026-03" locale="en" shareUrl="https://example.test/en/informes/2026-03" />,
    );

    expect(html).toContain('Export report');
    expect(html).toContain('Download PDF');
    expect(html).toContain('Download CSV');
    expect(html).toContain('Download JSON');
    expect(html).toContain('Export by section (CSV)');
    expect(html).toContain('Summary');
    expect(html).toContain('Districts');
    expect(html).toContain('Anomalous peaks');
    expect(html).toContain('Report for bici pública Zaragoza · 2026-03');
    expect(html).toContain('ui-print-hide');
    expect(html).not.toContain('Exportar informe');
    expect(html).not.toContain('Descargar PDF');
  });

  it('translates chart headings and empty states', () => {
    const report = englishReport();
    const html = renderToStaticMarkup(
      <ReportCharts
        report={{
          ...report,
          trends: { monthly: [], daily: [], hourly: [] },
          heatmap: [],
        }}
        locale="en"
      />,
    );

    expect(html).toContain('Month-by-month trend');
    expect(html).toContain('There is not enough monthly series yet.');
    expect(html).toContain('Usage by hour of day');
    expect(html).toContain('No hourly history for this month.');
    expect(html).toContain('Network heatmap');
    expect(html).toContain('Not enough data for the heatmap.');
    expect(html).not.toContain('Evolución mes a mes');
  });

  it('translates the daily demand flow card', () => {
    const html = renderToStaticMarkup(
      <ReportDemandFlow
        dailyDemand={[
          { day: '2026-03-01', demandScore: 180, avgOccupancy: 0.55, sampleCount: 40 },
        ]}
        windowLabel="March 2026"
        requestedDays={31}
        locale="en"
      />,
    );

    expect(html).toContain('Daily demand flow');
    expect(html).toContain('Activity index per day to compare intensity');
    expect(html).toContain('March 2026 · 1/31 days');
    expect(html).toContain('Understand the metric');
    expect(html).not.toContain('Flujo diario de demanda');
  });
});
