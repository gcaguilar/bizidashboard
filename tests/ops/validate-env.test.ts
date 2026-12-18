import { describe, it, expect } from 'vitest';
import { validateProductionEnv } from '../../ops/validate-env.mjs';

const baseEnv = {
  NODE_ENV: 'production',
  JWT_SECRET: 'k9mQ2vX7pL4nR8tY1wU5iO3pA6sD0fG',
  SIGNATURE_SECRET: 'z8xQ1wE4rT7yU2iO5pA9sD3fG6hJ0kL',
  OPS_API_KEY: 'm4nB7vC2xZ9pL5qW8rT1yU6iO3pA0sD',
  REDIS_URL: 'redis://localhost:6379',
  APP_URL: 'https://bici.example.com',
};

describe('validateProductionEnv', () => {
  it('passes with strong secrets', () => {
    expect(() => validateProductionEnv({ ...baseEnv })).not.toThrow();
  });

  it('is a no-op outside production', () => {
    expect(() => validateProductionEnv({ NODE_ENV: 'development' })).not.toThrow();
  });

  it('throws on missing or placeholder secrets', () => {
    expect(() => validateProductionEnv({ ...baseEnv, JWT_SECRET: undefined })).toThrow(/JWT_SECRET/);
    expect(() => validateProductionEnv({ ...baseEnv, COLLECT_API_KEY: 'change-me', OPS_API_KEY: undefined })).toThrow(
      /OPS_API_KEY/
    );
    expect(() => validateProductionEnv({ ...baseEnv, REDIS_URL: '' })).toThrow(/REDIS_URL/);
  });

  it('requires a valid https APP_URL in production', () => {
    expect(() => validateProductionEnv({ ...baseEnv, APP_URL: undefined })).toThrow(/APP_URL is required/);
    expect(() => validateProductionEnv({ ...baseEnv, APP_URL: 'http://localhost:3000' })).toThrow(
      /APP_URL must use https/
    );
    expect(() => validateProductionEnv({ ...baseEnv, APP_URL: 'not-a-url' })).toThrow(
      /APP_URL must be a valid absolute URL/
    );
  });

  it('delegates instance validation to parseInstanceConfig', () => {
    expect(() => validateProductionEnv({ ...baseEnv, CITY: 'unknown_city' })).toThrow(/GBFS_URL/);
    expect(() =>
      validateProductionEnv({ ...baseEnv, CITY: 'unknown_city', GBFS_URL: 'not-a-url' })
    ).toThrow(/GBFS_URL/);
    expect(() =>
      validateProductionEnv({
        ...baseEnv,
        CITY: 'unknown_city',
        GBFS_URL: 'https://feeds.example.com/gbfs.json',
      })
    ).not.toThrow();
    expect(() => validateProductionEnv({ ...baseEnv, TIMEZONE: 'Mars/Olympus' })).toThrow(/TIMEZONE/);
    expect(() => validateProductionEnv({ ...baseEnv, FEATURE_WRAPPED: 'sometimes' })).toThrow(
      /FEATURE_WRAPPED/
    );
    expect(() => validateProductionEnv({ ...baseEnv, CITY: 'Not Valid' })).toThrow(/Invalid CITY/);
  });
});
