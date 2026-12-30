import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  CITY_EVENT_CALENDAR,
  CITY_EVENT_YEARS,
  getCityEventBySlug,
  getCityEventPath,
  getCityEventStatus,
  getCityEventYearPath,
  isCityEventIndexable,
  matchCityEventForPeriod,
} from '@/lib/city-events';
import { appRoutes } from '@/lib/routes';

describe('city events integration', () => {
  it('exposes stable app routes matching the event helpers', () => {
    expect(appRoutes.events()).toBe('/eventos');
    expect(appRoutes.eventYear(2026)).toBe('/eventos/2026');
    expect(appRoutes.event(2026, 'cincomarzada')).toBe('/eventos/2026/cincomarzada');
    expect(getCityEventYearPath(2026)).toBe('/eventos/2026');
    expect(getCityEventPath(2026, 'cincomarzada')).toBe('/eventos/2026/cincomarzada');
  });

  it('ships calendars for 2026 and 2027 without duplicate slugs per year', () => {
    expect(CITY_EVENT_YEARS).toEqual([2026, 2027]);
    for (const year of CITY_EVENT_YEARS) {
      const slugs = CITY_EVENT_CALENDAR.filter((event) => event.year === year).map(
        (event) => event.slug,
      );
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('marks a past verified event as indexable and a future one as not indexable', () => {
    const cincomarzada = getCityEventBySlug(2026, 'cincomarzada', '2026-12-30T12:00:00Z');
    expect(cincomarzada).not.toBeNull();
    expect(cincomarzada?.status).toBe('completed');
    expect(isCityEventIndexable(cincomarzada)).toBe(true);

    const future = getCityEventBySlug(2027, 'ano-nuevo', '2026-12-30T12:00:00Z');
    if (future) {
      expect(future.status).toBe('scheduled');
      expect(isCityEventIndexable(future)).toBe(false);
    }
    expect(
      isCityEventIndexable({
        status: getCityEventStatus({ from: '2026-12-31', to: '2026-12-31' }, '2026-12-30'),
        verification: 'verified',
      }),
    ).toBe(false);
  });

  it('matches monthly report periods to city event sheets', () => {
    const pilar = CITY_EVENT_CALENDAR.find((event) => event.slug === 'fiestas-del-pilar');
    expect(pilar).toBeDefined();
    if (pilar) {
      expect(
        matchCityEventForPeriod({ from: pilar.from, to: pilar.to, label: 'Fiestas del Pilar' }),
      ).toEqual(expect.objectContaining({ slug: 'fiestas-del-pilar' }));
      // El archivo municipal abrevia el nombre a «Pilar»; la clave de archivo lo identifica.
      expect(
        matchCityEventForPeriod({ from: pilar.from, to: pilar.to, label: 'Pilar' }),
      ).toEqual(expect.objectContaining({ slug: 'fiestas-del-pilar' }));
      // La URL de fuente también identifica la edición si las fechas coinciden.
      expect(
        matchCityEventForPeriod({
          from: pilar.from,
          to: pilar.to,
          label: 'Nombre editorial distinto',
          url: pilar.source.url,
        }),
      ).toEqual(expect.objectContaining({ slug: 'fiestas-del-pilar' }));
    }
    expect(
      matchCityEventForPeriod({ from: '2026-01-02', to: '2026-01-02', label: 'Evento inexistente' }),
    ).toBeNull();
  });

  it('rechaza enlaces falsos cuando cambia el nombre o la fecha', () => {
    // Mismas fechas que el Pilar, pero identidad distinta.
    expect(
      matchCityEventForPeriod({
        from: '2026-10-10',
        to: '2026-10-18',
        label: 'Programa del Pilar · Antonio Orozco',
      }),
    ).toBeNull();
    // Mismo nombre, fechas desplazadas.
    expect(
      matchCityEventForPeriod({
        from: '2026-10-11',
        to: '2026-10-19',
        label: 'Fiestas del Pilar',
      }),
    ).toBeNull();
    // Identidad parecida pero de otro acontecimiento que se solapa en fechas.
    expect(
      matchCityEventForPeriod({
        from: '2026-03-29',
        to: '2026-04-05',
        label: 'Semana Santa',
      }),
    ).toBeNull();
    // Un periodo de un solo día no se enlaza con un evento de varios días.
    expect(
      matchCityEventForPeriod({ from: '2026-10-12', to: '2026-10-12', label: 'Fiestas del Pilar' }),
    ).toBeNull();
  });

  it('rechaza coincidencias ambiguas aunque la identidad y la fecha coincidan', () => {
    const pilar = CITY_EVENT_CALENDAR.find((event) => event.slug === 'fiestas-del-pilar');
    expect(pilar).toBeDefined();
    if (!pilar) return;
    const duplicate = { ...pilar, id: '2026-fiestas-del-pilar-duplicado' };
    expect(
      matchCityEventForPeriod(
        { from: pilar.from, to: pilar.to, label: 'Fiestas del Pilar' },
        [pilar, duplicate],
      ),
    ).toBeNull();

    // Una URL compartida por dos fichas del mismo día también es ambigua.
    const sameDay = CITY_EVENT_CALENDAR.find((event) => event.from === '2026-10-12');
    expect(sameDay).toBeDefined();
    if (sameDay) {
      const twin = {
        ...sameDay,
        id: '2026-fiesta-nacional-duplicada',
        slug: 'fiesta-nacional-duplicada',
      };
      expect(
        matchCityEventForPeriod(
          { from: sameDay.from, to: sameDay.to, label: sameDay.title, url: sameDay.source.url },
          [sameDay, twin],
        ),
      ).toBeNull();
    }
  });

  it('mantiene la fecha y la identidad del resto de eventos del calendario', () => {
    expect(
      matchCityEventForPeriod({
        from: '2026-10-12',
        to: '2026-10-12',
        label: 'Fiesta Nacional',
      }),
    ).toEqual(
      expect.objectContaining({ slug: 'fiesta-nacional-y-ofrenda-de-flores', from: '2026-10-12' }),
    );
    expect(
      matchCityEventForPeriod({ from: '2026-12-25', to: '2026-12-25', label: 'Navidad' }),
    ).toEqual(expect.objectContaining({ slug: 'navidad', year: 2026 }));
  });

  it('mantiene las consultas de eventos acotadas, sin filas vacías y con caché versionada', () => {
    const source = readFileSync('src/server-functions/events.ts', 'utf8');
    expect(source).toContain("CITY_EVENT_AGGREGATE_CACHE_VERSION = 'v4'");
    expect(source).not.toContain('city-events:v2');
    // Un solo escaneo acotado de HourlyStationStat para diario, horario y estaciones.
    expect(source.match(/FROM "HourlyStationStat"/g)?.length ?? 0).toBe(1);
    expect(source.match(/"sampleCount" > 0/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(source).toContain('minHourCoveredStations');
    expect(source.match(/"bucketStart" >=/g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(source.match(/"bucketStart" </g)?.length ?? 0).toBeGreaterThanOrEqual(1);
    expect(source).toContain('buildStationDistrictMap');
    expect(source).toContain('districtName');
  });
});
