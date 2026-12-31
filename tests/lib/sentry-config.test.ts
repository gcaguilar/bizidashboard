import { describe, expect, it } from 'vitest';
import {
  isLocalSentryEnvironment,
  isLoopbackHostname,
  parseOptionalBooleanEnv,
  shouldEnableSentryClient,
  shouldEnableSentryServer,
} from '@/lib/sentry-config';

const DSN = 'https://public@o1.ingest.sentry.io/1';

describe('parseOptionalBooleanEnv', () => {
  it('recognizes truthy and falsy values and ignores empty/unknown values', () => {
    for (const value of ['1', 'true', 'TRUE', ' yes ', 'on']) {
      expect(parseOptionalBooleanEnv(value)).toBe(true);
    }
    for (const value of ['0', 'false', 'FALSE', ' no ', 'off']) {
      expect(parseOptionalBooleanEnv(value)).toBe(false);
    }
    expect(parseOptionalBooleanEnv(undefined)).toBeUndefined();
    expect(parseOptionalBooleanEnv('')).toBeUndefined();
    expect(parseOptionalBooleanEnv('maybe')).toBeUndefined();
  });
});

describe('isLoopbackHostname', () => {
  it.each([
    'localhost',
    'LOCALHOST',
    'localhost.',
    'app.localhost',
    '127.0.0.1',
    '127.0.0.2',
    '::1',
    '[::1]',
    '0:0:0:0:0:0:0:1',
    '::ffff:127.0.0.1',
  ])('detects loopback host %s', (hostname) => {
    expect(isLoopbackHostname(hostname)).toBe(true);
  });

  it.each([
    undefined,
    null,
    '',
    'example.com',
    'localhost.example.com',
    '127.0.0.1.example.com',
    '10.0.0.1',
    '192.168.1.10',
    'not-a-host',
  ])('does not treat %s as loopback', (hostname) => {
    expect(isLoopbackHostname(hostname)).toBe(false);
  });
});

describe('isLocalSentryEnvironment', () => {
  it('recognizes explicit local environments', () => {
    expect(isLocalSentryEnvironment('local')).toBe(true);
    expect(isLocalSentryEnvironment(' Local ')).toBe(true);
    expect(isLocalSentryEnvironment('development')).toBe(true);
    expect(isLocalSentryEnvironment('localhost')).toBe(true);
  });

  it('does not classify production, staging or missing environments as local', () => {
    expect(isLocalSentryEnvironment(undefined)).toBe(false);
    expect(isLocalSentryEnvironment('')).toBe(false);
    expect(isLocalSentryEnvironment('production')).toBe(false);
    expect(isLocalSentryEnvironment('staging')).toBe(false);
  });
});

describe('shouldEnableSentryClient', () => {
  const production = {
    dsn: DSN,
    isDev: false,
    hostname: 'datosbizi.com',
    appEnv: 'production',
    enabledFlag: undefined,
  };

  it('requires a DSN', () => {
    expect(shouldEnableSentryClient({ ...production, dsn: '' })).toBe(false);
    expect(shouldEnableSentryClient({ ...production, dsn: '   ' })).toBe(false);
  });

  it('is disabled in development by default and allows explicit opt-in', () => {
    expect(shouldEnableSentryClient({ ...production, isDev: true, hostname: 'localhost', appEnv: 'development' })).toBe(false);
    expect(
      shouldEnableSentryClient({
        ...production,
        isDev: true,
        hostname: 'localhost',
        appEnv: 'development',
        enabledFlag: 'true',
      })
    ).toBe(true);
  });

  it('is enabled in a non-local production build', () => {
    expect(shouldEnableSentryClient(production)).toBe(true);
  });

  it.each(['localhost', '127.0.0.1', '::1', '[::1]'])(
    'excludes production builds served on loopback host %s unless explicitly enabled',
    (hostname) => {
      expect(shouldEnableSentryClient({ ...production, hostname })).toBe(false);
      expect(
        shouldEnableSentryClient({ ...production, hostname, enabledFlag: 'true' })
      ).toBe(true);
    }
  );

  it('honors explicit local app env and explicit opt-out', () => {
    expect(shouldEnableSentryClient({ ...production, hostname: 'local.test', appEnv: 'local' })).toBe(false);
    expect(shouldEnableSentryClient({ ...production, enabledFlag: 'false' })).toBe(false);
  });
});

describe('shouldEnableSentryServer', () => {
  const production = {
    dsn: DSN,
    nodeEnv: 'production',
    appEnv: 'production',
    enabledFlag: undefined,
  };

  it('requires a DSN', () => {
    expect(shouldEnableSentryServer({ ...production, dsn: undefined })).toBe(false);
    expect(shouldEnableSentryServer({ ...production, dsn: '  ' })).toBe(false);
  });

  it('is enabled by default in production, including jobs without APP_ENV', () => {
    expect(shouldEnableSentryServer(production)).toBe(true);
    expect(shouldEnableSentryServer({ ...production, appEnv: undefined })).toBe(true);
    expect(shouldEnableSentryServer({ ...production, appEnv: 'staging' })).toBe(true);
  });

  it('is disabled in development and test by default and allows explicit opt-in', () => {
    expect(shouldEnableSentryServer({ ...production, nodeEnv: 'development' })).toBe(false);
    expect(shouldEnableSentryServer({ ...production, nodeEnv: 'test' })).toBe(false);
    expect(shouldEnableSentryServer({ ...production, nodeEnv: 'development', enabledFlag: '1' })).toBe(true);
    expect(shouldEnableSentryServer({ ...production, nodeEnv: 'test', enabledFlag: 'true' })).toBe(true);
  });

  it('supports an explicit local environment even with NODE_ENV=production', () => {
    expect(shouldEnableSentryServer({ ...production, appEnv: 'local' })).toBe(false);
    expect(shouldEnableSentryServer({ ...production, appEnv: 'local', enabledFlag: 'true' })).toBe(true);
  });

  it('honors explicit opt-out in production', () => {
    expect(shouldEnableSentryServer({ ...production, enabledFlag: 'false' })).toBe(false);
  });
});
