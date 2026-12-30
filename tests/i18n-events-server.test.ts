import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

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

const NOW = new Date('2026-12-30T12:00:00.000Z');

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(NOW);
  vi.unstubAllEnvs();
  vi.stubEnv('CITY', 'zaragoza');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe('events server loaders i18n', () => {
  it('defaults the index to Spanish and returns English editorial copy when locale is en', async () => {
    const { getCityEventsIndexData } = await import('@/server-functions/events');

    const spanish = await getCityEventsIndexData();
    expect(spanish.hasCalendar).toBe(true);
    const spanish2026 = spanish.years.find((year) => year.year === 2026)!;
    expect(spanish2026.note).toContain('Calendario 2026');
    expect(
      spanish2026.events.find((event) => event.slug === 'vacaciones-escolares-semana-santa')
        ?.title,
    ).toBe('Vacaciones escolares de Semana Santa');

    const english = await getCityEventsIndexData({ data: { locale: 'en' } });
    const english2026 = english.years.find((year) => year.year === 2026)!;
    expect(english2026.note).toContain('2026 calendar');
    const easter = english2026.events.find(
      (event) => event.slug === 'vacaciones-escolares-semana-santa',
    )!;
    expect(easter.title).toBe('Easter school holidays');
    expect(easter.summary).toContain('School holiday period in Aragon');
    expect(easter.source.label).toContain('Government of Aragon');
    expect(easter.source.note).toContain('Easter holidays');
    expect(easter.slug).toBe('vacaciones-escolares-semana-santa');
    expect(easter.year).toBe(2026);
    expect(english2026.publicHolidayCount).toBe(spanish2026.publicHolidayCount);
  });

  it('localizes the year loader, notes and archive periods while keeping legacy input', async () => {
    const { getCityEventYearData } = await import('@/server-functions/events');

    const legacy = await getCityEventYearData({ data: 2026 });
    expect(legacy.note).toContain('Calendario 2026');
    expect(legacy.events.find((event) => event.slug === 'cincomarzada')?.location?.name).toBe(
      'Parque del Tío Jorge',
    );

    const english = await getCityEventYearData({
      data: { year: 2026, locale: 'en' },
    });
    expect(english.note).toContain('2026 calendar');
    expect(english.events.find((event) => event.slug === 'cincomarzada')?.location?.name).toBe(
      'Tío Jorge Park',
    );
    expect(
      english.events.find((event) => event.slug === 'final-four-baloncesto')?.title,
    ).toBe("Women's EuroLeague Final Six");
    expect(english.archivePeriods.some((period) => period.label === 'Three Kings Parade')).toBe(
      true,
    );
    expect(english.archivePeriods.some((period) => period.category === 'Match')).toBe(true);
    expect(english.archivePeriods.some((period) => period.source === 'Zaragoza City Council')).toBe(
      true,
    );
    expect(english.archivePeriods.some((period) => period.category === 'Partido')).toBe(false);
  });

  it('localizes the detail loader, related events and analysis limits for future events', async () => {
    const { getCityEventDetailData } = await import('@/server-functions/events');

    const spanish = await getCityEventDetailData({
      data: { year: 2027, slug: 'ano-nuevo' },
    });
    expect(spanish.event.title).toBe('Año Nuevo');
    expect(spanish.analysis.kind).toBe('future');
    expect(spanish.analysis.limitations.join(' ')).toContain('Acontecimiento futuro');

    const english = await getCityEventDetailData({
      data: { year: 2027, slug: 'ano-nuevo', locale: 'en' },
    });
    expect(english.event.title).toBe("New Year's Day");
    expect(english.event.slug).toBe('ano-nuevo');
    expect(english.event.year).toBe(2027);
    expect(english.event.source.label).toContain(
      'Nager.Date · official public holidays in Spain and Aragon (2027)',
    );
    expect(english.event.source.url).toBe(
      'https://date.nager.at/api/v3/PublicHolidays/2027/ES',
    );
    expect(english.analysis.kind).toBe('future');
    expect(english.analysis.reason).toBe('future_event');
    expect(english.analysis.limitations.join(' ')).toContain('Future event');
    expect(english.analysis.limitations.join(' ')).not.toMatch(/Acontecimiento|futuro/);
    expect(english.related.length).toBeGreaterThan(0);
    expect(english.related.every((event) => event.title !== 'Día de Reyes')).toBe(true);
    expect(english.related.some((event) => event.title.startsWith('Epiphany'))).toBe(true);
  });
});
