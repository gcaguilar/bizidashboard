import { expect, it, vi } from 'vitest';
import { searchGlobalContent } from '@/lib/global-search';

const mocks = vi.hoisted(() => ({ local: vi.fn(), cached: vi.fn() }));
vi.mock('@/lib/growth-city', () => ({ isGrowthCity: mocks.local }));
vi.mock('@/lib/insights/catalog', () => ({ getCachedPublicInsights: mocks.cached }));

it.each([true, false])('empty search respects local catalog availability (%s)', async local => {
  mocks.local.mockReturnValue(local);
  const { groups } = await searchGlobalContent('  ');
  const ids = groups.map(group => group.id);
  expect(ids.includes('events')).toBe(local);
  expect(ids.includes('destinations')).toBe(local);
  expect(ids).toContain('insights');
  expect(mocks.cached).not.toHaveBeenCalled();
});
