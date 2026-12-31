// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { EventYearExplorer } from '@/app/eventos/_components/EventYearExplorer';
import {
  buildEventCalendarMonths,
  buildEventEvolutionHref,
  buildEventPressHref,
  filterCityEventsByCategory,
  getEventTemporalState,
} from '@/app/eventos/_components/event-view-model';
import { CityEventDetailView } from '@/app/eventos.$year.$slug';
import { analyzeCityEvent } from '@/lib/city-event-analysis';
import {
  getCityEventBySlug,
  getCityEvents,
  type CityEvent,
} from '@/lib/city-events';
import { createEventTranslator } from '@/lib/i18n/events';
import type { CityEventDetailData } from '@/server-functions/events';

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));

vi.mock('@/app/_components/ActivityIndexHint', () => ({
  ActivityIndexHint: () => null,
}));

vi.mock('@/app/_components/ShareButton', () => ({
  ShareButton: () => null,
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    ctaEvent: _ctaEvent,
    entitySelectEvent: _entitySelectEvent,
    navigationEvent: _navigationEvent,
    trackingEvent: _trackingEvent,
    ...props
  }: {
    children: React.ReactNode;
    href?: string;
    ctaEvent?: unknown;
    entitySelectEvent?: unknown;
    navigationEvent?: unknown;
    trackingEvent?: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const routeLocation = vi.hoisted(() => ({
  pathname: '/eventos/2026',
  publicHref: '/eventos/2026',
}));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => routeLocation,
  };
});

const NOW = '2026-12-30T12:00:00.000Z';
const NOW_2026_12_30_KEY = '2026-12-30';

beforeEach(() => {
  routeLocation.pathname = '/eventos/2026';
  routeLocation.publicHref = '/eventos/2026';
});

function eventsFor(year: number): CityEvent[] {
  return getCityEvents({ year, now: NOW });
}

describe('events year calendar and chronology', () => {
  it('derives future, ongoing, completed and cancelled states in local time', () => {
    const base = {
      from: '2026-03-05',
      to: '2026-03-05',
      status: 'scheduled' as const,
    };
    expect(getEventTemporalState(base, '2026-03-04T12:00:00Z')).toBe('future');
    expect(getEventTemporalState(base, '2026-03-05T12:00:00Z')).toBe('ongoing');
    expect(getEventTemporalState(base, '2026-03-06T12:00:00Z')).toBe('completed');
    expect(getEventTemporalState({ ...base, status: 'cancelled' }, NOW)).toBe('cancelled');
  });

  it('builds Monday-first calendar weeks and marks multi-day events on every day', () => {
    const events = eventsFor(2026);
    const months = buildEventCalendarMonths(2026, events, 'es');
    const march = months.find((month) => month.month === '2026-03');
    expect(march).toBeDefined();
    expect(march?.weeks).toHaveLength(6);
    expect(march?.weeks[0]).toHaveLength(7);
    const marchFirst = march?.weeks.flat().find((cell) => cell.dateKey === '2026-03-01');
    expect(marchFirst?.day).toBe(1);
    const cincomarzadaDay = march?.weeks
      .flat()
      .find((cell) => cell.dateKey === '2026-03-05');
    expect(cincomarzadaDay?.events.some((event) => event.slug === 'cincomarzada')).toBe(true);

    const april = months.find((month) => month.month === '2026-04');
    const finalFourDays = april?.weeks
      .flat()
      .filter((cell) => cell.events.some((event) => event.slug === 'final-four-baloncesto'))
      .map((cell) => cell.dateKey);
    expect(finalFourDays).toEqual([
      '2026-04-15',
      '2026-04-16',
      '2026-04-17',
      '2026-04-18',
      '2026-04-19',
    ]);
  });

  it('filters by category and exposes keyboard-friendly calendar/chronology controls', () => {
    const events = eventsFor(2026);
    const t = createEventTranslator('es');
    const { container } = render(
      <EventYearExplorer
        year={2026}
        events={events}
        generatedAt={NOW}
        locale="es"
        t={t}
      />,
    );

    expect(container.querySelectorAll('table').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Fecha verificada', { exact: true }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Verificada el 30 de diciembre de 2026').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Futuro', { exact: true }).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Finalizado', { exact: true }).length).toBeGreaterThan(0);
    expect(
      screen
        .getByRole('link', { name: 'Ayuntamiento de Zaragoza · Cincomarzada 2026' })
        .getAttribute('href'),
    ).toBe('https://www.zaragoza.es/sede/servicio/noticia/349487');

    const chronology = screen.getByRole('button', { name: 'Cronología' });
    expect(chronology.getAttribute('aria-pressed')).toBe('false');
    fireEvent.click(chronology);
    expect(chronology.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelectorAll('table')).toHaveLength(0);
    expect(container.querySelector('ol')).toBeTruthy();

    const holidayFilter = screen.getByRole('button', { name: /^Festivo \(/ });
    fireEvent.click(holidayFilter);
    expect(holidayFilter.getAttribute('aria-pressed')).toBe('true');
    expect(container.querySelector('ol')).toBeTruthy();
    const filtered = filterCityEventsByCategory(events, 'festivo');
    expect(screen.getAllByRole('heading', { level: 3 })).toHaveLength(filtered.length);
    expect(filtered.every((event) => event.category === 'festivo')).toBe(true);
  });
});

