import { describe, expect, it } from 'vitest';
import {
  analyzeCityEvent,
  buildCityEventExclusionRanges,
  calculateSafeVariation,
  getCityEventReportMonths,
  getCityEventWeekday,
  getExpectedCityEventDayHours,
  selectEquivalentBaselineDays,
  type CityEventDailyRow,
  type CityEventHourlyRow,
} from '@/lib/city-event-analysis';

const NOW = '2026-12-30T12:00:00Z';

function daily(
  day: string,
  demandScore: number,
  overrides: Partial<CityEventDailyRow> = {},
): CityEventDailyRow {
  return {
    day,
    demandScore,
    avgOccupancy: 0.5,
    avgBikesAvailable: 8,
    avgAnchorsAvailable: 10,
    sampleCount: 24,
    coveredHours: 24,
    coveredStations: 10,
    expectedStations: 10,
    ...overrides,
  };
}

function hourly(
  day: string,
  hour: number,
  demandScore: number,
  overrides: Partial<CityEventHourlyRow> = {},
): CityEventHourlyRow {
  return {
    day,
    hour,
    demandScore,
    avgBikesAvailable: 8,
    avgAnchorsAvailable: 10,
    avgOccupancy: 0.5,
    sampleCount: 4,
    ...overrides,
  };
}

function weekdayBefore(dateKey: string, weeks: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() - weeks * 7);
  return date.toISOString().slice(0, 10);
}

