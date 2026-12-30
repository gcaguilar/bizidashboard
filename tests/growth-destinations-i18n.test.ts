import { describe, expect, it, vi } from 'vitest';

vi.mock('@/server-functions/destinations', () => ({
  getDestinationsIndexData: vi.fn(),
  getDestinationDetailData: vi.fn(),
}));

import { Route as DestinationsIndexRoute } from '@/app/destinos/index';
import { Route as DestinationDetailRoute } from '@/app/destinos/$slug';
import { formatDateLabel, formatDateTimeLabel } from '@/lib/format';
import { hasSufficientDestinationEditorialContent } from '@/lib/growth-indexability';
import {
  DESTINATION_ENGLISH_EDITORIAL,
  localizeDestination,
  localizeDestinations,
} from '@/lib/i18n/destinations-editorial';
import {
  destinationMessages,
  formatDestinationDateLabel,
  formatDestinationDateTimeLabel,
  translateDestination,
} from '@/lib/i18n/destinations';
import {
  DESTINATIONS,
  buildDestinationFaq,
  findDestinationBySlug,
  listDestinations,
  listLocalizedDestinations,
  summarizeAvailability,
  type Destination,
  type NearbyStation,
} from '@/lib/destinations';

type Head = {
  meta: Array<Record<string, string>>;
  links: Array<{ rel: string; href: string; hreflang?: string }>;
};
type HeadFn = (context: unknown) => Head;

const headOf = (route: unknown): HeadFn =>
  (route as { options: { head: HeadFn } }).options.head;

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

function nearbyStation(overrides: Partial<NearbyStation> = {}): NearbyStation {
  return {
    id: 'cercana',
    name: 'Plaza Cercana',
    capacity: 20,
    bikesAvailable: 10,
    anchorsFree: 13,
    recordedAt: '2026-12-30T11:58:00.000Z',
    lat: 41.6563,
    lon: -0.8789,
    distanceMeters: 25,
    ...overrides,
  };
}

function faqFor(
  destination: Destination,
  locale: 'es' | 'en',
  options: {
    nearbyStations?: NearbyStation[];
    recordedAt?: string | null;
    dataState?: 'ok' | 'stale' | 'error';
    stationDataAvailable?: boolean;
  } = {},
) {
  const nearbyStations = options.nearbyStations ?? [nearbyStation()];
  return buildDestinationFaq({
    destination,
    nearbyStations,
    nearestStation: nearbyStations[0] ?? null,
    availability: summarizeAvailability(nearbyStations),
    bestTimes: { state: 'empty', hours: [], bestForBikes: [], bestForAnchors: [] },
    stationDataAvailable: options.stationDataAvailable,
    dataState: options.dataState,
    recordedAt: options.recordedAt,
    locale,
    nowMs: Date.parse('2026-12-30T12:00:00.000Z'),
  });
}

describe('destinations dictionary', () => {
  it('keeps every English key complete and aligned with Spanish placeholders', () => {
    const es = destinationMessages.es as Record<string, string>;
    const en = destinationMessages.en as Record<string, string>;

    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const [key, spanish] of Object.entries(es)) {
      expect(en[key], key).toBeTruthy();
      expect(placeholders(en[key]!), key).toEqual(placeholders(spanish));
    }
  });

  it('preserves the Spanish copy and provides English copy', () => {
    expect(translateDestination('es', 'destination.index.error.title')).toBe(
      'No se pudo cargar la lista de destinos',
    );
    expect(translateDestination('en', 'destination.index.error.title')).toBe(
      'Could not load the destinations list',
    );
    expect(translateDestination('es', 'destination.detail.notFound.title')).toBe(
      'No encontramos este destino',
    );
    expect(translateDestination('en', 'destination.detail.notFound.title')).toBe(
      'We could not find this destination',
    );
    expect(
      translateDestination('es', 'destination.index.card.detailLink', {
        name: 'Plaza del Pilar',
      }),
    ).toBe('Ver detalle de Plaza del Pilar');
    expect(
      translateDestination('en', 'destination.index.card.detailLink', {
        name: 'Plaza del Pilar',
      }),
    ).toBe('View details for Plaza del Pilar');
  });

  it('falls back to Spanish for unknown English keys at runtime', () => {
    const en = destinationMessages.en as Record<string, string>;
    const original = en['destination.detail.map.title'];
    delete en['destination.detail.map.title'];
    try {
      expect(translateDestination('en', 'destination.detail.map.title')).toBe(
        destinationMessages.es['destination.detail.map.title'],
      );
    } finally {
      en['destination.detail.map.title'] = original;
    }
  });

  it('localizes destination dates and preserves the Spanish formatters', () => {
    const value = '2026-12-30T11:58:00.000Z';
    expect(formatDestinationDateLabel(value, 'es')).toBe(formatDateLabel(value));
    expect(formatDestinationDateTimeLabel(value, 'es')).toBe(formatDateTimeLabel(value));
    expect(formatDestinationDateTimeLabel(value, 'en')).not.toBe(
      formatDateTimeLabel(value),
    );
    expect(formatDestinationDateLabel('not-a-date', 'en')).toBe('No data');
    expect(formatDestinationDateLabel('not-a-date', 'es')).toBe('Sin datos');
  });
});

