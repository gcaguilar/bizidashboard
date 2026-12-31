import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import { resetInstanceConfig } from '@/lib/instance-config';

const { routeLocation } = vi.hoisted(() => ({
  routeLocation: { pathname: '/', publicHref: '/' },
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return { ...actual, useLocation: () => routeLocation };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({ children, href }: { children: React.ReactNode; href: string }) => <a href={href}>{children}</a>,
}));

import { HomeExploreSection } from '@/app/_components/HomeExploreSection';
import { HomeFAQ } from '@/app/_components/home/HomeFAQ';
import { OpenDataSection } from '@/app/_components/home/OpenDataSection';
import { buildHomeFaqStructuredData, getHomeFaqItems } from '@/lib/home-faq';

const PRIMARY_LINKS = [
  ['Barrios', '/estadisticas/barrios'],
  ['Estaciones', '/estadisticas/estaciones'],
  ['Horarios', '/estadisticas/horarios'],
  ['Evolución', '/estadisticas/evolucion'],
  ['Comparar', '/comparar'],
  ['Informes', '/informes'],
] as const;

const CARD_TITLES = [
  'Informes y análisis',
  'Diagnóstico y rendimiento',
  'Descubre la ciudad',
  'Datos abiertos y desarrolladores',
];

const CARD_DESCRIPTIONS = [
  'Consulta la evolución de la red mes a mes, resúmenes por barrios y comparativas de uso.',
  'Detecta qué zonas sufren más desequilibrio y cómo cambia la disponibilidad con el tiempo.',
  'Consulta destinos habituales, acontecimientos que cambian la ciudad y hallazgos automáticos en los datos.',
  'Descarga datos en CSV, accede a la API pública o conecta tu asistente de IA.',
];

const SECONDARY_LINK_LABELS = [
  'Estado de la red',
  'Redistribución',
  'Estado de los datos',
  'Destinos y estaciones cercanas',
  'Acontecimientos',
  'Descubrimientos',
  'API y datos abiertos',
  'Conector MCP',
  'Metodología',
];

const SITE_DESTINATIONS = [
  '/dashboard',
  '/estadisticas/redistribucion',
  '/estado',
  '/destinos',
  '/eventos',
  '/descubre',
  '/developers',
  '/mcp',
  '/metodologia',
];

function renderAs(locale: 'es' | 'en', node: React.ReactNode): string {
  routeLocation.pathname = locale === 'en' ? '/en' : '/';
  routeLocation.publicHref = locale === 'en' ? '/en' : '/';
  return renderToStaticMarkup(<>{node}</>);
}

