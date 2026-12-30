import { describe, expect, it } from 'vitest';
import { DEFAULT_LOCALE } from '@/lib/i18n/locales';
import {
  buildLocalizedReportBalance,
  localizeComparisonPeriodLabel,
  localizeComparisonReason,
  localizeCoverageLabel,
  localizeMonthlyReport,
  localizeMonthlyReportForExport,
  localizeReportEventCategory,
  localizeServiceCause,
  reportMessages,
  translateReport,
} from '@/lib/i18n/reports';
import { buildReportBalance } from '@/lib/report-balance';
import { validSealedReport } from '@/lib/monthly-report-validation';
import type { MonthlyReport } from '@/lib/monthly-report-types';
import { buildFallbackMonthlyReport } from '@/lib/shared-data-fallbacks';
import { buildMonthlyReportFixture } from '@tests/helpers/monthly-report-fixture';

function placeholders(value: string): string[] {
  return (value.match(/\{\w+\}/g) ?? []).sort();
}

function buildSpanishStoredReport(overrides: Partial<MonthlyReport> = {}): MonthlyReport {
  return buildMonthlyReportFixture({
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
    highlights: [
      { title: 'Demanda del mes', detail: '5200 puntos en marzo de 2026 (+5% vs mes previo).' },
      { title: 'Ocupación media del mes', detail: '55% en marzo de 2026 (+2%).' },
      {
        title: 'Cobertura histórica',
        detail: '400 días con datos y 120 estaciones activas cubiertas.',
      },
      {
        title: 'Estación con mayor presion',
        detail: 'Estación 105 lidera el promedio diario de demanda (índice 42).',
      },
      {
        title: 'Patrón semanal',
        detail:
          'La red rinde más entre semana, con 120.0 puntos medios al día frente a 90.0 en fin de semana.',
      },
    ],
    recommendations: [
      'Refuerza la redistribución preventiva para absorber el incremento de demanda del mes.',
      'La ocupación media se mantiene equilibrada; conviene centrar recursos en estaciones con picos abruptos de demanda.',
      'Monitoriza diariamente Estación 105 y Estación 106 como puntos de mayor friccion potencial.',
      'Refuerza seguimiento y redistribución en torno a las 09:00, la franja con mayor intensidad reciente.',
      'Dimensiona el operativo principal para días laborables y reserva ajustes más ligeros para sabados y domingos.',
    ],
    monthlyConclusions: [
      'Los lunes entre las 09:00–10:00 es cuando la red está más llena (80% de ocupación media).',
      'El barrio con más horas con estaciones vacías o llenas es Delicias: 24% de las horas hubo estaciones vacías (sin bicis) y 20% llenas (sin huecos).',
      'El día más atípico fue el 19 mar 2026, con más uso del habitual · Festivo (Festivo local).',
    ],
    seasonality: {
      sameMonthYears: 2,
      previousYearsAvgDemand: 5000,
      ratioVsPreviousYears: 0.04,
      seriesAvgDemand: 5100,
      ratioVsSeries: 0.02,
      label:
        'En marzo de años anteriores el índice de actividad medio fue 5000 puntos; este mes está un 4% por encima.',
    },
    redistribution: {
      networkFrictionRate: 0.12,
      emptyHours: 300,
      fullHours: 250,
      rotation: 5200,
      ineffectiveStations: [
        {
          stationId: '104',
          stationName: 'Estación 104',
          district: 'Centro',
          rotation: 300,
          frictionHours: 50,
          frictionRate: 0.1,
        },
      ],
      note:
        'La base de datos no registra los movimientos de los operarios; medimos la redistribución por su efecto: cuánto movimiento hay en estaciones que siguen acumulando horas sin servicio.',
    },
    ...overrides,
  });
}

