import { describe, expect, it } from 'vitest';
import {
  buildCtaClickEvent,
  buildPublicPageViewEvent,
  resolveRouteKeyFromPathname,
  sanitizeAnalyticsPayload,
} from '@/lib/analytics/events';

describe('growth analytics route keys', () => {
  it.each([
    ['/comparar/barrios/centro/universidad', 'district_comparison'],
    ['/en/eventos/2026/pilar?ref=example', 'event_detail'],
    ['/eventos/2026/', 'events_year'],
    ['/descubre?tipo=night_activity', 'insights'],
    ['/en/descubre/2026/03/ejemplo', 'insight_detail'],
    ['/destinos/#mapa', 'destinations'],
    ['/en/destinos/plaza-del-pilar', 'destination_detail'],
    ['/estadisticas/estaciones/101', 'station_detail'],
    ['/en/estadisticas/estaciones/101?tab=hoy#prediccion', 'station_detail'],
    ['/estadisticas/estaciones/', 'estadisticas_estaciones'],
    ['/estaciones/101', 'station_detail'],
    ['/estadisticas/barrios/la-almozara', 'district_detail'],
    ['/en/estadisticas/barrios/la-almozara?ref=example#resumen', 'district_detail'],
    ['/estadisticas/barrios/', 'estadisticas_barrios'],
    ['/barrios/la-almozara', 'district_detail'],
  ])('groups %s without sending the slug or filter', (href, key) => {
    expect(resolveRouteKeyFromPathname(href)).toBe(key);
  });

  it('does not leak station ids or district slugs into sanitized payloads', () => {
    const stationRouteKey = resolveRouteKeyFromPathname(
      '/en/estadisticas/estaciones/101?tab=hoy#prediccion',
    );
    const districtRouteKey = resolveRouteKeyFromPathname(
      '/estadisticas/barrios/la-almozara?ref=example',
    );
    const view = buildPublicPageViewEvent({
      routeKey: stationRouteKey,
      pageType: 'station_detail',
      template: 'station_detail',
    });
    const cta = buildCtaClickEvent({
      surface: 'public',
      routeKey: stationRouteKey,
      source: 'station_detail',
      ctaId: 'view_district',
      destination: districtRouteKey,
      sourceRole: 'hub',
      destinationRole: 'hub',
      transitionKind: 'within_public',
    });
    const sanitized = sanitizeAnalyticsPayload(
      {
        surface: 'public',
        route_key: stationRouteKey,
        source: 'station_detail',
        destination: districtRouteKey,
        station_id: '101',
        district_slug: 'la-almozara',
      },
      'cta_click',
    );

    expect(view.payload?.route_key).toBe('station_detail');
    expect(cta.payload).toMatchObject({
      route_key: 'station_detail',
      destination: 'district_detail',
    });
    expect(sanitized).toEqual({
      surface: 'public',
      route_key: 'station_detail',
      source: 'station_detail',
      destination: 'district_detail',
    });
    for (const payload of [view, cta]) {
      const serialized = JSON.stringify(payload);
      expect(serialized).not.toContain('101');
      expect(serialized).not.toContain('la-almozara');
    }
  });
});
