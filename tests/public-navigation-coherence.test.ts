import { describe, expect, it } from 'vitest';
import {
  FOOTER_LEGAL_ITEMS,
  FOOTER_NAV_GROUPS,
  FOOTER_NAV_SECTIONS,
  PUBLIC_HUB_NAV_ITEMS,
  PUBLIC_NAV_GROUPS,
  PUBLIC_NAV_ITEMS,
  PUBLIC_SEARCHABLE_PAGE_ITEMS,
  getVisiblePublicNavGroups,
  type PublicNavGroup,
} from '@/lib/public-navigation';

describe('public navigation coherence', () => {
  it('groups the public navigation into the four approved themes', () => {
    expect(PUBLIC_NAV_GROUPS.map((group) => group.id)).toEqual([
      'moving',
      'explore',
      'analyze',
      'openData',
    ]);
    expect(PUBLIC_NAV_GROUPS.map((group) => group.label)).toEqual([
      'Moverme',
      'Explorar',
      'Analizar',
      'Datos abiertos',
    ]);
    expect(PUBLIC_NAV_GROUPS.map((group) => group.items.map((item) => item.label))).toEqual([
      ['Mapa', 'Estaciones', 'Destinos', 'Planificar', 'BiciRadar'],
      ['Barrios', 'Horarios', 'Evolución', 'Descubrimientos', 'Acontecimientos'],
      ['Informes', 'Archivo histórico', 'Comparador', 'Redistribución', 'Estado', 'Actividad'],
      ['API', 'Metodología', 'Prensa', 'Sobre', 'Contacto', 'Conector MCP'],
    ]);
    expect(PUBLIC_NAV_ITEMS).toEqual(PUBLIC_NAV_GROUPS.flatMap((group) => group.items));
  });

  it('keeps the approved destinations and separated hubs', () => {
    const hrefById = new Map(PUBLIC_NAV_ITEMS.map((item) => [item.id, item.href]));
    expect(hrefById.get('map')).toBe('/dashboard');
    expect(hrefById.get('stats-estaciones')).toBe('/estadisticas/estaciones');
    expect(hrefById.get('destinations')).toBe('/destinos');
    expect(hrefById.get('planner')).toBe('/planificar');
    expect(hrefById.get('biciradar')).toBe('/biciradar');
    expect(hrefById.get('barrios')).toBe('/estadisticas/barrios');
    expect(hrefById.get('horarios')).toBe('/estadisticas/horarios');
    expect(hrefById.get('stats-evolucion')).toBe('/estadisticas/evolucion');
    expect(hrefById.get('insights')).toBe('/descubre');
    expect(hrefById.get('events')).toBe('/eventos');
    expect(hrefById.get('reports')).toBe('/informes');
    expect(hrefById.get('compare')).toBe('/comparar');
    expect(hrefById.get('redistribucion')).toBe('/estadisticas/redistribucion');
    expect(hrefById.get('status')).toBe('/estado');
    expect(hrefById.get('actividad')).toBe('/estadisticas/viajes');
    expect(hrefById.get('data')).toBe('/developers');
    expect(hrefById.get('methodology')).toBe('/metodologia');
    expect(hrefById.get('prensa')).toBe('/prensa');
    expect(hrefById.get('about')).toBe('/about');
    expect(hrefById.get('contacto')).toBe('/contacto');
    expect(hrefById.get('mcp')).toBe('/mcp');
    expect(PUBLIC_HUB_NAV_ITEMS.map((item) => item.href)).toEqual([
      '/estadisticas',
      '/explorar',
    ]);
    expect(FOOTER_NAV_GROUPS).toEqual(PUBLIC_NAV_GROUPS.map((group) => group.items));
    expect(FOOTER_NAV_SECTIONS).toEqual(PUBLIC_NAV_GROUPS);
  });

  it('every navigation destination is also reachable from the footer', () => {
    const footerHrefs = new Set([
      ...FOOTER_NAV_GROUPS.flat().map((item) => item.href),
      ...PUBLIC_HUB_NAV_ITEMS.map((item) => item.href),
      ...FOOTER_LEGAL_ITEMS.map((item) => item.href),
    ]);
    for (const item of PUBLIC_NAV_ITEMS) {
      expect(footerHrefs.has(item.href), item.href).toBe(true);
    }
    for (const item of PUBLIC_HUB_NAV_ITEMS) {
      expect(footerHrefs.has(item.href), item.href).toBe(true);
    }
  });

  it('keeps group destinations and hubs searchable without duplicates', () => {
    const searchable = PUBLIC_SEARCHABLE_PAGE_ITEMS.map((item) => item.href);
    expect(new Set(searchable).size).toBe(searchable.length);
    for (const item of [...PUBLIC_NAV_ITEMS, ...PUBLIC_HUB_NAV_ITEMS]) {
      expect(searchable, item.href).toContain(item.href);
    }
  });

  it('does not repeat an href inside the header or footer groups', () => {
    const headerHrefs = PUBLIC_NAV_ITEMS.map((item) => item.href);
    expect(new Set(headerHrefs).size).toBe(headerHrefs.length);

    const footerHrefs = FOOTER_NAV_GROUPS.flat().map((item) => item.href);
    expect(new Set(footerHrefs).size).toBe(footerHrefs.length);
  });

  it('filters instance features and districts and hides empty groups', () => {
    const visible = getVisiblePublicNavGroups({
      features: { biciradarPromo: false, mcp: false },
      districts: null,
    });
    const ids = visible.flatMap((group) => group.items.map((item) => item.id));
    expect(ids).not.toContain('biciradar');
    expect(ids).not.toContain('mcp');
    expect(ids).not.toContain('barrios');
    expect(ids).toContain('map');
    expect(ids).toContain('data');

    const onlyMcp: PublicNavGroup = {
      id: 'openData',
      label: 'Datos abiertos',
      labelKey: 'nav.group.openData',
      items: [PUBLIC_NAV_GROUPS[3].items.find((item) => item.id === 'mcp')!],
    };
    expect(
      getVisiblePublicNavGroups(
        { features: { biciradarPromo: true, mcp: false }, districts: true },
        [onlyMcp]
      )
    ).toEqual([]);
  });
});