describe('reports dictionary', () => {
  it('keeps every English key complete and aligned with Spanish placeholders', () => {
    const es = reportMessages.es as Record<string, string>;
    const en = reportMessages.en as Record<string, string>;

    expect(Object.keys(en).sort()).toEqual(Object.keys(es).sort());
    for (const [key, spanish] of Object.entries(es)) {
      expect(en[key], key).toBeTruthy();
      expect(placeholders(en[key]!), key).toEqual(placeholders(spanish));
    }
  });

  it('preserves Spanish copy and translates English copy', () => {
    expect(translateReport('es', 'report.index.hero.eyebrow')).toBe('Archivo mensual');
    expect(translateReport('en', 'report.index.hero.eyebrow')).toBe('Monthly archive');
    expect(
      translateReport('en', 'report.index.hero.title', {
        system: 'bici pública',
        city: 'Zaragoza',
      }),
    ).toBe('Monthly reports for bici pública Zaragoza');
    expect(translateReport('es', 'report.districts.undersupplied.intro')).toContain(
      'estaciones vacías (sin bicis) o llenas (sin huecos)',
    );
  });

  it('falls back to Spanish for a missing English entry at runtime', () => {
    const en = reportMessages.en as Record<string, string>;
    const original = en['report.month.other.title'];
    delete en['report.month.other.title'];
    try {
      expect(translateReport('en', 'report.month.other.title')).toBe(
        reportMessages.es['report.month.other.title'],
      );
    } finally {
      en['report.month.other.title'] = original;
    }
  });

  it('localizes known labels and keeps unknown values untouched', () => {
    expect(localizeCoverageLabel('periodo incompleto', 'en')).toBe('incomplete period');
    expect(localizeCoverageLabel('raro', 'en')).toBe('raro');
    expect(localizeComparisonPeriodLabel('mismos días del mes anterior', 'en')).toBe(
      'same days of the previous month',
    );
    expect(
      localizeComparisonReason(
        'No hay muestras equivalentes suficientes en el mes anterior.',
        'en',
      ),
    ).toBe('There are not enough equivalent samples in the previous month.');
    expect(localizeReportEventCategory('Ola de calor', 'en')).toBe('Heatwave');
    expect(localizeReportEventCategory('Categoría propia', 'en')).toBe('Categoría propia');
    expect(localizeServiceCause({ kind: 'holiday', label: 'Día de Reyes' }, 'en')).toBe(
      'Holiday (Epiphany)',
    );
    expect(localizeServiceCause({ kind: 'weather', label: 'Etiqueta local' }, 'en')).toBe(
      'Severe weather (Etiqueta local)',
    );
    expect(localizeCoverageLabel('periodo incompleto', DEFAULT_LOCALE)).toBe(
      'periodo incompleto',
    );
  });
});

