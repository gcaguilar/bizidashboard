// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { getPressYearMock } = vi.hoisted(() => ({
  getPressYearMock: vi.fn(),
}));

vi.mock('@/server-functions/press', () => ({
  getPressYear: getPressYearMock,
}));

import { PressHistory, type PressHistoryProps } from '@/components/PressHistory';

const pressData = {
  affected: [],
  events: [
    {
      from: '2026-10-10',
      to: '2026-10-18',
      category: 'Especial',
      label: 'Pilar',
      source: 'Ayuntamiento de Zaragoza · pregón a clausura',
      url: 'https://www.zaragoza.es/sede/servicio/noticia/363769',
      endUrl: 'https://www.zaragoza.es/sede/servicio/noticia/364292',
      cityEventPath: '/eventos/2026/fiestas-del-pilar',
    },
    {
      from: '2026-10-11',
      to: '2026-10-11',
      category: 'Especial',
      label: 'Programa del Pilar · Antonio Orozco',
      source: 'Ayuntamiento de Zaragoza',
      url: 'https://www.zaragoza.es/sede/servicio/noticia/362147',
      cityEventPath: null,
    },
  ],
  unavailable: [],
  stats: {
    daily: [
      { date: '2026-10-05', rate: 19 },
      { date: '2026-10-12', rate: 20 },
    ],
    stations: [{ name: 'Plaza España', days: 40, issues: 2, rate: 5 }],
    districts: [{ name: 'Centro', days: 40, issues: 2, rate: 5 }],
    generated: '2026-12-30T00:00:00.000Z',
    unmapped: 1,
  },
};

function renderPress(overrides: Partial<PressHistoryProps> = {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PressHistory
        picked="2026-10-12"
        setPicked={() => {}}
        initialYear={{ year: 2026, data: pressData }}
        loadedAt="2026-12-31T10:00:00.000Z"
        siteUrl="https://datosbizi.com"
        {...overrides}
      />
    </QueryClientProvider>
  );
}

beforeEach(() => {
  vi.stubEnv('CITY', 'zaragoza');
  getPressYearMock.mockReset();
  getPressYearMock.mockResolvedValue(pressData);
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText: vi.fn().mockResolvedValue(undefined) },
    configurable: true,
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe('PressHistory workspace', () => {
  it('renders the selected date and archive in the initial server markup using loader data', () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const html = renderToStaticMarkup(
      <QueryClientProvider client={client}>
        <PressHistory
          picked=""
          setPicked={() => {}}
          initialYear={{ year: 2026, data: pressData }}
          loadedAt="2026-12-31T10:00:00.000Z"
          siteUrl="https://datosbizi.com"
        />
      </QueryClientProvider>
    );

    expect(html).toContain('Cifras fechadas');
    expect(html).toContain('20,0 %');
    expect(html).toContain('Acontecimientos');
    expect(html).toContain('datosbizi.com/prensa?fecha=2026-10-12');
  });

  it('renders dated figures from the initial SSR data and keeps the existing archive sections', () => {
    renderPress();

    expect(screen.getByRole('heading', { name: 'Cifras fechadas' })).toBeTruthy();
    expect(
      (screen.getByLabelText('Fecha de comparación') as HTMLInputElement).value
    ).toBe('2026-10-12');
    expect(screen.getAllByText('20,0 %').length).toBeGreaterThan(0);
    expect(screen.getAllByText('19,0 %').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/1,0 pp/).length).toBeGreaterThan(0);
    expect(screen.getByText(/2 días con datos en 2026/)).toBeTruthy();

    const dateLink = screen.getByRole('link', { name: 'Enlace para citar esta fecha' });
    expect(dateLink.getAttribute('href')).toBe('https://datosbizi.com/prensa?fecha=2026-10-12');

    expect(screen.getByRole('heading', { name: 'Acontecimientos' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Archivo y comparador' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Rankings de incidencia · 2026' })).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Gráfico SVG' })).toHaveLength(4);
    expect(screen.getByRole('button', { name: 'Calendario CSV (2)' })).toBeTruthy();
    expect(screen.getByText(/1 estación sin barrio asignado/)).toBeTruthy();
  });

  it('copies the permanent date link and reports success without leaking clipboard text', async () => {
    renderPress();
    const writeText = navigator.clipboard.writeText as ReturnType<typeof vi.fn>;

    fireEvent.click(screen.getByRole('button', { name: 'Copiar enlace permanente' }));

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith('https://datosbizi.com/prensa?fecha=2026-10-12');
    });
    expect(screen.getByText('Copiado')).toBeTruthy();
  });

  it('keeps controls labelled, keyboard-operable and buttons explicitly typed', () => {
    const setPicked = vi.fn();
    renderPress({ setPicked });

    expect(screen.getByLabelText('Fecha de comparación').getAttribute('type')).toBe('date');
    expect(screen.getByLabelText('Buscar en el calendario').getAttribute('type')).toBe('search');
    expect(screen.getByLabelText('Tipo de acontecimiento').tagName).toBe('SELECT');

    for (const button of screen.getAllByRole('button')) {
      expect(button.getAttribute('type')).toBe('button');
    }

    const chartRegion = screen.getByRole('region', { name: /Comparación · 2026-10-12/ });
    expect(chartRegion.getAttribute('tabindex')).toBe('0');

    const pilarButton = screen.getAllByRole('button', {
      name: /2026-10-10 → 2026-10-18 · Especial · Pilar/,
    })[0];
    expect(pilarButton).toBeTruthy();
    fireEvent.click(pilarButton!);
    expect(setPicked).toHaveBeenCalledWith('2026-10-10');
  });

  it('shows a loading status and an recoverable error state when the archive fails', async () => {
    getPressYearMock.mockReturnValueOnce(new Promise(() => {}));
    renderPress({ initialYear: null });
    expect(screen.getByText('Consultando 2026…')).toBeTruthy();
    cleanup();

    getPressYearMock.mockReset();
    getPressYearMock.mockRejectedValue(new Error('archive down'));
    renderPress({ initialYear: null });

    expect(await screen.findByText(/No se pudo consultar el histórico/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => {
      expect(getPressYearMock).toHaveBeenCalledTimes(2);
    });
  });
});
