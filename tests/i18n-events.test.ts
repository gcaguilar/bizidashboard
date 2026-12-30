import { describe, expect, it } from 'vitest';
import {
  analyzeCityEvent,
  type CityEventDailyRow,
  type CityEventHourlyRow,
} from '@/lib/city-event-analysis';
import {
  CITY_EVENT_CALENDAR,
  formatCityEventDate,
  formatCityEventDateRange,
  getCityEventYearNotes,
  groupCityEventsByCategory,
  getCityEvents,
  resolveCityEvent,
  type CityEventDefinition,
} from '@/lib/city-events';
import {
  eventMessages,
  getEventCategoryLabel,
  getEventHolidayScopeLabel,
  getEventStatusLabel,
  translateArchiveCategory,
  translateArchiveSource,
  translateEvent,
} from '@/lib/i18n/events';
import {
  EVENT_ENGLISH_EDITORIAL,
  localizeCityEvent,
  localizeCityEvents,
  localizeEventArchivePeriod,
} from '@/lib/i18n/events-editorial';
import { hasSufficientCityEventEditorialContent } from '@/lib/growth-indexability';
import type { Period } from '@/lib/press';

const NOW = '2026-12-30T12:00:00.000Z';

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

function daily(
  day: string,
  demandScore: number,
  overrides: Partial<CityEventDailyRow> = {},
): CityEventDailyRow {
  return {
    day,
    demandScore,
    avgOccupancy: 0.5,
    avgBikesAvailable: 8,
    avgAnchorsAvailable: 10,
    sampleCount: 24,
    coveredHours: 24,
    coveredStations: 10,
    expectedStations: 10,
    ...overrides,
  };
}

function hourly(
  day: string,
  hour: number,
  demandScore: number,
  overrides: Partial<CityEventHourlyRow> = {},
): CityEventHourlyRow {
  return {
    day,
    hour,
    demandScore,
    avgBikesAvailable: 8,
    avgAnchorsAvailable: 10,
    avgOccupancy: 0.5,
    sampleCount: 4,
    ...overrides,
  };
}

function weekdayBefore(dateKey: string, weeks: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - weeks * 7);
  return date.toISOString().slice(0, 10);
}

function weekdayAfter(dateKey: string, weeks: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + weeks * 7);
  return date.toISOString().slice(0, 10);
}

describe('events dictionary', () => {
  it('keeps every English key complete and aligned with Spanish placeholders', () => {
    const es = eventMessages.es as Record<string, string>;
    const en = eventMessages.en as Record<string, string>;

    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const [key, spanish] of Object.entries(es)) {
      expect(en[key], key).toBeTruthy();
      expect(placeholders(en[key]!), key).toEqual(placeholders(spanish));
    }
  });

  it('preserves Spanish copy and provides English copy with fallback', () => {
    expect(translateEvent('es', 'event.index.error.title')).toBe(
      'No se pudo cargar el calendario',
    );
    expect(translateEvent('en', 'event.index.error.title')).toBe(
      'Could not load the calendar',
    );
    expect(getEventCategoryLabel('festivo', 'en')).toBe('Public holiday');
    expect(getEventCategoryLabel('festivo', 'es')).toBe('Festivo');
    expect(getEventStatusLabel('completed', 'en')).toBe('Completed');
    expect(getEventStatusLabel('cancelled', 'es')).toBe('Cancelado');
    expect(getEventHolidayScopeLabel('local', 'en')).toBe('Local scope');
    expect(getEventHolidayScopeLabel('local', 'en', { lower: true })).toBe(
      'local scope',
    );
    expect(getEventHolidayScopeLabel('autonomico', 'es', { lower: true })).toBe(
      'ámbito autonómico',
    );

    const en = eventMessages.en as Record<string, string>;
    const original = en['event.detail.hourly.title'];
    delete en['event.detail.hourly.title'];
    try {
      expect(translateEvent('en', 'event.detail.hourly.title')).toBe(
        eventMessages.es['event.detail.hourly.title'],
      );
    } finally {
      en['event.detail.hourly.title'] = original;
    }
  });

  it('localizes archive categories and source labels for English', () => {
    expect(translateArchiveCategory('Partido', 'en')).toBe('Match');
    expect(translateArchiveCategory('Partido', 'es')).toBe('Partido');
    expect(translateArchiveCategory('Desconocida', 'en')).toBe('Desconocida');
    expect(translateArchiveSource('Ayuntamiento de Zaragoza', 'en')).toBe(
      'Zaragoza City Council',
    );
    expect(translateArchiveSource('Ayuntamiento de Zaragoza', 'es')).toBe(
      'Ayuntamiento de Zaragoza',
    );
  });
});

