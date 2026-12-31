// @vitest-environment jsdom
import type { MouseEventHandler, ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PressInsightsSection } from '@/app/prensa/_components/PressInsightsSection';
import { PressClosedReportSection } from '@/app/prensa/_components/PressClosedReportSection';
import { PressDownloadsSection } from '@/app/prensa/_components/PressDownloadsSection';
import { PressCitationSection } from '@/app/prensa/_components/PressCitationSection';
import { PressContactSection } from '@/app/prensa/_components/PressContactSection';
import type {
  PressClosedReportSummary,
  PressInsightsBriefing,
} from '@/lib/press-briefing';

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

const baseInsight = {
  id: 'i1',
  slug: 'mejora-plaza',
  href: '/descubre/2026/10/mejora-plaza',
  title: 'Mejora en Plaza España',
  summary: 'La actividad creció frente al periodo equivalente.',
  typeLabel: 'Mejora en estación',
  periodLabel: '2026-10-01 a 2026-10-31',
  valueLabel: '120',
  variationLabel: '+20%',
  coverageLabel: 'mes completo',
  publishedAt: '2026-11-02T00:00:00.000Z',
  updatedAt: '2026-11-02T00:00:00.000Z',
};

const insightsOk: PressInsightsBriefing = {
  status: 'ok',
  monthKey: '2026-10',
  generatedAt: '2026-11-02T00:00:00.000Z',
  items: [baseInsight],
};

const closedReport: PressClosedReportSummary = {
  month: '2026-11',
  monthLabel: 'noviembre de 2026',
  generatedAt: '2026-12-01T05:10:00.000Z',
  dataState: 'ok',
  coverageState: {
    state: 'complete',
    label: 'Completo',
    description: 'Cobertura completa del mes.',
  },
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
  summary: 'En noviembre la red mantuvo su actividad.',
  href: '/informes/2026-11',
  exports: {
    pdf: '/api/reports?month=2026-11&format=pdf',
    csv: '/api/reports?month=2026-11&format=csv',
    json: '/api/reports?month=2026-11',
  },
};

const sharedProps = {
  siteUrl: 'https://datosbizi.com',
  brandName: 'DatosBizi',
  systemName: 'Bici Zaragoza',
  cityName: 'Zaragoza',
  accessedLabel: '31/12/2026 10:00',
};

beforeEach(() => {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
    configurable: true,
  });
});

afterEach(() => {
  cleanup();
});

describe('PressInsightsSection', () => {
  it('lists citable discoveries with permanent links and copies their citation', async () => {
    render(<PressInsightsSection briefing={insightsOk} {...sharedProps} />);

    expect(screen.getByRole('heading', { name: 'Descubrimientos citables' })).toBeTruthy();
    expect(screen.getByText('Mejora en Plaza España')).toBeTruthy();
    expect(screen.getByText('120')).toBeTruthy();
    expect(screen.getByText('+20%')).toBeTruthy();
    const openLink = screen.getByRole('link', { name: 'Ver descubrimiento' });
    expect(openLink.getAttribute('href')).toBe('/descubre/2026/10/mejora-plaza');

    fireEvent.click(
      screen.getByRole('button', { name: 'Copiar cita de Mejora en Plaza España' })
    );
    const writeText = navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
    await waitFor(() => {
      expect(writeText).toHaveBeenCalledTimes(1);
    });
    const copied = writeText.mock.calls[0]?.[0] as string;
    expect(copied).toContain('DatosBizi (2026). Mejora en Plaza España');
    expect(copied).toContain('https://datosbizi.com/descubre/2026/10/mejora-plaza');
    expect(screen.getByText('Copiado')).toBeTruthy();
  });

  it('shows explicit degraded and empty states without inventing discoveries', () => {
    const { rerender } = render(
      <PressInsightsSection
        briefing={{
          status: 'degraded',
          monthKey: '2026-10',
          generatedAt: '2026-11-02T00:00:00.000Z',
          items: [],
        }}
        {...sharedProps}
      />
    );
    expect(
      screen.getByText('Los descubrimientos no están disponibles con cobertura suficiente')
    ).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Ver descubrimiento' })).toBeNull();

    rerender(
      <PressInsightsSection
        briefing={{
          status: 'empty',
          monthKey: '2026-10',
          generatedAt: '2026-11-02T00:00:00.000Z',
          items: [],
        }}
        {...sharedProps}
      />
    );
    expect(screen.getByText('Sin descubrimientos citables publicados')).toBeTruthy();
  });
});

