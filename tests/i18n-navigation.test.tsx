import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { locationMock } = vi.hoisted(() => ({
  locationMock: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    Link: ({ children, to, href, ...props }: { children: React.ReactNode; to?: string; href?: string }) => (
      <a href={to ?? href} {...props}>
        {children}
      </a>
    ),
    useLocation: () => locationMock(),
  };
});

import Footer from '@/components/Footer';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { translateNavLabel } from '@/lib/i18n/nav-labels';
import { MESSAGE_CATALOGS, translate } from '@/lib/i18n/messages';
import {
  FOOTER_LEGAL_ITEMS,
  PUBLIC_HUB_NAV_ITEMS,
  PUBLIC_NAV_GROUPS,
  PUBLIC_NAV_ITEMS,
  PUBLIC_SEARCHABLE_PAGE_ITEMS,
} from '@/lib/public-navigation';

beforeEach(() => {
  locationMock.mockReset();
});

describe('navigation i18n', () => {
  it('keeps Spanish labels when rendering in Spanish', () => {
    for (const item of PUBLIC_NAV_ITEMS) {
      expect(translateNavLabel('es', item)).toBe(item.label);
    }
    for (const group of PUBLIC_NAV_GROUPS) {
      expect(MESSAGE_CATALOGS.es[group.labelKey]).toBe(group.label);
      expect(translate('es', group.labelKey)).toBe(group.label);
    }
  });

  it('falls back to the Spanish label for unknown items', () => {
    expect(translateNavLabel('en', { id: 'nuevo', label: 'Nuevo' })).toBe('Nuevo');
  });

  it('defines Spanish and English labels for every navigation group and item', () => {
    const items = [
      ...PUBLIC_NAV_ITEMS,
      ...PUBLIC_HUB_NAV_ITEMS,
      ...FOOTER_LEGAL_ITEMS,
      ...PUBLIC_SEARCHABLE_PAGE_ITEMS,
    ];
    const spanishCatalog = MESSAGE_CATALOGS.es as Record<string, string>;
    const englishCatalog = MESSAGE_CATALOGS.en as Record<string, string>;
    const byId = new Map(items.map((item) => [item.id, item]));
    for (const item of byId.values()) {
      const key = `nav.item.${item.id}`;
      const spanish = spanishCatalog[key];
      const english = englishCatalog[key];
      expect(spanish, item.id).toBe(item.label);
      expect(english, item.id).toBeTruthy();
      expect(translateNavLabel('es', item)).toBe(item.label);
      expect(translateNavLabel('en', item)).toBe(english);
    }
    for (const group of PUBLIC_NAV_GROUPS) {
      expect(spanishCatalog[group.labelKey], group.id).toBe(group.label);
      expect(englishCatalog[group.labelKey], group.id).toBeTruthy();
      expect(translate('en', group.labelKey)).toBe(englishCatalog[group.labelKey]);
    }
    for (const id of [
      'map',
      'reports',
      'status',
      'actividad',
      'stats-evolucion',
      'destinations',
      'insights',
      'events',
      'compare',
      'planner',
    ]) {
      const key = `nav.item.${id}`;
      expect(spanishCatalog[key], id).toBeTruthy();
      expect(englishCatalog[key], id).toBeTruthy();
      expect(englishCatalog[key], id).not.toBe(spanishCatalog[key]);
    }
  });

  it('renders the footer in Spanish by default and in English under /en', () => {
    locationMock.mockReturnValue({ pathname: '/', publicHref: '/' });
    const es = renderToStaticMarkup(<Footer footerData={undefined} />);
    expect(es).toContain('Moverme');
    expect(es).toContain('Explorar');
    expect(es).toContain('Analizar');
    expect(es).toContain('Datos abiertos');
    expect(es).toContain('Preguntas frecuentes');
    expect(es).toContain('Datos abiertos vía');

    locationMock.mockReturnValue({ pathname: '/', publicHref: '/en' });
    const en = renderToStaticMarkup(<Footer footerData={undefined} />);
    expect(en).toContain('Get around');
    expect(en).toContain('Explore');
    expect(en).toContain('Analyze');
    expect(en).toContain('Open data');
    expect(en).toContain('Destinations');
    expect(en).toContain('Events');
    expect(en).toContain('Discoveries');
    expect(en).toContain('FAQ');
    expect(en).toContain('Open data via the');
    expect(en).not.toContain('Preguntas frecuentes');
  });
});

describe('language switcher', () => {
  it('links the English twin from a translated Spanish page', () => {
    locationMock.mockReturnValue({ pathname: '/metodologia', publicHref: '/metodologia' });
    const html = renderToStaticMarkup(<LanguageSwitcher />);
    expect(html).toContain('href="/en/metodologia"');
    expect(html.toLowerCase()).toContain('hreflang="en"');
  });

  it('links back to Spanish from the English page', () => {
    locationMock.mockReturnValue({ pathname: '/', publicHref: '/en' });
    expect(renderToStaticMarkup(<LanguageSwitcher />)).toContain('href="/"');

    locationMock.mockReturnValue({ pathname: '/metodologia', publicHref: '/en/metodologia' });
    expect(renderToStaticMarkup(<LanguageSwitcher />)).toContain('href="/metodologia"');
  });

  it('is a real alternate link with lang and hreflang, preserving query and hash', () => {
    locationMock.mockReturnValue({
      pathname: '/estadisticas/estaciones/12',
      publicHref: '/estadisticas/estaciones/12?tab=hoy#prediccion',
    });
    const html = renderToStaticMarkup(<LanguageSwitcher />);
    expect(html).toContain('href="/en/estadisticas/estaciones/12?tab=hoy#prediccion"');
    expect(html).toContain('rel="alternate"');
    expect(html).toContain('lang="en"');
    expect(html.toLowerCase()).toContain('hreflang="en"');
    expect(html.startsWith('<a ')).toBe(true);

    locationMock.mockReturnValue({
      pathname: '/estadisticas/estaciones/12',
      publicHref: '/en/estadisticas/estaciones/12?tab=hoy#prediccion',
    });
    const back = renderToStaticMarkup(<LanguageSwitcher />);
    expect(back).toContain('href="/estadisticas/estaciones/12?tab=hoy#prediccion"');
    expect(back).toContain('lang="es"');
  });

  it('renders nothing on routes without an English version', () => {
    locationMock.mockReturnValue({ pathname: '/dashboard', publicHref: '/dashboard' });
    expect(renderToStaticMarkup(<LanguageSwitcher />)).toBe('');
  });
});
