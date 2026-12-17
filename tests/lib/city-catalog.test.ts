import { describe, expect, it } from 'vitest';
import { CITY_CATALOG, getCityCatalogEntry } from '@/lib/city-catalog';

describe('BiciRadar city catalog', () => {
  it('contains all 51 BiciRadar cities with unique ids', () => {
    expect(CITY_CATALOG).toHaveLength(51);
    const ids = CITY_CATALOG.map((entry) => entry.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ['zaragoza', 'madrid', 'barcelona', 'valencia', 'murcia', 'bilbao', 'las_palmas', 'vitoria_gasteiz']) {
      expect(ids).toContain(id);
    }
  });

  it('provides valid GBFS URLs, coordinates and IANA timezones', () => {
    for (const entry of CITY_CATALOG) {
      expect(() => new URL(entry.gbfsDiscoveryUrl)).not.toThrow();
      expect(new URL(entry.gbfsDiscoveryUrl).protocol).toBe('https:');
      expect(Number.isFinite(entry.defaultLatitude)).toBe(true);
      expect(Number.isFinite(entry.defaultLongitude)).toBe(true);
      expect(entry.defaultLatitude).toBeGreaterThanOrEqual(-90);
      expect(entry.defaultLatitude).toBeLessThanOrEqual(90);
      expect(entry.defaultLongitude).toBeGreaterThanOrEqual(-180);
      expect(entry.defaultLongitude).toBeLessThanOrEqual(180);
      expect(() => new Intl.DateTimeFormat('en-GB', { timeZone: entry.timezone })).not.toThrow();
      expect(typeof entry.supportsEbikes).toBe('boolean');
    }
  });

  it('uses Atlantic/Canary for the Canary Islands cities', () => {
    for (const id of ['las_palmas', 'fuerteventura', 'gran_canaria', 'lanzarote']) {
      expect(getCityCatalogEntry(id)?.timezone).toBe('Atlantic/Canary');
    }
    expect(getCityCatalogEntry('madrid')?.timezone).toBe('Europe/Madrid');
  });

  it('looks up entries case-insensitively and returns null for unknown ids', () => {
    expect(getCityCatalogEntry('Valencia')?.displayName).toBe('Valencia');
    expect(getCityCatalogEntry('missing-city')).toBeNull();
  });
});
