import type { MonthlyReport } from './monthly-report-types';

export type PublicationChart = {
  id: string;
  title: string;
  unit: string;
  period: string;
  line: boolean;
  note: string;
  points: { label: string; value: number }[];
};

export function publicationCharts(r: MonthlyReport) {
  const result: PublicationChart[] = [];
  if (!r.coverage.isComplete || !r.coverage.isClosed) return result;
  const months =
    r.trends?.monthly
      ?.filter((m) => m.sampleCount > 0 && m.monthKey <= r.monthKey)
      .slice(-12) ?? [];
  const period = months[0]?.monthKey + ' – ' + r.monthKey;
  function add(
    id: string,
    title: string,
    unit: string,
    note: string,
    points: PublicationChart['points'],
    line = false,
  ) {
    if (
      points.length < (line ? 2 : 1) ||
      points.some(
        (p) =>
          !Number.isFinite(p.value) ||
          p.value < 0 ||
          (unit === '%' && p.value > 100),
      )
    )
      return;
    result.push({
      id,
      title,
      unit,
      note,
      points,
      line,
      period: line ? period : r.monthKey,
    });
  }
  const activity =
    'Índice de actividad estimada. No equivale al número de viajes.';
  add(
    'actividad',
    'Evolución de la actividad',
    'puntos',
    activity,
    months.map((m) => ({ label: m.monthKey, value: m.demandScore })),
    true,
  );
  add(
    'barrios',
    'Disponibilidad por barrios',
    '%',
    '100 % menos la tasa de fricción del informe (≤1 bici o anclaje en media).',
    (r.districts?.all ?? [])
      .filter((d) => d.totalHours > 0)
      .map((d) => ({
        label: d.district,
        value: +(100 * (1 - d.frictionRate)).toFixed(2),
      }))
      .sort((a, b) => b.value - a.value),
  );
  add(
    'vacias',
    'Horas con una bici o menos',
    'horas',
    'Media horaria ≤1 bici. Selección de estaciones con más fricción.',
    (r.problemSpots?.worstFriction ?? [])
      .map((s) => ({ label: s.stationName, value: s.emptyHours }))
      .sort((a, b) => b.value - a.value),
  );
  add(
    'horas',
    'Horas de mayor actividad local',
    'puntos',
    activity,
    (r.peakDemandHours ?? []).map((h) => ({
      label: h.hour + ':00',
      value: h.demandScore,
    })),
  );
  const w = r.weekdayWeekendProfile;
  if (w?.weekday.daysCount && w.weekend.daysCount)
    add('semana', 'Actividad media diaria', 'puntos', activity, [
      { label: 'Lunes a viernes', value: w.weekday.avgDemand },
      { label: 'Fin de semana', value: w.weekend.avgDemand },
    ]);
  add(
    'ocupacion',
    'Ocupación media de la red',
    '%',
    'Porcentaje de anclajes ocupados.',
    months.map((m) => ({
      label: m.monthKey,
      value: +(100 * m.avgOccupancy).toFixed(2),
    })),
    true,
  );
  return result;
}
