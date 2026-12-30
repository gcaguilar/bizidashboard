import { describe, expect, it } from 'vitest';
import {
  CITY_EVENT_CALENDAR,
  CITY_EVENT_CALENDAR_2026,
  CITY_EVENT_CALENDAR_2027,
  addDaysToCityEventDate,
  enumerateCityEventDateKeys,
  formatCityEventDateRange,
  getArchiveEditionsForEvent,
  getArchivePeriodsForYear,
  getCityEventById,
  getCityEventBySlug,
  getCityEventMonthKey,
  getCityEventPath,
  getCityEventStatus,
  getCityEventYearPath,
  getCityEventYears,
  getCityEvents,
  getRelatedCityEvents,
  groupCityEventsByCategory,
  isCityEventDateKey,
  isCityEventIndexable,
  isValidCityEventSlug,
  parseCityEventYear,
  resolveCityEvent,
  toCityEventDateKey,
} from '@/lib/city-events';
import { zaragozaArchive } from '@/lib/zaragoza-archive';

function event2026(slug: string) {
  const found = CITY_EVENT_CALENDAR_2026.find((event) => event.slug === slug);
  expect(found, `evento 2026 ${slug}`).toBeDefined();
  return found!;
}

function event2027(slug: string) {
  const found = CITY_EVENT_CALENDAR_2027.find((event) => event.slug === slug);
  expect(found, `evento 2027 ${slug}`).toBeDefined();
  return found!;
}

