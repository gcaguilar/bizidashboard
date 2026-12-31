import { afterEach, describe, expect, it } from 'vitest';

import {
  getSocialConfig,
  parseSocialConfig,
  resetSocialConfig,
  validateSocialRuntimeConfig,
} from '@/lib/social/config';

const originalCity = process.env.SOCIAL_CITY;

afterEach(() => {
  if (originalCity === undefined) {
    delete process.env.SOCIAL_CITY;
  } else {
    process.env.SOCIAL_CITY = originalCity;
  }
  resetSocialConfig();
});

describe('parseSocialConfig', () => {
  it('uses the spec defaults', () => {
    expect(parseSocialConfig({})).toMatchObject({
      enabled: false,
      city: 'zaragoza',
      cityName: 'Zaragoza',
      systemName: 'bici pública',
      brandName: 'BiciDashboard',
      timezone: 'Europe/Madrid',
      stateDbPath: '/app/data/social.sqlite',
      dryRun: false,
      imageHost: 'tmpfiles',
      bufferApiKey: null,
      bufferChannelId: null,
      bufferTimeoutMs: 60_000,
      tmpfilesExpireSeconds: 7200,
      catchupMinutes: 120,
      catchupSweepMinutes: 15,
    });
    expect(parseSocialConfig({}).hashtags).toHaveLength(5);
  });

  it('reads explicit overrides', () => {
    expect(
      parseSocialConfig({
        SOCIAL_ENABLED: '1',
        SOCIAL_CITY: 'zaragoza',
        SOCIAL_TIMEZONE: 'Europe/Madrid',
        SOCIAL_STATE_DB: '/tmp/social.sqlite',
        SOCIAL_DRY_RUN: 'true',
        SOCIAL_IMAGE_HOST: 'cloudinary',
        BUFFER_API_KEY: 'key',
        BUFFER_CHANNEL_ID: 'channel',
        BUFFER_TIMEOUT_MS: '120000',
        TMPFILES_EXPIRE_SECONDS: '900',
        SOCIAL_CATCHUP_MINUTES: '30',
        SOCIAL_CATCHUP_SWEEP_MINUTES: '5',
      })
    ).toMatchObject({
      enabled: true,
      city: 'zaragoza',
      cityName: 'Zaragoza',
      systemName: 'bici pública',
      brandName: 'BiciDashboard',
      timezone: 'Europe/Madrid',
      stateDbPath: '/tmp/social.sqlite',
      dryRun: true,
      imageHost: 'cloudinary',
      bufferApiKey: 'key',
      bufferChannelId: 'channel',
      bufferTimeoutMs: 120_000,
      tmpfilesExpireSeconds: 900,
      catchupMinutes: 30,
      catchupSweepMinutes: 5,
    });
  });

  it('validates the periodic catch-up sweep interval', () => {
    expect(parseSocialConfig({}).catchupSweepMinutes).toBe(15);
    expect(
      parseSocialConfig({ SOCIAL_CATCHUP_SWEEP_MINUTES: '1' }).catchupSweepMinutes
    ).toBe(1);
    expect(
      parseSocialConfig({ SOCIAL_CATCHUP_SWEEP_MINUTES: '1440' })
        .catchupSweepMinutes
    ).toBe(1440);

    for (const raw of ['0', '1441', '15.5', 'soon']) {
      expect(() =>
        parseSocialConfig({ SOCIAL_CATCHUP_SWEEP_MINUTES: raw })
      ).toThrow(/SOCIAL_CATCHUP_SWEEP_MINUTES/);
    }
  });

  it('ignores a blank FEATURE_SOCIAL alias so SOCIAL_ENABLED still applies', () => {
    expect(
      parseSocialConfig({ FEATURE_SOCIAL: '', SOCIAL_ENABLED: '1' }).enabled
    ).toBe(true);
    expect(
      parseSocialConfig({ FEATURE_SOCIAL: '   ', SOCIAL_ENABLED: '1' }).enabled
    ).toBe(true);
    expect(
      parseSocialConfig({ FEATURE_SOCIAL: 'false', SOCIAL_ENABLED: '1' }).enabled
    ).toBe(false);
  });

  it('accepts the usual false spellings and blanks as defaults', () => {
    const config = parseSocialConfig({
      SOCIAL_ENABLED: 'off',
      SOCIAL_DRY_RUN: '',
      SOCIAL_STATE_DB: '   ',
      BUFFER_API_KEY: '',
    });

    expect(config.enabled).toBe(false);
    expect(config.dryRun).toBe(false);
    expect(config.stateDbPath).toBe('/app/data/social.sqlite');
    expect(config.bufferApiKey).toBeNull();
  });

  it('rejects an invalid boolean', () => {
    expect(() => parseSocialConfig({ SOCIAL_ENABLED: 'maybe' })).toThrow(
      /SOCIAL_ENABLED/
    );
  });

  it('rejects invalid numbers instead of silently defaulting', () => {
    expect(() =>
      parseSocialConfig({ TMPFILES_EXPIRE_SECONDS: 'soon' })
    ).toThrow(/TMPFILES_EXPIRE_SECONDS/);
    expect(() =>
      parseSocialConfig({ TMPFILES_EXPIRE_SECONDS: '12.5' })
    ).toThrow(/TMPFILES_EXPIRE_SECONDS/);
    expect(() =>
      parseSocialConfig({ TMPFILES_EXPIRE_SECONDS: '0' })
    ).toThrow(/TMPFILES_EXPIRE_SECONDS/);
    expect(() =>
      parseSocialConfig({ SOCIAL_CATCHUP_MINUTES: '-1' })
    ).toThrow(/SOCIAL_CATCHUP_MINUTES/);
    for (const raw of ['0', '999', '600001', '15.5', 'soon']) {
      expect(() =>
        parseSocialConfig({ BUFFER_TIMEOUT_MS: raw })
      ).toThrow(/BUFFER_TIMEOUT_MS/);
    }
  });

  it('reads the Buffer timeout in milliseconds with a 60 second default', () => {
    expect(parseSocialConfig({}).bufferTimeoutMs).toBe(60_000);
    expect(
      parseSocialConfig({ BUFFER_TIMEOUT_MS: '1000' }).bufferTimeoutMs
    ).toBe(1_000);
    expect(
      parseSocialConfig({ BUFFER_TIMEOUT_MS: '600000' }).bufferTimeoutMs
    ).toBe(600_000);
  });

  it('rejects an invalid timezone', () => {
    expect(() =>
      parseSocialConfig({ SOCIAL_TIMEZONE: 'Mars/Olympus' })
    ).toThrow(/SOCIAL_TIMEZONE/);
  });

  it('does not throw at import time and validates on first getter use', () => {
    expect(getSocialConfig).toBeTypeOf('function');

    process.env.SOCIAL_CITY = 'madrid';
    resetSocialConfig();
    expect(getSocialConfig().city).toBe('madrid');

    process.env.SOCIAL_CITY = 'valencia';
    expect(getSocialConfig().city).toBe('madrid');

    resetSocialConfig();
    expect(getSocialConfig().city).toBe('valencia');
  });
});

