import { readFileSync } from 'node:fs';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventSource } from '@/components/EventSource';
import {
  getArchivePeriodsForYear,
  getCityEventBySlug,
  getCityEventYearNotes,
  getCityEventYears,
  getCityEvents,
} from '@/lib/city-events';
import { analyzeCityEvent, type CityEventAnalysis } from '@/lib/city-event-analysis';
import { translateEvent } from '@/lib/i18n/events';
import {
  localizeCityEvents,
  localizeEventArchivePeriods,
} from '@/lib/i18n/events-editorial';
import type { Period } from '@/lib/press';
import type {
  CityEventDetailData,
  CityEventYearData,
  CityEventsIndexData,
} from '@/server-functions/events';

vi.mock('@/server-functions/events', () => ({
  getCityEventsIndexData: vi.fn(),
  getCityEventYearData: vi.fn(),
  getCityEventDetailData: vi.fn(),
}));

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));

vi.mock('@/app/_components/ActivityIndexHint', () => ({
  ActivityIndexHint: () => null,
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    ctaEvent: _ctaEvent,
    entitySelectEvent: _entitySelectEvent,
    trackingEvent: _trackingEvent,
    ...props
  }: {
    children: React.ReactNode;
    href?: string;
    ctaEvent?: unknown;
    entitySelectEvent?: unknown;
    trackingEvent?: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const routeLocation = vi.hoisted(() => ({
  pathname: '/eventos',
  publicHref: '/en/eventos',
}));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => routeLocation,
  };
});

import { EventsIndexView } from '@/app/eventos/index';
import { CityEventYearView } from '@/app/eventos.$year';
import { CityEventDetailView } from '@/app/eventos.$year.$slug';

const NOW = '2026-12-30T12:00:00.000Z';

function setLocation(pathname: string, publicHref: string) {
  routeLocation.pathname = pathname;
  routeLocation.publicHref = publicHref;
}

function buildIndexData(): CityEventsIndexData {
  const events = getCityEvents({ now: NOW });
  const availableYears = getCityEventYears();
  return {
    generatedAt: NOW,
    hasCalendar: true,
    availableYears,
    years: availableYears.map((year) => {
      const yearEvents = localizeCityEvents(
        events.filter((event) => event.year === year),
        'en',
      );
      return {
        year,
        note: getCityEventYearNotes(year, 'en'),
        events: yearEvents,
        publicHolidayCount: yearEvents.filter((event) => event.isPublicHoliday).length,
        pendingVerificationCount: yearEvents.filter(
          (event) => event.verification === 'pending',
        ).length,
      };
    }),
  };
}

function buildYearData(year: number): CityEventYearData {
  return {
    generatedAt: NOW,
    requestedYear: String(year),
    year,
    hasCalendar: true,
    note: getCityEventYearNotes(year, 'en'),
    events: localizeCityEvents(getCityEvents({ year, now: NOW }), 'en'),
    archivePeriods: localizeEventArchivePeriods(getArchivePeriodsForYear(year), 'en'),
    availableYears: getCityEventYears(),
  };
}