describe('event detail contextual links and non-simulation', () => {
  function buildDetail(): CityEventDetailData {
    const event = getCityEventBySlug(2026, 'final-four-baloncesto', NOW)!;
    const related = [getCityEventBySlug(2026, 'cincomarzada', NOW)!];
    return {
      generatedAt: NOW,
      event,
      related,
      archiveEditions: [
        {
          from: '2025-04-06',
          to: '2025-04-06',
          label: 'Maratón de Zaragoza',
          category: 'Deporte',
          source: 'Ayuntamiento de Zaragoza',
          url: 'https://www.zaragoza.es/sede/servicio/noticia/339620',
        },
      ],
      reportMonths: ['2026-04'],
      analysis: {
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
          baselineIncompleteDays: [],
          posteriorBaselineDays: [],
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
          excludedBaselineDates: [],
          incompleteBaselineDates: [],
          reason: null,
        },
        posteriorComparison: null,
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
        availability: null,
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
        limitations: [],
        reason: null,
      },
    };
  }

  it('links event days to the current evolution date contract, press and report', () => {
    routeLocation.pathname = '/eventos/2026/final-four-baloncesto';
    routeLocation.publicHref = '/eventos/2026/final-four-baloncesto';
    const markup = renderToStaticMarkup(<CityEventDetailView data={buildDetail()} />);

    expect(markup).toContain('Ver tabla de la comparación');
    expect(markup).toContain('Ver tabla de datos horarios');
    expect(markup).toContain('granularity=day');
    expect(markup).toContain('month=2026-04');
    expect(markup).toContain('metric=activity');
    expect(markup).toContain('date=2026-04-15');
    expect(markup).toContain('date=2026-04-16');
    expect(markup).toContain('href="/prensa?fecha=2026-04-15"');
    expect(markup).toContain('href="/informes/2026-04"');
    expect(markup).toContain('href="/estadisticas/estaciones/station-1"');
    expect(markup).toContain('href="/estadisticas/barrios/centro"');
    expect(markup).toContain('Maratón de Zaragoza');
    expect(markup).toContain('Plaza Example');
    expect(markup).toContain('Eventos relacionados');
  });

  it('never simulates future event results or date-specific timelapse frames', () => {
    routeLocation.pathname = '/eventos/2027/ano-nuevo';
    routeLocation.publicHref = '/eventos/2027/ano-nuevo';
    const event = getCityEventBySlug(2027, 'ano-nuevo', NOW)!;
    const analysis = analyzeCityEvent({ event, dailyRows: [], now: NOW, locale: 'es' });
    const data: CityEventDetailData = {
      generatedAt: NOW,
      event,
      analysis,
      related: [],
      archiveEditions: [],
      reportMonths: ['2027-01'],
    };
    const markup = renderToStaticMarkup(<CityEventDetailView data={data} />);

    expect(markup).toContain('Aún no hay resultados históricos');
    expect(markup).toContain('no se enlaza un día concreto');
    expect(markup).not.toContain('date=2027-01-01');
    expect(markup).not.toContain('Actividad diaria del evento');
    expect(markup).not.toContain('Distribución horaria');
    expect(markup).not.toContain('href="/informes/2027-01"');
  });

  it('documents the date contract and avoids future press dates in URL builders', () => {
    expect(buildEventEvolutionHref('2026-04-15')).toBe(
      '/estadisticas/evolucion?granularity=day&month=2026-04&metric=activity&date=2026-04-15',
    );
    expect(buildEventEvolutionHref('not-a-date')).toBeNull();
    const completed = getCityEventBySlug(2026, 'cincomarzada', NOW)!;
    expect(buildEventPressHref(completed, NOW_2026_12_30_KEY)).toBe(
      '/prensa?fecha=2026-03-05',
    );
    const future = getCityEventBySlug(2027, 'ano-nuevo', NOW)!;
    expect(buildEventPressHref(future, NOW_2026_12_30_KEY)).toBe('/prensa');
  });
});
