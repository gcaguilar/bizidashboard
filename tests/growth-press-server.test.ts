import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { loadPressCalendarMock, withCacheMock } = vi.hoisted(() => ({
  loadPressCalendarMock: vi.fn(),
  withCacheMock: vi.fn(),
}));

vi.mock('@tanstack/react-start', () => {
  const createServerFn = () => {
    let validator: (input: unknown) => unknown = (input) => input;
    const builder = {
      validator: (next: (input: unknown) => unknown) => {
        validator = next;
        return builder;
      },
      handler: (fn: (context: { data: unknown }) => unknown) => async (options?: {
        data?: unknown;
      }) => fn({ data: validator(options?.data) }),
    };
    return builder;
  };
  return { createServerFn };
});

vi.mock('@/lib/press-calendar.server', () => ({
  loadPressCalendar: loadPressCalendarMock,
}));

vi.mock('@/lib/cache/cache', () => ({
  withCache: withCacheMock,
}));

const events = [
  {
    from: '2026-10-10',
    to: '2026-10-18',
    category: 'Especial',
    label: 'Pilar',
    source: 'Ayuntamiento de Zaragoza · pregón a clausura',
    url: 'https://www.zaragoza.es/sede/servicio/noticia/363769',
    endUrl: 'https://www.zaragoza.es/sede/servicio/noticia/364292',
  },
  {
    from: '2026-10-10',
    to: '2026-10-18',
    category: 'Especial',
    label: 'Programa del Pilar · Antonio Orozco',
    source: 'Ayuntamiento de Zaragoza',
    url: 'https://www.zaragoza.es/sede/servicio/noticia/362147',
  },
  {
    from: '2026-10-10',
    to: '2026-10-17',
    category: 'Especial',
    label: 'Fiestas del Pilar',
    source: 'Ayuntamiento de Zaragoza',
    url: 'https://www.zaragoza.es/sede/servicio/noticia/363769',
  },
  {
    from: '2026-10-12',
    to: '2026-10-12',
    category: 'Especial',
    label: 'Fiestas del Pilar',
    source: 'Programa del Ayuntamiento de Zaragoza',
    url: 'https://www.zaragoza.es/sede/servicio/cultura/evento/programa-list.json?q=id==1972',
  },
  {
    from: '2026-10',
    to: '2026-10',
    category: 'Especial',
    label: 'Fiestas del Pilar',
    source: 'Fuente incompleta',
  },
  {
    from: '2026-03-05',
    to: '2026-03-05',
    category: 'Festivo',
    label: 'Cincomarzada',
    source: 'Ayuntamiento de Zaragoza',
    url: 'https://www.zaragoza.es/sede/servicio/noticia/349487',
  },
  {
    from: '2026-03-15',
    to: '2026-03-15',
    category: 'Deporte',
    label: 'Media Maratón de Zaragoza',
    source: 'Ayuntamiento de Zaragoza',
    url: 'https://www.zaragoza.es/sede/servicio/noticia/350027',
  },
];

async function loadPressYearAs(city: string) {
  vi.stubEnv('CITY', city);
  vi.resetModules();
  const { getPressYear } = await import('@/server-functions/press');
  return getPressYear({ data: 2026 });
}

beforeEach(() => {
  vi.unstubAllEnvs();
  vi.stubEnv('CITY', 'zaragoza');
  vi.clearAllMocks();
  withCacheMock.mockResolvedValue(null);
  loadPressCalendarMock.mockResolvedValue({ events, unavailable: ['Agenda municipal · Música'] });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('press archive event links', () => {
  it('links only exact identity and date matches on Zaragoza and preserves source links', async () => {
    const result = await loadPressYearAs('zaragoza');
    expect(result.unavailable).toEqual(['Agenda municipal · Música']);
    expect(result.events).toHaveLength(events.length);
    expect(result.events[0]).toMatchObject({
      label: 'Pilar',
      from: '2026-10-10',
      to: '2026-10-18',
      url: events[0]!.url,
      endUrl: events[0]!.endUrl,
      source: events[0]!.source,
      cityEventPath: '/eventos/2026/fiestas-del-pilar',
    });
    expect(result.events[1]?.cityEventPath).toBeNull();
    expect(result.events[2]?.cityEventPath).toBeNull();
    expect(result.events[3]?.cityEventPath).toBeNull();
    expect(result.events[4]?.cityEventPath).toBeNull();
    expect(result.events[5]).toMatchObject({
      label: 'Cincomarzada',
      url: events[5]!.url,
      cityEventPath: '/eventos/2026/cincomarzada',
    });
    expect(result.events[6]?.cityEventPath).toBeNull();
  });

  it('does not expose event links outside Zaragoza', async () => {
    const result = await loadPressYearAs('madrid');
    expect(result.events.every((event) => event.cityEventPath === null)).toBe(true);
    expect(result.events[0]?.url).toBe(events[0]!.url);
    expect(result.events[0]?.endUrl).toBe(events[0]!.endUrl);
  });
});