function weekdayAfter(dateKey: string, weeks: number): string {
  const date = new Date(`${dateKey}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + weeks * 7);
  return date.toISOString().slice(0, 10);
}

describe('análisis de eventos: futuro y estados', () => {
  it('devuelve un evento futuro sin resultados históricos', () => {
    const analysis = analyzeCityEvent({
      event: { id: '2026-nochevieja', from: '2026-12-31', to: '2026-12-31', status: 'scheduled' },
      dailyRows: [daily('2026-12-31', 500)],
      now: '2026-12-30T12:00:00Z',
    });

    expect(analysis.kind).toBe('future');
    expect(analysis.isFuture).toBe(true);
    expect(analysis.isRetrospective).toBe(false);
    expect(analysis.comparison).toBeNull();
    expect(analysis.posteriorComparison).toBeNull();
    expect(analysis.hourly).toBeNull();
    expect(analysis.availability).toBeNull();
    expect(analysis.stations).toBeNull();
    expect(analysis.reason).toBe('future_event');
    expect(analysis.limitations.join(' ')).toMatch(/futuro/i);
    expect(analysis.limitations.join(' ')).toMatch(/no demuestra causalidad/i);
  });

  it('no calcula comparación para eventos en curso, cancelados o sin muestras del evento', () => {
    const ongoing = analyzeCityEvent({
      event: { id: 'ongoing', from: '2026-12-29', to: '2026-12-31', status: 'scheduled' },
      dailyRows: [daily('2026-12-29', 100), daily('2026-12-30', 100)],
      now: NOW,
    });
    expect(ongoing.kind).toBe('ongoing');
    expect(ongoing.reason).toBe('ongoing_event');
    expect(ongoing.comparison).toBeNull();

    const cancelled = analyzeCityEvent({
      event: { id: 'cancelled', from: '2026-10-10', to: '2026-10-10', status: 'cancelled' },
      dailyRows: [daily('2026-10-10', 100)],
      now: NOW,
    });
    expect(cancelled.kind).toBe('cancelled');
    expect(cancelled.reason).toBe('cancelled_event');
    expect(cancelled.comparison).toBeNull();

    const missing = analyzeCityEvent({
      event: { id: 'missing', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [],
      now: NOW,
    });
    expect(missing.kind).toBe('historical');
    expect(missing.reason).toBe('missing_event_samples');
    expect(missing.comparison).toBeNull();
    expect(missing.coverage.missingEventDays).toEqual(['2026-10-10']);
    expect(missing.limitations.join(' ')).toMatch(/no se interpretan como actividad cero/i);
  });
});

describe('línea base de días equivalentes', () => {
  const previousDays = [1, 2, 3, 4].map((week) => weekdayBefore('2026-10-10', week));
  const posteriorDays = [1, 2, 3, 4].map((week) => weekdayAfter('2026-10-10', week));

  it('compara con 4 días equivalentes anteriores y posteriores', () => {
    const dailyRows = [
      daily('2026-10-10', 120),
      ...previousDays.map((day) => daily(day, 100)),
      ...posteriorDays.map((day) => daily(day, 110)),
    ];
    const analysis = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows,
      now: NOW,
    });

    expect(analysis.kind).toBe('historical');
    expect(analysis.isRetrospective).toBe(true);
    expect(analysis.reason).toBeNull();
    expect(analysis.comparison).not.toBeNull();
    expect(analysis.posteriorComparison).not.toBeNull();
    expect(analysis.comparison).toMatchObject({
      direction: 'previous',
      eventDays: 1,
      baselineDaysUsed: 4,
      baselineDaysRequested: 4,
      eventActivity: 120,
      baselineActivity: 100,
      eventDailyAverage: 120,
      baselineDailyAverage: 100,
      absoluteDelta: 20,
    });
    expect(analysis.comparison!.relativeDelta).toBeCloseTo(0.2);
    expect(analysis.comparison!.baselineDays).toEqual([...previousDays].sort());
    expect(analysis.posteriorComparison).toMatchObject({
      direction: 'posterior',
      baselineDaysUsed: 4,
      baselineActivity: 110,
      absoluteDelta: 10,
    });
    expect(analysis.posteriorComparison!.relativeDelta).toBeCloseTo(10 / 110);
    expect(analysis.posteriorComparison!.baselineDays).toEqual([...posteriorDays].sort());
    expect(analysis.coverage.baselineDays).toHaveLength(4);
    expect(analysis.coverage.posteriorBaselineDays).toHaveLength(4);
  });

  it('excluye días incompletos y no los convierte en actividad cero', () => {
    const incompleteDay = previousDays[0]!;
    const dailyRows = [
      daily('2026-10-10', 120),
      daily(incompleteDay, 0, { sampleCount: 0 }),
      ...previousDays.slice(1).map((day) => daily(day, 100)),
      daily(weekdayBefore('2026-10-10', 5), 100),
    ];
    const analysis = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows,
      now: NOW,
    });

    expect(analysis.coverage.baselineIncompleteDays).toContain(incompleteDay);
    expect(analysis.comparison?.baselineDays).not.toContain(incompleteDay);
    expect(analysis.comparison?.baselineDaysUsed).toBe(4);
    expect(analysis.comparison?.baselineDailyAverage).toBe(100);
    expect(analysis.limitations.join(' ')).toMatch(/descartaron/i);

    const incompleteEvent = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [
        daily('2026-10-10', 0, { sampleCount: 0 }),
        ...previousDays.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(incompleteEvent.coverage.missingEventDays).toEqual(['2026-10-10']);
    expect(incompleteEvent.comparison).toBeNull();
    expect(incompleteEvent.reason).toBe('missing_event_samples');
  });

  it('respeta minSamples al seleccionar días completos', () => {
    const selection = selectEquivalentBaselineDays({
      eventDays: ['2026-10-10'],
      dailyRows: [
        daily(previousDays[0]!, 50, { sampleCount: 5 }),
        daily(previousDays[1]!, 50, { sampleCount: 20 }),
        daily(previousDays[2]!, 50, { sampleCount: 20 }),
        daily(previousDays[3]!, 50, { sampleCount: 20 }),
        daily(weekdayBefore('2026-10-10', 5), 50, { sampleCount: 20 }),
      ],
      direction: 'previous',
      minSamples: 10,
    });
    expect(selection.baselineDays).toHaveLength(4);
    expect(selection.incompleteDates).toContain(previousDays[0]);
  });

  it('no acredita un día completo solo por la suma de muestras de toda la red', () => {
    const truncatedEvent = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [
        daily('2026-10-10', 5000, { sampleCount: 5000, coveredHours: 6 }),
        ...previousDays.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(truncatedEvent.coverage.missingEventDays).toEqual(['2026-10-10']);
    expect(truncatedEvent.comparison).toBeNull();
    expect(truncatedEvent.reason).toBe('missing_event_samples');
    expect(truncatedEvent.limitations.join(' ')).toMatch(/cobertura completa/i);

    const partialNetwork = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [
        daily('2026-10-10', 5000, {
          sampleCount: 5000,
          coveredStations: 1,
          expectedStations: 100,
        }),
        ...previousDays.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(partialNetwork.coverage.missingEventDays).toEqual(['2026-10-10']);
    expect(partialNetwork.comparison).toBeNull();

    const truncatedBaselineDay = previousDays[0]!;
    const truncatedBaseline = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [
        daily('2026-10-10', 120),
        daily(truncatedBaselineDay, 5000, { sampleCount: 5000, coveredHours: 6 }),
        ...previousDays.slice(1).map((day) => daily(day, 100)),
        daily(weekdayBefore('2026-10-10', 5), 100),
      ],
      now: NOW,
    });
    expect(truncatedBaseline.coverage.baselineIncompleteDays).toContain(truncatedBaselineDay);
    expect(truncatedBaseline.comparison?.baselineDays).not.toContain(truncatedBaselineDay);
    expect(truncatedBaseline.comparison?.baselineDaysUsed).toBe(4);
    expect(truncatedBaseline.comparison?.baselineDailyAverage).toBe(100);
  });

  it('exige el 90% de estaciones en cada hora real aunque el conjunto del día las tenga', () => {
    const eventDay = '2026-10-10';
    const lowCoverageEvent = analyzeCityEvent({
      event: { id: 'pilar', from: eventDay, to: eventDay, status: 'completed' },
      dailyRows: [
        daily(eventDay, 5000, {
          sampleCount: 5000,
          coveredHours: 24,
          coveredStations: 100,
          expectedStations: 100,
          minHourCoveredStations: 1,
        }),
        ...previousDays.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(lowCoverageEvent.coverage.missingEventDays).toEqual([eventDay]);
    expect(lowCoverageEvent.comparison).toBeNull();
    expect(lowCoverageEvent.reason).toBe('missing_event_samples');
    expect(lowCoverageEvent.limitations.join(' ')).toMatch(/90%/);

    const lowCoverageBaselineDay = previousDays[0]!;
    const lowCoverageBaseline = analyzeCityEvent({
      event: { id: 'pilar', from: eventDay, to: eventDay, status: 'completed' },
      dailyRows: [
        daily(eventDay, 120),
        daily(lowCoverageBaselineDay, 5000, {
          sampleCount: 5000,
          coveredHours: 24,
          coveredStations: 100,
          expectedStations: 100,
          minHourCoveredStations: 89,
        }),
        ...previousDays.slice(1).map((day) => daily(day, 100)),
        daily(weekdayBefore(eventDay, 5), 100),
      ],
      now: NOW,
    });
    expect(lowCoverageBaseline.coverage.baselineIncompleteDays).toContain(
      lowCoverageBaselineDay,
    );
    expect(lowCoverageBaseline.comparison?.baselineDays).not.toContain(
      lowCoverageBaselineDay,
    );
    expect(lowCoverageBaseline.comparison?.baselineDaysUsed).toBe(4);
  });

  it('detecta una hora con una sola estación en una jornada de 24 horas con toda la red', () => {
    const eventDay = '2026-10-10';
    const hours = Array.from({ length: 24 }, (_, hour) => hour);
    const hourlyRows = [
      ...hours.map((hour) =>
        hourly(eventDay, hour, 20, {
          coveredStations: hour === 13 ? 1 : 100,
          expectedStations: 100,
        }),
      ),
      ...previousDays.flatMap((day) =>
        hours.map((hour) =>
          hourly(day, hour, 10, { coveredStations: 100, expectedStations: 100 }),
        ),
      ),
    ];
    const analysis = analyzeCityEvent({
      event: { id: 'pilar', from: eventDay, to: eventDay, status: 'completed' },
      dailyRows: [
        daily(eventDay, 480, {
          sampleCount: 480,
          coveredHours: 24,
          coveredStations: 100,
          expectedStations: 100,
        }),
        ...previousDays.map((day) =>
          daily(day, 240, { coveredStations: 100, expectedStations: 100 }),
        ),
      ],
      hourlyRows,
      now: NOW,
    });

    expect(analysis.coverage.missingEventDays).toEqual([eventDay]);
    expect(analysis.comparison).toBeNull();
    expect(analysis.reason).toBe('missing_event_samples');
    expect(analysis.limitations.join(' ')).toMatch(/90%/);
  });

  it('excluye otros acontecimientos de la línea base', () => {
    const otherEventDay = previousDays[0]!;
    const dailyRows = [
      daily('2026-10-10', 120),
      ...previousDays.map((day) => daily(day, 100)),
      daily(weekdayBefore('2026-10-10', 5), 100),
    ];
    const exclusionRanges = buildCityEventExclusionRanges(
      [
        { id: 'pilar', from: '2026-10-10', to: '2026-10-10' },
        { id: 'other', from: otherEventDay, to: otherEventDay },
      ],
      'pilar',
    );
    expect(exclusionRanges).toEqual([{ id: 'other', from: otherEventDay, to: otherEventDay }]);

    const analysis = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows,
      exclusionRanges,
      now: NOW,
    });

    expect(analysis.comparison?.excludedBaselineDates).toContain(otherEventDay);
    expect(analysis.comparison?.baselineDays).not.toContain(otherEventDay);
    expect(analysis.comparison?.baselineDays).toEqual(
      [previousDays[1]!, previousDays[2]!, previousDays[3]!, weekdayBefore('2026-10-10', 5)].sort(),
    );
    expect(analysis.limitations.join(' ')).toMatch(/excluyeron/i);
  });

  it('no reutiliza un mismo día de línea base para dos días del evento', () => {
    const eventDays = ['2026-10-10', '2026-10-11', '2026-10-17'];
    const dailyRows: CityEventDailyRow[] = [];
    for (let cursor = '2026-07-01'; cursor <= '2026-10-20'; cursor = new Date(
      Date.parse(`${cursor}T00:00:00Z`) + 86_400_000,
    ).toISOString().slice(0, 10)) {
      dailyRows.push(daily(cursor, eventDays.includes(cursor) ? 120 : 100));
    }
    const selection = selectEquivalentBaselineDays({
      eventDays,
      dailyRows,
      direction: 'previous',
      requiredPerEventDay: 4,
    });
    expect(selection.satisfied).toBe(true);
    expect(selection.groups.every((group) => group.baselineDays.length === 4)).toBe(true);
    const assigned = selection.groups.flatMap((group) => group.baselineDays);
    expect(new Set(assigned).size).toBe(assigned.length);

    const shortfall = selectEquivalentBaselineDays({
      eventDays,
      dailyRows,
      direction: 'previous',
      requiredPerEventDay: 4,
      maxWeeksSearch: 4,
    });
    expect(shortfall.satisfied).toBe(false);
    const assignedShort = shortfall.groups.flatMap((group) => group.baselineDays);
    expect(new Set(assignedShort).size).toBe(assignedShort.length);
  });

  it('marca cobertura insuficiente si no hay 4 equivalentes por día', () => {
    const dailyRows = [
      daily('2026-10-10', 120),
      daily(previousDays[0]!, 100),
      daily(previousDays[1]!, 100),
    ];
    const analysis = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows,
      now: NOW,
    });
    expect(analysis.comparison).toBeNull();
    expect(analysis.reason).toBe('insufficient_baseline');
    expect(analysis.coverage.baselineDays).toHaveLength(2);
    expect(analysis.coverage.baselineRequestedDays).toBe(4);
    expect(analysis.limitations.join(' ')).toMatch(/Cobertura insuficiente/i);
  });
});

describe('variación absoluta, relativa y división por cero', () => {
  it('distingue diferencia absoluta de variación porcentual', () => {
    expect(calculateSafeVariation(120, 100)).toEqual({
      absoluteDelta: 20,
      relativeDelta: 0.2,
    });
    expect(calculateSafeVariation(80, 100)).toEqual({
      absoluteDelta: -20,
      relativeDelta: -0.2,
    });
  });

  it('deja la variación relativa sin definir cuando la base es cero o negativa', () => {
    expect(calculateSafeVariation(15, 0)).toEqual({
      absoluteDelta: 15,
      relativeDelta: null,
    });
    expect(calculateSafeVariation(15, -5)).toEqual({
      absoluteDelta: 20,
      relativeDelta: null,
    });
    expect(calculateSafeVariation(undefined, 100)).toEqual({
      absoluteDelta: null,
      relativeDelta: null,
    });

    const previousDays = [1, 2, 3, 4].map((week) => weekdayBefore('2026-10-10', week));
    const analysis = analyzeCityEvent({
      event: { id: 'zero', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [daily('2026-10-10', 30), ...previousDays.map((day) => daily(day, 0))],
      now: NOW,
    });
    expect(analysis.comparison).not.toBeNull();
    expect(analysis.comparison!.absoluteDelta).toBe(30);
    expect(analysis.comparison!.relativeDelta).toBeNull();
    expect(analysis.comparison!.reason).toMatch(/actividad cero/i);
    expect(analysis.limitations.join(' ')).toMatch(/actividad cero/i);
  });
});

describe('evolución horaria, disponibilidad y estaciones', () => {
  it('compara la evolución hora a hora y cuenta los días usados sin duplicar', () => {
    const eventDays = ['2026-10-10', '2026-10-11'];
    const baselineDays = eventDays.flatMap((day) =>
      [1, 2, 3, 4].map((week) => weekdayBefore(day, week)),
    );
    const dailyRows = [...eventDays.map((day) => daily(day, 100)), ...baselineDays.map((day) => daily(day, 100))];
    const hourlyRows = [
      ...eventDays.map((day) => hourly(day, 8, 20)),
      ...baselineDays.map((day) => hourly(day, 8, 10)),
    ];
    const analysis = analyzeCityEvent({
      event: { id: 'multi', from: '2026-10-10', to: '2026-10-11', status: 'completed' },
      dailyRows,
      hourlyRows,
      now: NOW,
    });

    expect(analysis.comparison).not.toBeNull();
    expect(analysis.hourly).not.toBeNull();
    expect(analysis.hourly!.hoursCompared).toBe(1);
    expect(analysis.hourly!.eventDaysUsed).toBe(2);
    expect(analysis.hourly!.baselineDaysUsed).toBe(8);
    expect(analysis.hourly!.missingHours).toHaveLength(23);
    expect(analysis.hourly!.points).toHaveLength(24);
    const point = analysis.hourly!.points.find((candidate) => candidate.hour === 8)!;
    expect(point).toMatchObject({
      eventDemandAverage: 20,
      baselineDemandAverage: 10,
      absoluteDelta: 10,
      relativeDelta: 1,
    });
    const missingPoint = analysis.hourly!.points.find((candidate) => candidate.hour === 0)!;
    expect(missingPoint.eventDemandAverage).toBeNull();
    expect(missingPoint.absoluteDelta).toBeNull();
  });

  it('calcula disponibilidad y estaciones destacadas con los agregados existentes', () => {
    const previousDays = [1, 2, 3, 4].map((week) => weekdayBefore('2026-10-10', week));
    const dailyRows = [
      daily('2026-10-10', 120, { avgBikesAvailable: 6, avgAnchorsAvailable: 12 }),
      ...previousDays.map((day) =>
        daily(day, 100, { avgBikesAvailable: 8, avgAnchorsAvailable: 10 }),
      ),
    ];
    const analysis = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows,
      stationRows: [
        {
          stationId: 'station-a',
          stationName: 'Plaza del Pilar',
          day: '2026-10-10',
          demandScore: 200,
          sampleCount: 24,
          coveredHours: 24,
        },
        ...previousDays.map((day) => ({
          stationId: 'station-a',
          stationName: 'Plaza del Pilar',
          day,
          demandScore: 100,
          sampleCount: 24,
          coveredHours: 24,
        })),
      ],
      now: NOW,
    });

    expect(analysis.availability).toMatchObject({
      source: 'daily',
      bikesAvailable: {
        eventAverage: 6,
        baselineAverage: 8,
        absoluteDelta: -2,
        relativeDelta: -0.25,
      },
      anchorsAvailable: {
        eventAverage: 12,
        baselineAverage: 10,
        absoluteDelta: 2,
        relativeDelta: 0.2,
      },
    });
    expect(analysis.stations).toHaveLength(1);
    expect(analysis.stations![0]).toMatchObject({
      id: 'station-a',
      name: 'Plaza del Pilar',
      eventDailyAverage: 200,
      baselineDailyAverage: 100,
      absoluteDelta: 100,
      relativeDelta: 1,
      affected: true,
    });
    expect(analysis.districts).toBeNull();
  });

  it('agrupa barrios con datos reales y exige días comunes y umbral de afectación', () => {
    const previousDays = [1, 2, 3, 4].map((week) => weekdayBefore('2026-10-10', week));
    const stationRow = (
      stationId: string,
      districtName: string,
      day: string,
      demandScore: number,
      sampleCount = 24,
    ) => ({
      stationId,
      stationName: stationId,
      districtName,
      day,
      demandScore,
      sampleCount,
      coveredHours: 24,
    });
    const analysis = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [
        daily('2026-10-10', 120),
        ...previousDays.map((day) => daily(day, 100)),
      ],
      stationRows: [
        stationRow('a', 'Universidad', '2026-10-10', 150),
        ...previousDays.map((day) => stationRow('a', 'Universidad', day, 100)),
        stationRow('b', 'Centro', '2026-10-10', 101),
        ...previousDays.map((day) => stationRow('b', 'Centro', day, 100)),
        // Estación con un solo día: no cumple días comunes.
        stationRow('c', 'Centro', '2026-10-10', 500, 24),
        // Estación con muestras insuficientes por debajo de minSamples.
        ...([
          stationRow('d', 'Centro', '2026-10-10', 500, 5),
          ...previousDays.map((day) => stationRow('d', 'Centro', day, 100, 5)),
        ]),
      ],
      minSamples: 10,
      now: NOW,
    });

    expect(analysis.stations?.map((station) => station.id)).toEqual(['a']);
    expect(analysis.stations?.[0]?.affected).toBe(true);
    expect(analysis.districts).toHaveLength(1);
    expect(analysis.districts?.[0]).toMatchObject({
      id: 'Universidad',
      eventDailyAverage: 150,
      baselineDailyAverage: 100,
      affected: true,
    });
  });

  it('exige los 25 huecos reales en otoño y no duplica la hora repetida', () => {
    const fallDay = '2026-10-25';
    const previousFall = [1, 2, 3, 4].map((week) => weekdayBefore(fallDay, week));
    const baseHours = Array.from({ length: 24 }, (_, hour) => hour);
    const eventHourly = [
      ...baseHours.map((hour) =>
        hourly(fallDay, hour, 20, { coveredStations: 100, expectedStations: 100 }),
      ),
      hourly(fallDay, 2, 20, { coveredStations: 100, expectedStations: 100 }),
    ];
    const baselineHourly = previousFall.flatMap((day) =>
      baseHours.map((hour) =>
        hourly(day, hour, 10, { coveredStations: 100, expectedStations: 100 }),
      ),
    );
    const dailyRows = [
      daily(fallDay, 480, {
        coveredHours: 25,
        coveredStations: 100,
        expectedStations: 100,
      }),
      ...previousFall.map((day) => daily(day, 240)),
    ];

    const complete = analyzeCityEvent({
      event: { id: 'fall', from: fallDay, to: fallDay, status: 'completed' },
      dailyRows,
      hourlyRows: [...eventHourly, ...baselineHourly],
      now: NOW,
    });
    expect(complete.coverage.missingEventDays).toEqual([]);
    expect(complete.hourly?.points.find((point) => point.hour === 2)).toMatchObject({
      eventDemandAverage: 20,
      baselineDemandAverage: 10,
    });

    const missingRepeated = analyzeCityEvent({
      event: { id: 'fall', from: fallDay, to: fallDay, status: 'completed' },
      dailyRows,
      hourlyRows: [
        ...baseHours.map((hour) =>
          hourly(fallDay, hour, 20, { coveredStations: 100, expectedStations: 100 }),
        ),
        ...baselineHourly,
      ],
      now: NOW,
    });
    expect(missingRepeated.coverage.missingEventDays).toEqual([fallDay]);
    expect(missingRepeated.comparison).toBeNull();
  });

  it('descarta filas de estación con la jornada truncada', () => {
    const previousDays = [1, 2, 3, 4].map((week) => weekdayBefore('2026-10-10', week));
    const analysis = analyzeCityEvent({
      event: { id: 'pilar', from: '2026-10-10', to: '2026-10-10', status: 'completed' },
      dailyRows: [
        daily('2026-10-10', 120),
        ...previousDays.map((day) => daily(day, 100)),
      ],
      stationRows: [
        {
          stationId: 'station-a',
          stationName: 'Plaza del Pilar',
          day: '2026-10-10',
          demandScore: 5000,
          sampleCount: 5000,
          coveredHours: 4,
        },
        ...previousDays.map((day) => ({
          stationId: 'station-a',
          stationName: 'Plaza del Pilar',
          day,
          demandScore: 100,
          sampleCount: 24,
          coveredHours: 24,
        })),
      ],
      now: NOW,
    });

    expect(analysis.stations).toBeNull();
    expect(analysis.limitations.join(' ')).toMatch(/por estación/i);
  });
});

describe('cambios de hora (DST)', () => {
  it('documenta el cambio de hora y no cuenta la hora inexistente como cero', () => {
    const previousSundays = [1, 2, 3, 4].map((week) => weekdayBefore('2026-03-29', week));
    const eventHours = Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => hour !== 2);
    const hourlyRows = [
      ...eventHours.map((hour) => hourly('2026-03-29', hour, 20)),
      ...previousSundays.flatMap((day) =>
        eventHours.map((hour) => hourly(day, hour, 10)),
      ),
    ];
    const analysis = analyzeCityEvent({
      event: { id: 'spring', from: '2026-03-29', to: '2026-03-29', status: 'completed' },
      dailyRows: [
        daily('2026-03-29', 120, { coveredHours: 23 }),
        ...previousSundays.map((day) => daily(day, 100)),
      ],
      hourlyRows,
      now: NOW,
    });

    expect(analysis.coverage.dstTransitionDates).toContain('2026-03-29');
    expect(analysis.coverage.dstTransitionKinds).toContainEqual({
      date: '2026-03-29',
      kind: 'spring',
    });
    expect(analysis.limitations.join(' ')).toMatch(/cambio de hora/i);
    expect(analysis.hourly).not.toBeNull();
    expect(analysis.hourly!.hoursCompared).toBe(23);
    expect(analysis.hourly!.missingHours).toContain(2);
    const missingHour = analysis.hourly!.points.find((point) => point.hour === 2)!;
    expect(missingHour.eventDemandAverage).toBeNull();
    expect(missingHour.baselineDemandAverage).toBeNull();
    expect(missingHour.absoluteDelta).toBeNull();

    const fallPreviousSundays = [1, 2, 3, 4].map((week) =>
      weekdayBefore('2026-10-25', week),
    );
    const fallAnalysis = analyzeCityEvent({
      event: { id: 'fall', from: '2026-10-25', to: '2026-10-25', status: 'completed' },
      dailyRows: [
        daily('2026-10-25', 110, { coveredHours: 25 }),
        ...fallPreviousSundays.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(fallAnalysis.coverage.dstTransitionKinds).toContainEqual({
      date: '2026-10-25',
      kind: 'fall',
    });
    expect(fallAnalysis.limitations.join(' ')).toMatch(/se atrasa el reloj/i);
  });

  it('exige 23 horas en primavera y 25 en otoño para considerar completo el día', () => {
    expect(getExpectedCityEventDayHours('2026-03-29')).toBe(23);
    expect(getExpectedCityEventDayHours('2026-10-25')).toBe(25);
    expect(getExpectedCityEventDayHours('2026-10-10')).toBe(24);
    expect(getExpectedCityEventDayHours('2026-02-30')).toBeNull();

    const previousSpring = [1, 2, 3, 4].map((week) => weekdayBefore('2026-03-29', week));
    const springTruncated = analyzeCityEvent({
      event: { id: 'spring', from: '2026-03-29', to: '2026-03-29', status: 'completed' },
      dailyRows: [
        daily('2026-03-29', 120, { coveredHours: 22 }),
        ...previousSpring.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(springTruncated.coverage.missingEventDays).toEqual(['2026-03-29']);
    expect(springTruncated.comparison).toBeNull();

    const springComplete = analyzeCityEvent({
      event: { id: 'spring', from: '2026-03-29', to: '2026-03-29', status: 'completed' },
      dailyRows: [
        daily('2026-03-29', 120, { coveredHours: 23 }),
        ...previousSpring.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(springComplete.comparison).not.toBeNull();

    const previousFall = [1, 2, 3, 4].map((week) => weekdayBefore('2026-10-25', week));
    const fallTruncated = analyzeCityEvent({
      event: { id: 'fall', from: '2026-10-25', to: '2026-10-25', status: 'completed' },
      dailyRows: [
        daily('2026-10-25', 110, { coveredHours: 24 }),
        ...previousFall.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(fallTruncated.coverage.missingEventDays).toEqual(['2026-10-25']);
    expect(fallTruncated.comparison).toBeNull();

    const fallComplete = analyzeCityEvent({
      event: { id: 'fall', from: '2026-10-25', to: '2026-10-25', status: 'completed' },
      dailyRows: [
        daily('2026-10-25', 110, { coveredHours: 25 }),
        ...previousFall.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(fallComplete.comparison).not.toBeNull();
  });

  it('aplica la cobertura del 90% por hora también en primavera y otoño', () => {
    const springDay = '2026-03-29';
    const previousSpring = [1, 2, 3, 4].map((week) => weekdayBefore(springDay, week));
    const springComplete = analyzeCityEvent({
      event: { id: 'spring', from: springDay, to: springDay, status: 'completed' },
      dailyRows: [
        daily(springDay, 120, {
          coveredHours: 23,
          coveredStations: 100,
          expectedStations: 100,
          minHourCoveredStations: 90,
        }),
        ...previousSpring.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(springComplete.comparison).not.toBeNull();

    const springLowCoverage = analyzeCityEvent({
      event: { id: 'spring', from: springDay, to: springDay, status: 'completed' },
      dailyRows: [
        daily(springDay, 120, {
          coveredHours: 23,
          coveredStations: 100,
          expectedStations: 100,
          minHourCoveredStations: 89,
        }),
        ...previousSpring.map((day) => daily(day, 100)),
      ],
      now: NOW,
    });
    expect(springLowCoverage.coverage.missingEventDays).toEqual([springDay]);
    expect(springLowCoverage.comparison).toBeNull();

    const fallDay = '2026-10-25';
    const previousFall = [1, 2, 3, 4].map((week) => weekdayBefore(fallDay, week));
    const fallHours = Array.from({ length: 24 }, (_, hour) => hour);
    const fallComplete = analyzeCityEvent({
      event: { id: 'fall', from: fallDay, to: fallDay, status: 'completed' },
      dailyRows: [
        daily(fallDay, 110, {
          coveredHours: 25,
          coveredStations: 100,
          expectedStations: 100,
          minHourCoveredStations: 90,
        }),
        ...previousFall.map((day) => daily(day, 100)),
      ],
      hourlyRows: [
        ...fallHours.map((hour) =>
          hourly(fallDay, hour, 20, { coveredStations: 100, expectedStations: 100 }),
        ),
        // La hora local 02:00 ocurre dos veces en la jornada de 25 horas.
        hourly(fallDay, 2, 20, { coveredStations: 100, expectedStations: 100 }),
        ...previousFall.flatMap((day) =>
          fallHours.map((hour) =>
            hourly(day, hour, 10, { coveredStations: 100, expectedStations: 100 }),
          ),
        ),
      ],
      now: NOW,
    });
    expect(fallComplete.coverage.missingEventDays).toEqual([]);
    expect(fallComplete.comparison).not.toBeNull();
  });
});

describe('utilidades del análisis', () => {
  it('calcula los meses de informe que abarca un evento', () => {
    expect(getCityEventReportMonths('2026-03-30', '2026-04-06')).toEqual(['2026-03', '2026-04']);
    expect(getCityEventReportMonths('2026-10-10', '2026-10-18')).toEqual(['2026-10']);
    expect(getCityEventReportMonths('2026-10-18', '2026-10-10')).toEqual([]);
  });

  it('resuelve el día de la semana del calendario local', () => {
    expect(getCityEventWeekday('2026-10-10')).toBe(6);
    expect(getCityEventWeekday('2026-10-11')).toBe(0);
    expect(getCityEventWeekday('2026-02-30')).toBeNull();
  });
});
