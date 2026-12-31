// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { routeLocation } = vi.hoisted(() => ({
  routeLocation: { pathname: '/', publicHref: '/' },
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => routeLocation,
  };
});

import { ThemeToggleButton } from '@/app/dashboard/_components/ThemeToggleButton';
import { THEME_STORAGE_KEY } from '@/lib/theme-preference';

type MediaListener = (event: MediaQueryListEvent) => void;

let systemDark = false;
const mediaListeners = new Set<MediaListener>();

function installMatchMedia() {
  const query = {
    get matches() {
      return systemDark;
    },
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener: (_type: string, listener: MediaListener) => {
      mediaListeners.add(listener);
    },
    removeEventListener: (_type: string, listener: MediaListener) => {
      mediaListeners.delete(listener);
    },
    addListener: (listener: MediaListener) => {
      mediaListeners.add(listener);
    },
    removeListener: (listener: MediaListener) => {
      mediaListeners.delete(listener);
    },
    dispatchEvent: () => true,
  } as unknown as MediaQueryList;

  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn(() => query),
  });
}

function setSystemDark(value: boolean) {
  systemDark = value;
  act(() => {
    for (const listener of [...mediaListeners]) {
      listener({ matches: value, media: '(prefers-color-scheme: dark)' } as MediaQueryListEvent);
    }
  });
}

function resetDomTheme() {
  const root = document.documentElement;
  root.className = '';
  root.removeAttribute('data-theme');
  root.style.colorScheme = '';
}

beforeEach(() => {
  localStorage.clear();
  resetDomTheme();
  routeLocation.pathname = '/';
  routeLocation.publicHref = '/';
  systemDark = false;
  mediaListeners.clear();
  installMatchMedia();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  resetDomTheme();
  localStorage.clear();
});

describe('ThemeToggleButton', () => {
  it('follows the system preference in auto mode without persisting a choice', () => {
    systemDark = true;
    document.documentElement.className = 'light stale';
    document.documentElement.setAttribute('data-theme', 'stale');

    render(<ThemeToggleButton />);

    const root = document.documentElement;
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('light')).toBe(false);
    expect(root.classList.contains('stale')).toBe(true);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();

    const toggle = screen.getByRole('button', { name: 'Cambiar tema a claro' });
    expect(toggle.getAttribute('title')).toBe('Cambiar tema a claro');
    expect(toggle.textContent).toContain('☀');
  });

  it('reacts to system preference changes only while no explicit choice is stored', () => {
    render(<ThemeToggleButton />);
    const root = document.documentElement;

    expect(root.classList.contains('light')).toBe(true);
    expect(root.classList.contains('dark')).toBe(false);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.style.colorScheme).toBe('light');

    setSystemDark(true);
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('light')).toBe(false);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.style.colorScheme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Cambiar tema a claro' })).toBeTruthy();
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBeNull();

    setSystemDark(false);
    expect(root.classList.contains('light')).toBe(true);
    expect(root.classList.contains('dark')).toBe(false);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.style.colorScheme).toBe('light');
  });

  it('toggles mutually exclusive light/dark classes, coherent data-theme and colorScheme, and persists', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'dark');
    document.documentElement.classList.add('light', 'keep-me');

    render(<ThemeToggleButton />);
    const root = document.documentElement;

    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('light')).toBe(false);
    expect(root.classList.contains('keep-me')).toBe(true);
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.style.colorScheme).toBe('dark');

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar tema a claro' }));
    expect(root.classList.contains('light')).toBe(true);
    expect(root.classList.contains('dark')).toBe(false);
    expect(root.getAttribute('data-theme')).toBe('light');
    expect(root.style.colorScheme).toBe('light');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
    expect(screen.getByRole('button', { name: 'Cambiar tema a oscuro' }).getAttribute('title'))
      .toBe('Cambiar tema a oscuro');

    fireEvent.click(screen.getByRole('button', { name: 'Cambiar tema a oscuro' }));
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('light')).toBe(false);
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.style.colorScheme).toBe('dark');
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');

    setSystemDark(false);
    expect(root.classList.contains('dark')).toBe(true);
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.style.colorScheme).toBe('dark');
  });

  it('honors the legacy storage key and keeps it as fallback', () => {
    localStorage.setItem('theme', 'dark');

    render(<ThemeToggleButton />);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(document.documentElement.getAttribute('data-theme')).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('synchronizes theme changes from other tabs including returning to auto', () => {
    localStorage.setItem(THEME_STORAGE_KEY, 'light');
    render(<ThemeToggleButton />);
    const root = document.documentElement;

    act(() => {
      localStorage.setItem(THEME_STORAGE_KEY, 'dark');
      window.dispatchEvent(new Event('storage'));
    });

    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('light')).toBe(false);
    expect(root.getAttribute('data-theme')).toBe('dark');
    expect(root.style.colorScheme).toBe('dark');
    expect(screen.getByRole('button', { name: 'Cambiar tema a claro' })).toBeTruthy();

    systemDark = true;
    act(() => {
      localStorage.removeItem(THEME_STORAGE_KEY);
      localStorage.removeItem('theme');
      window.dispatchEvent(new Event('storage'));
    });

    expect(root.classList.contains('dark')).toBe(true);
    expect(root.classList.contains('light')).toBe(false);
    expect(root.hasAttribute('data-theme')).toBe(false);
    expect(root.style.colorScheme).toBe('dark');
  });

  it('translates accessible label and title in Spanish and English', () => {
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/en';

    render(<ThemeToggleButton />);

    const englishToggle = screen.getByRole('button', { name: 'Change theme to dark' });
    expect(englishToggle.getAttribute('title')).toBe('Change theme to dark');
    fireEvent.click(englishToggle);
    expect(screen.getByRole('button', { name: 'Change theme to light' }).getAttribute('title'))
      .toBe('Change theme to light');
  });

  it('uses a 44px mobile target with a 40px desktop target and keeps the glyph unchanged', () => {
    const { unmount } = render(<ThemeToggleButton />);
    const toggle = screen.getByRole('button', { name: 'Cambiar tema a oscuro' });
    const icon = toggle.querySelector('[aria-hidden="true"]');

    for (const token of ['!h-11', '!w-11', '!min-h-11', '!min-w-11']) {
      expect(toggle.classList.contains(token)).toBe(true);
    }
    for (const token of ['md:!h-10', 'md:!w-10', 'md:!min-h-10', 'md:!min-w-10']) {
      expect(toggle.classList.contains(token)).toBe(true);
    }
    expect(icon?.textContent).toBe('☾');
    expect(icon?.className).toBe('text-sm leading-none');
    unmount();
  });
});