describe('events editorial coverage 2026-2027', () => {
  it('provides an English editorial entry for every calendar event keyed by year/slug', () => {
    const calendarKeys = CITY_EVENT_CALENDAR.map(
      (event) => `${event.year}/${event.slug}`,
    ).sort();
    expect(Object.keys(EVENT_ENGLISH_EDITORIAL).sort()).toEqual(calendarKeys);
    expect(calendarKeys).toHaveLength(37);
  });

  it('localizes every field in English while preserving data, slugs, dates and URLs', () => {
    for (const event of CITY_EVENT_CALENDAR) {
      const key = `${event.year}/${event.slug}`;
      const editorial = EVENT_ENGLISH_EDITORIAL[key]!;
      expect(editorial, key).toBeDefined();

      expect(localizeCityEvent(event, 'es')).toBe(event);
      const english = localizeCityEvent(event, 'en');
      const resolvedEs = resolveCityEvent(event, NOW);
      const resolvedEn = localizeCityEvent(resolvedEs, 'en');

      expect(english.id).toBe(event.id);
      expect(english.slug).toBe(event.slug);
      expect(english.year).toBe(event.year);
      expect(english.from).toBe(event.from);
      expect(english.to).toBe(event.to);
      expect(english.category).toBe(event.category);
      expect(english.isPublicHoliday).toBe(event.isPublicHoliday);
      expect(english.holidayScope).toBe(event.holidayScope);
      expect(english.archiveKey).toBe(event.archiveKey);
      expect(resolvedEn.status).toBe(resolvedEs.status);

      expect(english.title).toBe(editorial.title);
      expect(english.summary).toBe(editorial.summary);
      expect(english.description).toBe(editorial.description);
      expect(editorial.categoryLabel).toBeTruthy();
      expect(english.summary).not.toBe(event.summary);
      expect(english.description).not.toBe(event.description);
      expect(english.source.label).toBe(editorial.sourceLabel);
      expect(english.source.url).toBe(event.source.url);
      expect(english.source.verifiedAt).toBe(event.source.verifiedAt);
      expect(english.source.verification).toBe(event.source.verification);
      expect(english.sourceUrl).toBe(event.sourceUrl);
      expect(english.sourceVerifiedAt).toBe(event.sourceVerifiedAt);
      expect(english.verification).toBe(event.verification);

      if (event.source.note) {
        expect(editorial.sourceNote, `${key} source note`).toBeTruthy();
        expect(english.source.note).toBe(editorial.sourceNote);
        expect(english.source.note).not.toBe(event.source.note);
      }

      if (event.location) {
        expect(editorial.locationName, `${key} location`).toBeTruthy();
        expect(english.location?.name).toBe(editorial.locationName);
        expect(english.location?.latitude).toBe(event.location.latitude);
        expect(english.location?.longitude).toBe(event.location.longitude);
        expect(english.location?.radiusMeters).toBe(event.location.radiusMeters);
      }

      if (event.additionalSources) {
        expect(editorial.additionalSources, `${key} additional sources`).toBeTruthy();
        expect(editorial.additionalSources!.length).toBe(
          event.additionalSources.length,
        );
        for (let index = 0; index < event.additionalSources.length; index += 1) {
          const source = event.additionalSources[index]!;
          const sourceEditorial = editorial.additionalSources![index]!;
          expect(sourceEditorial.label, `${key} additional source ${index}`).toBeTruthy();
          expect(english.additionalSources?.[index]?.label).toBe(sourceEditorial.label);
          expect(english.additionalSources?.[index]?.url).toBe(source.url);
          if (source.note) {
            expect(sourceEditorial.note, `${key} additional source note ${index}`).toBeTruthy();
            expect(english.additionalSources?.[index]?.note).toBe(sourceEditorial.note);
          }
        }
      }

      expect(
        hasSufficientCityEventEditorialContent(resolvedEn),
        `${key} indexability`,
      ).toBe(true);

      const copyForLanguageCheck = [
        english.summary,
        english.description,
        editorial.categoryLabel,
        english.source.label,
        english.source.note ?? '',
      ].join(' ');
      expect(copyForLanguageCheck, key).not.toMatch(
        /\b(Festivo|festivo|fiestas|días|año|calendario|acontecimiento|semana|vacaciones|clases|fuente|verificación|Ayuntamiento|Gobierno|Universidad|nacional|autonómico)\b/,
      );
    }
  });

  it('falls back to Spanish for unknown slugs and localizes lists', () => {
    const base = CITY_EVENT_CALENDAR.find((event) => event.slug === 'cincomarzada')!;
    const custom: CityEventDefinition = { ...base, id: '2026-evento-nuevo', slug: 'evento-nuevo' };
    expect(localizeCityEvent(custom, 'en')).toBe(custom);

    const localized = localizeCityEvents(
      getCityEvents({ year: 2026, now: NOW }),
      'en',
    );
    expect(localized.find((event) => event.slug === 'cincomarzada')?.location?.name).toBe(
      'Tío Jorge Park',
    );
    expect(localized.find((event) => event.slug === 'vacaciones-escolares-semana-santa')?.title).toBe(
      'Easter school holidays',
    );
  });

  it('localizes municipal archive periods for the English pages', () => {
    const pilar: Period = {
      from: '2025-10-04',
      to: '2025-10-13',
      label: 'Pilar',
      category: 'Especial',
      source: 'Ayuntamiento de Zaragoza · pregón a clausura',
      url: 'https://www.zaragoza.es/sede/servicio/noticia/343971',
      endUrl: 'https://www.zaragoza.es/sede/servicio/noticia/344214',
    };
    expect(localizeEventArchivePeriod(pilar, 'es')).toBe(pilar);
    expect(localizeEventArchivePeriod(pilar, 'en')).toMatchObject({
      label: 'Pilar',
      category: 'Special',
      source: 'Zaragoza City Council · proclamation to closing',
      url: pilar.url,
      endUrl: pilar.endUrl,
    });

    const kings: Period = {
      from: '2026-01-05',
      to: '2026-01-05',
      label: 'Cabalgata de Reyes',
      category: 'Celebración',
      source: 'Ayuntamiento de Zaragoza',
      url: 'https://www.zaragoza.es/sede/servicio/noticia/346657',
    };
    expect(localizeEventArchivePeriod(kings, 'en')).toMatchObject({
      label: 'Three Kings Parade',
      category: 'Celebration',
      source: 'Zaragoza City Council',
    });
  });
});

