// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { locationState } = vi.hoisted(() => ({
  locationState: { pathname: '/', publicHref: '/' },
}));

vi.mock('@tanstack/react-router', () => ({
  useLocation: () => locationState,
}));

vi.mock('@/lib/instance-context', () => ({
  useInstanceConfig: () => ({
    brandName: 'Datos Bizi',
    features: { biciradarPromo: true, mcp: true },
    districts: true,
  }),
}));

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    ctaEvent: _ctaEvent,
    ...props
  }: {
    children: React.ReactNode;
    href: string;
    ctaEvent?: unknown;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

vi.mock('@/components/HeaderSearch', () => ({
  HeaderSearch: () => (
    <button type="button" aria-label="Buscar">
      🔍
    </button>
  ),
}));

vi.mock('@/app/dashboard/_components/ThemeToggleButton', () => ({
  ThemeToggleButton: () => (
    <button type="button" aria-label="Cambiar tema">
      ◌
    </button>
  ),
}));

vi.mock('@/components/LanguageSwitcher', () => ({
  LanguageSwitcher: () => null,
}));

vi.mock('@/components/HeaderSession', () => ({
  HeaderSession: () => null,
}));

const { default: Header } = await import('@/components/Header');

beforeEach(() => {
  locationState.pathname = '/';
  locationState.publicHref = '/';
});

afterEach(() => {
  cleanup();
});

describe('Header mobile', () => {
  it('gives the hamburger menu a 44x44 touch target and keeps its icons', () => {
    render(<Header />);

    const openMenu = screen.getByRole('button', { name: 'Abrir menú de navegación' });
    expect(openMenu.className).toContain('!h-11');
    expect(openMenu.className).toContain('!w-11');
    expect(openMenu.className).toContain('!min-h-11');
    expect(openMenu.className).toContain('!min-w-11');
    expect(openMenu.textContent).toBe('☰');
    expect(openMenu.getAttribute('aria-expanded')).toBe('false');
    expect(openMenu.getAttribute('aria-controls')).toBe('mobile-nav-panel');

    fireEvent.click(openMenu);

    const closeMenu = screen.getByRole('button', { name: 'Cerrar menú de navegación' });
    expect(closeMenu.textContent).toBe('✕');
    expect(closeMenu.getAttribute('aria-expanded')).toBe('true');
    expect(document.getElementById('mobile-nav-panel')).not.toBeNull();

    fireEvent.click(closeMenu);

    expect(document.getElementById('mobile-nav-panel')).toBeNull();
  });

  it('tightens mobile header spacing so search and theme fit at 320/390px', () => {
    render(<Header />);

    const headerInner = screen.getByRole('banner').firstElementChild;
    expect(headerInner?.className).toContain('gap-1.5 px-2 py-2');
    expect(headerInner?.className).toContain('sm:gap-2 sm:px-3 sm:py-3');

    const openMenu = screen.getByRole('button', { name: 'Abrir menú de navegación' });
    expect(openMenu.parentElement?.className).toContain('gap-1 sm:gap-2');

    fireEvent.click(openMenu);

    const mobileNav = document.querySelector('#mobile-nav-panel nav');
    expect(mobileNav?.className).toContain('px-2 py-3');
    expect(mobileNav?.className).toContain('sm:px-3');
  });

  it('renders the four groups, marks the active link and closes with Escape', () => {
    locationState.pathname = '/estadisticas/barrios/centro';
    locationState.publicHref = '/estadisticas/barrios/centro';
    render(<Header />);

    const openMenu = screen.getByRole('button', { name: 'Abrir menú de navegación' });
    fireEvent.click(openMenu);

    const panel = document.getElementById('mobile-nav-panel');
    expect(panel).not.toBeNull();
    expect(panel?.className).toContain('overflow-y-auto');
    expect(panel?.className).toContain('max-h-[calc(100dvh-3.75rem)]');

    for (const label of ['Moverme', 'Explorar', 'Analizar', 'Datos abiertos']) {
      expect(screen.getByRole('heading', { name: label })).toBeTruthy();
    }

    const barrios = screen.getByRole('link', { name: 'Barrios' });
    expect(barrios.getAttribute('aria-current')).toBe('page');
    expect(barrios.className).toContain('min-h-11');

    const closeMenu = screen.getByRole('button', { name: 'Cerrar menú de navegación' });
    barrios.focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(document.getElementById('mobile-nav-panel')).toBeNull();
    expect(document.activeElement).toBe(closeMenu);
  });

  it('closes the mobile panel when a destination is clicked', () => {
    render(<Header />);
    fireEvent.click(screen.getByRole('button', { name: 'Abrir menú de navegación' }));
    fireEvent.click(screen.getByRole('link', { name: 'Mapa' }));
    expect(document.getElementById('mobile-nav-panel')).toBeNull();
  });
});

describe('Header desktop groups', () => {
  it('opens a group, marks its active item and closes it with Escape', () => {
    locationState.pathname = '/dashboard';
    locationState.publicHref = '/dashboard';
    render(<Header />);

    const moving = screen.getByRole('button', { name: 'Moverme' });
    expect(moving.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(moving);
    expect(moving.getAttribute('aria-expanded')).toBe('true');

    const map = screen.getByRole('link', { name: 'Mapa' });
    expect(map.getAttribute('aria-current')).toBe('page');

    map.focus();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(moving.getAttribute('aria-expanded')).toBe('false');
    expect(screen.queryByRole('link', { name: 'Mapa' })).toBeNull();
    expect(document.activeElement).toBe(moving);
  });

  it('exposes the approved item labels inside each desktop group', () => {
    render(<Header />);
    const expected: Array<[string, string, string[]]> = [
      ['moving', 'Moverme', ['Mapa', 'Estaciones', 'Destinos', 'Planificar', 'BiciRadar']],
      [
        'explore',
        'Explorar',
        ['Barrios', 'Horarios', 'Evolución', 'Descubrimientos', 'Acontecimientos'],
      ],
      [
        'analyze',
        'Analizar',
        ['Informes', 'Comparador', 'Redistribución', 'Estado', 'Actividad'],
      ],
      [
        'openData',
        'Datos abiertos',
        ['API', 'Metodología', 'Prensa', 'Sobre', 'Contacto', 'Conector MCP'],
      ],
    ];

    for (const [groupId, group, items] of expected) {
      fireEvent.click(screen.getByRole('button', { name: group }));
      const panel = document.getElementById(`desktop-nav-group-${groupId}`);
      expect(panel).not.toBeNull();
      for (const item of items) {
        expect(panel?.textContent).toContain(item);
      }
      fireEvent.keyDown(document, { key: 'Escape' });
    }
  });
});