describe('localizeMonthlyReport', () => {
  const spanish = buildSpanishStoredReport();

  it('returns the Spanish report untouched', () => {
    expect(localizeMonthlyReport(spanish, 'es')).toBe(spanish);
  });

  it('translates the stored Spanish narrative with the exact figures', () => {
    const english = localizeMonthlyReport(spanish, 'en');

    // The coverage label is a validated schema enum, so it stays canonical
    // Spanish inside the payload and is localised by the presentation layer.
    expect(english.coverage.label).toBe('periodo incompleto');
    expect(localizeCoverageLabel(english.coverage.label, 'en')).toBe('incomplete period');
    expect(english.comparison.periodLabel).toBe('same days of the previous month');
    expect(english.comparison.reason).toBe(
      'Month in progress compared with the same available days of the previous month.',
    );
    expect(english.balance).toEqual({
      tone: 'up',
      headline: 'Usage grew by 5% compared with February 2026.',
      detail: 'More bikes and docks moved at stations than in the previous month.',
    });
    expect(english.summary).toBe(
      'The monthly demand moved +5% vs previous month and average occupancy stood at 55% (+2%).',
    );
    expect(english.highlights).toEqual([
      {
        title: 'Monthly demand',
        detail: '5200 points in March 2026 (+5% vs previous month).',
      },
      {
        title: 'Average monthly occupancy',
        detail: '55% in March 2026 (+2%).',
      },
      {
        title: 'Historical coverage',
        detail: '400 days with data and 120 active stations covered.',
      },
      {
        title: 'Station under the most pressure',
        detail: 'Estación 105 leads the average daily demand (index 42).',
      },
      {
        title: 'Weekly pattern',
        detail:
          'The network performs better on weekdays, with 120.0 average points per day compared with 90.0 at weekends.',
      },
    ]);
    expect(english.recommendations).toEqual([
      'Strengthen preventive redistribution to absorb the demand increase of the month.',
      'Average occupancy remains balanced; resources should focus on stations with abrupt demand peaks.',
      'Monitor Estación 105 and Estación 106 daily as points with the highest potential friction.',
      'Strengthen monitoring and redistribution around 09:00, the slot with the highest recent intensity.',
      'Size the main operation for weekdays and reserve lighter adjustments for Saturdays and Sundays.',
    ]);
    expect(english.monthlyConclusions).toEqual([
      'On Monday between 09:00–10:00 the network is fullest (80% average occupancy).',
      'The district with the most hours with empty or full stations is Delicias: 24% of the time there were empty stations (no bikes) and 20% full stations (no docks).',
      'The most atypical day was 19 Mar 2026, with more usage than usual · Holiday (Local holiday).',
    ]);
    expect(english.seasonality.label).toBe(
      'In March of previous years the average activity index was 5,000 points; this month is 4% above that level.',
    );
    expect(english.redistribution.note).toContain('The database does not record operator movements');
    expect(validSealedReport(english, '2026-03')).toBe(true);
  });

  it('translates weekday lists in the peak-hours conclusion', () => {
    const english = localizeMonthlyReport(
      buildSpanishStoredReport({
        monthlyConclusions: [
          'Los lunes, martes y miércoles entre las 18:00–19:00 es cuando la red está más llena (80% de ocupación media).',
        ],
      }),
      'en',
    );
    expect(english.monthlyConclusions[0]).toBe(
      'On Monday, Tuesday and Wednesday between 18:00–19:00 the network is fullest (80% average occupancy).',
    );
  });

  it('does not mutate the stored Spanish snapshot', () => {
    const snapshot = buildSpanishStoredReport();
    const original = JSON.parse(JSON.stringify(snapshot));
    localizeMonthlyReport(snapshot, 'en');
    expect(snapshot).toEqual(original);
  });

  it('keeps exact figures when localizing other stored templates', () => {
    const cityTotal = localizeMonthlyReport(
      buildSpanishStoredReport({
        summary:
          'La ciudad acumula 5200 puntos de demanda agregada en marzo de 2026, con ocupacion media del 55% sobre 400 dias historicos disponibles.',
        highlights: [
          {
            title: 'Demanda semanal',
            detail: '5200 puntos en 7 días (sin referencia previa vs semana previa).',
          },
          {
            title: 'Patrón semanal',
            detail:
              'La red rinde más en fin de semana, con 90.0 puntos medios al día frente a 120.0 entre semana.',
          },
        ],
        monthlyConclusions: [
          'La franja de 09:00–10:00 es la de mayor ocupación media de la red (80%).',
          'El día más atípico fue el 20 mar 2026, con menos uso del habitual · sin causa identificada.',
        ],
      }),
      'en',
    );

    expect(cityTotal.summary).toBe(
      'The city accumulated 5200 points of aggregated demand in March 2026, with average occupancy of 55% over 400 historical days available.',
    );
    expect(cityTotal.highlights[0]).toEqual({
      title: 'Weekly demand',
      detail: '5200 points in 7 days (no previous reference vs previous week).',
    });
    expect(cityTotal.highlights[1]?.detail).toBe(
      'The network performs better at weekends, with 90.0 average points per day compared with 120.0 on weekdays.',
    );
    expect(cityTotal.monthlyConclusions[0]).toBe(
      'The 09:00–10:00 slot has the highest average network occupancy (80%).',
    );
    expect(cityTotal.monthlyConclusions[1]).toBe(
      'The most atypical day was 20 Mar 2026, with less usage than usual · no identified cause.',
    );
  });

  it('localizes the default summary, no-data summary and empty seasonality', () => {
    const fallback = localizeMonthlyReport(
      buildFallbackMonthlyReport('2026-03', '2026-04-02T00:00:00.000Z'),
      'en',
    );
    expect(fallback.balance.headline).toBe(
      'There is not a reliable comparison with the previous month yet.',
    );
    expect(fallback.balance.detail).toBe(
      'There is not enough data to compare with the previous month.',
    );
    expect(fallback.summary).toBe(
      'There is not enough data yet to generate the report for March 2026.',
    );
    expect(fallback.seasonality.label).toBe(
      'Not enough historical series to read seasonality.',
    );

    const generated = localizeMonthlyReport(
      buildSpanishStoredReport({
        summary:
          'En marzo estimamos 5200 puntos de actividad, con una ocupación media del 55% y 120 estaciones activas.',
        seasonality: {
          sameMonthYears: 0,
          previousYearsAvgDemand: null,
          ratioVsPreviousYears: null,
          seriesAvgDemand: 5100,
          ratioVsSeries: 0.02,
          label: 'Este mes está un 2% por encima de la media de la serie.',
        },
      }),
      'en',
    );
    expect(generated.summary).toBe(
      'In March, we estimate 5200 activity points, with average occupancy of 55% and 120 active stations.',
    );
    expect(generated.seasonality.label).toBe(
      'This month is 2% above the series average.',
    );
  });

  it('uses a neutral English fallback for stored narrative it cannot translate reliably', () => {
    // Legacy snapshots may contain hand-edited or older narrative templates
    // without English fields. The English edition must not leak Spanish or
    // invent figures; it shows a neutral notice and keeps the original data
    // intact internally.
    const snapshot = buildSpanishStoredReport({
      summary: 'Resumen legado sin plantilla.',
      highlights: [{ title: 'Hallazgo legado', detail: 'Detalle legado.' }],
      recommendations: ['Recomendación legada.'],
      monthlyConclusions: ['Conclusión legada.'],
      seasonality: {
        sameMonthYears: 0,
        previousYearsAvgDemand: null,
        ratioVsPreviousYears: null,
        seriesAvgDemand: 0,
        ratioVsSeries: null,
        label: 'Estacionalidad legada.',
      },
      comparison: {
        isComparable: false,
        periodLabel: 'mismos días del mes anterior',
        reason: 'Motivo legado sin plantilla.',
        normalizedDemandRatio: null,
        trend: 'sin-datos',
        previousMonthKey: '2026-02',
      },
      redistribution: {
        networkFrictionRate: 0.12,
        emptyHours: 300,
        fullHours: 250,
        rotation: 5200,
        ineffectiveStations: [],
        note: 'Nota metodológica legada.',
      },
    });
    const original = JSON.parse(JSON.stringify(snapshot));
    const english = localizeMonthlyReport(snapshot, 'en');

    expect(english.summary).toBe('Original summary not translated into English.');
    expect(english.highlights).toEqual([
      {
        title: 'Untranslated finding',
        detail: 'Original finding not translated into English.',
      },
    ]);
    expect(english.recommendations).toEqual([
      'Original recommendation not translated into English.',
    ]);
    expect(english.monthlyConclusions).toEqual([
      'Original conclusion not translated into English.',
    ]);
    expect(english.seasonality.label).toBe(
      'Original seasonality note not translated into English.',
    );
    expect(english.redistribution.note).toBe('Original note not translated into English.');
    expect(english.comparison.reason).toBe(
      'Original comparison note not translated into English.',
    );
    expect(english.balance.detail).toBe(
      'Original comparison note not translated into English.',
    );

    const visible = [
      english.summary,
      ...english.highlights.flatMap((item) => [item.title, item.detail]),
      ...english.recommendations,
      ...english.monthlyConclusions,
      english.seasonality.label,
      english.redistribution.note,
      english.comparison.reason,
      english.balance.detail,
    ].join('\n');
    expect(visible).not.toMatch(/legado|legada|sin plantilla|metodológica/u);

    // The stored Spanish snapshot remains untouched.
    expect(snapshot).toEqual(original);
  });

  it('localizes the exported coverage label and stays idempotent', () => {
    const spanish = buildSpanishStoredReport();
    const exported = localizeMonthlyReportForExport(spanish, 'en');
    expect(exported.coverage.label).toBe('incomplete period');
    expect(localizeMonthlyReport(exported, 'en')).toBe(exported);
    expect(spanish.coverage.label).toBe('periodo incompleto');
  });
});