describe('calendario de acontecimientos 2026', () => {
  it('incluye las fechas principales del plan con su ámbito correcto', () => {
    const expected = [
      ['cincomarzada', '2026-03-05', '2026-03-05', true, 'local'],
      ['jueves-santo', '2026-04-02', '2026-04-02', true, 'autonomico'],
      ['viernes-santo', '2026-04-03', '2026-04-03', true, 'nacional'],
      ['maraton-de-zaragoza', '2026-04-12', '2026-04-12', false, undefined],
      ['san-jorge', '2026-04-23', '2026-04-23', true, 'autonomico'],
      ['dia-del-trabajo', '2026-05-01', '2026-05-01', true, 'nacional'],
      ['asuncion-de-la-virgen', '2026-08-15', '2026-08-15', true, 'nacional'],
      ['fiestas-del-pilar', '2026-10-10', '2026-10-18', false, undefined],
      [
        'fiesta-nacional-y-ofrenda-de-flores',
        '2026-10-12',
        '2026-10-12',
        true,
        'nacional',
      ],
      ['todos-los-santos-trasladado', '2026-11-02', '2026-11-02', true, 'autonomico'],
      ['constitucion-trasladada', '2026-12-07', '2026-12-07', true, 'autonomico'],
      ['inmaculada-concepcion', '2026-12-08', '2026-12-08', true, 'nacional'],
      ['nochebuena', '2026-12-24', '2026-12-24', false, undefined],
      ['navidad', '2026-12-25', '2026-12-25', true, 'nacional'],
      ['nochevieja', '2026-12-31', '2026-12-31', false, undefined],
    ] as const;

    for (const [slug, from, to, isPublicHoliday, scope] of expected) {
      const event = event2026(slug);
      expect(event.from).toBe(from);
      expect(event.to).toBe(to);
      expect(event.isPublicHoliday).toBe(isPublicHoliday);
      expect(event.holidayScope).toBe(scope);
    }
  });

  it('mantiene fiestas, educación y acontecimientos separados de los festivos laborales con fechas verificadas', () => {
    const vacaciones = event2026('vacaciones-escolares-semana-santa');
    expect(vacaciones).toMatchObject({
      from: '2026-03-30',
      to: '2026-04-06',
      category: 'educacion',
      isPublicHoliday: false,
      verification: 'verified',
    });
    expect(vacaciones.sourceVerifiedAt).not.toBeNull();
    expect(vacaciones.source.url).toContain('boa.aragon.es');

    const finalSix = event2026('final-four-baloncesto');
    expect(finalSix).toMatchObject({
      title: 'Final Six de la Euroliga Femenina',
      from: '2026-04-15',
      to: '2026-04-19',
      category: 'deporte',
      isPublicHoliday: false,
      verification: 'verified',
      location: { name: 'Pabellón Príncipe Felipe, Zaragoza' },
    });
    expect(finalSix.source.url).toContain('fiba.basketball');

    expect(event2026('inicio-clases-universitarias')).toMatchObject({
      from: '2026-09-07',
      to: '2026-09-07',
      isPublicHoliday: false,
      verification: 'verified',
    });
    expect(event2026('inicio-clases-universitarias').source.url).toContain('unizar.es');
    expect(event2026('inicio-curso-escolar')).toMatchObject({
      from: '2026-09-08',
      to: '2026-09-08',
      isPublicHoliday: false,
      verification: 'verified',
    });
    expect(event2026('inicio-curso-escolar').source.url).toContain('boa.aragon.es');

    expect(CITY_EVENT_CALENDAR_2026.every((event) => event.verification === 'verified')).toBe(
      true,
    );

    // Los festivos laborales siempre declaran su ámbito; los acontecimientos no.
    for (const event of CITY_EVENT_CALENDAR_2026) {
      if (event.isPublicHoliday) {
        expect(event.holidayScope).toBeDefined();
      } else {
        expect(event.holidayScope).toBeUndefined();
      }
    }
  });

  it('calcula la Semana Santa a partir de la Pascua en 2026 y 2027', () => {
    expect(event2026('jueves-santo').from).toBe('2026-04-02');
    expect(event2026('viernes-santo').from).toBe('2026-04-03');
    expect(event2027('jueves-santo').from).toBe('2027-03-25');
    expect(event2027('viernes-santo').from).toBe('2027-03-26');
    expect(enumerateCityEventDateKeys('2026-03-30', '2026-04-06')).toHaveLength(8);
  });

  it('expone siempre sourceUrl, sourceVerifiedAt y verification coherentes con la fuente', () => {
    for (const event of CITY_EVENT_CALENDAR) {
      expect(event.sourceUrl).toBe(event.source.url);
      expect(event.sourceUrl.startsWith('https://')).toBe(true);
      expect(event.sourceVerifiedAt).toBe(event.source.verifiedAt);
      expect(event.verification).toBe(event.source.verification);
      if (event.verification === 'verified') {
        expect(event.sourceVerifiedAt).toBeTruthy();
        expect(isCityEventDateKey(event.sourceVerifiedAt!)).toBe(true);
      } else {
        expect(event.verification).toBe('pending');
        expect(event.sourceVerifiedAt).toBeNull();
        expect(event.source.note).toBeTruthy();
      }
    }
  });
});

describe('calendario 2027', () => {
  it('incluye festivos nacionales, autonómicos y locales verificados con fuente oficial', () => {
    const expectedDates = [
      '2027-01-01',
      '2027-01-06',
      '2027-01-29',
      '2027-03-05',
      '2027-03-25',
      '2027-03-26',
      '2027-04-23',
      '2027-05-01',
      '2027-08-15',
      '2027-08-16',
      '2027-10-12',
      '2027-11-01',
      '2027-12-06',
      '2027-12-08',
      '2027-12-25',
    ];
    const publicDates = CITY_EVENT_CALENDAR_2027.filter((event) => event.isPublicHoliday).map(
      (event) => event.from,
    );
    expect(publicDates).toEqual(expectedDates);
    expect(CITY_EVENT_CALENDAR_2027.every((event) => event.verification === 'verified')).toBe(
      true,
    );
    expect(
      CITY_EVENT_CALENDAR_2027.filter((event) => event.holidayScope === 'local').map((event) => [
        event.slug,
        event.from,
      ]),
    ).toEqual([
      ['san-valero', '2027-01-29'],
      ['cincomarzada', '2027-03-05'],
    ]);
    expect(
      CITY_EVENT_CALENDAR_2027.filter((event) => event.holidayScope === 'local').every((event) =>
        event.source.url.includes('boa.aragon.es'),
      ),
    ).toBe(true);
    expect(
      CITY_EVENT_CALENDAR_2027.find((event) => event.from === '2027-08-16')?.source.url,
    ).toContain('boa.aragon.es');
    expect(CITY_EVENT_CALENDAR_2027.map((event) => event.slug)).not.toContain('fiestas-del-pilar');
  });

  it('publica los años disponibles y notas por año', () => {
    expect(getCityEventYears()).toEqual([2026, 2027]);
    expect(getCityEventById('2027-san-jorge')?.from).toBe('2027-04-23');
    expect(getCityEvents({ year: 2027, now: '2026-12-30T12:00:00Z' }).every(
      (event) => event.status === 'scheduled',
    )).toBe(true);
  });
});

