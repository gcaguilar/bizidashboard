import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  location: { pathname: '/', publicHref: '/' } as {
    pathname: string;
    publicHref?: string;
  },
  trackedLinks: [] as Array<{
    href?: string;
    className?: string;
    navigationEvent?: Record<string, unknown>;
    trackingEvent?: Record<string, unknown>;
  }>,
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

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
    navigationEvent,
    trackingEvent,
  }: {
    children: ReactNode;
    href?: string;
    className?: string;
    navigationEvent?: Record<string, unknown>;
    trackingEvent?: Record<string, unknown>;
  }) => {
    state.trackedLinks.push({ href, className, navigationEvent, trackingEvent });
    return (
      <a href={href} className={className}>
        {children}
      </a>
    );
  },
}));

import { InteriorHeader, RelatedContent } from '@/components/layout/interior';

beforeEach(() => {
  state.location = { pathname: '/', publicHref: '/' };
  state.trackedLinks = [];
});

describe('InteriorHeader', () => {
  it('renders an H1 hero with breadcrumbs, description, meta and actions using theme tokens', () => {
    const html = renderToStaticMarkup(
      <InteriorHeader
        title="Estación Plaza de España"
        description={<span>Disponibilidad actual de la estación.</span>}
        breadcrumbs={[
          { label: 'Inicio', href: '/' },
          { label: 'Estaciones', href: '/estadisticas/estaciones' },
          { label: 'Plaza de España' },
        ]}
        meta={<span className="ui-chip">Actualizado ahora</span>}
        actions={<a href="/dashboard">Abrir mapa</a>}
      />,
    );

    expect(html).toContain('<header class="ui-page-hero">');
    expect(html).toMatch(/<h1 class="[^"]*text-\[var\(--foreground\)\][^"]*">Estación Plaza de España<\/h1>/);
    expect(html).toContain('Disponibilidad actual de la estación.');
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain('Plaza de España');
    expect(html).toContain('href="/estadisticas/estaciones"');
    expect(html).toContain('Actualizado ahora');
    expect(html).toContain('href="/dashboard"');
    expect(state.trackedLinks).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ href: '/estadisticas/estaciones' }),
      ]),
    );
  });

  it('omits optional slots when they are not provided', () => {
    const html = renderToStaticMarkup(<InteriorHeader title="Solo título" />);

    expect(html).toContain('<h1');
    expect(html).toContain('Solo título');
    expect(html).not.toContain('Breadcrumb');
    expect(html).not.toContain('ui-chip');
  });
});

describe('RelatedContent', () => {
  it('excludes the current route, deduplicates, caps at four and renders tracked links', () => {
    state.location = { pathname: '/destinos/centro', publicHref: '/destinos/centro' };

    const html = renderToStaticMarkup(
      <RelatedContent
        links={[
          { href: '/destinos/centro', label: 'Ruta actual' },
          { href: '/destinos/centro/', label: 'Ruta actual con barra' },
          { href: '/destinos/centro?zona=1', label: 'Ruta actual con query' },
          { href: '/estaciones/1', label: 'Estación 1', description: 'Descripción 1' },
          { href: '/estaciones/1', label: 'Estación duplicada' },
          { href: '/en/estaciones/1', label: 'Estación duplicada en inglés' },
          { href: '/barrios/centro', label: 'Barrio Centro' },
          { href: '/informes', label: 'Informes' },
          { href: '/contacto', label: 'Contacto' },
          { href: '/about', label: 'Sobre el proyecto' },
        ]}
      />,
    );

    expect(html).toContain('Contenido relacionado');
    expect(html).toContain('Estación 1');
    expect(html).toContain('Descripción 1');
    expect(html).toContain('Barrio Centro');
    expect(html).toContain('Informes');
    expect(html).toContain('Contacto');
    expect(html).not.toContain('Ruta actual');
    expect(html).not.toContain('Estación duplicada');
    expect(html).not.toContain('Sobre el proyecto');
    expect(html.match(/<li>/g) ?? []).toHaveLength(4);

    expect(state.trackedLinks).toHaveLength(4);
    expect(state.trackedLinks.map((link) => link.href)).toEqual([
      '/estaciones/1',
      '/barrios/centro',
      '/informes',
      '/contacto',
    ]);
    expect(state.trackedLinks[0]?.navigationEvent).toMatchObject({
      source: 'related_content',
      destination: 'station_detail',
      module: 'related_content',
      transitionKind: 'within_public',
    });
    expect(state.trackedLinks[0]?.className).toContain('ui-surface-block');
  });

  it('localizes internal links in English, leaves untranslated and external links untouched', () => {
    state.location = { pathname: '/metodologia', publicHref: '/en/metodologia' };

    const html = renderToStaticMarkup(
      <RelatedContent
        links={[
          { href: '/metodologia', label: 'Ruta actual' },
          { href: '/destinos/centro?zona=1#mapa', label: 'Destino' },
          { href: '/contacto', label: 'Contacto' },
          { href: 'https://example.com/guia', label: 'Guía externa' },
        ]}
      />,
    );

    expect(html).toContain('Related content');
    expect(html).not.toContain('Contenido relacionado');
    expect(html).not.toContain('Ruta actual');
    expect(html).toContain('href="/en/destinos/centro?zona=1#mapa"');
    expect(html).toContain('href="/contacto"');
    expect(html).toContain('href="https://example.com/guia"');
    expect(state.trackedLinks[2]?.navigationEvent).toMatchObject({
      source: 'related_content',
      destination: 'external',
      transitionKind: 'external',
    });
  });

  it('renders nothing when there are no links left after filtering', () => {
    state.location = { pathname: '/informes', publicHref: '/informes' };

    const html = renderToStaticMarkup(
      <RelatedContent
        links={[
          { href: '/informes', label: 'Actual' },
          { href: '', label: 'Vacío' },
          { href: '/informes/', label: 'Actual de nuevo' },
        ]}
      />,
    );

    expect(html).toBe('');
  });

  it('accepts a custom title', () => {
    const html = renderToStaticMarkup(
      <RelatedContent
        title="Sigue explorando"
        links={[{ href: '/contacto', label: 'Contacto' }]}
      />,
    );

    expect(html).toContain('Sigue explorando');
    expect(html).not.toContain('Contenido relacionado');
  });
});
