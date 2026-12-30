import { describe, expect, it, vi } from 'vitest';
import type { CityEvent } from '@/lib/city-events';
import { getCityEventBySlug } from '@/lib/city-events';
import { findDestinationBySlug, type AvailabilitySummary } from '@/lib/destinations';
import {
  GROWTH_OG_KINDS,
  growthOgPath,
  parseGrowthOgTarget,
} from '@/lib/growth-og';
import {
  buildDestinationOgCard,
  buildDistrictOgCard,
  buildEventOgCard,
  buildInsightOgCard,
  buildReportOgCard,
  defaultGrowthOgDeps,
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
    title: 'Fin de semana <script> & más uso',
    summary: 'Resumen',
    interpretation: 'Interpretación',
    methodology: 'Metodología',
    entityType: 'network',
    entityId: 'zaragoza',
    entityName: 'Red de prueba',
    districtSlug: null,
    metric: 'weekend_weekday_activity_gap',
    value: 42,
    baselineValue: 30,
    variation: 0.4,
    variationKind: 'ratio',
    unit: 'index',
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

describe('growthOgPath y validación de claves', () => {
  it('genera rutas para los cinco tipos y codifica la clave', () => {
    expect(GROWTH_OG_KINDS).toEqual([
      'district',
      'report',
      'insight',
      'destination',
      'event',
    ]);
    expect(growthOgPath('district', 'universidad')).toBe(
      '/api/og/growth?kind=district&key=universidad',
    );
    expect(growthOgPath('report', ' 2026-03 ')).toBe(
      '/api/og/growth?kind=report&key=2026-03',
    );
    expect(growthOgPath('insight', '2026/03/weekend-pattern-2026-03')).toBe(
      '/api/og/growth?kind=insight&key=2026%2F03%2Fweekend-pattern-2026-03',
    );
    expect(growthOgPath('destination', 'plaza-del-pilar')).toBe(
      '/api/og/growth?kind=destination&key=plaza-del-pilar',
    );
    expect(growthOgPath('event', '2026/fiestas-del-pilar')).toBe(
      '/api/og/growth?kind=event&key=2026%2Ffiestas-del-pilar',
    );
  });

  it('parsea los formatos públicos esperados', () => {
    expect(parseGrowthOgTarget('district', 'casco-historico')).toEqual({
      kind: 'district',
      slug: 'casco-historico',
    });
    expect(parseGrowthOgTarget('report', '2026-03')).toEqual({
      kind: 'report',
      monthKey: '2026-03',
    });
    expect(parseGrowthOgTarget('insight', '2026/03/weekend-pattern-2026-03')).toEqual({
      kind: 'insight',
      year: '2026',
      month: '03',
      monthKey: '2026-03',
      slug: 'weekend-pattern-2026-03',
    });
    expect(parseGrowthOgTarget('destination', 'plaza-del-pilar')).toEqual({
      kind: 'destination',
      slug: 'plaza-del-pilar',
    });
    expect(parseGrowthOgTarget('event', '2026/fiestas-del-pilar')).toEqual({
      kind: 'event',
      year: 2026,
      yearKey: '2026',
      slug: 'fiestas-del-pilar',
    });
  });

  it.each([
    ['unknown', 'plaza-del-pilar'],
    ['district', ''],
    ['district', '../secret'],
    ['district', 'Plaza del Pilar'],
    ['district', 'a'.repeat(97)],
    ['report', '2026-13'],
    ['report', '2026-3'],
    ['report', '2026-03/extra'],
    ['insight', '2026/13/slug'],
    ['insight', '2026/03/slug/extra'],
    ['insight', '2026/03/<script>'],
    ['event', '26/slug'],
    ['event', '2026/'],
    ['event', `2026/${'a'.repeat(161)}`],
    ['event', `2026/${'x'.repeat(300)}`],
  ])('rechaza %s con clave %s', (kind, key) => {
    expect(parseGrowthOgTarget(kind, key)).toBeNull();
  });
});

describe('tarjetas OG de crecimiento', () => {
  it('escapa el nombre del barrio y muestra disponibilidad', () => {
    const svg = buildDistrictOgCard({
      name: 'Barrio <Centro> & Co',
      stationCount: 4,
      bikesAvailable: 17,
      anchorsFree: 23,
    });
    expect(svg).toContain('Barrio &lt;Centro&gt; &amp; Co');
    expect(svg).not.toContain('<Centro>');
    expect(svg).toContain('17');
    expect(svg).toContain('23');
    expect(svg).toContain('Estaciones');
  });

  it('resume el informe mensual con cifras agregadas', () => {
    const svg = buildReportOgCard({
      monthKey: '2026-11',
      demandScore: 980,
      avgOccupancy: 0.5,
      activeStations: 42,
    });
    expect(svg).toContain('Informe Noviembre de 2026');
    expect(svg).toContain('980');
    expect(svg).toContain('50%');
    expect(svg).toContain('42');
  });

  it('resume un descubrimiento y escapa su titular', () => {
    const svg = buildInsightOgCard(insightFixture(), '2026-03');
    expect(svg).toContain('Fin de semana &lt;script&gt; &amp; más uso');
    expect(svg).not.toContain('<script>');
    expect(svg).toContain('Patrón de fin de semana');
    expect(svg).toContain('+40%');
    expect(svg).toContain('marzo de 2026');
  });

  it('muestra disponibilidad cercana de un destino sin inventar cifras si falta', () => {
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
    const withData = buildDestinationOgCard({ destination: destination!, availability });
    expect(withData).toContain('Plaza del Pilar');
    expect(withData).toContain('12');
    expect(withData).toContain('20');
    expect(withData).toContain('Turismo y casco urbano');

    const withoutData = buildDestinationOgCard({ destination: destination!, availability: null });
    expect(withoutData).toContain('Plaza del Pilar');
    expect(withoutData).not.toContain('Bicis cerca');
  });

  it('muestra fechas, duración y estado de un acontecimiento', () => {
    const event = getCityEventBySlug(
      '2026',
      'fiestas-del-pilar',
      '2026-12-30T12:00:00.000Z',
    ) as CityEvent;
    expect(event).not.toBeNull();
    const svg = buildEventOgCard(event);
    expect(svg).toContain('Fiestas del Pilar');
    expect(svg).toContain('Fiesta y festival');
    expect(svg).toContain('9');
    expect(svg).toContain('Finalizado');
  });
});

describe('resolveGrowthOgSvg con dependencias inyectadas', () => {
  const emptyDeps: GrowthOgDeps = {
    loadDistrict: vi.fn(async () => null),
    loadReport: vi.fn(async () => null),
    loadInsight: vi.fn(async () => null),
    loadDestination: vi.fn(async () => null),
    loadEvent: vi.fn(async () => null),
  };

  it('cae a la tarjeta de red cuando el recurso no es público', async () => {
    const target = parseGrowthOgTarget('destination', 'no-existe')!;
    const svg = await resolveGrowthOgSvg(target, emptyDeps);
    expect(svg).toContain('Sin datos ahora');
    expect(svg).not.toContain('no-existe');
  });

  it('cae a la tarjeta de red si un resolvedor lanza un error', async () => {
    const svg = await resolveGrowthOgSvg(
      { kind: 'event', year: 2026, yearKey: '2026', slug: 'navidad' },
      {
        ...emptyDeps,
        loadEvent: vi.fn(async () => {
          throw new Error('fallo simulado');
        }),
      },
    );
    expect(svg).toContain('Sin datos ahora');
  });

  it('usa la tarjeta específica cuando hay datos validados', async () => {
    const svg = await resolveGrowthOgSvg(
      { kind: 'report', monthKey: '2026-11' },
      {
        ...emptyDeps,
        loadReport: vi.fn(async () => ({
          monthKey: '2026-11',
          demandScore: 321,
          avgOccupancy: 0.42,
          activeStations: 19,
        })),
      },
    );
    expect(svg).toContain('Informe Noviembre de 2026');
    expect(svg).toContain('321');
    expect(svg).toContain('42%');
  });

  it('expone dependencias por defecto sin ejecutar datos al importar', () => {
    expect(typeof defaultGrowthOgDeps.loadDistrict).toBe('function');
    expect(typeof defaultGrowthOgDeps.loadReport).toBe('function');
    expect(typeof defaultGrowthOgDeps.loadInsight).toBe('function');
    expect(typeof defaultGrowthOgDeps.loadDestination).toBe('function');
    expect(typeof defaultGrowthOgDeps.loadEvent).toBe('function');
  });
});
