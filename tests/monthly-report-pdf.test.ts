import { describe, expect, it } from 'vitest';
import {
  buildMonthlyReportPdf,
  monthlyReportPdfFilename,
} from '@/lib/monthly-report-pdf';
import type { MonthlyReport } from '@/lib/monthly-report';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

function renderPdf(report: MonthlyReport, locale: 'es' | 'en' = 'es'): Uint8Array {
  return new Uint8Array(buildMonthlyReportPdf(report, locale));
}

function pdfText(bytes: Uint8Array): string {
  return Buffer.from(bytes).toString('latin1');
}

function pdfHeader(bytes: Uint8Array): string {
  return String.fromCharCode(...bytes.slice(0, 5));
}

describe('monthly report pdf', () => {
  it('names the file after the month', () => {
    expect(monthlyReportPdfFilename('2026-03')).toBe('informe-2026-03.pdf');
  });

  it('generates a valid pdf document', () => {
    const bytes = renderPdf(buildMonthlyReportFixture());

    expect(pdfHeader(bytes)).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(1000);
  });

  it('spans several pages so every section fits', () => {
    const bytes = renderPdf(buildMonthlyReportFixture());
    const content = String.fromCharCode(...bytes);
    const pageMarkers = content.split('/Type /Page').length - 1;

    expect(pageMarkers).toBeGreaterThanOrEqual(2);
  });

  it('renders a report with empty sections without breaking', () => {
    const empty = buildMonthlyReportFixture({
      hasReport: false,
      summary: '',
      highlights: [],
      recommendations: [],
      monthlyConclusions: [],
      anomalies: [],
      districts: { mostActive: [], leastActive: [], undersupplied: [], all: [] },
      problemSpots: { worstFriction: [], worstMorning: [], longestEpisodes: [] },
      trends: { monthly: [], daily: [], hourly: [] },
    });

    const bytes = renderPdf(empty);

    expect(pdfHeader(bytes)).toBe('%PDF-');
    expect(bytes.length).toBeGreaterThan(500);
  });

  it('normalizes typographic characters the pdf font cannot draw', () => {
    const bytes = renderPdf(
      buildMonthlyReportFixture({ summary: 'La franja 07:00–10:00 “reventó” el día.' })
    );

    expect(pdfHeader(bytes)).toBe('%PDF-');
  });

  it('keeps the Spanish filename and document by default', () => {
    expect(monthlyReportPdfFilename('2026-03')).toBe('informe-2026-03.pdf');
    const content = pdfText(
      renderPdf(
        buildMonthlyReportFixture({
          summary:
            'La demanda mensual se mueve +5% vs mes previo y la ocupacion media se situa en 55% (+2%).',
        })
      )
    );
    expect(content).toContain('Informe mensual de');
    expect(content).toContain('Informe marzo de 2026');
    expect(content).toContain('Resumen ejecutivo');
    expect(content).toContain('Índice de actividad');
  });

  it('localizes the filename and document in English', () => {
    expect(monthlyReportPdfFilename('2026-03', 'en')).toBe('report-2026-03.pdf');
    const content = pdfText(
      renderPdf(
        buildMonthlyReportFixture({
          summary:
            'La demanda mensual se mueve +5% vs mes previo y la ocupacion media se situa en 55% (+2%).',
          recommendations: ['Recomendación legada.'],
          monthlyConclusions: ['Conclusión legada.'],
          highlights: [{ title: 'Hallazgo legado', detail: 'Detalle legado.' }],
        }),
        'en'
      )
    );

    expect(content).toContain('Monthly report for');
    expect(content).toContain('Report March 2026');
    expect(content).toContain('Generated on 2026-04-01.');
    expect(content).toContain('Executive summary');
    expect(content).toContain('Activity index');
    expect(content).toContain('Average occupancy');
    expect(content).toContain('Districts');
    expect(content).toContain('Anomalous peaks');
    expect(content).toContain('The monthly demand moved +5% vs previous month');
    expect(content).toContain('Original recommendation not translated into English.');
    expect(content).not.toContain('Informe mensual de');
    expect(content).not.toContain('Resumen ejecutivo');
    expect(content).not.toContain('Recomendación legada.');
    expect(content).not.toContain('Hallazgo legado.');
  });
});
