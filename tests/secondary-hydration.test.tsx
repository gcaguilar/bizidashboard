// @vitest-environment jsdom
import { act, createElement } from 'react';
import type { ReactNode } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  location: { pathname: '/about', publicHref: '/about' },
  renderedSiteUrl: 'https://datosbizi.com',
  serializedConfig: null as import('@/lib/instance-config').PublicInstanceConfig | null,
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return {
    ...actual,
    useLocation: () => state.location,
  };
});

vi.mock('@/lib/site', async () => {
  const actual = await vi.importActual<typeof import('@/lib/site')>('@/lib/site');
  return {
    ...actual,
    getSiteUrl: () => state.renderedSiteUrl,
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    to,
    className,
  }: {
    children: ReactNode;
    href?: string;
    to?: string;
    className?: string;
  }) => (
    <a href={href ?? to} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/app/_components/PublicPageViewTracker', () => ({
  PublicPageViewTracker: () => null,
}));

vi.mock('@/server-functions/press', () => ({
  getPressYear: vi.fn(),
}));

import { Route as AboutRoute } from '@/app/about';
import { Route as PrensaRoute } from '@/app/prensa';
import { getPublicInstanceConfig, resetInstanceConfig } from '@/lib/instance-config';
import { buildPressBriefing } from '@/lib/press-briefing';

const pressYearData = {
  events: [],
  unavailable: [],
  stats: null,
};

function makePressLoaderData() {
  return {
    loadedAt: '2026-12-31T10:00:00.000Z',
    pressYear: { year: 2026, data: pressYearData },
    briefing: buildPressBriefing({
      nowIso: '2026-12-31T10:00:00.000Z',
      reportsIndex: null,
      insightsIndex: null,
      closedReportData: null,
    }),
  };
}

function hydrationErrors(spy: { mock: { calls: unknown[][] } }) {
  return spy.mock.calls.filter((call) =>
    call.some((part) => {
      const text = String(part);
      return /hydration|#418|server rendered|did not match|text content does not match/i.test(text);
    }),
  );
}

async function hydrateTree(serverTree: () => ReactNode, clientTree: () => ReactNode) {
  const html = renderToString(serverTree());
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.appendChild(container);

  // Lo que hace el documento raíz antes de hidratar: entrega al cliente la
  // configuración pública serializada por el servidor.
  (window as Window & { __BICIDASHBOARD_INSTANCE_CONFIG__?: unknown })
    .__BICIDASHBOARD_INSTANCE_CONFIG__ = state.serializedConfig ?? undefined;
  state.renderedSiteUrl = 'http://127.0.0.1:3100';
  const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  let root: Root | null = null;
  await act(async () => {
    root = hydrateRoot(container, clientTree());
  });

  return {
    html,
    container,
    errors: hydrationErrors(consoleError),
    cleanup: async () => {
      await act(async () => {
        root?.unmount();
      });
      container.remove();
      consoleError.mockRestore();
    },
  };
}

beforeEach(() => {
  state.renderedSiteUrl = 'https://datosbizi.com';
  state.location = { pathname: '/', publicHref: '/' };
  vi.stubEnv('APP_URL', 'https://datosbizi.com');
  vi.stubEnv('CITY', 'zaragoza');
  vi.stubEnv('CITY_NAME', 'Zaragoza');
  vi.stubEnv('SYSTEM_NAME', 'Bici Pública');
  vi.stubEnv('BRAND_NAME', 'DatosBizi');
  vi.stubEnv('TIMEZONE', 'Europe/Madrid');
  delete (window as Window & { __BICIDASHBOARD_INSTANCE_CONFIG__?: unknown })
    .__BICIDASHBOARD_INSTANCE_CONFIG__;
  resetInstanceConfig();
  state.serializedConfig = getPublicInstanceConfig();
});

afterEach(() => {
  delete (window as Window & { __BICIDASHBOARD_INSTANCE_CONFIG__?: unknown })
    .__BICIDASHBOARD_INSTANCE_CONFIG__;
  vi.unstubAllEnvs();
  resetInstanceConfig();
  vi.restoreAllMocks();
});

describe('secondary pages hydration under a different browser origin', () => {
  it('about uses the serialized site URL instead of the browser origin during hydration', async () => {
    state.location = { pathname: '/about', publicHref: '/about' };
    const AboutPage = AboutRoute.options.component!;

    const result = await hydrateTree(
      () => createElement(AboutPage),
      () => createElement(AboutPage),
    );

    expect(result.html).toContain('https://datosbizi.com');
    expect(result.container.textContent).toContain('https://datosbizi.com');
    expect(result.container.textContent).not.toContain('http://127.0.0.1:3100');
    expect(result.errors).toEqual([]);
    await result.cleanup();
  });

  it('press uses the serialized site URL instead of the browser origin during hydration', async () => {
    state.location = { pathname: '/prensa', publicHref: '/prensa' };
    const loaderData = makePressLoaderData();
    const route = PrensaRoute as unknown as {
      useSearch: () => { fecha?: string };
      useNavigate: () => () => void;
      useLoaderData: () => ReturnType<typeof makePressLoaderData>;
    };
    route.useSearch = () => ({});
    route.useNavigate = () => () => undefined;
    route.useLoaderData = () => loaderData;

    const PrensaPage = PrensaRoute.options.component!;
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const tree = () =>
      createElement(
        QueryClientProvider,
        { client: queryClient },
        createElement(PrensaPage),
      );

    const result = await hydrateTree(tree, tree);

    expect(result.html).toContain('https://datosbizi.com');
    expect(result.container.textContent).toContain('https://datosbizi.com');
    expect(result.container.textContent).not.toContain('http://127.0.0.1:3100');
    expect(result.container.innerHTML).toContain('https://datosbizi.com/prensa');
    expect(result.errors).toEqual([]);
    await result.cleanup();
  });
});
