import { beforeEach, describe, expect, it, vi } from 'vitest';
import { localizeCoverageLabel } from '@/lib/i18n/reports';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

const buildMonthlyReportMock = vi.hoisted(() => vi.fn());
const loadPressCalendarMock = vi.hoisted(() => vi.fn());

vi.mock('@tanstack/react-start', () => {
  const createServerFn = () => {
    let validator: (input: unknown) => unknown = (input) => input;
    const builder = {
      validator: (next: (input: unknown) => unknown) => {
        validator = next;
        return builder;
      },
      handler: (fn: (context: { data: unknown }) => unknown) => async (options?: {
        data?: unknown;
      }) => fn({ data: validator(options?.data) }),
    };
    return builder;
  };
  return { createServerFn };
});

vi.mock('@/lib/monthly-report', () => ({
  buildMonthlyReport: buildMonthlyReportMock,
}));
vi.mock('@/lib/press-calendar.server', () => ({
  loadPressCalendar: loadPressCalendarMock,
}));

const storedSpanishReport = () =>
  buildMonthlyReportFixture({
    coverage: {
      monthKey: '2026-03',
      startAt: '2026-03-01T00:00:00.000Z',
      endAt: '2026-04-01T00:00:00.000Z',
      coveredDays: 30,
      expectedDays: 31,
      sampleCount: 1200,
      isClosed: true,
      isComplete: false,
      label: 'periodo incompleto',
    },
    comparison: {
      isComparable: true,
      periodLabel: 'mismos días del mes anterior',
      reason: 'Mes en curso comparado con los mismos días disponibles del mes anterior.',
      normalizedDemandRatio: 0.05,
      trend: 'mejora',
      previousMonthKey: '2026-02',
    },
    balance: {
      tone: 'up',
      headline: 'El uso creció un 5% frente a febrero de 2026.',
      detail: 'Se movieron más bicis y huecos en las estaciones que el mes anterior.',
    },
    summary:
      'La demanda mensual se mueve +5% vs mes previo y la ocupacion media se situa en 55% (+2%).',
    monthlyConclusions: [
      'El barrio con más horas con estaciones vacías o llenas es Delicias: 24% de las horas hubo estaciones vacías (sin bicis) y 20% llenas (sin huecos).',
    ],
    redistribution: {
      networkFrictionRate: 0.12,
      emptyHours: 300,
      fullHours: 250,
      rotation: 5200,
      ineffectiveStations: [],
      note: 'La base de datos no registra los movimientos de los operarios; medimos la redistribución por su efecto: cuánto movimiento hay en estaciones que siguen acumulando horas sin servicio.',
    },
  });

beforeEach(() => {
  buildMonthlyReportMock.mockReset();
  loadPressCalendarMock.mockReset();
  buildMonthlyReportMock.mockResolvedValue(storedSpanishReport());
  loadPressCalendarMock.mockResolvedValue({ events: [], unavailable: [] });
});

describe('reports month loader i18n', () => {
  it('defaults to Spanish and preserves the legacy string input', async () => {
    const { getReportMonthPageData } = await import('@/server-functions/informes-month');

    const data = await getReportMonthPageData({ data: '2026-03' });

    expect(data.report.summary).toContain('La demanda mensual se mueve');
    expect(data.report.coverage.label).toBe('periodo incompleto');
    expect(data.report.balance.headline).toBe(
      'El uso creció un 5% frente a febrero de 2026.',
    );
    expect(data.month).toBe('2026-03');
  });

  it('returns the English edition when the loader receives locale en', async () => {
    const { getReportMonthPageData } = await import('@/server-functions/informes-month');

    const data = await getReportMonthPageData({
      data: { month: '2026-03', locale: 'en' },
    });

    expect(data.report.summary).toBe(
      'The monthly demand moved +5% vs previous month and average occupancy stood at 55% (+2%).',
    );
    expect(localizeCoverageLabel(data.report.coverage.label, 'en')).toBe('incomplete period');
    expect(data.report.balance.headline).toBe('Usage grew by 5% compared with February 2026.');
    expect(data.report.monthlyConclusions[0]).toContain('The district with the most hours');
    expect(data.report.redistribution.note).toContain('The database does not record operator');
    // The raw cached Spanish payload is never modified.
    const cached = await buildMonthlyReportMock.mock.results[0]?.value;
    expect(cached.summary).toContain('La demanda mensual se mueve');
  });

  it('localizes the fallback report on loader failure', async () => {
    buildMonthlyReportMock.mockRejectedValue(new Error('boom'));
    const { getReportMonthPageData } = await import('@/server-functions/informes-month');

    const data = await getReportMonthPageData({
      data: { month: '2026-03', locale: 'en' },
    });

    expect(data.dataState).toBe('error');
    expect(data.monthRow).toBeNull();
    expect(data.report.balance.headline).toBe(
      'There is not a reliable comparison with the previous month yet.',
    );
    expect(data.report.summary).toContain('not enough data yet');
    expect(data.coverageState.state).toBe('no_data');
  });

  it('exposes provisional coverage state for a month still in progress', async () => {
    const base = storedSpanishReport();
    buildMonthlyReportMock.mockResolvedValue({
      ...base,
      coverage: { ...base.coverage, isClosed: false },
    });
    const { getReportMonthPageData } = await import('@/server-functions/informes-month');

    const data = await getReportMonthPageData({
      data: { month: '2026-03', locale: 'en' },
    });

    expect(data.coverageState.state).toBe('provisional');
    expect(data.coverageState.label).toBe('provisional');
    expect(data.coverageState.description).toContain('still in progress');
  });

  it('exposes insufficient coverage state when thresholds are not met', async () => {
    const base = storedSpanishReport();
    buildMonthlyReportMock.mockResolvedValue({
      ...base,
      coverage: { ...base.coverage, coveredDays: 3, isClosed: true },
      headline: { ...base.headline, coveredDays: 3, sampleCount: 12 },
    });
    const { getReportMonthPageData } = await import('@/server-functions/informes-month');

    const data = await getReportMonthPageData({
      data: { month: '2026-03', locale: 'es' },
    });

    expect(data.coverageState.state).toBe('insufficient');
    expect(data.coverageState.label).toBe('insuficiente');
  });
});
