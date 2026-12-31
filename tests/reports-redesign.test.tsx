import { describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    href,
    children,
    className,
  }: {
    href?: string;
    children: React.ReactNode;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/app/_components/WhatsAppShareLink', () => ({
  WhatsAppShareLink: ({ url, text }: { url: string; text: string }) => (
    <a href={url} data-share-text={text}>
      WhatsApp
    </a>
  ),
}));

import { ReportAdjacentMonths } from '@/app/informes/_components/ReportAdjacentMonths';
import { ReportAnnualEvolution } from '@/app/informes/_components/ReportAnnualEvolution';
import { ReportEvents } from '@/app/informes/_components/ReportEvents';
import {
  ReportExportBar,
  getAvailableReportExportSections,
} from '@/app/informes/_components/ReportExportBar';
import { ReportSectionNav } from '@/app/informes/_components/ReportSectionNav';
import { ReportSummary } from '@/app/informes/_components/ReportSummary';
import {
  archiveDemandTrendFor,
  buildAnnualEvolution,
  reportDailyAverage,
  resolveReportArchivePeriods,
  resolveReportYears,
  selectClosedConclusions,
  filterMonthsByYear,
} from '@/app/informes/_components/report-model';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

describe('reports archive model', () => {
  it('separates the latest closed month from the provisional current month', () => {
    const periods = resolveReportArchivePeriods(
      ['2026-04', '2026-03', '2026-02'],
      '2026-04',
    );

    expect(periods.latestClosedMonth).toBe('2026-03');
    expect(periods.provisionalMonth).toBe('2026-04');
    expect(periods.provisionalMonths).toEqual(['2026-04']);
    expect(periods.closedMonths).toEqual(['2026-03', '2026-02']);
  });

  it('filters by year and lists years newest first', () => {
    const months = ['2026-03', '2026-02', '2025-12', '2025-01'];
    expect(resolveReportYears(months)).toEqual(['2026', '2025']);
    expect(filterMonthsByYear(months, '2025')).toEqual(['2025-12', '2025-01']);
    expect(filterMonthsByYear(months, null)).toEqual(months);
  });

  it('normalizes month totals by calendar days for the archive trend', () => {
    const june = {
      monthKey: '2026-06',
      demandScore: 3000,
      avgOccupancy: 0.5,
      activeStations: 10,
      sampleCount: 100,
    };
    const july = {
      monthKey: '2026-07',
      demandScore: 3100,
      avgOccupancy: 0.5,
      activeStations: 10,
      sampleCount: 100,
    };

    expect(archiveDemandTrendFor('2026-07', july, june, '2026-08')).toBe(0);
    expect(archiveDemandTrendFor('2026-07', july, june, '2026-07')).toBeNull();
  });

  it('builds annual evolution with total, daily average, year-on-year and provisional marker', () => {
    const rows = [
      {
        monthKey: '2025-07',
        demandScore: 3000,
        avgOccupancy: 0.5,
        activeStations: 10,
        sampleCount: 100,
      },
      {
        monthKey: '2026-07',
        demandScore: 3100,
        avgOccupancy: 0.6,
        activeStations: 12,
        sampleCount: 120,
      },
      {
        monthKey: '2026-08',
        demandScore: 800,
        avgOccupancy: 0.4,
        activeStations: 12,
        sampleCount: 40,
      },
    ];
    const evolution = buildAnnualEvolution(rows, '2026', '2026-08');

    expect(evolution.points).toHaveLength(2);
    expect(evolution.points[0]).toMatchObject({
      monthKey: '2026-07',
      total: 3100,
      dailyAverage: 100,
      provisional: false,
    });
    expect(evolution.points[0]?.yoyRatio).toBeCloseTo((100 - 3000 / 31) / (3000 / 31));
    expect(evolution.points[1]?.provisional).toBe(true);
    expect(evolution.total).toBe(3900);
    expect(evolution.dailyAverage).toBeCloseTo(3900 / (31 + 31));
  });

  it('caps the latest closed conclusions at three and computes daily average safely', () => {
    expect(selectClosedConclusions(['a', 'b', 'c', 'd'], 3)).toEqual(['a', 'b', 'c']);
    expect(reportDailyAverage(3100, 31)).toBe(100);
    expect(reportDailyAverage(100, 0)).toBeNull();
  });
});