describe('events locale formatting', () => {
  it('formats dates, year notes and category groups in English without changing Spanish', () => {
    expect(formatCityEventDate('2026-12-30')).toBe('30 de diciembre de 2026');
    expect(formatCityEventDate('2026-12-30', 'en')).toBe('30 December 2026');
    expect(formatCityEventDateRange({ from: '2026-10-10', to: '2026-10-18' })).toBe(
      '10–18 de octubre de 2026',
    );
    expect(
      formatCityEventDateRange({ from: '2026-10-10', to: '2026-10-18' }, 'en'),
    ).toBe('10–18 October 2026');
    expect(formatCityEventDateRange({ from: '2026-03-30', to: '2026-04-06' })).toBe(
      '30 de marzo – 6 de abril de 2026',
    );
    expect(
      formatCityEventDateRange({ from: '2026-03-30', to: '2026-04-06' }, 'en'),
    ).toBe('30 March – 6 April 2026');
    expect(formatCityEventDateRange({ from: '2026-12-25', to: '2026-12-25' }, 'en')).toBe(
      '25 December 2026',
    );

    expect(getCityEventYearNotes(2026, 'es')).toContain('Calendario 2026');
    expect(getCityEventYearNotes(2026, 'en')).toContain('2026 calendar');
    expect(getCityEventYearNotes(2027, 'en')).toContain('Official 2027 calendar');
    expect(getCityEventYearNotes(1999, 'en')).toBeNull();

    const groups = groupCityEventsByCategory(
      getCityEvents({ year: 2026, now: NOW }),
      'en',
    );
    expect(groups.map((group) => group.label)).toContain('Public holiday');
    expect(groups.map((group) => group.label)).toContain('Sport');
    expect(groups.map((group) => group.label)).not.toContain('Festivo');
  });
});

