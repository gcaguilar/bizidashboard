// @vitest-environment jsdom

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { navigateMock } = vi.hoisted(() => ({ navigateMock: vi.fn() }));

vi.mock('@tanstack/react-router', async () => {
  const actual =
    await vi.importActual<typeof import('@tanstack/react-router')>('@tanstack/react-router');
  return {
    ...actual,
    useLocation: () => ({ pathname: '/' }),
    useNavigate: () => navigateMock,
  };
});

import { PublicSearchForm } from '@/app/_components/PublicSearchForm';

const STATIONS = [
  { id: '101', name: 'Plaza Aragón', bikesAvailable: 4 },
  { id: '102', name: 'Delicias Renfe', bikesAvailable: 0 },
];

describe('PublicSearchForm', () => {
  beforeEach(() => {
    navigateMock.mockReset();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('uses the provided stations without fetching /api/stations', () => {
    const fetchSpy = vi.fn(() => Promise.reject(new Error('no debería hacer fetch')));
    vi.stubGlobal('fetch', fetchSpy);

    render(<PublicSearchForm stations={STATIONS} />);

    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('suggests a station and navigates to its sheet', () => {
    render(<PublicSearchForm stations={STATIONS} />);
    const input = screen.getByRole('combobox');

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Plaza' } });
    fireEvent.mouseDown(screen.getByRole('option', { name: /Plaza Aragón/ }));

    expect(navigateMock).toHaveBeenCalledWith({ to: '/estadisticas/estaciones/101' });
  });

  it('renders the station or district placeholder by default', () => {
    render(<PublicSearchForm stations={STATIONS} />);
    const input = screen.getByRole('combobox');
    expect(input.getAttribute('placeholder')).toBe(
      'Busca una estación o barrio por nombre o ID',
    );
    expect(screen.getByText('Buscar estación o barrio')).toBeTruthy();
  });

  it('uses unique ids and coherent combobox/listbox ARIA attributes', () => {
    render(
      <>
        <PublicSearchForm stations={STATIONS} />
        <PublicSearchForm stations={STATIONS} />
      </>,
    );
    const inputs = screen.getAllByRole('combobox') as HTMLInputElement[];
    expect(inputs).toHaveLength(2);
    expect(inputs[0].id).not.toBe(inputs[1].id);
    expect(document.querySelectorAll(`label[for="${inputs[0].id}"]`)).toHaveLength(1);
    expect(document.querySelectorAll(`label[for="${inputs[1].id}"]`)).toHaveLength(1);

    fireEvent.focus(inputs[0]);
    fireEvent.change(inputs[0], { target: { value: 'Plaza' } });
    const listbox = screen.getByRole('listbox');
    expect(listbox.id).toBe(inputs[0].getAttribute('aria-controls'));
    expect(inputs[0].getAttribute('aria-expanded')).toBe('true');

    fireEvent.keyDown(inputs[0], { key: 'ArrowDown' });
    const option = screen.getByRole('option', { name: /Plaza Aragón/ });
    expect(option.id).toBe(inputs[0].getAttribute('aria-activedescendant'));
    expect(option.getAttribute('aria-selected')).toBe('true');
  });

  it('suggests districts with a badge and navigates to the district page', () => {
    render(<PublicSearchForm stations={[]} districts={[{ name: 'Delicias', slug: 'delicias' }]} />);
    const input = screen.getByRole('combobox');

    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: 'Del' } });

    const option = screen.getByRole('option', { name: /Delicias/ });
    expect(option.textContent).toContain('Barrio');
    fireEvent.mouseDown(option);

    expect(navigateMock).toHaveBeenCalledWith({ to: '/estadisticas/barrios/delicias' });
  });
});