function decodeText(html: string): string {
  return html.replace(/&quot;/g, '"').replace(/&#x27;/g, "'");
}

beforeEach(() => {
  routeLocation.pathname = '/';
  routeLocation.publicHref = '/';
  resetInstanceConfig();
});

afterEach(() => {
  routeLocation.pathname = '/';
  routeLocation.publicHref = '/';
  vi.unstubAllEnvs();
  resetInstanceConfig();
});

describe('home explore section', () => {
  it('renders six clickable primary accesses in a responsive grid plus every secondary destination', () => {
    const html = renderAs('es', <HomeExploreSection />);

    expect(html).toContain('Explora la red a tu manera');
    expect(html).toContain('grid-cols-1');
    expect(html).toContain('md:grid-cols-2');
    expect(html).toContain('lg:grid-cols-3');

    for (const [label, href] of PRIMARY_LINKS) {
      expect(html).toContain(label);
      expect(html).toContain(`href="${href}"`);
    }

    for (const title of CARD_TITLES) {
      expect(html).toContain(title);
    }

    for (const description of CARD_DESCRIPTIONS) {
      expect(html).toContain(description);
    }

    for (const label of SECONDARY_LINK_LABELS) {
      expect(html).toContain(label);
    }

    for (const destination of SITE_DESTINATIONS) {
      expect(html).toContain(`href="${destination}"`);
    }

    expect(html.match(/<a href="/g)).toHaveLength(PRIMARY_LINKS.length + SITE_DESTINATIONS.length);
  });

  it('keeps the secondary city accesses hidden outside Zaragoza', async () => {
    vi.stubEnv('CITY', 'madrid');
    vi.resetModules();
    const { HomeExploreSection: MadridExploreSection } = await import(
      '@/app/_components/HomeExploreSection'
    );
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/';
    const html = renderToStaticMarkup(<MadridExploreSection />);

    expect(html).not.toContain('href="/destinos"');
    expect(html).not.toContain('href="/eventos"');
    expect(html).toContain('href="/descubre"');
    expect(html).toContain('href="/estadisticas/barrios"');
  });

  it('renders the primary accesses in English', () => {
    const html = renderAs('en', <HomeExploreSection />);

    for (const label of ['Districts', 'Stations', 'Time of day', 'Evolution', 'Compare', 'Reports']) {
      expect(html, label).toContain(label);
    }
    expect(html).toContain('Monthly reports');
    expect(html).toContain('By district');
    expect(html).not.toContain('Informes mensuales');
    expect(html).not.toContain('Por barrios');
    expect(html).not.toContain('Evolución');
  });
});

describe('home open data section', () => {
  it('renders the open data links to API, methodology and press', () => {
    const html = renderAs('es', <OpenDataSection />);

    expect(html).toContain('Datos abiertos');
    expect(html).toContain('API y datos abiertos');
    expect(html).toContain('Metodología');
    expect(html).toContain('Prensa');
    expect(html).toContain('href="/developers"');
    expect(html).toContain('href="/metodologia"');
    expect(html).toContain('href="/prensa"');
    expect(html.match(/<a href="/g)).toHaveLength(3);
  });

  it('renders the open data section in English', () => {
    const html = renderAs('en', <OpenDataSection />);

    expect(html).toContain('Open data');
    expect(html).toContain('API and open data');
    expect(html).toContain('Methodology');
    expect(html).toContain('Press');
    expect(html).not.toContain('Metodología');
    expect(html).not.toContain('Prensa');
    expect(html).not.toContain('Datos abiertos');
  });
});

describe('home FAQ', () => {
  const EXPECTED_FAQ: Array<[string, string]> = [
    ['find-bike', '/estadisticas/estaciones'],
    ['return-bike', '/estadisticas/estaciones'],
    ['stations-count', '/cuantas-estaciones-tiene'],
    ['empty-stations', '/estadisticas/redistribucion'],
    ['best-time', '/estadisticas/horarios'],
    ['districts', '/estadisticas/barrios'],
    ['estimated-activity', '/metodologia'],
    ['official-source', '/aviso-legal'],
    ['studies-reuse', '/developers'],
  ];

  it('renders nine accessible disclosures for the requested topics with links', () => {
    const html = renderAs('es', <HomeFAQ />);
    const text = decodeText(html);
    const items = getHomeFaqItems('es');

    expect(items.map((item) => [item.id, item.href])).toEqual(EXPECTED_FAQ);
    expect(html).toContain('Preguntas frecuentes');
    expect(html.match(/<details/g)).toHaveLength(9);
    expect(html.match(/<summary/g)).toHaveLength(9);

    for (const item of items) {
      expect(text).toContain(item.question);
      expect(text).toContain(item.answer);
      expect(text).toContain(item.linkLabel);
      expect(html).toContain(`href="${item.href}"`);
    }

    for (const topic of [
      'bicis disponibles',
      'devolver',
      'Cuántas estaciones',
      'vacía',
      'mejor hora',
      'barrios',
      'actividad estimada',
      'web oficial',
      'reutilizar',
    ]) {
      expect(text, topic).toContain(topic);
    }
  });

  it('renders the nine FAQ disclosures in English with real translations', () => {
    const html = renderAs('en', <HomeFAQ />);
    const text = decodeText(html);
    const visibleText = text.replace(/href="[^"]*"/g, '');
    const items = getHomeFaqItems('en');

    expect(html).toContain('Frequently asked questions');
    expect(html.match(/<details/g)).toHaveLength(9);
    for (const item of items) {
      expect(text).toContain(item.question);
      expect(text).toContain(item.answer);
      expect(text).toContain(item.linkLabel);
      expect(item.question).not.toMatch(/[¿?].*[áéíóúñ]/);
    }

    for (const topic of [
      'nearest station',
      'return a bike',
      'How many stations',
      'full or empty',
      'best time',
      'district',
      'estimated activity',
      'official',
      'studies or research',
    ]) {
      expect(text, topic).toContain(topic);
    }

    for (const spanish of [
      'Preguntas frecuentes',
      '¿Cómo',
      'Ver estaciones',
      'Cuántas estaciones',
      'actividad estimada',
      'barrios',
      'estudios',
      'Aviso legal',
    ]) {
      expect(visibleText, spanish).not.toContain(spanish);
    }
  });

  it('builds the schema questions from the same shared generator', () => {
    for (const locale of ['es', 'en'] as const) {
      expect(buildHomeFaqStructuredData(locale)).toEqual(
        getHomeFaqItems(locale).map((item) => ({
          '@type': 'Question',
          name: item.question,
          acceptedAnswer: { '@type': 'Answer', text: item.answer },
        })),
      );
    }
  });
});
