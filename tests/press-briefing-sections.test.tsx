// @vitest-environment jsdom
import type { MouseEventHandler, ReactNode } from 'react';
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, describe, expect, it, vi } from 'vitest';

const { getPressBriefingMock } = vi.hoisted(() => ({
  getPressBriefingMock: vi.fn(),
}));

vi.mock('@/server-functions/press-briefing', () => ({
  getPressBriefing: getPressBriefingMock,
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
    onClick,
  }: {
    children?: ReactNode;
    href?: string;
    className?: string;
    onClick?: MouseEventHandler<HTMLAnchorElement>;
  }) => (
    <a href={href} className={className} onClick={onClick}>
      {children}
    </a>
  ),
}));

import { PressBriefingSections } from '@/app/prensa/_components/PressBriefingSections';

const sharedProps = {
  siteUrl: 'https://datosbizi.com',
  brandName: 'DatosBizi',
  systemName: 'Bici Zaragoza',
  cityName: 'Zaragoza',
  accessedLabel: '31/12/2026 10:00',
  loadedAt: '2026-12-31T10:00:00.000Z',
  socialImagePath: '/og-image.png',
};

function renderBriefing() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PressBriefingSections {...sharedProps} />
    </QueryClientProvider>
  );
}

afterEach(() => {
  cleanup();
  getPressBriefingMock.mockReset();
});

describe('PressBriefingSections', () => {
  it('shows deterministic loading states before the cached briefing arrives', () => {
    getPressBriefingMock.mockReturnValue(new Promise(() => {}));
    renderBriefing();

    expect(screen.getByText('Consultando descubrimientos citables…')).toBeTruthy();
    expect(screen.getByText('Consultando informe cerrado…')).toBeTruthy();
    expect(screen.getByText('Consultando exportaciones del informe…')).toBeTruthy();
  });

  it('fetches the compact briefing once and renders all sections', async () => {
    getPressBriefingMock.mockResolvedValue({
      generatedAt: '2026-12-31T10:00:00.000Z',
      insights: {
        status: 'ok',
        monthKey: '2026-11',
        generatedAt: '2026-12-02T00:00:00.000Z',
        items: [
          {
            id: 'i1',
            slug: 'mejora',
            href: '/descubre/2026/11/mejora',
            title: 'Mejora en Plaza España',
            summary: 'Resumen',
            typeLabel: 'Mejora en estación',
            periodLabel: '2026-11-01 a 2026-11-30',
            valueLabel: '120',
            variationLabel: '+20%',
            coverageLabel: 'mes completo',
            publishedAt: '2026-12-02T00:00:00.000Z',
            updatedAt: '2026-12-02T00:00:00.000Z',
          },
        ],
      },
      closedReport: {
        month: '2026-11',
        monthLabel: 'noviembre de 2026',
        generatedAt: '2026-12-01T05:10:00.000Z',
        dataState: 'ok',
        coverageState: null,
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
        comparison: {
          isComparable: true,
          periodLabel: 'mes completo',
          reason: 'Cerrado',
          normalizedDemandRatio: 0.04,
          trend: 'mejora',
          previousMonthKey: '2026-10',
        },
        balance: { tone: 'up', headline: 'Buena evolución', detail: 'Detalle' },
        summary: 'Resumen del mes.',
        href: '/informes/2026-11',
        exports: {
          pdf: '/api/reports?month=2026-11&format=pdf',
          csv: '/api/reports?month=2026-11&format=csv',
          json: '/api/reports?month=2026-11',
        },
      },
      closedReportState: 'available',
    });

    renderBriefing();

    expect(await screen.findByText('Mejora en Plaza España')).toBeTruthy();
    expect(
      screen.getByRole('heading', { name: 'Informe cerrado · noviembre de 2026' })
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Descargar PDF' })).toBeTruthy();
    expect(getPressBriefingMock).toHaveBeenCalledTimes(1);
  });
});
