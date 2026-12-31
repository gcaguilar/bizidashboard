// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

vi.mock('@tanstack/react-router', () => ({
  useLocation: () => ({ pathname: '/', publicHref: '/' }),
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
});