describe('reports archive components', () => {
  it('renders the annual evolution with explicit total/daily labels and an accessible table', () => {
    const html = renderToStaticMarkup(
      <ReportAnnualEvolution
        monthlyRows={[
          {
            monthKey: '2026-07',
            demandScore: 3100,
            avgOccupancy: 0.5,
            activeStations: 10,
            sampleCount: 100,
          },
          {
            monthKey: '2026-08',
            demandScore: 800,
            avgOccupancy: 0.4,
            activeStations: 10,
            sampleCount: 40,
          },
        ]}
        year="2026"
        currentMonth="2026-08"
        locale="es"
      />,
    );

    expect(html).toContain('Evolución anual 2026');
    expect(html).toContain('Total del mes');
    expect(html).toContain('Media diaria');
    expect(html).toContain('Provisional');
    expect(html).toContain('<table');
    expect(html).toContain('caption');
    expect(html).toContain('/informes/2026-07');
  });

  it('renders localized annual evolution in English', () => {
    const html = renderToStaticMarkup(
      <ReportAnnualEvolution
        monthlyRows={[
          {
            monthKey: '2026-07',
            demandScore: 3100,
            avgOccupancy: 0.5,
            activeStations: 10,
            sampleCount: 100,
          },
        ]}
        year="2026"
        currentMonth="2026-08"
        locale="en"
      />,
    );

    expect(html).toContain('Annual trend 2026');
    expect(html).toContain('Daily average');
    expect(html).not.toContain('Evolución anual');
  });
});

describe('report detail components', () => {
  it('renders the contextual index with desktop navigation and mobile details', () => {
    const html = renderToStaticMarkup(
      <ReportSectionNav
        items={[
          { id: 'resumen', label: 'Resumen' },
          { id: 'barrios', label: 'Barrios' },
        ]}
      />,
    );

    expect(html).toContain('<details');
    expect(html).toContain('Contenido del informe');
    expect(html).toContain('En este informe');
    expect(html).toContain('aria-label="En este informe"');
    expect(html).toContain('href="#resumen"');
    expect(html).toContain('href="#barrios"');
  });

  it('renders previous and next adjacent month links', () => {
    const html = renderToStaticMarkup(
      <ReportAdjacentMonths previous="2026-02" next="2026-04" locale="es" />,
    );

    expect(html).toContain('Mes anterior');
    expect(html).toContain('Mes siguiente');
    expect(html).toContain('href="/informes/2026-02"');
    expect(html).toContain('href="/informes/2026-04"');
    expect(html).toContain('febrero de 2026');
    expect(html).toContain('abril de 2026');
  });

  it('renders report events and partial source notice', () => {
    const html = renderToStaticMarkup(
      <ReportEvents
        events={[
          {
            from: '2026-03-19',
            to: '2026-03-19',
            label: 'Festivo local',
            category: 'Festivo',
            source: 'Calendario del servicio',
            days: 2,
            occupancy: 0.55,
            cityEventPath: '/eventos/2026/festivo-local',
          },
        ]}
        unavailable={['Fuente X']}
        locale="es"
      />,
    );

    expect(html).toContain('Acontecimientos del mes (1)');
    expect(html).toContain('Fuentes sin actualizar: Fuente X.');
    expect(html).toContain('Festivo local');
    expect(html).toContain('55% de ocupación · 2 días');
    expect(html).toContain('/eventos/2026/festivo-local');
  });

  it('deduplicates the summary narrative against the balance headline', () => {
    const base = buildMonthlyReportFixture();
    const report = {
      ...base,
      summary: base.balance.headline,
    };
    const html = renderToStaticMarkup(<ReportSummary report={report} locale="es" />);

    expect(html.match(/La red creció frente al mes anterior/g) ?? []).toHaveLength(1);
    expect(html).toContain('30 de 31 días con datos');
  });

  it('offers the download menu with PDF, CSV, JSON and only sections with data', () => {
    const report = buildMonthlyReportFixture({
      anomalies: [],
      topStations: [],
      monthlyConclusions: [],
    });
    const html = renderToStaticMarkup(
      <ReportExportBar month="2026-03" report={report} locale="es" />,
    );

    expect(html).toContain('Descargar');
    expect(html).toContain('Descargar PDF');
    expect(html).toContain('Descargar CSV');
    expect(html).toContain('Descargar JSON');
    expect(html).toContain('Exportar por sección (CSV)');
    expect(html).toContain('section=barrios');
    expect(html).not.toContain('section=anomalias');
    expect(html).not.toContain('section=estaciones-top');
    expect(html).not.toContain('section=conclusiones');
    expect(
      getAvailableReportExportSections(report, 'es').map((section) => section.id),
    ).not.toContain('anomalias');
  });

  it('does not offer downloads for a report without published data', () => {
    const report = buildMonthlyReportFixture({
      hasReport: false,
      coverage: {
        ...buildMonthlyReportFixture().coverage,
        coveredDays: 0,
        isClosed: true,
        isComplete: false,
      },
    });
    const html = renderToStaticMarkup(
      <ReportExportBar month="2026-03" report={report} locale="es" />,
    );

    expect(html).toContain('Las descargas estarán disponibles');
    expect(html).not.toContain('format=csv');
    expect(html).not.toContain('Descargar PDF');
  });
});
