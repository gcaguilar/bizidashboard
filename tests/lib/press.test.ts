import { describe, expect, it } from 'vitest';
import { monthEvents } from '../../src/lib/press';
import { zaragozaArchive } from '../../src/lib/zaragoza-archive';
import { average, comparison, pressCalendar, rankings, specialReport } from '../../src/lib/press';

const dates = (length: number) => Array.from({ length }, (_, i) => i + 1);

describe('Archivo de prensa', () => {
  const local = (year: number) => pressCalendar(year, { holidays: [], events: [] }, true);

  it('solo utiliza ediciones documentadas del Pilar y conserva sus dos fuentes', () => {
    for (const [year, start, end] of [
      [2024, '05', '13'],
      [2025, '04', '13'],
      [2026, '10', '18'],
    ] as const) {
      expect(local(year).filter((e) => e.label === 'Pilar')).toEqual([
        expect.objectContaining({
          from: `${year}-10-${start}`,
          to: `${year}-10-${end}`,
          url: expect.stringContaining('zaragoza.es'),
          endUrl: expect.stringContaining('zaragoza.es'),
        }),
      ]);
    }
    expect(local(2027).some((e) => e.label === 'Pilar')).toBe(false);
  });

  it('conserva acontecimientos simultáneos, sin duplicados ni intervalos inválidos', () => {
    const keys = new Set<string>();
    for (const event of zaragozaArchive) {
      for (const date of [event.from, event.to])
        expect(new Date(date).toISOString().slice(0, 10)).toBe(date);
      expect(event.from <= event.to).toBe(true);
      keys.add([event.from, event.to, event.label].join('/'));
    }
    expect(keys.size).toBe(zaragozaArchive.length);
    expect(
      local(2025)
        .filter((e) => e.from === '2025-04-06')
        .map((e) => e.category),
    ).toEqual(expect.arrayContaining(['Partido', 'Deporte', 'Corte de tráfico']));
  });

  it('limita la ocupación mensual al periodo de la edición y a días con muestras', () => {
    const rows = monthEvents('2026-10', local(2026), [
      { day: '2026-10-09', sampleCount: 10, avgOccupancy: 1 },
      { day: '2026-10-10', sampleCount: 1, avgOccupancy: 0.2 },
      { day: '2026-10-12', sampleCount: 0, avgOccupancy: 0 },
      { day: '2026-10-18', sampleCount: 10, avgOccupancy: 0.6 },
      { day: '2026-10-19', sampleCount: 10, avgOccupancy: 1 },
    ]);
    expect(rows.find((e) => e.label === 'Pilar')).toMatchObject({ days: 2, occupancy: 0.4 });
    expect(rows.find((e) => e.from === '2026-10-11')?.occupancy).toBeNull();
  });
  it('conserva eventos simultáneos, periodos móviles y olas registradas', () => {
    const events = pressCalendar(
      2026,
      {
        holidays: [],
        events: [
          { from: '2026-03-31', label: 'Concierto', kind: 'event' },
          { from: '2026-07-12', to: '2026-07-18', label: 'Ola de calor local', kind: 'weather' },
        ],
      },
      true,
    );
    expect(events).toContainEqual(
      expect.objectContaining({ label: 'Semana Santa', from: '2026-03-29', to: '2026-04-05' }),
    );
    expect(events.some((e) => e.category === 'Concierto')).toBe(true);
    expect(events.some((e) => e.category === 'Ola de calor')).toBe(true);
    expect(
      pressCalendar(2025, { holidays: [], events: [] }, false).some(
        (e) => e.label === 'Pilar' || e.category === 'Partido',
      ),
    ).toBe(false);
  });

  it('excluye el propio día, otras jornadas semanales, festivos y fechas lejanas', () => {
    const events = pressCalendar(
      2025,
      { holidays: [{ month: 1, day: 1, label: 'Festivo' }], events: [] },
      false,
    );
    const days = ['01-01', '01-02', '01-08', '01-15', '01-22', '04-16'].map((key, i) => ({
      date: '2025-' + key,
      rate: i * 10,
    }));
    const result = comparison(days, '2025-01-15', events);
    expect(result.peers).toEqual([days[2], days[4]]);
    expect(result.mean).toBe(30);
    expect(average([])).toBeNull();
    expect(comparison([], '2025-01-15', events).selected).toBeUndefined();
  });

  it('pondera barrios por días-estación y filtra muestras cortas en estaciones', () => {
    const result = rankings(
      [
        { id: '1', name: 'A', observed: dates(30), affected: dates(20) },
        { id: '2', name: 'B', observed: dates(70), affected: dates(10) },
        { id: '3', name: 'C', observed: dates(2), affected: dates(2) },
      ],
      new Map([
        ['1', 'Centro'],
        ['2', 'Centro'],
      ]),
    );
    expect(result.stations.map((s) => s.name)).toEqual(['A', 'B']);
    expect(result.districts).toEqual([{ name: 'Centro', days: 100, issues: 30, rate: 30 }]);
  });

  it('exige persistencia en fechas distintas aunque coincidan muchas estaciones', () => {
    const districts = new Map([
      ['1', 'Centro'],
      ['2', 'Centro'],
    ]);
    for (const [days, issues] of [
      [15, 2],
      [30, 1],
    ]) {
      const stations = ['1', '2'].map((id) => ({
        id,
        name: id,
        observed: dates(days),
        affected: dates(issues),
      }));
      expect(rankings(stations, districts).districts).toEqual([]);
    }
  });

  it('calcula diferencias solo en fechas comparables y mantiene la cobertura del especial', () => {
    const event = {
      from: '2025-01-15',
      to: '2025-01-17',
      category: 'Especial',
      label: 'Especial',
      source: 'Calendario',
    };
    const days = [
      { date: '2025-01-08', rate: 10 },
      { date: '2025-01-15', rate: 30 },
      { date: '2025-01-16', rate: 0 },
    ];
    expect(specialReport(days, event, [event])).toEqual({
      rate: 15,
      days: 2,
      total: 3,
      matched: 1,
      delta: 20,
    });
    expect(specialReport([], event, [event]).delta).toBeNull();
  });
});
