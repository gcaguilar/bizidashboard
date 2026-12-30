import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return { ...actual, useLocation: () => ({ pathname: '/', publicHref: '/' }) };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href: string }) => (
    <a href={href}>{children}</a>
  ),
}));

async function renderHomeExploreAs(city: string): Promise<string> {
  vi.stubEnv('CITY', city);
  vi.resetModules();
  const { HomeExploreSection } = await import('@/app/_components/HomeExploreSection');
  return renderToStaticMarkup(<HomeExploreSection />);
}

beforeEach(() => {
  vi.unstubAllEnvs();
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

describe('home explore section city isolation', () => {
  it('shows destination and event links on Zaragoza', async () => {
    const html = await renderHomeExploreAs('zaragoza');
    expect(html).toContain('href="/destinos"');
    expect(html).toContain('href="/eventos"');
    expect(html).toContain('href="/descubre"');
    expect(html).toContain('Destinos y estaciones cercanas');
    expect(html).toContain('Acontecimientos');
  });

  it('hides destination and event links outside Zaragoza while keeping insights', async () => {
    const html = await renderHomeExploreAs('madrid');
    expect(html).not.toContain('href="/destinos"');
    expect(html).not.toContain('href="/eventos"');
    expect(html).not.toContain('Destinos y estaciones cercanas');
    expect(html).not.toContain('Acontecimientos');
    expect(html).toContain('href="/descubre"');
    expect(html).toContain('Descubrimientos');
  });
});
