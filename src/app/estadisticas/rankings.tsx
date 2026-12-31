import { MonthRankings } from '@/components/MonthRankings';
import { isValidMonthKey, previousMonthKey } from '@/lib/months';
import { createFileRoute } from '@tanstack/react-router';
import {
  ArchiveView,
  archiveHead,
  archiveSearch,
} from '@/components/ArchiveView';

export const Route = createFileRoute('/estadisticas/rankings')({
  validateSearch: (s: Record<string, unknown>) => ({
    ...archiveSearch(s),
    mes:
      typeof s.mes === 'string' &&
      isValidMonthKey(s.mes) &&
      s.mes < new Date().toISOString().slice(0, 7)
        ? s.mes
        : undefined,
    scope:
      s.scope === 'districts' ? ('districts' as const) : ('stations' as const),
    metric:
      s.metric === 'empty' || s.metric === 'full' || s.metric === 'activity'
        ? (s.metric as 'full' | 'activity' | 'empty')
        : ('available' as const),
  }),
  loader: () => new Date().toISOString(),
  head: ({ match }) =>
    archiveHead('rankings', !!match.search.fecha || !!match.search.mes),
  component: Page,
});
function Page() {
  const { fecha, mes, scope, metric } = Route.useSearch();
  const navigate = Route.useNavigate();
  const loadedAt = Route.useLoaderData();
  return (
    <ArchiveView
      mode="rankings"
      fecha={fecha}
      loadedAt={loadedAt}
      monthly={!!mes}
      onChange={(date) =>
        void navigate({
          search: (prev) => ({ ...prev, fecha: date || undefined }),
          replace: true,
          resetScroll: false,
        })
      }
    >
      <form method="get" className="flex flex-wrap items-end gap-3">
        <label>
          Mes cerrado{' '}
          <input
            type="month"
            name="mes"
            required
            max={previousMonthKey(loadedAt.slice(0, 7)) ?? undefined}
            defaultValue={mes}
          />
        </label>
        <label>
          Grupo{' '}
          <select name="scope" defaultValue={scope}>
            <option value="stations">Estaciones</option>
            <option value="districts">Barrios</option>
          </select>
        </label>
        <label>
          Indicador{' '}
          <select name="metric" defaultValue={metric}>
            <option value="available">Disponibilidad</option>
            <option value="empty">Falta de bicicletas</option>
            <option value="full">Falta de anclajes</option>
            <option value="activity">Actividad estimada</option>
          </select>
        </label>
        <button className="ui-primary-button">Consultar mes</button>
        {mes && <a href="?">Volver a la clasificación anual</a>}
      </form>
      {mes && <MonthRankings month={mes} metric={metric} scope={scope} />}
    </ArchiveView>
  );
}
