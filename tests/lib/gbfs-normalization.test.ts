import { describe, expect, it } from 'vitest';
import {
  extractFeedUrl,
  extractPreferredFeedUrl,
  getAvailableFeedNames,
  normalizeGbfsTimestamp,
  normalizeLocalizedText,
  normalizeStationStatusResponse,
  validateDiscovery,
  validateStationInformation,
} from '@/schemas/gbfs';

describe('GBFS 2.x and 3.0 normalization', () => {
  it('parses GBFS 3.0 discovery with data.feeds', () => {
    const discovery = validateDiscovery({
      last_updated: '2026-12-17T16:28:29Z',
      version: '3.0',
      data: {
        feeds: [
          { name: 'station_information', url: 'https://feeds.example.com/v3/station_information' },
          { name: 'station_status', url: 'https://feeds.example.com/v3/station_status' },
        ],
      },
    });

    expect(extractPreferredFeedUrl(discovery, 'station_status')).toBe(
      'https://feeds.example.com/v3/station_status'
    );
    expect(getAvailableFeedNames(discovery)).toEqual(['station_information', 'station_status']);
  });

  it('parses GBFS 2.x localized discovery and prefers es, then en', () => {
    const discovery = validateDiscovery({
      last_updated: 1234567890,
      ttl: 0,
      version: '2.3',
      data: {
        eu: { feeds: [{ name: 'station_status', url: 'https://feeds.example.com/eu/status' }] },
        en: { feeds: [{ name: 'station_status', url: 'https://feeds.example.com/en/status' }] },
        es: { feeds: [{ name: 'station_status', url: 'https://feeds.example.com/es/status' }] },
      },
    });

    expect(extractPreferredFeedUrl(discovery, 'station_status')).toBe(
      'https://feeds.example.com/es/status'
    );
    expect(extractFeedUrl(discovery, 'station_information')).toBeNull();
  });

  it('rejects discovery payloads without valid feeds', () => {
    expect(() => validateDiscovery({ data: {} })).toThrow(/GBFS discovery/);
    expect(() => validateDiscovery({ data: { feeds: [{ name: 'x', url: 'not-a-url' }] } })).toThrow();
  });

  it('normalizes GBFS 3.0 status fields and ISO timestamps', () => {
    const response = normalizeStationStatusResponse({
      last_updated: '2026-12-17T16:28:29Z',
      ttl: 5,
      version: '3.0',
      data: {
        stations: [
          {
            station_id: 2,
            num_vehicles_available: 3,
            num_docks_available: 17,
            last_reported: '2026-12-17T16:27:48.098Z',
          },
        ],
      },
    });

    expect(response.last_updated).toBe(Date.parse('2026-12-17T16:28:29Z') / 1000);
    expect(response.data.stations[0]).toMatchObject({
      station_id: '2',
      num_bikes_available: 3,
      num_docks_available: 17,
      last_reported: Math.floor(Date.parse('2026-12-17T16:27:48.098Z') / 1000),
    });
  });

  it('normalizes citybik.es-style status without num_docks_available', () => {
    const response = normalizeStationStatusResponse({
      last_updated: 1786521032,
      ttl: 0,
      version: '2.3',
      data: {
        stations: [
          {
            station_id: '0040538ab5927c1baca18b9420c3c078',
            num_bikes_available: 0,
            is_installed: true,
            is_renting: true,
            is_returning: true,
            last_reported: 1786521031,
          },
        ],
      },
    });

    expect(response.data.stations[0].num_docks_available).toBe(0);
    expect(response.data.stations[0]).not.toHaveProperty('__missingDocks');
    expect(response.missingDocksStationIds).toEqual(['0040538ab5927c1baca18b9420c3c078']);
  });

  it('normalizes localized station information names and addresses', () => {
    const stations = validateStationInformation({
      last_updated: '2026-12-17T16:28:29Z',
      data: {
        stations: [
          {
            station_id: '1',
            name: [
              { text: 'Station One', language: 'en' },
              { text: 'Estación Uno', language: 'es' },
            ],
            address: [{ text: 'Calle Uno', language: 'es' }],
            lat: 41.65,
            lon: -0.88,
          },
          {
            station_id: '2',
            name: 'Plain Name',
            lat: 41.66,
            lon: -0.89,
            capacity: 20,
          },
        ],
      },
    });

    expect(stations[0]).toMatchObject({
      station_id: '1',
      name: 'Estación Uno',
      address: 'Calle Uno',
    });
    expect(stations[1]).toMatchObject({
      station_id: '2',
      name: 'Plain Name',
      capacity: 20,
    });
  });

  it('normalizes timestamps from epoch seconds, milliseconds and ISO strings', () => {
    expect(normalizeGbfsTimestamp(1786521031)).toBe(1786521031);
    expect(normalizeGbfsTimestamp(1786521031000)).toBe(1786521031);
    expect(normalizeGbfsTimestamp('2026-12-17T16:28:29Z')).toBe(Date.parse('2026-12-17T16:28:29Z') / 1000);
    expect(normalizeGbfsTimestamp('invalid')).toBeUndefined();
    expect(normalizeLocalizedText({ text: 'Object name' })).toBe('Object name');
    expect(normalizeLocalizedText(['First'])).toBe('First');
  });

  it('rejects malformed station status payloads', () => {
    expect(() =>
      normalizeStationStatusResponse({
        last_updated: 'not-a-date',
        data: { stations: [] },
      })
    ).toThrow(/last_updated/);
    expect(() =>
      normalizeStationStatusResponse({
        last_updated: 123,
        data: { stations: [{ station_id: '1', num_bikes_available: -1 }] },
      })
    ).toThrow(/GBFS validation/);
  });
});