describe('destinations editorial data', () => {
  it('keeps the Spanish catalog untouched and covers every published destination in English', () => {
    const spanish = listDestinations();
    expect(spanish.map((destination) => destination.slug)).toEqual(
      DESTINATIONS.filter((destination) => destination.published).map(
        (destination) => destination.slug,
      ),
    );
    for (const destination of spanish) {
      expect(localizeDestination(destination, 'es')).toBe(destination);
      const english = localizeDestination(destination, 'en');
      expect(english.slug).toBe(destination.slug);
      expect(english.lat).toBe(destination.lat);
      expect(english.lon).toBe(destination.lon);
      expect(english.searchRadius).toBe(destination.searchRadius);
      expect(english.districtSlug).toBe(destination.districtSlug);
      expect(english.name).toBe(DESTINATION_ENGLISH_EDITORIAL[destination.slug]!.name);
      expect(english.categoryLabel).not.toBe(destination.categoryLabel);
      expect(english.description).not.toBe(destination.description);
      expect(english.sourceNote).not.toBe(destination.sourceNote);
      expect(english.aliases.length).toBeGreaterThanOrEqual(destination.aliases.length);
      expect(english.aliases).toContain(DESTINATION_ENGLISH_EDITORIAL[destination.slug]!.aliases[0]);
      expect(hasSufficientDestinationEditorialContent(english), destination.slug).toBe(
        true,
      );
    }
  });

  it('localizes the index list and falls back to Spanish for unknown slugs', () => {
    expect(listLocalizedDestinations('en').map((destination) => destination.name)).toContain(
      'Zaragoza-Delicias Station',
    );
    expect(listLocalizedDestinations('es').map((destination) => destination.name)).toContain(
      'Estación Zaragoza-Delicias',
    );
    const custom: Destination = {
      ...findDestinationBySlug('plaza-del-pilar')!,
      slug: 'destino-nuevo',
    };
    expect(localizeDestination(custom, 'en')).toBe(custom);
    expect(localizeDestinations([custom], 'en')).toEqual([custom]);
  });
});

describe('destination FAQ i18n', () => {
  const pilar = findDestinationBySlug('plaza-del-pilar')!;

  it('keeps the Spanish FAQ answers intact', () => {
    const faq = faqFor(pilar, 'es');

    expect(faq.map((item) => item.question)).toEqual([
      '¿Qué estaciones de Bizi hay cerca de Plaza del Pilar?',
      '¿Hay bicis y huecos libres cerca de Plaza del Pilar?',
      '¿Cuándo es mejor ir en Bizi a Plaza del Pilar?',
      '¿Qué alternativa hay si la estación más cercana a Plaza del Pilar está vacía o llena?',
    ]);
    expect(faq[0]!.answer).toContain(
      'Hay 1 estación de Bizi dentro de 550 m. La más cercana es Plaza Cercana, a 25 m (distancia geográfica aproximada en línea recta).',
    );
    expect(faq[1]!.answer).toContain(
      'Según el último dato disponible en las estaciones cercanas, hay 10 bicis y 13 huecos libres en total.',
    );
    expect(faq[2]!.answer).toContain('Todavía no hay suficientes perfiles horarios');
  });

  it('builds the full English FAQ with live data', () => {
    const faq = faqFor(pilar, 'en');

    expect(faq.map((item) => item.question)).toEqual([
      'What Bizi stations are near Plaza del Pilar?',
      'Are there bikes and free docks near Plaza del Pilar?',
      'When is the best time to ride Bizi to Plaza del Pilar?',
      'What alternative is there if the station nearest Plaza del Pilar is empty or full?',
    ]);
    expect(faq[0]!.answer).toContain(
      'There is 1 Bizi station within 550 m. The nearest is Plaza Cercana, 25 m away',
    );
    expect(faq[1]!.answer).toContain('there are 10 bikes and 13 free docks in total');
    expect(faq[2]!.answer).toContain(
      'There are not yet enough aggregated hourly profiles for the stations near Plaza del Pilar.',
    );
    for (const item of faq) {
      expect(item.question).not.toMatch(/¿|Qué|Cuándo/);
      expect(item.answer).not.toMatch(/No hay datos|estaciones cercanas a Plaza|Todavía/);
    }
  });

  it('translates unavailable, stale and alternative answers without inventing figures', () => {
    const unavailable = faqFor(pilar, 'en', {
      stationDataAvailable: false,
      nearbyStations: [],
    });
    expect(unavailable[0]!.answer).toContain('There is no station network data available');
    expect(unavailable[1]!.answer).toContain('There is no availability data available');
    expect(unavailable[3]!.answer).toContain('There is not enough data right now');

    const stale = faqFor(pilar, 'en', {
      recordedAt: '2026-12-30T09:00:00.000Z',
      dataState: 'stale',
      nearbyStations: [nearbyStation({ id: 'a', name: 'Alfa' }), nearbyStation({ id: 'b', name: 'Beta' })],
    });
    expect(stale[0]!.answer).toContain(
      'Station data is not up to date (last data:',
    );
    expect(stale[0]!.answer).not.toContain('There are 2');
    expect(stale[1]!.answer).toContain('is out of date');
    expect(stale[1]!.answer).not.toContain('10 bikes');
    expect(stale[3]!.answer).toContain('we cannot suggest reliable alternatives');

    const withAlternatives = faqFor(pilar, 'en', {
      nearbyStations: [nearbyStation({ id: 'a', name: 'Alfa' }), nearbyStation({ id: 'b', name: 'Beta', distanceMeters: 120 })],
    });
    expect(withAlternatives[3]!.answer).toContain('Beta (120 m away)');
    expect(withAlternatives[3]!.answer).toContain('Distances are approximate straight-line distances.');
  });
});

