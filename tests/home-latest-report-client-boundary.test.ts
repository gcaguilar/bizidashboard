import { beforeEach, describe, expect, it, vi } from 'vitest';

const { loadMock, serverModuleFactory } = vi.hoisted(() => ({
  loadMock: vi.fn(),
  serverModuleFactory: vi.fn(),
}));

vi.mock('@tanstack/react-start', () => {
  const createServerFn = () => {
    let validator: (input: unknown) => unknown = (input) => input;
    const builder = {
      validator: (next: (input: unknown) => unknown) => {
        validator = next;
        return builder;
      },
      handler: (fn: (context: { data: unknown }) => unknown) => async (options?: {
        data?: unknown;
      }) => fn({ data: validator(options?.data) }),
    };
    return builder;
  };
  return { createServerFn };
});

vi.mock('@/server-functions/home-latest-report.server', () => {
  serverModuleFactory();
  return { loadHomeLatestMonthlyReport: loadMock };
});

beforeEach(() => {
  loadMock.mockReset();
  serverModuleFactory.mockReset();
});

describe('home latest report client boundary', () => {
  it('loads the server-only service dynamically inside the handler', async () => {
    const { getHomeLatestMonthlyReport } = await import(
      '@/server-functions/home-latest-report'
    );

    expect(serverModuleFactory).not.toHaveBeenCalled();

    loadMock.mockResolvedValue({ monthKey: '2026-03' });

    await expect(
      getHomeLatestMonthlyReport({ data: { locale: 'en' } }),
    ).resolves.toEqual({ monthKey: '2026-03' });
    expect(serverModuleFactory).toHaveBeenCalledTimes(1);
    expect(loadMock).toHaveBeenCalledWith('en');
  });
});