describe('reutilización del archivo municipal', () => {
  it('enlaza ediciones pasadas sin duplicar la edición actual', () => {
    const pilar = event2026('fiestas-del-pilar');
    const editions = getArchiveEditionsForEvent(pilar);
    expect(editions.length).toBeGreaterThan(0);
    expect(editions.every((period) => Number(period.from.slice(0, 4)) < 2026)).toBe(true);
    expect(editions.some((period) => period.from.startsWith('2026-'))).toBe(false);

    const includeCurrent = getArchiveEditionsForEvent(pilar, { includeCurrentYear: true });
    expect(includeCurrent.some((period) => period.from === '2026-10-10')).toBe(true);
    expect(includeCurrent.some((period) => period.from === '2026-10-10')).toBe(true);
    // No repite periodos idénticos aunque el archivo los contenga.
    expect(new Set(includeCurrent.map((period) => `${period.from}|${period.to}|${period.label}`)).size).toBe(
      includeCurrent.length,
    );
  });

  it('excluye del listado anual los periodos ya representados por el calendario', () => {
    const periods2026 = getArchivePeriodsForYear(2026);
    expect(periods2026.length).toBeGreaterThan(0);
    expect(periods2026.every((period) => period.from.startsWith('2026-'))).toBe(true);
    const labels = periods2026.map((period) => period.label);
    expect(labels).not.toContain('Pilar');
    expect(labels).not.toContain('Maratón de Zaragoza');
    expect(labels).not.toContain('Cincomarzada');
    expect(labels).not.toContain('San Valero');
    expect(labels.some((label) => /media marat[oó]n/i.test(label))).toBe(true);
    expect(labels.some((label) => /concierto/i.test(label) || /programa del pilar/i.test(label))).toBe(
      true,
    );

    const archiveKeys = new Set(
      zaragozaArchive.map(
        (period) => `${period.from}|${period.to}|${period.category}|${period.label}|${period.url ?? ''}`,
      ),
    );
    const periodKeys = periods2026.map(
      (period) => `${period.from}|${period.to}|${period.category}|${period.label}|${period.url ?? ''}`,
    );
    expect(new Set(periodKeys).size).toBe(periodKeys.length);
    expect(periodKeys.every((key) => archiveKeys.has(key))).toBe(true);
    expect(getArchivePeriodsForYear(2027)).toEqual([]);
  });
});

