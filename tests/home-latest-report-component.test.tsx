import { beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import type { HomeLatestReportData } from '@/lib/home-latest-report';

const { state, trackedLinks, serverFnMock } = vi.hoisted(() => ({
  state: { path: '/' },
  trackedLinks: [] as Array<{
    href?: string;
    ctaEvent?: Record<string, unknown>;
    download?: boolean;
  }>,
  serverFnMock: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return {
    ...actual,
    useLocation: () => ({ pathname: state.path, publicHref: state.path }),
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    ctaEvent,
    download,
  }: {
    children: ReactNode;
    href: string;
    ctaEvent?: Record<string, unknown>;
    download?: boolean;
  }) => {
    trackedLinks.push({ href, ctaEvent, download });
    return <a href={href}>{children}</a>;
  },
}));

vi.mock('@/server-functions/home-latest-report', () => ({
  getHomeLatestMonthlyReport: serverFnMock,
}));

import {
  HOME_LATEST_REPORT_QUERY_KEY,
  LatestMonthlyReport,
} from '@/app/_components/home/LatestMonthlyReport';

const data: HomeLatestReportData = {
  monthKey: '2026-03',
  monthLabel: 'marzo de 2026',
  periodStart: '2026-03-01T00:00:00.000Z',
  periodEnd: '2026-03-31T23:59:59.999Z',
  currentMonth: '2026-04',
  currentMonthLabel: 'abril de 2026',
  coverage: {
    coveredDays: 30,
    expectedDays: 31,
    label: 'periodo incompleto',
    isComplete: false,
  },
  conclusions: [
    'La franja de 08:00–09:00 es la de mayor ocupación media de la red (80% de ocupación media).',
    'El barrio con más horas con estaciones vacías o llenas es Delicias: 24% de las horas hubo estaciones vacías (sin bicis) y 20% llenas (sin huecos).',
    'El día más atípico fue el 19 mar 2026, con más uso del habitual · Festivo (Festivo local).',
  ],
  reportHref: '/informes/2026-03',
  archiveHref: '/informes',
  currentMonthHref: '/informes/2026-04',
  pdfHref: '/api/reports?month=2026-03&format=pdf',
  previousReports: [
    { monthKey: '2026-02', label: 'febrero de 2026', href: '/informes/2026-02' },
    { monthKey: '2026-01', label: 'enero de 2026', href: '/informes/2026-01' },
  ],
};

const dataEn: HomeLatestReportData = {
  ...data,
  monthLabel: 'March 2026',
  currentMonthLabel: 'April 2026',
  coverage: { ...data.coverage, label: 'incomplete period' },
  conclusions: [
    'The 08:00–09:00 slot has the highest average network occupancy (80% de ocupación media).',
  ],
  pdfHref: '/api/reports?month=2026-03&format=pdf&locale=en',
  previousReports: [
    { monthKey: '2026-02', label: 'February 2026', href: '/informes/2026-02' },
  ],
};

function renderLatest(
  payload: HomeLatestReportData | null,
  locale: 'es' | 'en' = 'es',
): string {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  client.setQueryData([HOME_LATEST_REPORT_QUERY_KEY, locale], payload);
  return renderToStaticMarkup(
    <QueryClientProvider client={client}>
      <LatestMonthlyReport />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  state.path = '/';
  trackedLinks.length = 0;
  serverFnMock.mockReset();
});

describe('LatestMonthlyReport', () => {
  it('renders the latest closed report, coverage, conclusions and tracked actions in Spanish', () => {
    const html = renderLatest(data);

    expect(html).toContain('Último informe mensual');
    expect(html).toContain('Informe de marzo de 2026');
    expect(html).toContain('Mes actual: abril de 2026');
    expect(html).toContain('Periodo: marzo de 2026');
    expect(html).toContain('Cobertura: 30 de 31 días (periodo incompleto)');
    expect(html).toContain('Conclusiones del mes');
    expect(html).toContain('La franja de 08:00–09:00');
    expect(html).toContain('Ver informe');
    expect(html).toContain('Informes anteriores');
    expect(html).toContain('Ver mes actual');
    expect(html).toContain('Descargar PDF');
    expect(html).toContain('Informe febrero de 2026');
    expect(html).toContain('href="/informes/2026-03"');
    expect(html).toContain('href="/informes/2026-04"');
    expect(html).toContain('href="/api/reports?month=2026-03&amp;format=pdf"');
    expect(html).not.toContain('href="/en/');

    expect(trackedLinks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          href: '/informes/2026-03',
          ctaEvent: expect.objectContaining({
            source: 'home_latest_report',
            ctaId: 'open_report',
            entityType: 'report',
            monthPresent: true,
          }),
        }),
        expect.objectContaining({
          href: '/informes',
          ctaEvent: expect.objectContaining({
            source: 'home_latest_report',
            ctaId: 'open_previous_reports',
          }),
        }),
        expect.objectContaining({
          href: '/informes/2026-04',
          ctaEvent: expect.objectContaining({
            source: 'home_latest_report',
            ctaId: 'open_current_month',
          }),
        }),
        expect.objectContaining({
          href: '/api/reports?month=2026-03&format=pdf',
          download: true,
          ctaEvent: expect.objectContaining({
            source: 'home_latest_report',
            ctaId: 'download_pdf',
          }),
        }),
        expect.objectContaining({
          href: '/informes/2026-02',
          ctaEvent: expect.objectContaining({
            source: 'home_latest_report',
            ctaId: 'open_previous_report',
          }),
        }),
      ]),
    );
  });

  it('renders the English copy from useT locale and hides PDF when it does not exist', () => {
    state.path = '/en';
    const html = renderLatest({ ...dataEn, pdfHref: null }, 'en');

    expect(html).toContain('Latest monthly report');
    expect(html).toContain('Report for March 2026');
    expect(html).toContain('Current month: April 2026');
    expect(html).toContain('Period: March 2026');
    expect(html).toContain('Coverage: 30 of 31 days (incomplete period)');
    expect(html).toContain('Monthly conclusions');
    expect(html).toContain('View report');
    expect(html).toContain('Previous reports');
    expect(html).toContain('View current month');
    expect(html).toContain('Report February 2026');
    expect(html).not.toContain('Descargar PDF');
    expect(html).not.toContain('Último informe mensual');
    expect(html).not.toContain('Cobertura:');
  });

  it('renders nothing without data or when the isolated load fails', () => {
    expect(renderLatest(null)).toBe('');

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const queryCache = client.getQueryCache();
    const query = queryCache.build(client, {
      queryKey: [HOME_LATEST_REPORT_QUERY_KEY, 'es'],
    });
    query.setState({
      status: 'error',
      error: new Error('unavailable'),
      fetchStatus: 'idle',
    });

    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <LatestMonthlyReport />
      </QueryClientProvider>,
    );
    expect(html).toBe('');
  });
});
