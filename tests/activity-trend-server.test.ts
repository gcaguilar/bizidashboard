import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createEmptyActivityTrendPayload } from '@/lib/activity-trend';

const { loadActivityTrendDataMock } = vi.hoisted(() => ({
  loadActivityTrendDataMock: vi.fn(),
}));

vi.mock('@tanstack/react-start', () => {
  const createServerFn = () => ({
    handler: (fn: () => Promise<unknown>) => async () => fn(),
  });
  return { createServerFn };
});

vi.mock('@/lib/activity-trend-service.server', () => ({
  loadActivityTrendData: loadActivityTrendDataMock,
}));

import {
  activityTrendQueryOptions,
  getActivityTrend,
} from '@/server-functions/activity-trend';

describe('activity trend server function', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('delegates the isolated loader to the own service', async () => {
    const payload = createEmptyActivityTrendPayload('2026-12-31T12:00:00.000Z');
    loadActivityTrendDataMock.mockResolvedValue(payload);

    await expect(getActivityTrend()).resolves.toBe(payload);
    expect(loadActivityTrendDataMock).toHaveBeenCalledTimes(1);
  });

  it('exposes a cached query with a stable key and controlled retries', async () => {
    const payload = createEmptyActivityTrendPayload('2026-12-31T12:00:00.000Z');
    loadActivityTrendDataMock.mockResolvedValue(payload);
    const options = activityTrendQueryOptions();

    expect(options.queryKey).toEqual(['home', 'activity-trend']);
    expect(options.staleTime).toBe(5 * 60 * 1000);
    expect(options.gcTime).toBe(600 * 1000);
    expect(options.refetchOnWindowFocus).toBe(false);
    expect(options.retry).toBe(1);
    await expect(options.queryFn?.({} as never)).resolves.toBe(payload);
  });
});