describe('validateSocialRuntimeConfig', () => {
  it('accepts the zaragoza/Europe-Madrid runtime', () => {
    expect(() =>
      validateSocialRuntimeConfig(
        { city: 'zaragoza', timezone: 'Europe/Madrid' },
        { CITY: 'zaragoza' }
      )
    ).not.toThrow();

    expect(() =>
      validateSocialRuntimeConfig(
        { city: 'zaragoza', timezone: 'Europe/Madrid' },
        {}
      )
    ).not.toThrow();
  });

  it('rejects a city mismatch instead of posting the wrong schema', () => {
    expect(() =>
      validateSocialRuntimeConfig(
        { city: 'zaragoza', timezone: 'Europe/Madrid' },
        { CITY: 'madrid' }
      )
    ).toThrow(/does not match CITY/);
  });

  it('rejects a timezone different from the analytics timezone', () => {
    expect(() =>
      validateSocialRuntimeConfig(
        { city: 'zaragoza', timezone: 'UTC' },
        { CITY: 'zaragoza' }
      )
    ).toThrow(/SOCIAL_TIMEZONE/);
  });

  it('accepts a Canary Islands timezone when the instance uses it', () => {
    expect(() =>
      validateSocialRuntimeConfig(
        { city: 'las_palmas', timezone: 'Atlantic/Canary' },
        { CITY: 'las_palmas', TIMEZONE: 'Atlantic/Canary' }
      )
    ).not.toThrow();
  });
});
