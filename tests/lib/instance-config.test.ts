import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  getInstanceConfig,
  getInstanceTimezone,
  getGbfsDiscoveryUrl,
  getPublicInstanceConfig,
  parseInstanceConfig,
  resetInstanceConfig,
} from '@/lib/instance-config';

describe('instance configuration', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetInstanceConfig();
  });

  it('uses neutral brand defaults and catalog data for known cities', () => {
    const config = parseInstanceConfig({ CITY: 'valencia' });
    expect(config.id).toBe('valencia');
    expect(config.cityName).toBe('Valencia');
    expect(config.brandName).toBe('BiciDashboard');
    expect(config.systemName).toBe('bici pública');
    expect(config.timezone).toBe('Europe/Madrid');
    expect(config.gbfsDiscoveryUrl).toContain('cyclocity.fr/contracts/valence');
    expect(config.map.center.latitude).toBe(39.4717);
    expect(config.districts).toBeNull();
    expect(config.features).toEqual({
      biciradarPromo: false,
      wrapped: false,
      mcp: false,
      feedback: false,
      social: false,
    });
    expect(config.links.ownerName).toBeNull();
    expect(config.links.feedbackUrl).toBeNull();
  });

  it('uses the catalog timezone for the Canary Islands', () => {
    expect(parseInstanceConfig({ CITY: 'las_palmas' }).timezone).toBe('Atlantic/Canary');
  });

  it('keeps the bundled Zaragoza districts only as the Zaragoza default', () => {
    expect(parseInstanceConfig({}).districts).toEqual({
      geojsonUrl: '/data/distritos-zaragoza.geojson',
      nameProperty: 'distrito',
    });
    expect(parseInstanceConfig({ DISTRICTS_GEOJSON_URL: '' }).districts).toBeNull();
  });

  it('applies explicit overrides for identity, map, calendar, flags and links', () => {
    const config = parseInstanceConfig({
      CITY: 'my_city',
      CITY_NAME: 'My City',
      SYSTEM_NAME: 'My Bikes',
      BRAND_NAME: 'My Observatory',
      TIMEZONE: 'America/New_York',
      GBFS_URL: 'https://feeds.example.com/gbfs.json',
      MAP_CENTER_LAT: '40.5',
      MAP_CENTER_LNG: '-3.7',
      MAP_ZOOM: '11',
      MAP_STYLE_URL_DARK: 'https://styles.example.com/dark',
      MAP_TILE_URLS_LIGHT: 'https://tiles.example.com/{z}/{x}/{y}.png',
      MAP_GLYPHS_URL: 'https://glyphs.example.com/{fontstack}/{range}.pbf',
      DISTRICTS_GEOJSON_URL: '/data/custom.geojson',
      DISTRICTS_NAME_PROPERTY: 'barrio',
      SERVICE_CALENDAR_JSON: JSON.stringify({
        holidays: [{ month: 7, day: 4, label: 'Independence Day' }],
        events: [{ from: '2026-05-01', to: '2026-05-02', kind: 'strike', label: 'Strike' }],
      }),
      FEATURE_BICIRADAR_PROMO: 'true',
      FEATURE_WRAPPED: 'yes',
      FEATURE_MCP: '1',
      FEATURE_FEEDBACK: 'true',
      FEATURE_SOCIAL: 'on',
      INSTANCE_OWNER_NAME: 'Local Team',
      INSTANCE_OWNER_URL: 'https://owner.example.com',
      CONTACT_URL: 'https://contact.example.com',
      REPOSITORY_URL: 'https://git.example.com/repo',
      INSTAGRAM_URL: 'https://instagram.example.com/site',
      FEEDBACK_URL: 'https://forms.example.com/form',
      MCP_SERVER_URL: 'https://mcp.example.com/mcp',
      OG_IMAGE_PATH: '/custom-og.png',
    });

    expect(config).toMatchObject({
      id: 'my_city',
      cityName: 'My City',
      systemName: 'My Bikes',
      brandName: 'My Observatory',
      timezone: 'America/New_York',
      gbfsDiscoveryUrl: 'https://feeds.example.com/gbfs.json',
      map: {
        center: { latitude: 40.5, longitude: -3.7 },
        zoom: 11,
        style: {
          styleUrlDark: 'https://styles.example.com/dark',
          tileUrlsLight: 'https://tiles.example.com/{z}/{x}/{y}.png',
          glyphsUrl: 'https://glyphs.example.com/{fontstack}/{range}.pbf',
        },
      },
      districts: { geojsonUrl: '/data/custom.geojson', nameProperty: 'barrio' },
      serviceCalendar: {
        holidays: [{ month: 7, day: 4, label: 'Independence Day' }],
        events: [{ from: '2026-05-01', to: '2026-05-02', kind: 'strike', label: 'Strike' }],
      },
      features: {
        biciradarPromo: true,
        wrapped: true,
        mcp: true,
        feedback: true,
        social: true,
      },
      links: {
        ownerName: 'Local Team',
        ownerUrl: 'https://owner.example.com',
        contactUrl: 'https://contact.example.com',
        repositoryUrl: 'https://git.example.com/repo',
        instagramUrl: 'https://instagram.example.com/site',
        feedbackUrl: 'https://forms.example.com/form',
        mcpServerUrl: 'https://mcp.example.com/mcp',
      },
      ogImagePath: '/custom-og.png',
    });
  });

  it('requires a GBFS URL for cities not present in the catalog', () => {
    expect(() => parseInstanceConfig({ CITY: 'unknown_city' })).toThrow(/GBFS_URL/);
  });

  it('rejects invalid timezone, map, boolean, calendar and district configuration', () => {
    expect(() => parseInstanceConfig({ TIMEZONE: 'Mars/Olympus' })).toThrow(/TIMEZONE/);
    expect(() => parseInstanceConfig({ MAP_CENTER_LAT: '95' })).toThrow(/MAP_CENTER_LAT/);
    expect(() => parseInstanceConfig({ MAP_CENTER_LNG: '181' })).toThrow(/MAP_CENTER_LNG/);
    expect(() => parseInstanceConfig({ MAP_ZOOM: '25' })).toThrow(/MAP_ZOOM/);
    expect(() => parseInstanceConfig({ FEATURE_WRAPPED: 'sometimes' })).toThrow(/FEATURE_WRAPPED/);
    expect(() => parseInstanceConfig({ SERVICE_CALENDAR_JSON: '{bad' })).toThrow(/SERVICE_CALENDAR_JSON/);
    expect(() => parseInstanceConfig({ DISTRICTS_GEOJSON_URL: 'https://external.example/geo.json' })).toThrow(/DISTRICTS_GEOJSON_URL/);
    expect(() => parseInstanceConfig({ DISTRICTS_GEOJSON_URL: '../geo.json' })).toThrow(/DISTRICTS_GEOJSON_URL/);
    expect(() => parseInstanceConfig({ DISTRICTS_NAME_PROPERTY: 'bad property' })).toThrow(/DISTRICTS_NAME_PROPERTY/);
    expect(() => parseInstanceConfig({ WRAPPED_YEAR: '2031.5' })).toThrow(/WRAPPED_YEAR/);
  });

  it('rejects protocol-relative and non-root-relative district URLs', () => {
    for (const badUrl of [
      '//evil.com/x.geojson',
      'http://evil.com/x.geojson',
      'https://evil.com/x.geojson',
      '../x.geojson',
      '/data/../x.geojson',
      'data/custom.geojson',
      '/\\\\evil.com/x.geojson',
    ]) {
      expect(
        () => parseInstanceConfig({ DISTRICTS_GEOJSON_URL: badUrl }),
        badUrl
      ).toThrow(/DISTRICTS_GEOJSON_URL/);
    }

    expect(parseInstanceConfig({}).districts).toEqual({
      geojsonUrl: '/data/distritos-zaragoza.geojson',
      nameProperty: 'distrito',
    });
    expect(parseInstanceConfig({ DISTRICTS_GEOJSON_URL: '/data/custom.geojson' }).districts).toEqual({
      geojsonUrl: '/data/custom.geojson',
      nameProperty: 'distrito',
    });
  });

  it('validates configured GBFS URLs', () => {
    const base = {
      CITY: 'mycity',
      CITY_NAME: 'My City',
      TIMEZONE: 'Europe/Madrid',
    };
    expect(() => parseInstanceConfig({ ...base, GBFS_URL: 'not-a-url' })).toThrow(/GBFS_URL/);
    expect(() => parseInstanceConfig({ ...base, GBFS_DISCOVERY_URL: 'ftp://feeds.example.com/gbfs.json' })).toThrow(
      /GBFS_DISCOVERY_URL/
    );
    expect(parseInstanceConfig({ ...base, GBFS_URL: 'https://feeds.example.com/gbfs.json' }).gbfsDiscoveryUrl).toBe(
      'https://feeds.example.com/gbfs.json'
    );
  });

  it('can configure the wrapped year', () => {
    expect(parseInstanceConfig({ WRAPPED_YEAR: '2031' }).wrappedYear).toBe(2031);
    expect(parseInstanceConfig({}).wrappedYear).toBe(new Date().getFullYear());
  });

  it('resolves feature defaults from optional links and aliases', () => {
    expect(parseInstanceConfig({ FEEDBACK_URL: 'https://forms.example.com/f' }).features.feedback).toBe(true);
    expect(
      parseInstanceConfig({
        FEEDBACK_URL: 'https://forms.example.com/f',
        FEATURE_FEEDBACK: 'false',
      }).features.feedback
    ).toBe(false);
    expect(parseInstanceConfig({ SOCIAL_ENABLED: 'true' }).features.social).toBe(true);
    expect(parseInstanceConfig({ FEATURE_SOCIAL: '', SOCIAL_ENABLED: 'true' }).features.social).toBe(true);
    expect(parseInstanceConfig({ FEATURE_SOCIAL: 'true', SOCIAL_ENABLED: 'false' }).features.social).toBe(true);
    expect(parseInstanceConfig({ FEATURE_SOCIAL: 'false', SOCIAL_ENABLED: 'true' }).features.social).toBe(false);
  });

  it('memoizes runtime config, supports reset, and never exposes secrets publicly', () => {
    vi.stubEnv('CITY', 'valencia');
    vi.stubEnv('BRAND_NAME', 'First Brand');
    vi.stubEnv('JWT_SECRET', 'super-secret-jwt');
    resetInstanceConfig();
    expect(getInstanceConfig().brandName).toBe('First Brand');
    vi.stubEnv('BRAND_NAME', 'Second Brand');
    expect(getInstanceConfig().brandName).toBe('First Brand');

    resetInstanceConfig();
    const second = getInstanceConfig();
    expect(second.brandName).toBe('Second Brand');
    expect(getInstanceTimezone()).toBe('Europe/Madrid');
    expect(getGbfsDiscoveryUrl()).toContain('valence');

    const publicConfig = getPublicInstanceConfig();
    expect(JSON.stringify(publicConfig)).not.toContain('super-secret-jwt');
    expect(Object.keys(publicConfig)).not.toContain('jwtSecret');
    expect(publicConfig).not.toHaveProperty('gbfsDiscoveryUrl');
    expect(publicConfig).not.toHaveProperty('serviceCalendar');
    expect(Object.keys(publicConfig).sort()).toEqual(
      [
        'brandName',
        'cityName',
        'districts',
        'features',
        'id',
        'links',
        'map',
        'ogImagePath',
        'siteUrl',
        'systemName',
        'timezone',
        'wrappedYear',
      ].sort()
    );
  });
});
