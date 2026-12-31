import { useQuery } from '@tanstack/react-query';
import { getMonthRankings } from '@/server-functions/archive-rankings';
import { toCsv } from '@/lib/csv';
import { pressAction } from '@/lib/press-events';
import { appRoutes } from '@/lib/routes';

const labels = {
  available: 'Disponibilidad (%)',
  empty: 'Horas con ≤1 bici',
  full: 'Horas con ≤1 anclaje',
  activity: 'Actividad estimada (índice)',
};
export function MonthRankings({
  month,
  metric,
  scope,
}: {
  month: string;
  metric: keyof typeof labels;
  scope: 'stations' | 'districts';
}) {
  const { data, isError } = useQuery({
    queryKey: ['archive-rankings', month],
    queryFn: () => getMonthRankings({ data: month }),
    staleTime: 3600000,
  });
  const rows = [...(data?.[scope] ?? [])].sort(
    (a, b) => b[metric] - a[metric] || a.name.localeCompare(b.name),
  );
  const csv = toCsv(
    ['Mes', 'Nombre', ...Object.values(labels)],
    rows.map((r) => [month, r.name, r.available, r.empty, r.full, r.activity]),
  );
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-bold">
        {labels[metric]} · {month}
      </h2>
      <p>
        La disponibilidad equivale al 100 % menos la tasa de fricción. Se
        contabilizan horas con una bicicleta o un anclaje libre de media como
        máximo. La actividad es un índice, no viajes.
      </p>
      <a className="ui-inline-action" href={appRoutes.reportMonth(month)}>
        Informe mensual
      </a>
      {rows.length > 0 ? (
        <>
          <a
            className="ui-inline-action"
            href={
              'data:text/csv;charset=utf-8,' +
              encodeURIComponent('\uFEFF' + csv)
            }
            download={scope + month + '.csv'}
            onClick={() => pressAction('archive_export')}
          >
            CSV
          </a>
          <ol>
            {rows.map((r, n) => (
              <li
                className="flex justify-between gap-3 border-b border-[var(--border)] py-2"
                key={n}
              >
                <span>
                  {n + 1}. {r.name}
                </span>
                <strong>
                  {r[metric].toLocaleString('es-ES', {
                    maximumFractionDigits: 2,
                  })}
                </strong>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <p role="status">
          {isError
            ? 'Consulta no disponible'
            : data
              ? 'Sin registros para este periodo.'
              : 'Consultando…'}
        </p>
      )}
    </section>
  );
}
