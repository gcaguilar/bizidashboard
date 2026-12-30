import { describe, expect, it } from 'vitest';
import {
  REPORT_EXPORT_SECTION_IDS,
  buildReportExportSections,
  getReportExportSection,
  isReportExportSectionId,
  listReportExportSections,
  monthlyReportCsvFilename,
} from '@/lib/monthly-report-export';
import { localizeMonthlyReport } from '@/lib/i18n/reports';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

const report = buildMonthlyReportFixture();

describe('monthly report export', () => {
  it('builds one section per declared id, in order', () => {
    const sections = buildReportExportSections(report);

    expect(sections.map((section) => section.id)).toEqual([...REPORT_EXPORT_SECTION_IDS]);
    for (const section of sections) {
      expect(section.headers.length).toBeGreaterThan(0);
      expect(section.title).not.toEqual('');
    }
  });

  it('summarizes the headline metrics in the first section', () => {
    const summary = getReportExportSection(report, 'resumen');

    expect(summary.headers).toEqual(['metrica', 'valor']);
    expect(summary.rows).toContainEqual(['Índice de actividad', 5200]);
    expect(summary.rows).toContainEqual(['Días cubiertos', 30]);
    expect(summary.rows).toContainEqual(['Hora punta', 9]);
  });

  it('merges the three district rankings with a ranking column', () => {
    const barrios = getReportExportSection(report, 'barrios');

    expect(barrios.rows).toEqual([
      ['Más activos', 'Centro', 900, 0.6, 12, 40, 30, 500, 0.14],
      ['Menos usados', 'Rural', 100, 0.2, 3, 10, 0, 400, 0.03],
      ['Desabastecimiento', 'Delicias', 700, 0.7, 10, 120, 100, 500, 0.44],
    ]);
  });

  it('exports anomaly causes as human labels and keeps unknown ones empty', () => {
    const anomalias = getReportExportSection(report, 'anomalias');

    expect(anomalias.rows).toContainEqual([
      '2026-03-19',
      400,
      180,
      1.2,
      3.1,
      'up',
      'Festivo: Festivo local',
    ]);
    expect(anomalias.rows).toContainEqual(['2026-03-20', 10, 180, -0.94, -2.8, 'down', null]);
  });

  it('exports station rankings', () => {
    expect(getReportExportSection(report, 'estaciones-top').rows).toEqual([
      ['105', 'Estación 105', 42],
    ]);
    expect(getReportExportSection(report, 'estaciones-menos-usadas').rows).toEqual([
      ['106', 'Estación 106', 3],
    ]);
  });

  it('validates section ids and lists them for the UI', () => {
    expect(isReportExportSectionId('barrios')).toBe(true);
    expect(isReportExportSectionId('no-existe')).toBe(false);
    expect(listReportExportSections()).toHaveLength(REPORT_EXPORT_SECTION_IDS.length);
  });

  it('keeps Spanish as the default and builds English sections on request', () => {
    const es = buildReportExportSections(report);
    const en = buildReportExportSections(report, 'en');

    expect(es[0]).toEqual({
      id: 'resumen',
      title: 'Resumen',
      headers: ['metrica', 'valor'],
      rows: expect.arrayContaining([
        ['Mes', 'marzo de 2026'],
        ['Índice de actividad', 5200],
      ]),
    });

    expect(en.map((section) => section.id)).toEqual([...REPORT_EXPORT_SECTION_IDS]);
    expect(en.map((section) => section.title)).toEqual(
      expect.arrayContaining([
        'Summary',
        'Monthly trends',
        'Districts',
        'Anomalous peaks',
        'Recommendations',
      ]),
    );
    expect(en[0]).toEqual({
      id: 'resumen',
      title: 'Summary',
      headers: ['metric', 'value'],
      rows: expect.arrayContaining([
        ['Month', 'March 2026'],
        ['Summary', 'Original summary not translated into English.'],
        ['Activity index', 5200],
        ['Average occupancy', 0.55],
        ['Covered days', 30],
        ['Peak hour', 9],
      ]),
    });

    const districts = en.find((section) => section.id === 'barrios');
    expect(districts?.title).toBe('Districts');
    expect(districts?.headers).toEqual([
      'ranking',
      'district',
      'estimated_movement',
      'average_occupancy',
      'stations',
      'empty_hours',
      'full_hours',
      'total_hours',
      'friction_rate',
    ]);
    const firstDistrictRow = districts?.rows[0];
    expect(Array.isArray(firstDistrictRow) ? firstDistrictRow[0] : undefined).toBe('Most active');

    const anomalies = en.find((section) => section.id === 'anomalias');
    expect(anomalies?.headers).toEqual([
      'day',
      'estimated_movement',
      'baseline',
      'deviation',
      'z',
      'direction',
      'cause',
    ]);
    expect(anomalies?.rows).toContainEqual([
      '2026-03-19',
      400,
      180,
      1.2,
      3.1,
      'up',
      'Holiday (Local holiday)',
    ]);

    expect(listReportExportSections('en').find((item) => item.id === 'barrios')?.title).toBe(
      'Districts',
    );
    expect(monthlyReportCsvFilename('2026-03')).toBe('informe-2026-03.csv');
    expect(monthlyReportCsvFilename('2026-03', 'en')).toBe('report-2026-03.csv');
    expect(monthlyReportCsvFilename('2026-03', 'en', 'barrios')).toBe(
      'report-2026-03-barrios.csv',
    );
  });

  it('localizes narrative rows and does not re-localize an already localized report', () => {
    const englishReport = localizeMonthlyReport(
      buildMonthlyReportFixture({
        summary:
          'La demanda mensual se mueve +5% vs mes previo y la ocupacion media se situa en 55% (+2%).',
        recommendations: ['Recomendación legada.'],
        monthlyConclusions: ['Conclusión legada.'],
        highlights: [{ title: 'Hallazgo legado', detail: 'Detalle legado.' }],
      }),
      'en',
    );
    const sections = buildReportExportSections(englishReport, 'en');

    const summary = sections.find((section) => section.id === 'resumen');
    expect(summary?.rows).toContainEqual([
      'Summary',
      'The monthly demand moved +5% vs previous month and average occupancy stood at 55% (+2%).',
    ]);

    const conclusions = sections.find((section) => section.id === 'conclusiones');
    expect(conclusions?.rows).toEqual([['Original conclusion not translated into English.']]);
    const highlights = sections.find((section) => section.id === 'hallazgos');
    expect(highlights?.rows).toEqual([
      ['Untranslated finding', 'Original finding not translated into English.'],
    ]);
    const recommendations = sections.find((section) => section.id === 'recomendaciones');
    expect(recommendations?.rows).toEqual([
      ['Original recommendation not translated into English.'],
    ]);
  });
});
