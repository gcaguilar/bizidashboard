// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const { navigateMock, searchHeaderContentMock, trackEventMock, routeLocation } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
  searchHeaderContentMock: vi.fn(),
  trackEventMock: vi.fn(),
  routeLocation: { pathname: '/', publicHref: '/' },
}));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => routeLocation,
    useNavigate: () => navigateMock,
  };
});

vi.mock('@/server-functions/global-search', () => ({
  searchHeaderContent: searchHeaderContentMock,
}));

vi.mock('@/lib/analytics', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/analytics')>();
  return {
    ...actual,
    trackEvent: trackEventMock,
  };
});

import { HeaderSearch } from '@/components/HeaderSearch';

function renderHeaderSearch() {
  render(<HeaderSearch />);
  return screen.getByRole('button', { name: /^Buscar/ });
}

describe('HeaderSearch', () => {
  beforeEach(() => {
    navigateMock.mockReset();
    searchHeaderContentMock.mockReset();
    searchHeaderContentMock.mockResolvedValue([]);
    trackEventMock.mockClear();
    routeLocation.pathname = '/';
    routeLocation.publicHref = '/';
  });

  it('focuses the combobox when opened by pointer/tap and exposes accessible trigger state', async () => {
    const trigger = renderHeaderSearch();

    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(trigger).toHaveAccessibleName();
    expect(trigger.querySelector('[aria-hidden="true"]')?.textContent).toBe('🔍');

    fireEvent.click(trigger, { pointerType: 'touch' });

    const input = screen.getByRole('combobox');
    await waitFor(() => expect(input).toHaveFocus());
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(input).toHaveAttribute('placeholder');
    expect(input).toHaveAccessibleName();
  });

  it('opens and focuses the combobox from keyboard activation with Enter and Space', async () => {
    const trigger = renderHeaderSearch();
    trigger.focus();

    fireEvent.keyDown(trigger, { key: 'Enter' });

    const input = screen.getByRole('combobox');
    await waitFor(() => expect(input).toHaveFocus());

    fireEvent.keyDown(input, { key: 'Escape' });
    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole('combobox')).toBeNull();

    fireEvent.keyDown(trigger, { key: ' ' });
    const reopened = screen.getByRole('combobox');
    await waitFor(() => expect(reopened).toHaveFocus());
  });

  it('Escape closes the search, clears the query and restores focus to the magnifier', async () => {
    const trigger = renderHeaderSearch();

    fireEvent.click(trigger);
    const input = screen.getByRole('combobox');
    await waitFor(() => expect(input).toHaveFocus());

    fireEvent.change(input, { target: { value: 'pla' } });
    expect(input).toHaveValue('pla');

    fireEvent.keyDown(input, { key: 'Escape' });

    await waitFor(() => expect(trigger).toHaveFocus());
    expect(screen.queryByRole('combobox')).toBeNull();
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);
    expect(screen.getByRole('combobox')).toHaveValue('');
  });

  it('keeps a 44x44 mobile magnifier target while preserving the icon and visual style', () => {
    const trigger = renderHeaderSearch();

    expect(trigger).toHaveClass('min-h-11', 'min-w-11', 'justify-center', 'p-0');
    expect(trigger).toHaveClass('rounded-lg', 'text-[var(--muted)]', 'focus-visible:ring-2');
    expect(trigger).toHaveClass('lg:min-h-9', 'lg:min-w-0', 'lg:px-2', 'lg:py-1');
    expect(trigger).toHaveTextContent('🔍');
  });
});
