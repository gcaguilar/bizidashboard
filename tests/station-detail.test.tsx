import { readFileSync } from 'node:fs';
import path from 'node:path';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  locale: 'es' as 'es' | 'en',
}));

vi.mock('@/lib/i18n/use-locale', async () => {
  const { createTranslator } = await import('@/lib/i18n/messages');
  return {
    useLocale: () => mocks.locale,
    useT: () => ({ locale: mocks.locale, t: createTranslator(mocks.locale) }),
  };
});

vi.mock('@/lib/instance-context', () => ({
  useInstanceConfig: () => ({
    id: 'zaragoza',
    cityName: 'Zaragoza',
    systemName: 'bizi pública',
    brandName: 'BiciDashboard',
    siteUrl: 'http://localhost:3000',
    timezone: 'Europe/Madrid',
  }),
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
  }: {
    children: React.ReactNode;
    href?: string;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/app/_components/TrackedAnchor', () => ({
  TrackedAnchor: ({
    children,
    href,
    className,
  }: {
    children: React.ReactNode;
    href?: string;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/server-functions/seo-details', () => ({
  getPublicStationPageData: vi.fn(),
}));

import { StationCurrentStatus } from '@/app/estadisticas/estaciones/_components/StationCurrentStatus';
import { StationAlternatives } from '@/app/estadisticas/estaciones/_components/StationAlternatives';
import { StationReliabilityCard } from '@/app/estadisticas/estaciones/_components/StationReliabilityCard';
import {
  StationLocalMap,
  buildStationMapLayout,
} from '@/app/estadisticas/estaciones/_components/StationLocalMap';
import { StationPredictionCard } from '@/app/estadisticas/estaciones/_components/StationPredictionCard';
import { StationBestTime } from '@/app/estadisticas/estaciones/_components/StationBestTime';
import {
  formatStationDateTime,
  formatStationPeriod,
  getStationDirectionsUrl,
  getStationOpenStreetMapUrl,
  resolveStationPublicIdentity,
} from '@/lib/station-detail';
import { translate } from '@/lib/i18n/messages';
import type { StationPredictionsResponse } from '@/lib/predictions';
import type { NearbyStationSummary } from '@/lib/seo-stations';
import { Route as StationRoute } from '@/app/estadisticas/estaciones/$stationId';

afterEach(() => {
  mocks.locale = 'es';
});

const station = {
  id: '101',
  name: 'Plaza España',
  lat: 41.65,
  lon: -0.88,
  capacity: 20,
  bikesAvailable: 0,
  anchorsFree: 20,
  recordedAt: '2026-12-31T10:15:00.000Z',
};

const alternatives: NearbyStationSummary[] = [
  {
    station: {
      id: '202',
      name: 'Paraninfo',
      lat: 41.655,
      lon: -0.885,
      capacity: 16,
      bikesAvailable: 5,
      anchorsFree: 11,
    },
    distanceMeters: 1234,
  },
  {
    station: {
      id: '303',
      name: 'Plaza San Francisco',
      lat: 41.64,
      lon: -0.89,
      capacity: 12,
      bikesAvailable: 0,
      anchorsFree: 0,
    },
    distanceMeters: 890,
  },
];

const predictions: StationPredictionsResponse = {
  stationId: '101',
  generatedAt: '2026-12-31T10:15:00.000Z',
  modelVersion: 'historical-baseline-v1',
  predictions: [
    {
      horizonMinutes: 30,
      predictedBikesAvailable: 5,
      predictedAnchorsFree: 15,
      confidence: 0.8,
    },
    {
      horizonMinutes: 60,
      predictedBikesAvailable: 3,
      predictedAnchorsFree: 17,
      confidence: 0.6,
    },
  ],
};

describe('station detail helpers', () => {
  it('formats observation times and reliability periods per locale', () => {
    expect(formatStationDateTime('2026-12-31T10:15:00.000Z', 'es', 'Europe/Madrid')).toBe(
      '31/12/2026, 11:15',
    );
    expect(formatStationDateTime('2026-12-31T10:15:00.000Z', 'en', 'Europe/Madrid')).toBe(
      '12/31/2026, 11:15',
    );
    expect(formatStationPeriod('2026-12-17T00:00:00Z', '2026-12-31T00:00:00Z', 'es', 'Europe/Madrid')).toContain(
      '17',
    );
    expect(formatStationPeriod('invalid', '2026-12-31T00:00:00Z', 'es', 'Europe/Madrid')).toBeNull();
  });

  it('uses verified public number 22 for internal ID 270 and omits Nº without one', () => {
    const identity = resolveStationPublicIdentity({
      id: '270',
      name: '22- Delicias Llegadas',
    });
    expect(identity).toEqual({
      publicNumber: '22',
      displayName: 'Delicias Llegadas',
    });
    expect(translate('es', 'station.hero.stationNumber', { number: identity.publicNumber ?? '' })).toBe(
      'Nº 22',
    );
    expect(translate('en', 'station.hero.stationNumber', { number: identity.publicNumber ?? '' })).toBe(
      'No. 22',
    );

    expect(
      resolveStationPublicIdentity({ id: '270', name: 'Delicias Llegadas' }).publicNumber,
    ).toBeNull();
    expect(
      resolveStationPublicIdentity({ id: '270', name: 'Estación sin número' }).publicNumber,
    ).toBeNull();

    const source = readFileSync(
      path.join(process.cwd(), 'src/app/estadisticas/estaciones/$stationId.tsx'),
      'utf8',
    );
    expect(source).toContain('resolveStationPublicIdentity');
    expect(source).toContain('stationIdentity.publicNumber');
    expect(source).not.toContain("station.hero.stationNumber', { id: station.id }");
  });

  it('builds map links only with valid coordinates', () => {
    expect(getStationDirectionsUrl(41.65, -0.88)).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=41.65%2C-0.88',
    );
    expect(getStationOpenStreetMapUrl(41.65, -0.88)).toContain('mlat=41.65');
    expect(getStationDirectionsUrl(Number.NaN, -0.88)).toBeNull();
    expect(getStationOpenStreetMapUrl(120, -0.88)).toBeNull();
  });
});

describe('station detail components', () => {
  it('keeps the internal station ID in the URL and shows a visible station number', () => {
    const head = (StationRoute.options as unknown as {
      head: (ctx: unknown) => {
        meta: Array<Record<string, string>>;
        links: Array<{ rel: string; href: string }>;
      };
    }).head({
      params: { stationId: '101' },
      loaderData: {
        summary: { station: { name: 'Plaza España' }, indexability: { indexable: false } },
        indexable: false,
      },
      match: { context: { locale: 'es' } },
    });
    expect(head.links[0]).toMatchObject({ rel: 'canonical' });
    expect(head.links[0].href).toContain('/estadisticas/estaciones/101');
    expect(head.meta).toContainEqual({ name: 'robots', content: 'noindex, follow' });
    expect(head.links[0].href).not.toContain('Plaza');
  });

  it('renders current status with observation time, metrics and empty alert', () => {
    const html = renderToStaticMarkup(
      <StationCurrentStatus
        station={station}
        currentOccupancy={0}
        occupancyDeltaDescription="por debajo de la media de Zaragoza"
        actionableMessage="Plaza España está vacía ahora. No encontrarás bicis disponibles."
        summaryBody="Su ocupación actual está por debajo de la media."
      />,
    );
    expect(html).toContain('Estado actual');
    expect(html).toContain('Última observación: 31/12/2026, 11:15');
    expect(html).toContain('Bicis disponibles');
    expect(html).toContain('Huecos libres');
    expect(html).toContain('role="progressbar"');
    expect(html).toContain('Esta estación está vacía ahora');
  });

  it('renders alternatives with distance and zero availability, plus an empty state', () => {
    const html = renderToStaticMarkup(
      <StationAlternatives station={station} alternatives={alternatives} />,
    );
    expect(html).toContain('Paraninfo');
    expect(html).toContain('1234 m');
    expect(html).toContain('5 bicis · 11 huecos');
    expect(html).toContain('0 bicis · 0 huecos');
    expect(html).toContain('Esta estación está vacía ahora');

    const empty = renderToStaticMarkup(
      <StationAlternatives station={station} alternatives={[]} />,
    );
    expect(empty).toContain('Sin alternativas cercanas');
    expect(empty).toContain('No hay otras estaciones con coordenadas disponibles');
  });

  it('localizes alternative links in English', () => {
    mocks.locale = 'en';
    const html = renderToStaticMarkup(
      <StationAlternatives station={station} alternatives={alternatives} />,
    );
    expect(html).toContain('href="/en/estadisticas/estaciones/202"');
    expect(html).toContain('5 bikes · 11 docks');
    expect(html).toContain('about 1,234 m as the crow flies');
  });

  it('renders the local map with accessible SVG and degrades without coordinates', () => {
    const layout = buildStationMapLayout(station, alternatives);
    expect(layout?.points).toHaveLength(3);
    expect(layout?.points[0]).toMatchObject({ id: '101', kind: 'station' });
    expect(layout?.points[1]).toMatchObject({ id: '202', kind: 'alternative', index: 1 });
    expect(buildStationMapLayout({ ...station, lat: Number.NaN }, alternatives)).toBeNull();

    const html = renderToStaticMarkup(
      <StationLocalMap station={station} alternatives={alternatives} />,
    );
    expect(html).toContain('role="img"');
    expect(html).toContain('<title');
    expect(html).toContain('Mapa local');
    expect(html).toContain('Paraninfo');
    expect(html).toContain('1234 m');

    const noCoords = renderToStaticMarkup(
      <StationLocalMap station={{ ...station, lat: Number.NaN }} alternatives={alternatives} />,
    );
    expect(noCoords).toContain('No hay coordenadas disponibles');
  });

  it('renders reliability with period only when data exists', () => {
    const html = renderToStaticMarkup(
      <StationReliabilityCard
        reliability={{
          windowStart: '2026-12-17T00:00:00.000Z',
          windowEnd: '2026-12-31T00:00:00.000Z',
          totalHours: 336,
          emptyShare: 0.2,
          fullShare: 0.05,
        }}
      />,
    );
    expect(html).toContain('Fiabilidad');
    expect(html).toContain('Periodo:');
    expect(html).toContain('20%');
    expect(html).toContain('5%');
    expect(html).toContain('336 h observadas');
    expect(html).toContain('No es una predicción');

    const empty = renderToStaticMarkup(
      <StationReliabilityCard
        reliability={{
          windowStart: null,
          windowEnd: null,
          totalHours: null,
          emptyShare: null,
          fullShare: null,
        }}
      />,
    );
    expect(empty).toContain('Sin datos de fiabilidad');
    expect(empty).not.toContain('Periodo:');

    const partial = renderToStaticMarkup(
      <StationReliabilityCard
        reliability={{
          windowStart: '2026-12-17T00:00:00.000Z',
          windowEnd: '2026-12-31T00:00:00.000Z',
          totalHours: 100,
          emptyShare: 0.2,
          fullShare: null,
        }}
      />,
    );
    expect(partial).toContain('20%');
    expect(partial).toContain('Sin datos');
    expect(partial).toContain('data-state="partial"');
  });

  it('shows differentiated bike and dock forecasts for both horizons', () => {
    const html = renderToStaticMarkup(
      <StationPredictionCard predictions={predictions} capacity={20} />,
    );
    expect(html).toContain('30 min');
    expect(html).toContain('60 min');
    expect(html).toContain('Huecos libres previstos: 15');
    expect(html).toContain('Huecos libres previstos: 17');

    mocks.locale = 'en';
    const en = renderToStaticMarkup(
      <StationPredictionCard predictions={predictions} capacity={20} />,
    );
    expect(en).toContain('Predicted free docks: 15');
    expect(en).toContain('What could happen next');
  });

  it('shows weekday and weekend schedules even when one day type has no data', () => {
    const weekdayPatterns = Array.from({ length: 24 }, (_, hour) => ({
      stationId: '101',
      dayType: 'WEEKDAY',
      hour,
      bikesAvg: 5,
      anchorsAvg: 5,
      occupancyAvg: 0.5,
      sampleCount: 10,
    }));
    const html = renderToStaticMarkup(
      <StationBestTime patterns={weekdayPatterns} peakHours={[]} />,
    );
    expect(html).toContain('Entre semana');
    expect(html).toContain('Fin de semana');
    expect(html).toContain('Sin datos suficientes para este tipo de día.');
    expect(html).not.toContain('data-state="insufficient"');

    mocks.locale = 'en';
    const en = renderToStaticMarkup(
      <StationBestTime patterns={weekdayPatterns} peakHours={[]} />,
    );
    expect(en).toContain('Weekdays');
    expect(en).toContain('Weekends');
    expect(en).toContain('Not enough data for this type of day.');
  });
});
