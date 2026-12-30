import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPressYear } from '@/server-functions/press';
import { specialReport, comparison, type Period } from '@/lib/press';
import { toCsv } from '@/lib/csv';
import { getInstanceConfig } from '@/lib/instance-config';
import { EventSource } from './EventSource';

function download(file: string, type: string, text: string) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([text], { type }));
  link.download = file;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

type Bar = {
  name: string;
  rate: number;
  coverage: string;
  delta?: number | null;
  matched?: number;
  context?: string;
};
const format = (rate: number) => `${rate.toFixed(1).replace('.', ',')} %`;
const metric =
  'Incidencia: al menos una muestra sin bicis o sin anclajes libres en el día UTC. Se admite cobertura parcial.';
const equivalents =
  'Mismo día de la semana en ±8 semanas del año elegido, salvo fechas señaladas. Se admiten vacaciones y actividades de la agenda municipal.';
const difference = (value: number) =>
  value.toLocaleString('es-ES', {
    signDisplay: 'exceptZero',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  });

function Chart({
  title,
  rows,
  method,
  source,
}: {
  title: string;
  rows: Bar[];
  method: string;
  source: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const bars = rows.slice(0, title.startsWith('Ranking') ? 10 : rows.length);
  const bottom = 85 + bars.length * 42;
  const footer = [metric, method, source].flatMap((line) => line.match(/.{1,108}(?:\s|$)|\S+/g) ?? []);
  return (
    <article className="space-y-3">
      <h3 className="text-lg font-bold">{title}</h3>
      {!rows.length ? (
        <p>Sin observaciones suficientes.</p>
      ) : (
        <>
          <div className="overflow-x-auto">
            <svg
              ref={ref}
              xmlns="http://www.w3.org/2000/svg"
              viewBox={`0 0 980 ${bottom + footer.length * 23 + 16}`}
              className="w-full min-w-[690px] rounded-lg"
              role="img"
              aria-label={title}
              fontFamily="sans-serif"
              fill="#152d3c"
            >
              <title>{title}</title>
              <rect width="100%" height="100%" fill="#f7fafb" />
              <text x="24" y="36" fontSize="23" fontWeight="bold">
                {title}
              </text>
              <text x="24" y="62" fontSize="15">
                Frecuencia de incidencias · {rows.length > bars.length ? '10 primeros · ' : ''}escala de
                0 a 100 %
              </text>
              {bars.map((r, i) => (
                <g key={i} transform={`translate(24 ${80 + i * 42})`}>
                  <text y="15" fontSize="16">
                    {r.name.length > 42 ? r.name.slice(0, 40) + '…' : r.name}
                  </text>
                  <text y="32" fontSize="13" fill="#405967">
                    {r.coverage}
                  </text>
                  <rect x="420" y="6" width="420" height="19" rx="3" fill="#dde7ea" />
                  <rect x="420" y="6" width={r.rate * 4.2} height="19" rx="3" fill="#007567" />
                  <text x="930" y="22" textAnchor="end" fontWeight="bold">
                    {format(r.rate)}
                  </text>
                </g>
              ))}
              {footer.map((line, i) => (
                <text key={i} x="24" y={bottom + 15 + i * 23} fontSize="15">
                  {line}
                </text>
              ))}
            </svg>
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="ui-inline-action"
              onClick={() =>
                download(
                  title + '.svg',
                  'image/svg+xml',
                  new XMLSerializer().serializeToString(ref.current!),
                )
              }
            >
              Gráfico SVG
            </button>
            <button
              className="ui-inline-action"
              onClick={() =>
                download(
                  title + '.csv',
                  'text/csv;charset=utf-8',
                  '\uFEFF' +
                    toCsv(
                      [
                        'Informe',
                        'Grupo',
                        'Incidencias (%)',
                        'Cobertura',
                        'Fuente y fecha',
                        'Método',
                        'Diferencia (puntos porcentuales)',
                        'Días comparados',
                        'Fuente del periodo',
                      ],
                      rows.map((r) => [
                        title,
                        r.name,
                        r.rate,
                        r.coverage,
                        source,
                        metric + ' ' + method,
                        r.delta,
                        r.matched,
                        r.context,
                      ]),
                    ),
                )
              }
            >
              Datos CSV ({rows.length})
            </button>
          </div>
          <details>
            <summary className="cursor-pointer">Ver tabla completa</summary>
            <table className="w-full text-left text-sm">
              <thead>
                <tr>
                  <th>Grupo</th>
                  <th>Incidencias</th>
                  <th>Cobertura</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, i) => (
                  <tr key={i}>
                    <td>{r.name}</td>
                    <td>{format(r.rate)}</td>
                    <td>{r.coverage}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </article>
  );
}

function range(e: Period) {
  return e.from === e.to ? e.from : `${e.from} → ${e.to}`;
}

const searchable = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

type PressEvent = Period & { cityEventPath?: string | null };

function CityEventLink({ event }: { event: PressEvent }) {
  if (!event.cityEventPath) return null;
  return (
    <a
      className="text-xs underline"
      href={event.cityEventPath}
      aria-label={`Ver ficha del acontecimiento: ${event.label}`}
    >
      Ver ficha del acontecimiento
    </a>
  );
}

export function PressHistory({
  picked,
  setPicked,
}: {
  picked: string;
  setPicked: (date: string) => void;
}) {
  const instance = getInstanceConfig();
  const [today] = useState(() => new Date().toISOString().slice(0, 10));
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const year = Number((picked || today).slice(0, 4));
  const { data, isError, refetch } = useQuery({
    queryKey: ['press', year],
    queryFn: () => getPressYear({ data: year }),
    staleTime: 600000,
  });
  const stats = data?.stats;
  const daily = stats?.daily ?? [];
  const date = picked || daily.at(-1)?.date || today;
  const events: PressEvent[] = data?.events ?? [];
  const term = searchable(search.trim());
  const visible = events.filter(
    (e) =>
      (!filter || filter === e.category) &&
      searchable(`${e.label} ${e.category} ${e.source} ${range(e)}`).includes(term),
  );
  const { selected, mean, peers } = comparison(daily, date, events);
  const source = `Fuente: ${instance.brandName} · GBFS de ${instance.systemName} ${instance.cityName} · Extracción: ${stats?.generated ?? ''}`;
  const reports = events.filter((e) => e.category === 'Especial' || e.category === 'Ola de calor');
  const rows: Bar[] = [];
  const missing: string[] = [];
  for (const event of reports) {
    const { rate, days, total, delta, matched } = specialReport(daily, event, events);
    if (rate === null) missing.push(`${event.label} (${range(event)})`);
    else
      rows.push({
        name: event.label,
        rate,
        coverage: `${range(event)} · ${days}/${total} días · ${delta === null ? 'Sin referencia' : `${difference(delta)} pp (${matched} días)`}`,
        delta,
        matched,
        context: [event.source, event.url, event.endUrl].filter(Boolean).join(' · '),
      });
  }
  if (!reports.some((e) => e.category === 'Ola de calor'))
    missing.push('Olas de calor sin fechas registradas');
  if (instance.id === 'zaragoza' && !reports.some((e) => e.label === 'Pilar'))
    missing.push('Pilar sin fechas documentadas para esta edición');
  return (
    <section className="ui-section-card space-y-6">
      <h2 className="text-xl font-black">Archivo de disponibilidad</h2>
      <p className="text-sm text-[var(--muted)]">
        Elige un día o pulsa un acontecimiento para comparar la red. La fecha también determina el año de
        los informes y rankings.
      </p>
      <div className="flex flex-wrap items-end gap-4">
        <label>
          Fecha de comparación
          <input
            className="block rounded border bg-transparent p-2"
            type="date"
            min="1900-01-01"
            max={today}
            value={date}
            onChange={(e) => {
              if (e.target.validity.valid && e.target.value) setPicked(e.target.value);
            }}
          />
        </label>
        <button className="ui-inline-action" onClick={() => setPicked('')}>
          Último dato del año actual
        </button>
        <a className="ui-inline-action" href={`?fecha=${date}`}>
          Enlace para citar esta fecha
        </a>
      </div>
      {isError ? (
        <p role="alert">
          No se pudo consultar el histórico. <button onClick={() => void refetch()}>Reintentar</button>
        </p>
      ) : !data ? (
        <p role="status">Consultando {year}…</p>
      ) : (
        <>
          <details open className="space-y-3">
            <summary className="cursor-pointer font-bold">
              Calendario histórico · {year} · {events.length} registros
            </summary>
            {data.unavailable.length > 0 && (
              <p role="status">
                Calendario parcial. Fuentes sin actualizar: {data.unavailable.join(' · ')}.
              </p>
            )}
            <p className="text-sm">
              Selección de acontecimientos y periodos orientativos. La coincidencia de fechas no
              demuestra causalidad. Las actividades de la agenda municipal son anuncios y no se excluyen
              por sí solas de la comparación.
            </p>
            <div className="flex flex-wrap gap-2">
              <input
                type="search"
                aria-label="Buscar en el calendario"
                placeholder="Equipo, evento, fecha o fuente"
                className="min-w-0 flex-1 rounded border bg-transparent p-2"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <select
                className="rounded border bg-[var(--background)] p-2"
                aria-label="Tipo de acontecimiento"
                value={filter}
                onChange={(e) => setFilter(e.target.value)}
              >
                <option value="">Todas las categorías</option>
                {[...new Set([...events.map((e) => e.category), filter])].filter(Boolean).map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </div>
            <ul className="max-h-64 space-y-2 overflow-auto text-sm">
              {visible.map((e, i) => (
                <li key={i}>
                  <button
                    disabled={e.from > today}
                    className="text-left enabled:underline"
                    onClick={() => setPicked(e.from < `${year}-01-01` ? `${year}-01-01` : e.from)}
                  >
                    {range(e)} · {e.category} · {e.label}
                  </button>{' '}
                  {e.cityEventPath ? (
                    <>
                      <CityEventLink event={e} />{' '}
                    </>
                  ) : null}
                  <span className="text-[var(--muted)]">
                    (<EventSource event={e} />)
                  </span>
                </li>
              ))}
            </ul>
            {!visible.length && <p>Sin resultados para estos filtros.</p>}
            <button
              disabled={!visible.length}
              className="ui-inline-action"
              onClick={() =>
                download(
                  `calendario-${year}.csv`,
                  'text/csv;charset=utf-8',
                  '\uFEFF' +
                    toCsv(
                      ['Desde', 'Hasta', 'Categoría', 'Nombre', 'Fuente', 'Enlace', 'Enlace de cierre'],
                      visible.map((e) => [e.from, e.to, e.category, e.label, e.source, e.url, e.endUrl]),
                    ),
                )
              }
            >
              Calendario CSV ({visible.length})
            </button>
          </details>
          {!stats ? (
            <p role="alert">
              Histórico temporalmente inaccesible.{' '}
              <button className="ui-inline-action" onClick={() => void refetch()}>
                Reintentar
              </button>
            </p>
          ) : (
            <>
              <p className="text-sm">
                {metric} Se cuentan solo días cerrados. {daily.length} días con datos en {year}. {source}
              </p>
              {events
                .filter((e) => e.from <= date && date <= e.to)
                .map((e, i) => (
                  <p key={i} className="text-sm">
                    <strong>
                      {date} · {e.label}
                    </strong>{' '}
                    (<EventSource event={e} />)
                    {e.cityEventPath ? (
                      <>
                        {' '}
                        · <CityEventLink event={e} />
                      </>
                    ) : null}
                  </p>
                ))}
              {!selected ? (
                <p>Sin datos para {date}.</p>
              ) : mean === null ? (
                <p>
                  {date}: {format(selected.rate)} de estaciones con incidencias. Sin días equivalentes
                  disponibles.
                </p>
              ) : (
                <Chart
                  title={`Comparación · ${date}`}
                  source={source}
                  method={`% de estaciones observadas. Referencia: media de días equivalentes. ${equivalents}`}
                  rows={[
                    {
                      name: date,
                      rate: selected.rate,
                      coverage: `Diferencia: ${difference(selected.rate - mean)} puntos porcentuales`,
                      delta: selected.rate - mean,
                    },
                    { name: 'Media de días equivalentes', rate: mean, coverage: `${peers.length} días` },
                    ...peers.map((d) => ({ name: d.date, rate: d.rate, coverage: 'Día equivalente' })),
                  ]}
                />
              )}
              <Chart
                title={`Informes especiales · ${year}`}
                source={source}
                method={`Media diaria del porcentaje de estaciones observadas con incidencias. Entre paréntesis, días comparables. Diferencia en puntos porcentuales (pp): media de las diferencias diarias frente a la media de días equivalentes. ${equivalents}`}
                rows={rows}
              />
              {reports
                .filter((e) => e.url)
                .map((e) => (
                  <p key={e.from} className="text-sm">
                    {e.label} · {range(e)} · <EventSource event={e} />
                    {e.cityEventPath ? (
                      <>
                        {' '}
                        · <CityEventLink event={e} />
                      </>
                    ) : null}
                  </p>
                ))}
              {!!missing.length && <p className="text-sm">Sin datos: {missing.join(' · ')}</p>}
              {(['stations', 'districts'] as const).map((key) => (
                <Chart
                  key={key}
                  title={`Ranking de ${key === 'stations' ? 'estaciones' : 'barrios'} · ${year}`}
                  source={source}
                  method={`Porcentaje de días-estación con incidencia. Mínimo: 30 fechas observadas y 2 fechas con incidencia. Cobertura de la red: ${daily[0]?.date} a ${daily.at(-1)?.date} (${daily.length} días).`}
                  rows={stats[key].map((r) => ({
                    name: r.name,
                    rate: r.rate,
                    coverage: `${r.issues} de ${r.days} días-estación`,
                  }))}
                />
              ))}
              {!!stats.unmapped && (
                <p>{stats.unmapped} estaciones sin barrio asignado, excluidas del ranking de barrios.</p>
              )}
            </>
          )}
        </>
      )}
    </section>
  );
}