describe('buildReportBalance locale support', () => {
  const comparison = {
    isComparable: true,
    periodLabel: 'mes completo',
    reason: 'Ambos meses están cerrados y tienen cobertura completa.',
    normalizedDemandRatio: -0.15,
    trend: 'empeora' as const,
    previousMonthKey: '2026-02',
  };

  it('keeps Spanish output identical by default', () => {
    const balance = buildReportBalance({ comparison, previousMonthKey: '2026-02' });
    expect(balance.headline).toBe('El uso cayó un 15% frente a febrero de 2026.');
    expect(balance.detail).toBe(
      'Se movieron menos bicis y huecos en las estaciones que el mes anterior.',
    );
  });

  it('builds English and neutral balances without signs in the magnitude', () => {
    const down = buildReportBalance({
      comparison,
      previousMonthKey: '2026-02',
      locale: 'en',
    });
    expect(down.headline).toBe('Usage fell by 15% compared with February 2026.');
    expect(down.headline).not.toContain('-15%');

    const neutral = buildLocalizedReportBalance(
      {
        comparison: { ...comparison, normalizedDemandRatio: 0.01, trend: 'estable' },
        previousMonthKey: null,
      },
      'en',
    );
    expect(neutral.headline).toBe('Usage remained stable compared with the previous month.');
    expect(neutral.detail).toBe('Change of +1%, within the usual range.');
  });
});

