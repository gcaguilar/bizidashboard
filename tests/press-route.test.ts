import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { resetInstanceConfig } from '@/lib/instance-config';
import { Route, isValidPressDate } from '@/app/prensa';

vi.mock('@/server-functions/press-briefing',()=>({getPressBriefing:async()=>{throw new Error('offline')}}));

function headOf() {
  return (
    Route.options as unknown as {
      head: () => ReturnType<typeof import('@/lib/seo-head').buildSeoHead>;
    }
  ).head();
}

beforeEach(() => {
  vi.stubEnv('APP_URL', 'https://datosbizi.com');
  vi.stubEnv('ROBOTS_BASE_URL', 'https://datosbizi.com');
  vi.stubEnv('CITY', 'zaragoza');
  vi.stubEnv('CITY_NAME', 'Zaragoza');
  vi.stubEnv('SYSTEM_NAME', 'Bici Zaragoza');
  vi.stubEnv('BRAND_NAME', 'DatosBizi');
  resetInstanceConfig();
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  resetInstanceConfig();
});

describe('press route SEO and inputs', () => {
  it('emits one Spanish canonical without fake English hreflang and uses configured identity', () => {
    vi.stubEnv('CITY_NAME', 'Valencia');
    vi.stubEnv('SYSTEM_NAME', 'Valenbisi');
    vi.stubEnv('BRAND_NAME', 'Observatorio Valencia');
    resetInstanceConfig();

    const head = headOf();
    expect(head.title).toBe('Sala de prensa | Observatorio Valencia Valencia');
    expect(head.meta.find((entry) => entry.name === 'description')?.content).not.toContain(
      'Zaragoza'
    );
    expect(head.links).toEqual([
      { rel: 'canonical', href: 'https://datosbizi.com/prensa' },
    ]);
    expect(head.links.some((link) => link.hreflang || link.href.includes('/en'))).toBe(false);
    expect(head.meta).toContainEqual({ property: 'og:locale', content: 'es_ES' });
    expect(head.meta.some((entry) => entry.property === 'og:locale:alternate')).toBe(false);
  });

  it('accepts only real, past ISO dates in validateSearch', () => {
    expect(isValidPressDate('2024-02-29', '2026-12-31')).toBe(true);
    expect(isValidPressDate('2026-02-30', '2026-12-31')).toBe(false);
    expect(isValidPressDate('2026-01-01', '2025-12-31')).toBe(false);
    expect(isValidPressDate('1899-12-31', '2026-12-31')).toBe(false);
    expect(isValidPressDate('not-a-date', '2026-12-31')).toBe(false);

    const validateSearch = (
      Route.options as unknown as {
        validateSearch: (search: Record<string, unknown>) => { fecha?: string };
      }
    ).validateSearch;
    expect(validateSearch({ fecha: '2024-02-29' })).toEqual({ fecha: '2024-02-29' });
    expect(validateSearch({ fecha: '2026-02-30' })).toEqual({});
    expect(validateSearch({ fecha: ['2024-02-29'] })).toEqual({});
  });

  it('uses the shared interior primitives and has no hardcoded city or English route', () => {
    const source = readFileSync('src/app/prensa.tsx', 'utf8');
    expect(source).toContain('InteriorHeader');
    expect(source).toContain('RelatedContent');
    expect(source).toContain('getInstanceConfig');
    expect(source).not.toContain('Zaragoza');
    expect(source).not.toContain('/en/prensa');
    expect(source).toContain('errorComponent: PressErrorPage');
    expect(source).toContain('pendingComponent: PressPendingPage');
    expect(source).not.toContain('getReportsIndexPageData');
    expect(source).not.toContain('getReportMonthPageData');
    expect(source).not.toContain('getInsightsIndexData');
  });
});

describe('press route loader', () => {
  it('returns the consultation timestamp even if the briefing fails', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-31T12:00:00.000Z'));

    const loader = (
      Route.options as unknown as {
        loader: () => { loadedAt: string } | Promise<{ loadedAt: string }>;
      }
    ).loader;

    const result = await loader();
    expect(result).toMatchObject({ loadedAt: '2026-12-31T12:00:00.000Z' });
  });

  it('does not declare loader dependencies that would refetch the route on date changes', () => {
    const source = readFileSync('src/app/prensa.tsx', 'utf8');
    expect(source).not.toContain('loaderDeps');
    expect(source).not.toContain('Promise.all');
    expect(source).not.toContain('getReportMonthPageData');
    expect(source).not.toContain('getReportsIndexPageData');
  });
});
