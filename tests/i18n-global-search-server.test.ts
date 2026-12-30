import { beforeEach, describe, expect, it, vi } from 'vitest';

const { searchGlobalContentMock } = vi.hoisted(() => ({
  searchGlobalContentMock: vi.fn(),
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

vi.mock('@/lib/global-search', () => ({
  searchGlobalContent: searchGlobalContentMock,
}));

import { searchHeaderContent } from '@/server-functions/global-search';

beforeEach(() => {
  searchGlobalContentMock.mockReset();
  searchGlobalContentMock.mockResolvedValue({
    query: 'Pla',
    normalizedQuery: 'pla',
    totalMatches: 1,
    groups: [
      {
        id: 'destinations',
        title: 'Destinations',
        emptyLabel: 'No destinations match this search.',
        results: [
          {
            id: 'destination:plaza-del-pilar',
            group: 'destinations',
            title: 'Plaza del Pilar',
            description: 'Central square of the Casco Histórico',
            href: '/destinos/plaza-del-pilar',
            badge: 'Destination',
            score: 120,
            keywords: [],
          },
        ],
      },
    ],
  });
});

describe('searchHeaderContent locale', () => {
  it('forwards the English locale to the global search and returns group titles', async () => {
    const results = await searchHeaderContent({ data: { q: 'Pla', locale: 'en' } });

    expect(searchGlobalContentMock).toHaveBeenCalledWith('Pla', 4, 'en');
    expect(results).toEqual([
      {
        id: 'destination:plaza-del-pilar',
        group: 'destinations',
        groupTitle: 'Destinations',
        title: 'Plaza del Pilar',
        description: 'Central square of the Casco Histórico',
        href: '/destinos/plaza-del-pilar',
      },
    ]);
  });

  it('defaults to Spanish when locale is omitted', async () => {
    await searchHeaderContent({ data: { q: 'Pla' } });
    expect(searchGlobalContentMock).toHaveBeenCalledWith('Pla', 4, 'es');
  });

  it('returns no results before calling search for short queries', async () => {
    expect(await searchHeaderContent({ data: { q: 'P', locale: 'en' } })).toEqual([]);
    expect(searchGlobalContentMock).not.toHaveBeenCalled();
  });
});