function buildDetailData(): CityEventDetailData {
  const event = getCityEventBySlug(2026, 'final-four-baloncesto', NOW)!;
  const related = [
    getCityEventBySlug(2026, 'inicio-curso-escolar', NOW)!,
    getCityEventBySlug(2026, 'san-jorge', NOW)!,
    getCityEventBySlug(2026, 'cincomarzada', NOW)!,
  ];
  const archiveEditions: Period[] = [
    {
      from: '2025-10-04',
      to: '2025-10-13',
      label: 'Pilar',
      category: 'Especial',
      source: 'Ayuntamiento de Zaragoza · pregón a clausura',
      url: 'https://www.zaragoza.es/sede/servicio/noticia/343971',
      endUrl: 'https://www.zaragoza.es/sede/servicio/noticia/344214',
    },
    {
      from: '2025-04-06',
      to: '2025-04-06',
      label: 'Maratón de Zaragoza',
      category: 'Deporte',
      source: 'Ayuntamiento de Zaragoza',
      url: 'https://www.zaragoza.es/sede/servicio/noticia/339620',
    },
  ];
  const analysis: CityEventAnalysis = {
    eventId: event.id,
    kind: 'historical',
    isFuture: false,
    isRetrospective: true,
    eventDays: ['2026-04-15', '2026-04-16'],
    coverage: {
      eventDays: ['2026-04-15', '2026-04-16'],
      coveredEventDays: ['2026-04-15', '2026-04-16'],
      missingEventDays: [],
      baselineDays: ['2026-03-18', '2026-03-25'],
      baselineRequestedDays: 8,
      baselineExcludedDays: [],
      baselineIncompleteDays: ['2026-03-11'],
      posteriorBaselineDays: ['2026-05-06'],
      dstTransitionDates: [],
      dstTransitionKinds: [],
    },
    comparison: {
      direction: 'previous',
      eventDays: 2,
      baselineDaysUsed: 4,
      baselineDaysRequested: 8,
      eventActivity: 240,
      baselineActivity: 200,
      eventDailyAverage: 120,
      baselineDailyAverage: 100,
      absoluteDelta: 40,
      relativeDelta: 0.2,
      eventSampleCount: 480,
      baselineSampleCount: 960,
      baselineDays: ['2026-03-18', '2026-03-25', '2026-04-01', '2026-04-08'],
      excludedBaselineDates: ['2026-04-15'],
      incompleteBaselineDates: ['2026-03-11'],
      reason: null,
    },
    posteriorComparison: {
      direction: 'posterior',
      eventDays: 2,
      baselineDaysUsed: 4,
      baselineDaysRequested: 8,
      eventActivity: 240,
      baselineActivity: 220,
      eventDailyAverage: 120,
      baselineDailyAverage: 110,
      absoluteDelta: 20,
      relativeDelta: 10 / 110,
      eventSampleCount: 480,
      baselineSampleCount: 960,
      baselineDays: ['2026-05-06', '2026-05-13', '2026-05-20', '2026-05-27'],
      excludedBaselineDates: [],
      incompleteBaselineDates: [],
      reason: null,
    },
    hourly: {
      eventDaysUsed: 2,
      baselineDaysUsed: 4,
      hoursCompared: 2,
      missingHours: [2],
      points: [
        {
          hour: 0,
          eventDemandAverage: 12.5,
          baselineDemandAverage: 10,
          absoluteDelta: 2.5,
          relativeDelta: 0.25,
          eventSampleCount: 20,
          baselineSampleCount: 80,
        },
        {
          hour: 1,
          eventDemandAverage: null,
          baselineDemandAverage: null,
          absoluteDelta: null,
          relativeDelta: null,
          eventSampleCount: 0,
          baselineSampleCount: 0,
        },
      ],
      reason: null,
    },
    availability: {
      bikesAvailable: {
        eventAverage: 8.5,
        baselineAverage: 10,
        absoluteDelta: -1.5,
        relativeDelta: -0.15,
      },
      anchorsAvailable: {
        eventAverage: 12,
        baselineAverage: 10,
        absoluteDelta: 2,
        relativeDelta: 0.2,
      },
      eventSampleCount: 40,
      baselineSampleCount: 160,
      source: 'daily',
      reason: null,
    },
    stations: [
      {
        id: 'station-1',
        name: 'Plaza Example',
        eventDailyAverage: 15,
        baselineDailyAverage: 10,
        absoluteDelta: 5,
        relativeDelta: 0.5,
        eventDays: 2,
        baselineDays: 4,
        affected: true,
      },
    ],
    districts: [
      {
        id: 'centro',
        name: 'Centro',
        eventDailyAverage: 15,
        baselineDailyAverage: 10,
        absoluteDelta: 5,
        relativeDelta: 0.5,
        eventDays: 2,
        baselineDays: 4,
        affected: true,
      },
    ],
    limitations: [
      translateEvent('en', 'event.analysis.limit.causality'),
      translateEvent('en', 'event.analysis.limit.coverageRequirement'),
      translateEvent('en', 'event.analysis.limit.incompleteDays', { count: 1 }),
    ],
    reason: null,
  };

  return {
    generatedAt: NOW,
    event: localizeCityEvents([event], 'en')[0]!,
    analysis,
    related,
    archiveEditions,
    reportMonths: ['2026-04'],
  };
}

