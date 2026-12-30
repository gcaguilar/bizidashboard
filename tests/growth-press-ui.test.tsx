// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PressHistory } from '@/components/PressHistory';

const { getPressYearMock } = vi.hoisted(() => ({
  getPressYearMock: vi.fn(),
}));

vi.mock('@/server-functions/press', () => ({
  getPressYear: getPressYearMock,
}));

const pressData = {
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
    unmapped: 0,
  },
};

function renderPress() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <PressHistory picked="2026-10-12" setPicked={() => {}} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.stubEnv('CITY', 'zaragoza');
  getPressYearMock.mockResolvedValue(pressData);
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe('PressHistory event links', () => {
  it('renders accessible event links while keeping source links', async () => {
    renderPress();
    const eventLinks = await screen.findAllByRole('link', {
      name: 'Ver ficha del acontecimiento: Pilar',
    });
    expect(eventLinks.length).toBeGreaterThan(0);
    for (const link of eventLinks) {
      expect(link.getAttribute('href')).toBe('/eventos/2026/fiestas-del-pilar');
      expect(link.className).toContain('underline');
      expect(link.className).toContain('text-xs');
    }

    const sourceLinks = screen.getAllByRole('link', {
      name: 'Ayuntamiento · pregón',
    });
    expect(sourceLinks.length).toBeGreaterThan(0);
    for (const link of sourceLinks) {
      expect(link.getAttribute('href')).toBe(
        'https://www.zaragoza.es/sede/servicio/noticia/363769',
      );
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
    const closingLinks = screen.getAllByRole('link', { name: 'Cierre' });
    expect(closingLinks.length).toBeGreaterThan(0);
    expect(closingLinks[0]?.getAttribute('href')).toBe(
      'https://www.zaragoza.es/sede/servicio/noticia/364292',
    );
  });

  it('does not render event links for unmatched periods', async () => {
    renderPress();
    await screen.findAllByRole('link', { name: 'Ver ficha del acontecimiento: Pilar' });
    expect(
      screen.queryByRole('link', {
        name: 'Ver ficha del acontecimiento: Programa del Pilar · Antonio Orozco',
      }),
    ).toBeNull();
  });
});