describe('destinations metadata i18n', () => {
  it('keeps the Spanish index and detail heads unchanged by default', () => {
    const pilar = findDestinationBySlug('plaza-del-pilar')!;

    const indexHead = headOf(DestinationsIndexRoute)({
      loaderData: { items: [{ destination: pilar }] },
    });
    expect(indexHead.meta).toContainEqual({
      title: 'Destinos de bici pública en Zaragoza: estaciones cercanas por zona | BiciDashboard',
    });
    expect(indexHead.meta).toContainEqual({
      name: 'description',
      content:
        'Explora destinos de Zaragoza con estaciones de bici pública cerca: disponibilidad de bicis y huecos, alternativas, mejores horarios y acceso al mapa.',
    });
    expect(indexHead.meta).toContainEqual({ property: 'og:locale', content: 'es_ES' });

    const detailHead = headOf(DestinationDetailRoute)({
      params: { slug: pilar.slug },
      loaderData: { destination: pilar, dataState: 'ok' },
    });
    expect(detailHead.meta).toContainEqual({
      title: 'Plaza del Pilar: estaciones Bizi cercanas y disponibilidad | BiciDashboard',
    });
    expect(detailHead.meta).toContainEqual({
      name: 'description',
      content:
        'Plaza central del Casco Histórico junto a la Basílica de Nuestra Señora del Pilar. Uno de los puntos más visitados de Zaragoza y una referencia para recorrer el centro en bici. Consulta estaciones de bici pública cercanas, bicis y huecos disponibles y mejores horarios.',
    });
    expect(detailHead.meta).toContainEqual({ property: 'og:locale', content: 'es_ES' });
  });

  it('serves English index metadata when the route context is English', () => {
    const pilar = findDestinationBySlug('plaza-del-pilar')!;
    const head = headOf(DestinationsIndexRoute)({
      loaderData: { items: [{ destination: pilar }] },
      match: { context: { locale: 'en' } },
    });

    expect(head.meta).toContainEqual({
      title: 'Destinations for bici pública in Zaragoza: nearby stations by area | BiciDashboard',
    });
    expect(head.meta).toContainEqual({
      name: 'description',
      content:
        'Explore destinations in Zaragoza with nearby bici pública stations: bike and free dock availability, alternatives, best times and map access.',
    });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });
  });

  it('serves English detail metadata, including the not-found head', () => {
    const pilar = findDestinationBySlug('plaza-del-pilar')!;
    const head = headOf(DestinationDetailRoute)({
      params: { slug: pilar.slug },
      loaderData: { destination: pilar, dataState: 'ok' },
      match: { context: { locale: 'en' } },
    });

    expect(head.meta).toContainEqual({
      title: 'Plaza del Pilar: nearby Bizi stations and availability | BiciDashboard',
    });
    expect(head.meta).toContainEqual({
      name: 'description',
      content:
        'Central square of the Casco Histórico next to the Basílica de Nuestra Señora del Pilar. One of the most visited spots in Zaragoza and a landmark for exploring the city centre by bike. Check nearby bici pública stations, available bikes and free docks and the best times.',
    });
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'en_US' });

    const missingHead = headOf(DestinationDetailRoute)({
      params: { slug: 'no-existe' },
      match: { context: { locale: 'en' } },
    });
    expect(missingHead.meta).toContainEqual({
      title: 'Destination not found: no existe | BiciDashboard',
    });
    expect(missingHead.meta).toContainEqual({
      name: 'description',
      content:
        'We could not find the destination no existe in Zaragoza. Check the other published destinations.',
    });
    expect(missingHead.meta).toContainEqual({
      name: 'robots',
      content: 'noindex, follow',
    });
  });
});