beforeEach(() => {
  setLocation('/eventos', '/en/eventos');
});

describe('English events pages render without fixed Spanish UI copy', () => {
  it('renders the index in English with localized events, methodology and JSON-LD', () => {
    const markup = renderToStaticMarkup(<EventsIndexView data={buildIndexData()} />);

    expect(markup).toContain('Events and public holidays in Zaragoza');
    expect(markup).toContain('2026 in Zaragoza');
    expect(markup).toContain('View 2026 calendar');
    expect(markup).toContain('Easter school holidays');
    expect(markup).toContain('School holiday period in Aragon');
    expect(markup).toContain('Education');
    expect(markup).toContain('Public holiday');
    expect(markup).toContain('How to read this calendar');
    expect(markup).toContain('Public holiday versus event.');
    expect(markup).toContain('Sources and verification.');
    expect(markup).toContain('Analysis limits.');
    expect(markup).toContain('Historical archive.');
    expect(markup).toContain('View press archive');
    expect(markup).toContain('How we measure activity');
    expect(markup).toContain('"inLanguage":"en"');
    expect(markup).toContain('Events and public holiday calendar in Zaragoza');
    expect(markup).toContain('href="/eventos/2026"');

    for (const spanish of [
      'Acontecimientos y festivos',
      'Calendario urbano',
      'Cómo leer este calendario',
      'Festivo laboral',
      'Ver calendario de',
      'Ver archivo de prensa',
      'Por verificar',
      'años publicados',
      'entradas',
      'Cómo medimos la actividad',
      'Festivo laboral frente a acontecimiento.',
    ]) {
      expect(markup, spanish).not.toContain(spanish);
    }
  });

  it('renders the year page and empty state in English with localized archive periods', () => {
    setLocation('/eventos/2026', '/en/eventos/2026');
    const markup = renderToStaticMarkup(<CityEventYearView data={buildYearData(2026)} />);

    expect(markup).toContain('Events and public holidays in Zaragoza in 2026');
    expect(markup).toContain('Reference list to contextualise the activity of bici pública.');
    expect(markup).toContain('View all years');
    expect(markup).toContain('View 2027');
    expect(markup).toContain('Easter school holidays');
    expect(markup).toContain('Education');
    expect(markup).toContain('Completed');
    expect(markup).toContain('Public holiday');
    expect(markup).toContain('View Easter school holidays details');
    expect(markup).toContain('Other municipal archive periods in 2026');
    expect(markup).toContain('Three Kings Parade');
    expect(markup).toContain('Heat alert');
    expect(markup).toContain('Match');
    expect(markup).toContain('Zaragoza City Council');
    expect(markup).toContain('Home');
    expect(markup).toContain('Events');
    expect(markup).toContain('"inLanguage":"en"');

    for (const spanish of [
      'Acontecimientos y festivos',
      'Otros periodos del archivo municipal',
      'Ver todos los años',
      'Ver ficha de',
      'Festivo laboral',
      'Por verificar',
      'Partido',
      'Ayuntamiento de Zaragoza',
      'Celebración',
      'Cabalgata de Reyes',
      'Lista de referencia',
    ]) {
      expect(markup, spanish).not.toContain(spanish);
    }

    setLocation('/eventos/1999', '/en/eventos/1999');
    const empty = renderToStaticMarkup(
      <CityEventYearView
        data={{
          generatedAt: NOW,
          requestedYear: '1999',
          year: 1999,
          hasCalendar: false,
          note: null,
          events: [],
          archivePeriods: [],
          availableYears: [2026, 2027],
        }}
      />,
    );
    expect(empty).toContain('No calendar published for 1999');
    expect(empty).toContain('Back to the events index');
    expect(empty).toContain('View 2026');
    expect(empty).not.toContain('Sin calendario publicado');
    expect(empty).not.toContain('Volver al índice de eventos');
  });

  it('renders the detail page, charts, limits, archive and sources in English', () => {
    setLocation('/eventos/2026/final-four-baloncesto', '/en/eventos/2026/final-four-baloncesto');
    const markup = renderToStaticMarkup(<CityEventDetailView data={buildDetailData()} />);

    expect(markup).toContain('Women');
    expect(markup).toContain('EuroLeague Final Six');
    expect(markup).toContain('15–19 April 2026');
    expect(markup).toContain('Príncipe Felipe Arena, Zaragoza');
    expect(markup).toContain('Date verified');
    expect(markup).toContain('Sport');
    expect(markup).toContain('Date, scope and source');
    expect(markup).toContain('Main source');
    expect(markup).toContain('FIBA · EuroLeague Women Final Six 2026');
    expect(markup).toContain('Last verified: 30 December 2026.');
    expect(markup).toContain('Additional sources');
    expect(markup).toContain('FIBA · Final Six 2026 tip-off times');
    expect(markup).toContain('Verified on 30 December 2026');
    expect(markup).toContain('activity context');
    expect(markup).toContain('Event coverage: 2 of 2 days');
    expect(markup).toContain('Baseline: 4 equivalent days');
    expect(markup).toContain('1 incomplete days discarded');
    expect(markup).toContain('1 days excluded because of other events');
    expect(markup).toContain('Event daily activity');
    expect(markup).toContain('activity points/day');
    expect(markup).toContain('Average of equivalent days');
    expect(markup).toContain('4 same-week days');
    expect(markup).toContain('Absolute difference');
    expect(markup).toContain('Relative change');
    expect(markup).toContain('+20%');
    expect(markup).toContain('On a baseline of 200.');
    expect(markup).toContain('Average bikes available');
    expect(markup).toContain('Baseline: 10 · Difference -1.5 · -15%');
    expect(markup).toContain('Average free docks');
    expect(markup).toContain('Comparison with equivalent days');
    expect(markup).toContain('Average daily event activity: 120; average of equivalent days: 100.');
    expect(markup).toContain('Subsequent reference');
    expect(markup).toContain(
      'Average on later days: 110 · 4 days · Absolute difference +20 · Change +9%.',
    );
    expect(markup).toContain('Hourly distribution');
    expect(markup).toContain('00:00-01:00 · event: 12.5');
    expect(markup).toContain('00:00-01:00 · baseline: 10');
    expect(markup).toContain(
      'Hours without comparable samples: 02:00. They are not treated as zero activity.',
    );
    expect(markup).toContain('Notable stations');
    expect(markup).toContain('Event 15 · Baseline 10');
    expect(markup).toContain('Difference +5.0 (+50%)');
    expect(markup).toContain('Notable districts');
    expect(markup).toContain('Event 15 · Baseline 10 · Difference +5.0');
    expect(markup).toContain('Limitations and method');
    expect(markup).toContain('does not prove causality');
    expect(markup).toContain('Network coverage requires at least 90%');
    expect(markup).toContain('1 equivalent days without samples');
    expect(markup).toContain('activity points.');
    expect(markup).toContain('Incomplete days without enough samples');
    expect(markup).toContain('Documented previous editions');
    expect(markup).toContain('Zaragoza Marathon');
    expect(markup).toContain('City Council · proclamation');
    expect(markup).toContain('Closing');
    expect(markup).toContain('Zaragoza City Council');
    expect(markup).toContain('Related monthly report');
    expect(markup).toContain('April 2026');
    expect(markup).toContain('Related events');
    expect(markup).toContain('Start of the school year');
    expect(markup).toContain('Festivals and celebrations');
    expect(markup).toContain('"@type":"Event","name":"Women\'s EuroLeague Final Six"');
    expect(markup).toContain(
      'The Women\'s EuroLeague 2025-2026 Final Six is played from 15 to 19 April 2026 at the Príncipe Felipe Arena in Zaragoza.',
    );

    for (const spanish of [
      'Fecha, ámbito y fuente',
      'Fuente principal',
      'Fuentes complementarias',
      'Última verificación',
      'Verificada el',
      'Limitaciones y método',
      'Estaciones destacadas',
      'Barrios destacados',
      'Distribución horaria',
      'Comparación con días equivalentes',
      'Ediciones anteriores documentadas',
      'Informe mensual relacionado',
      'Eventos relacionados',
      'Ver eventos de',
      'Todos los años',
      'Fecha verificada',
      'Ámbito',
      'Ayuntamiento',
      'Cierre',
      'Días del acontecimiento',
      'Media diaria',
      'Línea base',
      'Diferencia',
      'Variación',
      'sin datos',
      'sin porcentaje',
      'No definida',
      'Evento',
      'Diferencia +5',
    ]) {
      expect(markup, spanish).not.toContain(spanish);
    }
  });

  it('renders EventSource labels in English while preserving Spanish defaults', () => {
    const period: Period = {
      from: '2025-10-04',
      to: '2025-10-13',
      label: 'Pilar',
      category: 'Especial',
      source: 'Ayuntamiento de Zaragoza · pregón a clausura',
      url: 'https://www.zaragoza.es/sede/servicio/noticia/343971',
      endUrl: 'https://www.zaragoza.es/sede/servicio/noticia/344214',
    };
    const english = renderToStaticMarkup(<EventSource event={period} locale="en" />);
    expect(english).toContain('City Council · proclamation');
    expect(english).toContain('Closing');
    expect(english).not.toContain('Ayuntamiento');
    expect(english).not.toContain('Cierre');

    const spanish = renderToStaticMarkup(<EventSource event={period} />);
    expect(spanish).toContain('Ayuntamiento · pregón');
    expect(spanish).toContain('Cierre');
  });
  it('renders the future and pending-verification states in English', () => {
    setLocation('/eventos/2027/ano-nuevo', '/en/eventos/2027/ano-nuevo');
    const base = localizeCityEvents([getCityEventBySlug(2027, 'ano-nuevo', NOW)!], 'en')[0]!;
    const pendingEvent = {
      ...base,
      verification: 'pending' as const,
      sourceVerifiedAt: null,
      source: {
        ...base.source,
        verification: 'pending' as const,
        verifiedAt: null,
        note: 'Provisional date pending official confirmation.',
      },
    };
    const analysis = analyzeCityEvent({
      event: pendingEvent,
      dailyRows: [],
      now: NOW,
      locale: 'en',
    });
    const data: CityEventDetailData = {
      generatedAt: NOW,
      event: pendingEvent,
      analysis,
      related: [],
      archiveEditions: [],
      reportMonths: [],
    };
    const markup = renderToStaticMarkup(<CityEventDetailView data={data} />);

    expect(markup).toContain('No historical results yet');
    expect(markup).toContain('Future event: only context and dates are shown');
    expect(markup).toContain('Date awaiting official verification');
    expect(markup).toContain('Provisional date pending official confirmation.');
    expect(markup).toContain('Pending verification');
    for (const spanish of [
      'Aún no hay resultados históricos',
      'Fecha pendiente de verificación oficial',
      'Esta entrada se publica como referencia orientativa',
      'Por verificar',
      'Acontecimiento futuro',
    ]) {
      expect(markup, spanish).not.toContain(spanish);
    }
  });

  it('keeps fixed Spanish UI copy out of the events route components', () => {
    for (const file of [
      'src/app/eventos/index.tsx',
      'src/app/eventos.$year.tsx',
      'src/app/eventos.$year.$slug.tsx',
      'src/components/EventSource.tsx',
    ]) {
      const source = readFileSync(file, 'utf8');
      for (const phrase of [
        'Calendario de eventos',
        'No se pudo cargar',
        'Volver a eventos',
        'Festivo laboral',
        'Por verificar',
        'Fecha verificada',
        'Fecha, ámbito y fuente',
        'Limitaciones y método',
        'Cómo leer este calendario',
        'Acontecimientos y festivos',
        'Ayuntamiento · pregón',
        'Cierre',
      ]) {
        expect(source, `${file}: ${phrase}`).not.toContain(phrase);
      }
    }
  });
});
