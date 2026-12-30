import { describe, expect, it, vi } from 'vitest';
import type { CityEvent } from '@/lib/city-events';
import { getCityEventBySlug } from '@/lib/city-events';
import { findDestinationBySlug, type AvailabilitySummary } from '@/lib/destinations';
import {
  GROWTH_OG_MESSAGES,
  growthOgPath,
  parseGrowthOgLocale,
  translateGrowthOg,
} from '@/lib/growth-og';
import {
  buildDestinationOgCard,
  buildDistrictOgCard,
  buildEventOgCard,
  buildGrowthFallbackOgCard,
  buildInsightOgCard,
  buildReportOgCard,
  resolveGrowthOgSvg,
  type GrowthOgDeps,
} from '@/lib/growth-og.server';
import type { Insight } from '@/lib/insights/types';

function insightFixture(overrides: Partial<Insight> = {}): Insight {
  return {
    id: 'zaragoza:2026-03:weekend-pattern-2026-03',
    cityId: 'zaragoza',
    slug: 'weekend-pattern-2026-03',
    type: 'weekend_pattern',
    title: 'Título español',
    summary: 'Resumen español',
    interpretation: 'Interpretación',
    methodology: 'Metodología',
    copyEn: {
      title: 'English finding title',
      summary: 'English summary',
      interpretation: 'English interpretation',
      methodology: 'English methodology',
    },
    entityType: 'network',
    entityId: 'zaragoza',
    entityName: 'Test network',
    districtSlug: null,
    metric: 'weekend_weekday_activity_gap',
    value: 42,
    baselineValue: 30,
    variation: 0.4,
    variationKind: 'ratio',
    unit: 'minutes',
    periodStart: '2026-03-01T00:00:00.000Z',
    periodEnd: '2026-03-31T23:59:59.999Z',
    comparisonStart: null,
    comparisonEnd: null,
    coverage: {
      coveredDays: 31,
      expectedDays: 31,
      sampleCount: 100,
      isComplete: true,
      label: 'periodo completo',
      labelEn: 'complete period',
    },
    relevanceScore: 70,
    noveltyScore: 60,
    magnitudeScore: 42,
    methodologyVersion: 'insights-v1',
    dataVersion: 'abc',
    status: 'published',
    generatedAt: '2026-04-05T12:00:00.000Z',
    publishedAt: '2026-04-05T12:00:00.000Z',
    updatedAt: '2026-04-05T12:00:00.000Z',
    indexable: true,
    chart: null,
    related: [],
    windowLabel: null,
    ...overrides,
  };
}

describe('growth OG locale helpers', () => {
  it('keeps Spanish URLs unchanged and appends locale=en only for English', () => {
    expect(growthOgPath('destination', 'plaza-del-pilar')).toBe(
      '/api/og/growth?kind=destination&key=plaza-del-pilar',
    );
    expect(growthOgPath('destination', 'plaza-del-pilar', 'es')).toBe(
      '/api/og/growth?kind=destination&key=plaza-del-pilar',
    );
    expect(growthOgPath('destination', 'plaza-del-pilar', 'en')).toBe(
      '/api/og/growth?kind=destination&key=plaza-del-pilar&locale=en',
    );
    expect(growthOgPath('insight', '2026/03/slug', 'en')).toBe(
      '/api/og/growth?kind=insight&key=2026%2F03%2Fslug&locale=en',
    );
  });

  it('parses locale strictly with Spanish as default', () => {
    expect(parseGrowthOgLocale(null)).toBe('es');
    expect(parseGrowthOgLocale('')).toBe('es');
    expect(parseGrowthOgLocale('es')).toBe('es');
    expect(parseGrowthOgLocale('en')).toBe('en');
    expect(parseGrowthOgLocale('fr')).toBeNull();
    expect(parseGrowthOgLocale('EN')).toBeNull();
  });

  it('keeps every English OG key translated', () => {
    expect(Object.keys(GROWTH_OG_MESSAGES.en).sort()).toEqual(
      Object.keys(GROWTH_OG_MESSAGES.es).sort(),
    );
    expect(translateGrowthOg('en', 'og.report.coverage', { covered: 2, expected: 31 })).toBe(
      '2 of 31 days',
    );
  });
});

