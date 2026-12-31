import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const DSN = 'https://public@o1.ingest.sentry.io/1';

const originalEnv = { ...process.env };

function resetSentryEnv() {
  for (const key of [
    'SENTRY_DSN',
    'VITE_SENTRY_DSN',
    'NEXT_PUBLIC_SENTRY_DSN',
    'SENTRY_ENABLED',
    'APP_ENV',
    'NODE_ENV',
  ]) {
    delete process.env[key];
  }
}

describe('instrument.server', () => {
  beforeEach(() => {
    vi.resetModules();
    resetSentryEnv();
  });

  afterEach(() => {
    vi.doUnmock('@sentry/tanstackstart-react');
    process.env = { ...originalEnv };
  });

  async function loadInit(options: {
    nodeEnv?: string;
    appEnv?: string;
    enabled?: string;
    dsn?: string;
  }) {
    if (options.nodeEnv !== undefined) process.env.NODE_ENV = options.nodeEnv;
    if (options.appEnv !== undefined) process.env.APP_ENV = options.appEnv;
    if (options.enabled !== undefined) process.env.SENTRY_ENABLED = options.enabled;
    if (options.dsn !== undefined) process.env.SENTRY_DSN = options.dsn;

    const init = vi.fn();
    vi.doMock('@sentry/tanstackstart-react', () => ({ init }));
    await import('@/instrument.server');
    return init;
  }

  it('disables Sentry in development by default with a DSN', async () => {
    const init = await loadInit({ nodeEnv: 'development', appEnv: 'development', dsn: DSN });
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
  });

  it('allows explicit opt-in in development', async () => {
    const init = await loadInit({ nodeEnv: 'development', dsn: DSN, enabled: 'true' });
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
  });

  it('disables an explicit local environment in a production build', async () => {
    const init = await loadInit({ nodeEnv: 'production', appEnv: 'local', dsn: DSN });
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
  });

  it('keeps production and jobs without APP_ENV enabled, regardless of internal request URLs', async () => {
    process.env.REPORT_PDF_BASE_URL = 'http://127.0.0.1:3000';
    const init = await loadInit({ nodeEnv: 'production', dsn: DSN });
    expect(init).toHaveBeenCalledWith(expect.objectContaining({
      enabled: true,
      environment: 'production',
    }));
    delete process.env.REPORT_PDF_BASE_URL;
  });

  it('allows explicit opt-in for a local production build', async () => {
    const init = await loadInit({
      nodeEnv: 'production',
      appEnv: 'local',
      dsn: DSN,
      enabled: 'true',
    });
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
  });
});

describe('instrument.client', () => {
  const hadWindow = 'window' in globalThis;
  const originalWindow = (globalThis as { window?: Window }).window;

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubEnv('VITE_SENTRY_DSN', DSN);
    vi.stubEnv('VITE_SENTRY_ENABLED', '');
    vi.stubEnv('VITE_APP_ENV', 'production');
    vi.stubEnv('DEV', false);
    vi.stubEnv('MODE', 'production');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.doUnmock('@sentry/tanstackstart-react');
    vi.doUnmock('@sentry/replay');
    if (hadWindow) {
      (globalThis as { window?: Window }).window = originalWindow;
    } else {
      delete (globalThis as { window?: Window }).window;
    }
  });

  async function loadClient(hostname: string | undefined) {
    if (hostname === undefined) {
      delete (globalThis as { window?: Window }).window;
    } else {
      (globalThis as { window?: Window }).window = { location: { hostname } } as unknown as Window;
    }

    const init = vi.fn();
    vi.doMock('@sentry/tanstackstart-react', () => ({ init, addIntegration: vi.fn() }));
    vi.doMock('@sentry/replay', () => ({ replayIntegration: vi.fn() }));
    await import('@/instrument.client');
    return init;
  }

  it('disables Sentry in development by default', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('MODE', 'development');
    vi.stubEnv('VITE_APP_ENV', 'development');
    const init = await loadClient('localhost');
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
    expect(vi.getTimerCount()).toBe(0);
  });

  it('allows explicit opt-in in development', async () => {
    vi.stubEnv('DEV', true);
    vi.stubEnv('VITE_SENTRY_ENABLED', 'true');
    const init = await loadClient(undefined);
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
  });

  it.each(['localhost', '127.0.0.1', '::1', '[::1]'])(
    'excludes production builds served from %s unless explicitly enabled',
    async (hostname) => {
      const init = await loadClient(hostname);
      expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: false }));
      expect(vi.getTimerCount()).toBe(0);
    }
  );

  it('allows explicit opt-in for production builds on loopback', async () => {
    vi.stubEnv('VITE_SENTRY_ENABLED', 'true');
    const init = await loadClient('localhost');
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
  });

  it('enables non-local production builds by default', async () => {
    const init = await loadClient('datosbizi.com');
    expect(init).toHaveBeenCalledWith(expect.objectContaining({ enabled: true }));
  });
});