describe('estado, verificación y utilidades del calendario', () => {
  it('calcula scheduled, completed y cancelled respecto a nowIso', () => {
    const definition = { from: '2026-03-05', to: '2026-03-05' };
    expect(getCityEventStatus(definition, '2026-03-04T12:00:00Z')).toBe('scheduled');
    expect(getCityEventStatus(definition, '2026-03-05T12:00:00Z')).toBe('scheduled');
    expect(getCityEventStatus(definition, '2026-03-06T12:00:00Z')).toBe('completed');
    // 23:30 UTC del día 5 ya es día 6 en Europe/Madrid.
    expect(getCityEventStatus(definition, '2026-03-05T23:30:00Z')).toBe('completed');
    expect(
      getCityEventStatus(
        { ...definition, cancelled: true },
        '2026-03-04T12:00:00Z',
      ),
    ).toBe('cancelled');
  });

  it('resuelve estados de eventos concretos y no indexa futuros o pendientes', () => {
    const before = resolveCityEvent(event2026('cincomarzada'), '2026-03-04T12:00:00Z');
    expect(before.status).toBe('scheduled');
    expect(isCityEventIndexable(before)).toBe(false);

    const after = resolveCityEvent(event2026('cincomarzada'), '2026-03-06T12:00:00Z');
    expect(after.status).toBe('completed');
    expect(isCityEventIndexable(after)).toBe(true);

    const verifiedAfter = resolveCityEvent(
      event2026('final-four-baloncesto'),
      '2026-12-30T12:00:00Z',
    );
    expect(verifiedAfter.status).toBe('completed');
    expect(isCityEventIndexable(verifiedAfter)).toBe(true);
    expect(isCityEventIndexable({ status: 'completed', verification: 'pending' })).toBe(false);
    expect(isCityEventIndexable({ status: 'scheduled', verification: 'verified' })).toBe(false);

    expect(
      getCityEventBySlug(2026, 'nochevieja', '2026-12-30T12:00:00Z')?.status,
    ).toBe('scheduled');
    expect(
      getCityEventBySlug(2026, 'nochevieja', '2027-01-01T12:00:00Z')?.status,
    ).toBe('completed');
    expect(getCityEventBySlug(2026, 'no-existe')).toBeNull();
    expect(getCityEventBySlug('2026abc', 'cincomarzada')).toBeNull();
    expect(getCityEventBySlug(2026, 'Cincomarzada')).toBeNull();
    expect(getCityEvents({ year: '2026abc' })).toEqual([]);
    expect(parseCityEventYear('2026')).toBe(2026);
    expect(parseCityEventYear('02026')).toBeNull();
    expect(isValidCityEventSlug('cincomarzada')).toBe(true);
    expect(isValidCityEventSlug('Cincomarzada')).toBe(false);
  });

  it('construye rutas y agrupa eventos por categoría con relacionados sin repetirse', () => {
    expect(getCityEventPath(2026, 'cincomarzada')).toBe('/eventos/2026/cincomarzada');
    expect(getCityEventYearPath(2027)).toBe('/eventos/2027');
    expect(getCityEventMonthKey({ from: '2026-10-10' })).toBe('2026-10');
    expect(getCityEventMonthKey({ from: 'mal' })).toBe('');

    expect(formatCityEventDateRange({ from: '2026-10-10', to: '2026-10-18' })).toBe(
      '10–18 de octubre de 2026',
    );
    expect(formatCityEventDateRange({ from: '2026-03-30', to: '2026-04-06' })).toBe(
      '30 de marzo – 6 de abril de 2026',
    );
    expect(isCityEventDateKey('2026-02-30')).toBe(false);
    expect(addDaysToCityEventDate('2026-12-31', 1)).toBe('2027-01-01');
    expect(toCityEventDateKey('2026-03-05T23:30:00Z')).toBe('2026-03-06');

    const groups = groupCityEventsByCategory(
      getCityEvents({ year: 2026, now: '2026-12-30T12:00:00Z' }),
    );
    expect(groups.every((group) => group.events.length > 0)).toBe(true);
    expect(groups.map((group) => group.category)).toContain('festivo');
    expect(groups.map((group) => group.category)).toContain('deporte');

    const current = resolveCityEvent(event2026('fiestas-del-pilar'), '2026-12-30T12:00:00Z');
    const related = getRelatedCityEvents(current, getCityEvents({ now: '2026-12-30T12:00:00Z' }), 4);
    expect(related.length).toBeLessThanOrEqual(4);
    expect(related.every((event) => event.id !== current.id)).toBe(true);
  });
});
