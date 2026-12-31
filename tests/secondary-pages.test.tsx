import { readFileSync } from 'node:fs';
import path from 'node:path';
import type { ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const state = vi.hoisted(() => ({
  location: { pathname: '/', publicHref: '/' } as {
    pathname: string;
    publicHref?: string;
  },
  reportedErrors: [] as unknown[],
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

vi.mock('@/lib/route-error-reporting', () => ({
  RouteErrorReporter: ({ error }: { error?: unknown }) => {
    state.reportedErrors.push(error);
    return null;
  },
}));

import { NotFoundPage } from '@/app/_components/NotFoundPage';
import { PublicErrorPage } from '@/app/_components/PublicErrorPage';
import { SeoLandingPageComponent, type SeoLandingContent } from '@/app/_seo/SeoLandingPageComponent';
import { FAQ_ITEMS } from '@/lib/faq-content';
import { getSeoPageConfig } from '@/lib/seo-pages';

function readSource(relativePath: string): string {
  return readFileSync(path.join(process.cwd(), relativePath), 'utf8');
}

beforeEach(() => {
  state.location = { pathname: '/cuantas-estaciones-tiene', publicHref: '/cuantas-estaciones-tiene' };
  state.reportedErrors = [];
});

describe('secondary pages design-system adoption', () => {
  it('uses InteriorHeader and RelatedContent without duplicate hero or breadcrumbs', () => {
    const pages = [
      'src/app/about.tsx',
      'src/app/contacto.tsx',
      'src/app/preguntas-frecuentes.tsx',
      'src/app/estado.tsx',
      'src/app/privacidad.tsx',
      'src/app/aviso-legal.tsx',
      'src/app/_seo/SeoLandingPageComponent.tsx',
      'src/app/_components/NotFoundPage.tsx',
      'src/app/_components/PublicErrorPage.tsx',
    ];

    for (const file of pages) {
      const source = readSource(file);
      expect(source, file).toContain("from '@/components/layout/interior'");
      expect(source, file).toContain('<InteriorHeader');
      expect(source, file).toContain('<RelatedContent');
      expect(source, file).not.toMatch(/<h1\b/);
      expect(source, file).not.toContain('SiteBreadcrumbs');
      expect(source, file).not.toContain('<header className="ui-page-hero"');
    }
  });

  it('preserves legal copy and dates byte for byte in the privacy and legal pages', () => {
    const privacy = readSource('src/app/privacidad.tsx');
    for (const fragment of [
      'Política de privacidad',
      'Última actualización: 20 de noviembre de 2026.',
      'Quién es el responsable',
      'Qué datos tratamos',
      'Para qué y con qué base legal',
      'Proveedores y transferencias',
      'Conservación y derechos',
      'Cookies y preferencias',
      'El responsable del tratamiento es',
      'No usamos cookies publicitarias ni de seguimiento entre sitios.',
      'Agencia Española de',
      'Protección de Datos (AEPD)',
      "robots: 'noindex, follow'",
    ]) {
      expect(privacy, fragment).toContain(fragment);
    }

    const legal = readSource('src/app/aviso-legal.tsx');
    for (const fragment of [
      'Aviso legal',
      'Última actualización: 20 de octubre de 2026.',
      'Titularidad',
      'Independencia del servicio',
      'Datos y propiedad intelectual',
      'Exactitud y disponibilidad',
      'Enlaces externos',
      'Legislación aplicable',
      'El código fuente se publica bajo licencia GPL-3.0 en GitHub.',
      'juzgados y tribunales competentes conforme a la normativa aplicable.',
      "robots: 'noindex, follow'",
    ]) {
      expect(legal, fragment).toContain(fragment);
    }
  });

  it('removes stale hardcoded FAQ figures and dates', () => {
    const source = readSource('src/lib/faq-content.ts');
    expect(source).not.toMatch(/20 de octubre de 2026|20\/10\/2026|276 estaciones|1\.154 bicis|4\.221/);

    const faqText = FAQ_ITEMS.map((item) => `${item.question} ${item.answer}`).join(' ');
    expect(faqText).not.toMatch(/20 de octubre de 2026|276 estaciones|1\.154 bicis|4\.221/);
  });

  it('keeps the status JSON-LD absolute and the technical details toggle accessible', () => {
    const source = readSource('src/app/estado.tsx');
    expect(source).toContain('toAbsoluteRouteUrl(appRoutes.status())');
    expect(source).not.toContain('url: appRoutes.status()');
    expect(source).toContain('aria-expanded={showTechnical}');
    expect(source).toContain('aria-controls="status-technical-details"');
    expect(source).toContain('id="status-technical-details"');
    expect(source).toContain('type="button"');
    expect(source).toContain('aria-hidden="true"');
  });
});

describe('SeoLandingPageComponent', () => {
  const baseContent: SeoLandingContent = {
    generatedAt: '2026-06-01T12:00:00.000Z',
    summary: 'Resumen de la landing informativa.',
    stats: [
      { label: 'Estaciones activas', value: '12', detail: 'Dato de ejemplo.' },
      { label: 'Bicis disponibles', value: '34', detail: 'Dato de ejemplo.' },
      { label: 'Anclajes libres', value: '56', detail: 'Dato de ejemplo.' },
    ],
    sectionTitle: 'Estaciones destacadas',
    sectionItems: [
      { title: 'Estación enlazada', detail: 'Abre su ficha.', href: '/estadisticas/estaciones/1' },
      { title: 'Estación sin enlace', detail: 'Fila estática.' },
    ],
  };

  it('renders the shared hero, semantic cards, FAQ and related content', () => {
    const config = getSeoPageConfig('cuantas-estaciones-tiene');
    const html = renderToStaticMarkup(
      <SeoLandingPageComponent
        slug="cuantas-estaciones-tiene"
        config={config}
        content={baseContent}
        indexability={{ canonicalPath: undefined }}
      />,
    );

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('<header class="ui-page-hero">');
    expect(html).toContain('aria-label="Breadcrumb"');
    expect(html).toContain('aria-current="page"');
    expect(html).toContain(config.title);
    expect(html).toContain('Resumen de la landing informativa.');
    expect(html).toContain('ui-metric-card');
    expect(html).toContain('ui-surface-block ui-surface-block-interactive');
    expect(html).toContain('Preguntas frecuentes');
    expect(html).toContain('Rutas relacionadas');
    expect(html).toContain('aria-labelledby="related-content-');
    expect(html).toContain('"@type":"CollectionPage"');
    expect(html).not.toContain('Datos parciales');
  });

  it('renders the partial-data Alert and the empty state when content is unavailable', () => {
    const config = getSeoPageConfig('cuantas-estaciones-tiene');
    const html = renderToStaticMarkup(
      <SeoLandingPageComponent
        slug="cuantas-estaciones-tiene"
        config={config}
        content={{
          ...baseContent,
          sectionItems: [],
          emptyReason: 'Falta la fuente de estaciones.',
        }}
        indexability={{}}
      />,
    );

    expect(html).toContain('role="alert"');
    expect(html).toContain('Datos parciales');
    expect(html).toContain('Falta la fuente de estaciones.');
    expect(html).toContain('Sin datos suficientes');
    expect(html).toContain('Añadiremos este contenido cuando haya suficientes datos para mostrarlo con confianza.');
  });
});

describe('404 and public error pages', () => {
  it('renders an accessible not-found page with recovery and related links', () => {
    state.location = { pathname: '/ruta-inexistente', publicHref: '/ruta-inexistente' };
    const html = renderToStaticMarkup(<NotFoundPage />);

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('Página no encontrada');
    expect(html).toContain('La ruta que buscas no existe o ha sido movida.');
    expect(html).toContain('href="/"');
    expect(html).toContain('Volver al inicio');
    expect(html).toContain('Contenido relacionado');
    expect(html).toContain('href="/estado"');
  });

  it('renders a public error alert with recovery actions and reports the error', () => {
    const error = new Error('fallo de prueba');
    const html = renderToStaticMarkup(<PublicErrorPage error={error} />);

    expect(html.match(/<h1\b/g) ?? []).toHaveLength(1);
    expect(html).toContain('No se pudo cargar la página');
    expect(html).toContain('role="alert"');
    expect(html).toContain('Ocurrió un error al cargar los datos.');
    expect(html).not.toContain('Ocurrio un error');
    expect(html).toContain('href="/estado"');
    expect(html).toContain('Ver estado');
    expect(html).toContain('Volver al inicio');
    expect(html).toContain('Contenido relacionado');
    expect(state.reportedErrors).toContain(error);
  });
});