describe('PressClosedReportSection', () => {
  it('shows closed report figures, citation and permanent link', async () => {
    render(
      <PressClosedReportSection
        report={closedReport}
        state="available"
        {...sharedProps}
      />
    );

    expect(
      screen.getByRole('heading', { name: 'Informe cerrado · noviembre de 2026' })
    ).toBeTruthy();
    expect(screen.getByText('Índice de actividad')).toBeTruthy();
    expect(screen.getByText('Ocupación media')).toBeTruthy();
    expect(screen.getByText('47%')).toBeTruthy();
    expect(screen.getByText('Estaciones activas')).toBeTruthy();
    expect(screen.getByText('30 / 30')).toBeTruthy();
    expect(screen.getByText('08:00')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir informe completo' }).getAttribute('href')).toBe(
      '/informes/2026-11'
    );

    fireEvent.click(
      screen.getByRole('button', { name: 'Copiar cita del informe de noviembre de 2026' })
    );
    const writeText = navigator.clipboard.writeText as ReturnType<typeof vi.fn>;
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    expect(writeText.mock.calls[0]?.[0]).toContain(
      'DatosBizi (2026). Informe mensual de noviembre de 2026.'
    );
    expect(writeText.mock.calls[0]?.[0]).toContain('https://datosbizi.com/informes/2026-11');
  });

  it('distinguishes unavailable from not-yet-published reports', () => {
    const { rerender } = render(
      <PressClosedReportSection report={null} state="error" {...sharedProps} />
    );
    expect(screen.getByText('No se pudo consultar el archivo de informes')).toBeTruthy();

    rerender(<PressClosedReportSection report={null} state="empty" {...sharedProps} />);
    expect(screen.getByText('Aún no hay un informe cerrado disponible')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir archivo de informes' })).toBeTruthy();
  });
});

describe('PressDownloadsSection', () => {
  it('exposes report exports, social image and open data downloads when a report exists', () => {
    render(
      <PressDownloadsSection
        report={closedReport}
        siteUrl="https://datosbizi.com"
        socialImagePath="/og-image.png"
      />
    );

    expect(screen.getByRole('link', { name: 'Descargar PDF' }).getAttribute('href')).toBe(
      '/api/reports?month=2026-11&format=pdf'
    );
    expect(screen.getByRole('link', { name: 'Descargar CSV' }).getAttribute('href')).toBe(
      '/api/reports?month=2026-11&format=csv'
    );
    expect(screen.getByRole('link', { name: 'Descargar JSON' }).getAttribute('href')).toBe(
      '/api/reports?month=2026-11'
    );
    expect(screen.getByRole('link', { name: 'Descargar imagen social' }).getAttribute('href')).toBe(
      'https://datosbizi.com/og-image.png'
    );
    expect(screen.getByRole('link', { name: 'Estaciones CSV' }).getAttribute('href')).toContain(
      '/api/stations?format=csv'
    );
  });

  it('links to the reports archive when no closed report is available', () => {
    render(
      <PressDownloadsSection
        report={null}
        siteUrl="https://datosbizi.com"
        socialImagePath="/og-image.png"
      />
    );
    expect(screen.queryByRole('link', { name: 'Descargar PDF' })).toBeNull();
    expect(screen.getByRole('link', { name: 'Ir al archivo de informes' }).getAttribute('href')).toBe(
      '/informes'
    );
  });
});

describe('PressCitationSection and PressContactSection', () => {
  it('shows the general citation, copy actions and section permalinks', () => {
    render(
      <PressCitationSection
        brandName="DatosBizi"
        systemName="Bici Zaragoza"
        cityName="Zaragoza"
        siteUrl="https://datosbizi.com"
        loadedAt="2026-12-31T10:00:00.000Z"
      />
    );

    expect(screen.getByText(/DatosBizi \(2026\)\. Observatorio independiente de Bici Zaragoza Zaragoza\./)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Enlace a cifras fechadas' }).getAttribute('href')).toBe(
      '#cifras'
    );
    expect(screen.getByRole('link', { name: 'Enlace a descubrimientos' }).getAttribute('href')).toBe(
      '#descubrimientos'
    );
    expect(screen.getByRole('button', { name: 'Copiar cita' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Copiar enlace de la sala de prensa' })).toBeTruthy();
  });

  it('renders configured contact channels and falls back to the internal contact page', () => {
    const { rerender } = render(
      <PressContactSection
        brandName="DatosBizi"
        systemName="Bici Zaragoza"
        cityName="Zaragoza"
        contactUrl="https://example.com/prensa"
        ownerUrl="https://example.com/proyecto"
        socialImageUrl="https://datosbizi.com/og-image.png"
      />
    );

    const contact = screen.getByRole('link', { name: 'Contacto de prensa' });
    expect(contact.getAttribute('href')).toBe('https://example.com/prensa');
    expect(contact.getAttribute('rel')).toBe('noopener noreferrer');
    expect(screen.getByRole('link', { name: 'Contactar con el proyecto' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ir a contacto' }).getAttribute('href')).toBe('/contacto');
    expect(screen.getByRole('link', { name: 'Ver metodología' }).getAttribute('href')).toBe(
      '/metodologia'
    );

    rerender(
      <PressContactSection
        brandName="DatosBizi"
        systemName="Bici Madrid"
        cityName="Madrid"
        contactUrl={null}
        ownerUrl={null}
        socialImageUrl="https://datosbizi.com/og-image.png"
      />
    );
    expect(screen.queryByRole('link', { name: 'Contacto de prensa' })).toBeNull();
    expect(screen.getByText(/Bici Madrid Madrid/)).toBeTruthy();
  });
});