describe('event analysis English copy', () => {
  it('localizes future, ongoing, cancelled and missing-sample limits without changing codes', () => {
    const future = analyzeCityEvent({
      event: { id: 'future', from: '2027-01-01', to: '2027-01-01', status: 'scheduled' },
      dailyRows: [],
      now: NOW,
      locale: 'en',
    });
    expect(future.kind).toBe('future');
    expect(future.reason).toBe('future_event');
    expect(future.limitations.join(' ')).toContain('Future event');
    expect(future.limitations.join(' ')).toContain('does not prove causality');
    expect(future.limitations.join(' ')).not.toMatch(/futuro|Acontecimiento|causalidad/);

    const ongoing = analyzeCityEvent({
      event: { id: 'ongoing', from: '2026-12-29', to: '2026-12-31', status: 'scheduled' },
      dailyRows: [daily('2026-12-29', 100)],
      now: NOW,
      locale: 'en',
    });
    expect(ongoing.kind).toBe('ongoing');
    expect(ongoing.limitations.join(' ')).toContain('has not finished yet');
    expect(ongoing.limitations.join(' ')).not.toMatch(/acontecimiento|todavía/i);

    const cancelled = analyzeCityEvent({
      event: { id: 'cancelled', from: '2026-10-10', to: '2026-10-10', status: 'cancelled' },
      dailyRows: [daily('2026-10-10', 100)],
      now: NOW,
      locale: 'en',
    });
    expect(cancelled.kind).toBe('cancelled');
    expect(cancelled.limitations.join(' ')).toContain('marked as cancelled');
    expect(cancelled.limitations.join(' ')).not.toMatch(/cancelado|histórica/i);

    const missing = analyzeCityEvent({
      event: { id: 'missing', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [],
      now: NOW,
      locale: 'en',
    });
    expect(missing.reason).toBe('missing_event_samples');
    expect(missing.limitations.join(' ')).toContain('Samples or full coverage');
    expect(missing.limitations.join(' ')).toContain('not treated as zero activity');
    expect(missing.limitations.join(' ')).not.toMatch(
      /Faltan|acontecimiento|actividad cero|comparación/,
    );
  });

  it('keeps numeric results identical to Spanish while localizing limits, reasons and units', () => {
    const previousDays = [1, 2, 3, 4].map((week) => weekdayBefore('2026-10-10', week));
    const posteriorDays = [1, 2, 3, 4].map((week) => weekdayAfter('2026-10-10', week));
    const dailyRows = [
      daily('2026-10-10', 120),
      ...previousDays.map((day) => daily(day, 100)),
      ...posteriorDays.map((day) => daily(day, 110)),
    ];
    const hours = Array.from({ length: 24 }, (_, hour) => hour);
    const hourlyRows = [
      ...hours.map((hour) =>
        hourly('2026-10-10', hour, 20 + hour, {
          coveredStations: 10,
          expectedStations: 10,
        }),
      ),
      ...previousDays.flatMap((day) =>
        hours.map((hour) =>
          hourly(day, hour, 10 + hour, {
            coveredStations: 10,
            expectedStations: 10,
          }),
        ),
      ),
    ];

    const es = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows,
      hourlyRows,
      now: '2026-12-30T12:00:00.000Z',
    });
    const en = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows,
      hourlyRows,
      now: '2026-12-30T12:00:00.000Z',
      locale: 'en',
    });

    expect(en.kind).toBe('historical');
    expect(en.reason).toBeNull();
    expect(en.comparison).toMatchObject({
      eventActivity: es.comparison?.eventActivity,
      baselineActivity: es.comparison?.baselineActivity,
      eventDailyAverage: es.comparison?.eventDailyAverage,
      baselineDailyAverage: es.comparison?.baselineDailyAverage,
      absoluteDelta: es.comparison?.absoluteDelta,
      relativeDelta: es.comparison?.relativeDelta,
    });
    expect(en.posteriorComparison?.absoluteDelta).toBe(
      es.posteriorComparison?.absoluteDelta,
    );
    expect(en.hourly?.hoursCompared).toBe(es.hourly?.hoursCompared);
    expect(en.coverage.baselineDays).toEqual(es.coverage.baselineDays);

    expect(en.limitations.join(' ')).toContain('Network coverage requires at least 90%');
    expect(en.limitations.join(' ')).toContain('does not prove causality');
    expect(en.limitations.join(' ')).not.toMatch(
      /cobertura|estaciones|días equivalentes|causalidad|disponibilidad|barrio|estación/,
    );
    expect(en.limitations.join(' ')).not.toContain('Los días incompletos');
  });

  it('translates zero-baseline comparison and hourly reasons in English', () => {
    const previousDays = [1, 2, 3, 4].map((week) => weekdayBefore('2026-10-10', week));
    const zeroBaseline = analyzeCityEvent({
      event: { id: 'zero', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [
        daily('2026-10-10', 100),
        ...previousDays.map((day) => daily(day, 0)),
      ],
      now: NOW,
      locale: 'en',
    });
    expect(zeroBaseline.comparison?.relativeDelta).toBeNull();
    expect(zeroBaseline.comparison?.reason).toBe(
      'The baseline has zero activity; the relative change is undefined.',
    );
    expect(zeroBaseline.limitations.join(' ')).toContain(
      'The baseline has zero activity',
    );
    expect(zeroBaseline.limitations.join(' ')).not.toContain('línea base');
  });

  it('translates DST limitations in English', () => {
    const analysis = analyzeCityEvent({
      event: { id: 'dst', from: '2026-10-25', to: '2026-10-25', status: 'completed' },
      dailyRows: [],
      now: '2026-12-30T12:00:00.000Z',
      locale: 'en',
    });
    const text = analysis.limitations.join(' ');
    expect(text).toContain('clock change in Europe/Madrid on 2026-10-25');
    expect(text).toContain('the clocks go back');
    expect(text).toContain('25 real hours');
    expect(text).not.toMatch(/cambio de hora|se atrasa|jornada/);
  });
});
