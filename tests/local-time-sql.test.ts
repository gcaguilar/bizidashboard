import { afterEach, describe, expect, it, vi } from 'vitest';
import { localDow, localHour } from '@/analytics/queries/local-time-sql';
import { resetInstanceConfig } from '@/lib/instance-config';

describe('local-time SQL fragments', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    resetInstanceConfig();
  });

  it('uses the configured instance timezone in the AT TIME ZONE fragment', () => {
    vi.stubEnv('CITY', 'las_palmas');
    vi.stubEnv('TIMEZONE', 'Atlantic/Canary');
    resetInstanceConfig();
    expect(localHour().values).toEqual(['Atlantic/Canary']);

    vi.stubEnv('TIMEZONE', 'America/New_York');
    resetInstanceConfig();
    expect(localHour().values).toEqual(['America/New_York']);
    expect(localDow('bucketStart').values).toEqual(['America/New_York']);
  });
});