describe('growth OG English cards', () => {
  it('renders district labels, numbers and footer in English', () => {
    const svg = buildDistrictOgCard(
      {
        name: 'Centro',
        stationCount: 1200,
        bikesAvailable: 17,
        anchorsFree: 23,
      },
      'en',
    );
    expect(svg).toContain('district');
    expect(svg).toContain('District sheet');
    expect(svg).toContain('Stations');
    expect(svg).toContain('Bikes');
    expect(svg).toContain('Free docks');
    expect(svg).toContain('Current availability in the district');
    expect(svg).toContain('1,200');
    expect(svg).not.toContain('Ficha de barrio');
    expect(svg).not.toContain('Estaciones');
    expect(svg).not.toContain('Huecos libres');
  });

  it('renders report month, labels, units and coverage in English', () => {
    const svg = buildReportOgCard(
      {
        monthKey: '2026-11',
        demandScore: 980,
        avgOccupancy: 0.5,
        activeStations: 42,
        coverage: { coveredDays: 30, expectedDays: 31, label: 'periodo incompleto' },
      },
      'en',
    );
    expect(svg).toContain('Report November 2026');
    expect(svg).toContain('Activity index');
    expect(svg).toContain('Average occupancy');
    expect(svg).toContain('Active stations');
    expect(svg).toContain('30 of 31 days');
    expect(svg).toContain('incomplete period');
    expect(svg).not.toContain('Informe');
    expect(svg).not.toContain('Ocupación media');
    expect(svg).not.toContain('Estaciones activas');
  });

  it('renders localized insight copy, units and coverage', () => {
    const svg = buildInsightOgCard(insightFixture(), '2026-03', 'en');
    expect(svg).toContain('English finding title');
    expect(svg).toContain('Weekend pattern');
    expect(svg).toContain('Value');
    expect(svg).toContain('42 min');
    expect(svg).toContain('Change');
    expect(svg).toContain('+40%');
    expect(svg).toContain('Days with data');
    expect(svg).toContain('31/31');
    expect(svg).toContain('March 2026');
    expect(svg).toContain('complete period');
    expect(svg).not.toContain('Título español');
    expect(svg).not.toContain('Patrón de fin de semana');
    expect(svg).not.toContain('marzo de 2026');
  });

  it('falls back to deterministic English copy when copyEn is missing', () => {
    const svg = buildInsightOgCard(
      insightFixture({ copyEn: undefined, title: 'Título antiguo' }),
      '2026-03',
      'en',
    );
    expect(svg).not.toContain('Título antiguo');
    expect(svg).toContain('Weekend');
    expect(svg).toContain('complete period');
    expect(svg).toContain('Weekend pattern');
  });

  it('renders destination English editorial title/description data and nearby stats', () => {
    const destination = findDestinationBySlug('plaza-del-pilar');
    expect(destination).not.toBeNull();
    const availability: AvailabilitySummary = {
      stationCount: 3,
      bikesAvailable: 12,
      anchorsFree: 20,
      capacity: 40,
      stationsWithBikes: 3,
      stationsWithAnchors: 3,
      stationsWithBoth: 3,
      emptyStations: 0,
      fullStations: 0,
    };
    const svg = buildDestinationOgCard({ destination: destination!, availability }, 'en');
    expect(svg).toContain('Plaza del Pilar');
    expect(svg).toContain('Tourism and old town');
    expect(svg).toContain('Nearby stations');
    expect(svg).toContain('Nearby bikes');
    expect(svg).toContain('Nearby free docks');
    expect(svg).toContain('District of Casco Histórico · open data');
    expect(svg).not.toContain('Turismo y casco urbano');
    expect(svg).not.toContain('Estaciones cerca');
  });

  it('renders event category, status and date range in English', () => {
    const event = getCityEventBySlug(
      '2026',
      'fiestas-del-pilar',
      '2026-12-30T12:00:00.000Z',
    ) as CityEvent;
    expect(event).not.toBeNull();
    const svg = buildEventOgCard(event, 'en');
    expect(svg).toContain('Fiestas del Pilar');
    expect(svg).toContain('Festivals and celebrations');
    expect(svg).toContain('Year');
    expect(svg).toContain('Days');
    expect(svg).toContain('Public holiday');
    expect(svg).toContain('No');
    expect(svg).toContain('10–18 October 2026');
    expect(svg).toContain('Completed');
    expect(svg).not.toContain('Fiesta y festival');
    expect(svg).not.toContain('Finalizado');
  });

  it('uses an English generic fallback card without Spanish copy', () => {
    const svg = buildGrowthFallbackOgCard('en');
    expect(svg).toContain('No data right now');
    expect(svg).toContain('in data');
    expect(svg).not.toContain('Sin datos ahora');
  });
});

describe('resolveGrowthOgSvg locale', () => {
  const emptyDeps: GrowthOgDeps = {
    loadDistrict: vi.fn(async () => null),
    loadReport: vi.fn(async () => null),
    loadInsight: vi.fn(async () => null),
    loadDestination: vi.fn(async () => null),
    loadEvent: vi.fn(async () => null),
  };

  it('falls back to English generic copy when data is missing or fails', async () => {
    const missing = await resolveGrowthOgSvg(
      { kind: 'report', monthKey: '2026-11' },
      emptyDeps,
      'en',
    );
    expect(missing).toContain('No data right now');
    expect(missing).not.toContain('Sin datos ahora');

    const failed = await resolveGrowthOgSvg(
      { kind: 'event', year: 2026, yearKey: '2026', slug: 'navidad' },
      {
        ...emptyDeps,
        loadEvent: vi.fn(async () => {
          throw new Error('fallo simulado');
        }),
      },
      'en',
    );
    expect(failed).toContain('No data right now');
  });

  it('renders localized report data provided by dependencies', async () => {
    const svg = await resolveGrowthOgSvg(
      { kind: 'report', monthKey: '2026-11' },
      {
        ...emptyDeps,
        loadReport: vi.fn(async () => ({
          monthKey: '2026-11',
          demandScore: 321,
          avgOccupancy: 0.42,
          activeStations: 19,
          coverage: { coveredDays: 28, expectedDays: 30 },
        })),
      },
      'en',
    );
    expect(svg).toContain('Report November 2026');
    expect(svg).toContain('28 of 30 days');
    expect(svg).not.toContain('Informe Noviembre');
  });
});
