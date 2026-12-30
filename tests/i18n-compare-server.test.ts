import { beforeEach, describe, expect, it, vi } from 'vitest';

const { getComparisonHubDataWithTimeoutMock, buildFallbackComparisonHubDataMock } =
  vi.hoisted(() => ({
    getComparisonHubDataWithTimeoutMock: vi.fn(),
    buildFallbackComparisonHubDataMock: vi.fn(),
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

vi.mock('@/lib/comparison-hub', () => ({
  getComparisonHubDataWithTimeout: getComparisonHubDataWithTimeoutMock,
  buildFallbackComparisonHubData: buildFallbackComparisonHubDataMock,
}));

import { getCompareHubLoaderData } from '@/server-functions/comparar';
import { getCityName, getSiteUrl } from '@/lib/site';

const comparisonData = {
  latestMonth: null,
  generatedAt: '2026-12-30T12:00:00.000Z',
  dataState: 'no_collection' as const,
  interactive: { defaultDimensionId: null, dimensions: [], presets: [] },
  sections: [],
};

beforeEach(() => {
  getComparisonHubDataWithTimeoutMock.mockReset();
  buildFallbackComparisonHubDataMock.mockReset();
  getComparisonHubDataWithTimeoutMock.mockResolvedValue(comparisonData);
  buildFallbackComparisonHubDataMock.mockReturnValue(comparisonData);
});

describe('compare server loader i18n', () => {
  it('defaults to Spanish and keeps Spanish breadcrumbs and structured data', async () => {
    const data = await getCompareHubLoaderData();
    expect(data.locale).toBe('es');
    expect(data.breadcrumbs.map((item) => item.label)).toEqual(['Inicio', 'Comparar']);
    expect(data.breadcrumbs[1]?.href).toBe('/comparar');
    expect(getComparisonHubDataWithTimeoutMock).toHaveBeenCalledWith(35_000, 'es');
    const graph = data.structuredData['@graph'] as Array<Record<string, any>>;
    expect(graph[1]).toMatchObject({
      '@type': 'CollectionPage',
      name: `Comparador ${getCityName()}`,
      url: `${getSiteUrl()}/comparar`,
      inLanguage: 'es',
    });
  });

  it('returns English breadcrumbs, structured data and comparison data when locale is en', async () => {
    const data = await getCompareHubLoaderData({ data: { locale: 'en' } });
    expect(data.locale).toBe('en');
    expect(getComparisonHubDataWithTimeoutMock).toHaveBeenCalledWith(35_000, 'en');
    expect(data.breadcrumbs.map((item) => item.label)).toEqual(['Home', 'Compare']);
    expect(data.breadcrumbs[1]?.href).toBe('/en/comparar');
    expect(data.comparisonData).toBe(comparisonData);
    const graph = data.structuredData['@graph'] as Array<Record<string, any>>;
    expect(graph[1]).toMatchObject({
      '@type': 'CollectionPage',
      name: `${getCityName()} comparator`,
      description:
        'Interactive comparisons across stations, districts, periods and system changes.',
      url: `${getSiteUrl()}/en/comparar`,
      inLanguage: 'en',
    });
  });

  it('falls back to an English empty comparison payload when loading fails', async () => {
    const fallback = { ...comparisonData, generatedAt: '2026-12-30T12:01:00.000Z' };
    buildFallbackComparisonHubDataMock.mockReturnValue(fallback);
    getComparisonHubDataWithTimeoutMock.mockRejectedValue(new Error('offline'));

    const data = await getCompareHubLoaderData({ data: { locale: 'en' } });
    expect(data.comparisonData).toBe(fallback);
    expect(buildFallbackComparisonHubDataMock).toHaveBeenCalledWith(
      expect.any(String),
      'en',
    );
  });
});
