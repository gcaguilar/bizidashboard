import { describe, expect, it } from 'vitest';
import {
  aragonHolidays,
  homeMatches,
  municipalAgenda,
  pilarProgram,
} from '../../src/lib/press-calendar.server';
import { comparison } from '../../src/lib/press';

describe('Fuentes externas del calendario', () => {
  it('lee las fechas de celebración, sin reutilizar las de promoción ni suponer fechas ausentes', () => {
    const program = {
      id: 1972,
      title: 'Fiestas del Pilar',
      inicioDestacado: '2025-10-02',
      finDestacado: '2025-10-14',
    };
    const read = (description: string) => pilarProgram({ result: [{ ...program, description }] });
    expect(
      read('<p>Del 10 al 18 de octubre se celebran las Fiestas del Pilar 2026.&nbsp;'),
    ).toMatchObject({
      from: '2026-10-10',
      to: '2026-10-18',
    });
    expect(read('Programa pendiente')).toBeNull();
    expect(read('Del 22 al 10 de octubre se celebran las Fiestas del Pilar 2026.')).toBeNull();
  });

  it('incluye únicamente festivos públicos del año aplicables en Aragón', () => {
    const holiday = {
      date: '2026-04-23',
      countryCode: 'ES',
      localName: 'San Jorge',
      global: false,
      types: ['Public'],
    };
    expect(
      aragonHolidays(2026, [
        { ...holiday, counties: ['ES-AR'] },
        { ...holiday, counties: ['ES-CT'] },
        { ...holiday, date: '2025-04-23', counties: ['ES-AR'] },
      ]),
    ).toHaveLength(1);
  });

  it('usa la fecha local y solo cuenta partidos finalizados como local', () => {
    const match = (home: string, completed: boolean) => ({
      id: '748538',
      date: '2025-08-23T23:00Z',
      competitions: [
        {
          status: { type: { completed } },
          competitors: [
            { homeAway: 'home', team: { id: home, displayName: 'Local' } },
            { homeAway: 'away', team: { id: '2', displayName: 'Visitante' } },
          ],
        },
      ],
    });
    expect(homeMatches({ events: [match('91', true), match('3', true), match('91', false)] })).toEqual([
      expect.objectContaining({ from: '2025-08-24', label: 'Real Zaragoza – Visitante' }),
    ]);
  });

  it('rechaza intervalos inválidos y mantiene las actividades como contexto', () => {
    const item = {
      id: 1,
      title: 'Torneo',
      startDate: '2026-03-01T00:00:00',
      endDate: '2026-03-01T00:00:00',
    };
    const events = municipalAgenda(
      2026,
      { totalCount: 2, result: [item, { ...item, endDate: '2026-02-31' }] },
      'Deporte',
    );
    expect(events).toHaveLength(1);
    expect(comparison([{ date: '2026-03-01', rate: 30 }], '2026-03-08', events).mean).toBe(30);
  });
});
