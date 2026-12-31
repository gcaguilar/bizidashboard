// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import type {
  InteractiveComparisonData,
  InteractiveComparisonOption,
} from '@/lib/comparison-hub';

const { navigateMock } = vi.hoisted(() => ({
  navigateMock: vi.fn(),
}));

vi.mock('@tanstack/react-router', async () => {
  const actual = await vi.importActual<typeof import('@tanstack/react-router')>(
    '@tanstack/react-router',
  );
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

vi.mock('@/app/_components/TrackedLink', () => ({
  TrackedLink: ({
    children,
    href,
    className,
  }: {
    children: ReactNode;
    href?: string;
    className?: string;
  }) => (
    <a href={href} className={className}>
      {children}
    </a>
  ),
}));

vi.mock('@/app/comparar/_components/CompareEntitySelect', () => ({
  CompareEntitySelect: ({
    id,
    ariaLabel,
    options,
    value,
    onValueChange,
  }: {
    id?: string;
    ariaLabel: string;
    options: InteractiveComparisonOption[];
    value: string;
    onValueChange: (id: string) => void;
  }) => (
    <select
      id={id}
      aria-label={ariaLabel}
      value={value}
      onChange={(event) => onValueChange(event.target.value)}
    >
      {options.map((option) => (
        <option key={option.id} value={option.id}>
          {option.label}
        </option>
      ))}
    </select>
  ),
}));

import {
  compareSearchSchema,
  parseCompareSearch,
  buildInitialCompareState,
  resolveCompareOption,
  swapCompareSelection,
} from '@/app/comparar/_components/compare-model';
import { CompareVisualComparison } from '@/app/comparar/_components/CompareVisualComparison';
import { CompareVerdictHero } from '@/app/comparar/_components/CompareVerdictHero';
import { InteractiveComparePanel } from '@/app/comparar/_components/InteractiveComparePanel';

function option(
  id: string,
  label: string,
  overrides: Partial<InteractiveComparisonOption> = {},
): InteractiveComparisonOption {
  return {
    id,
    label,
    href: `/estadisticas/estaciones/${id}`,
    primaryLabel: 'Giro',
    primaryValue: 12,
    primaryDisplay: '12 pts',
    secondaryLabel: 'Snapshot',
    secondaryDisplay: '8/20 bicis',
    tertiaryLabel: 'Horas sin servicio',
    tertiaryDisplay: '1 h',
    metrics: [
      { key: 'bikes', label: 'Bicis disponibles (media)', value: '8 bicis' },
      { key: 'availability', label: 'Horas sin servicio', value: '1 h' },
    ],
    bands: [
      {
        id: 'morning',
        label: 'Mañana',
        rangeLabel: '08–11 h',
        avgBikes: 8,
        avgAnchors: 12,
        sampleCount: 10,
        status: 'green',
        peakHour: null,
      },
      {
        id: 'afternoon',
        label: 'Tarde',
        rangeLabel: '16–19 h',
        avgBikes: 5,
        avgAnchors: 15,
        sampleCount: 8,
        status: 'amber',
        peakHour: 18,
      },
    ],
    reliabilityScore: 0.9,
    lat: 41.65,
    lon: -0.88,
    ...overrides,
  };
}

const stationA = option('101', 'Plaza España (101)', {
  primaryValue: 20,
  primaryDisplay: '20 pts',
  metrics: [
    { key: 'bikes', label: 'Bicis disponibles (media)', value: '10 bicis' },
    { key: 'anchors', label: 'Huecos libres (media)', value: '8 huecos' },
    { key: 'availability', label: 'Horas sin servicio', value: '1 h' },
  ],
});
const stationB = option('270', '22- Delicias Llegadas (270)', {
  primaryValue: 14,
  primaryDisplay: '14 pts',
  reliabilityScore: 0.6,
  metrics: [
    { key: 'availability', label: 'Horas sin servicio', value: '5 h' },
  ],
  bands: [
    {
      id: 'morning',
      label: 'Mañana',
      rangeLabel: '08–11 h',
      avgBikes: 3,
      avgAnchors: 17,
      sampleCount: 12,
      status: 'amber',
      peakHour: 8,
    },
    {
      id: 'afternoon',
      label: 'Tarde',
      rangeLabel: '16–19 h',
      avgBikes: 6,
      avgAnchors: 14,
      sampleCount: 9,
      status: 'green',
      peakHour: null,
    },
  ],
});
const stationC = option('102', 'Paraninfo (102)');

const centro = option('centro', 'Centro', {
  href: '/estadisticas/barrios/centro',
  primaryLabel: 'Giro medio',
});
const casco = option('casco-historico', 'Casco Histórico', {
  href: '/estadisticas/barrios/casco-historico',
  primaryLabel: 'Giro medio',
});
const cityAverage = option('city-average', 'Media de Zaragoza', {
  href: '/estadisticas/barrios',
  kind: 'city-average',
  primaryLabel: 'Giro medio',
});

const periodToday = option('today', 'Hoy', {
  href: '/dashboard/conclusiones',
  primaryLabel: 'Demanda media',
});
const periodLastWeek = option('same-weekday-last-week', 'Mismo día de la semana anterior', {
  href: '/dashboard/conclusiones',
  primaryLabel: 'Demanda media',
});

const data: InteractiveComparisonData = {
  defaultDimensionId: 'stations',
  dimensions: [
    {
      id: 'stations',
      label: 'Estaciones',
      description: 'Compara dos estaciones.',
      primary: true,
      defaultLeftId: '101',
      defaultRightId: '102',
      options: [stationA, stationB, stationC],
    },
    {
      id: 'districts',
      label: 'Barrios',
      description: 'Compara dos barrios.',
      primary: true,
      defaultLeftId: 'centro',
      defaultRightId: 'casco-historico',
      options: [cityAverage, centro, casco],
    },
    {
      id: 'periods',
      label: 'Periodos',
      description: 'Compara periodos.',
      options: [periodToday, periodLastWeek],
      defaultLeftId: 'today',
      defaultRightId: 'same-weekday-last-week',
      scopes: [
        {
          id: 'city',
          label: 'Toda la red',
          options: [periodToday, periodLastWeek],
          defaultLeftId: 'today',
          defaultRightId: 'same-weekday-last-week',
        },
        {
          id: 'centro',
          label: 'Centro',
          options: [periodToday, periodLastWeek],
          defaultLeftId: 'today',
          defaultRightId: 'same-weekday-last-week',
        },
      ],
    },
  ],
  presets: [],
};

beforeEach(() => {
  navigateMock.mockReset();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe('compare URL validation and preload (phase 11)', () => {
  it('accepts numeric station ids 101/270 without a 500 and normalizes arrays/numbers', () => {
    expect(
      compareSearchSchema.parse({
        dimension: 'stations',
        left: 101,
        right: 270,
      }),
    ).toEqual({
      dimension: 'stations',
      left: '101',
      right: '270',
    });
    expect(parseCompareSearch({ left: 101, right: 270 })).toEqual({
      left: '101',
      right: '270',
    });
    expect(parseCompareSearch({ left: ['101', '102'], right: { bad: true }, scope: null })).toEqual({
      left: '101',
    });
    expect(parseCompareSearch({ left: true, right: Number.NaN })).toEqual({});
    expect(parseCompareSearch(null)).toEqual({});

    const routeSource = readFileSync(
      path.join(process.cwd(), 'src/app/comparar.tsx'),
      'utf8',
    );
    expect(routeSource).toContain('validateSearch: compareSearchSchema');
  });

  it('preloads station and district cards by id or name, including 101/270 regression', () => {
    const byIds = buildInitialCompareState(data, {
      dimensionId: 'stations',
      leftId: 101,
      rightId: 270,
    });
    expect(byIds.activeDimensionId).toBe('stations');
    expect(byIds.selectionState.stations).toEqual({ leftId: '101', rightId: '270' });

    const byNames = buildInitialCompareState(data, {
      dimensionId: 'stations',
      leftId: 'Plaza Espana',
      rightId: '22- Delicias Llegadas',
    });
    expect(byNames.selectionState.stations).toEqual({ leftId: '101', rightId: '270' });

    const districtsByName = buildInitialCompareState(data, {
      dimensionId: 'districts',
      leftId: 'Centro',
      rightId: 'Casco Historico',
    });
    expect(districtsByName.selectionState.districts).toEqual({
      leftId: 'centro',
      rightId: 'casco-historico',
    });
    expect(
      resolveCompareOption(data.dimensions[0]!.options, 'Paraninfo', 0)?.id,
    ).toBe('102');
  });

  it('preloads period scope and selection from URL by id or name and swaps sides', () => {
    const initial = buildInitialCompareState(data, {
      dimensionId: 'periods',
      scopeId: 'Centro',
      leftId: 'Hoy',
      rightId: 'Mismo día de la semana anterior',
    });
    expect(initial.activeDimensionId).toBe('periods');
    expect(initial.scopeId).toBe('centro');
    expect(initial.selectionState.periods).toEqual({
      leftId: 'today',
      rightId: 'same-weekday-last-week',
    });
    expect(swapCompareSelection(initial.selectionState.periods!)).toEqual({
      leftId: 'same-weekday-last-week',
      rightId: 'today',
    });
  });

  it('renders preloaded A/B cards, shareable URL, swap control and accessible visual comparison', () => {
    const markup = renderToStaticMarkup(
      <InteractiveComparePanel
        data={data}
        initialQuery={{ dimensionId: 'stations', leftId: 101, rightId: 270 }}
      />,
    );

    expect(markup).toContain('Plaza España (101)');
    expect(markup).toContain('22- Delicias Llegadas (270)');
    expect(markup).toContain('Comparación gráfica');
    expect(markup).toContain('role="img"');
    expect(markup).toContain('<table');
    expect(markup).toContain('Datos de la comparación seleccionada');
    expect(markup).toContain('Evolución por franjas');
    expect(markup).toContain('Evolución de bicis disponibles: Plaza España (101) frente a 22- Delicias Llegadas (270)');
    expect(markup).toContain('Normalización');
    expect(markup).toContain('Sentido de las métricas');
    expect(markup).toContain('Sin ganador único');
    expect(markup).toContain('Lectura orientativa: no hay un ganador único');
    expect(markup).toContain('aria-label="Intercambiar lado A y lado B"');
    expect(markup).toContain('/comparar?dimension=stations&amp;left=101&amp;right=270');

    const byNameMarkup = renderToStaticMarkup(
      <InteractiveComparePanel
        data={data}
        initialQuery={{ dimensionId: 'stations', leftId: 'Plaza España', rightId: 'Paraninfo' }}
      />,
    );
    expect(byNameMarkup).toContain('/comparar?dimension=stations&amp;left=101&amp;right=102');
    expect(byNameMarkup).toContain('Paraninfo (102)');
  });

  it('shows scoped period selection in the shareable URL', () => {
    const markup = renderToStaticMarkup(
      <InteractiveComparePanel
        data={data}
        initialQuery={{
          dimensionId: 'periods',
          scopeId: 'centro',
          leftId: 'today',
          rightId: 'same-weekday-last-week',
        }}
      />,
    );
    expect(markup).toContain('Hoy');
    expect(markup).toContain('Mismo día de la semana anterior');
    expect(markup).toContain('/comparar?dimension=periods&amp;left=today&amp;right=same-weekday-last-week&amp;scope=centro');
  });

  it('handles missing evolution data explicitly and supports English copy', () => {
    const withoutBands = { ...stationA, bands: undefined };
    const es = renderToStaticMarkup(
      <CompareVisualComparison left={withoutBands} right={{ ...stationB, bands: undefined }} />,
    );
    expect(es).toContain('No hay serie por franjas horarias disponible para esta comparación');
    expect(es).not.toContain('Evolución de bicis disponibles:');

    const en = renderToStaticMarkup(
      <CompareVisualComparison left={stationA} right={stationB} locale="en" />,
    );
    expect(en).toContain('Visual comparison');
    expect(en).toContain('Normalization');
    expect(en).toContain('Metric direction');
    expect(en).toContain('No single winner');

    const enVerdict = renderToStaticMarkup(
      <CompareVerdictHero
        verdict={{
          emoji: '💡',
          headline: 'Plaza España has more rotation',
          detail: 'Detail',
          recommendation: '',
          tone: 'neutral',
        }}
        locale="en"
      />,
    );
    expect(enVerdict).toContain('Orientation reading: there is no single winner');
  });
});

describe('compare swap interaction', () => {
  it('swaps A/B selection and updates the shareable URL', () => {
    render(
      <InteractiveComparePanel
        data={data}
        initialQuery={{ dimensionId: 'stations', leftId: 101, rightId: 270 }}
      />,
    );
    const selects = screen.getAllByRole('combobox') as HTMLSelectElement[];
    expect(selects[0]?.value).toBe('101');
    expect(selects[1]?.value).toBe('270');
    expect(screen.getByText('/comparar?dimension=stations&left=101&right=270')).toBeTruthy();

    fireEvent.click(
      screen.getByRole('button', { name: 'Intercambiar lado A y lado B' }),
    );

    expect(selects[0]?.value).toBe('270');
    expect(selects[1]?.value).toBe('101');
    expect(screen.getByText('/comparar?dimension=stations&left=270&right=101')).toBeTruthy();
    expect(navigateMock).toHaveBeenCalledWith(
      expect.objectContaining({
        to: '/comparar',
        search: expect.objectContaining({
          dimension: 'stations',
          left: '270',
          right: '101',
        }),
      }),
    );
  });
});
