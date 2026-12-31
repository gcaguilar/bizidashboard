import { pressAction } from '@/lib/press-events';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { getPressYear } from '@/server-functions/press';
import { specialReport, comparison, type Period } from '@/lib/press';
import { toCsv } from '@/lib/csv';
import { getInstanceConfig } from '@/lib/instance-config';
import { appRoutes } from '@/lib/routes';
import { formatDateLabel, formatDateTimeLabel } from '@/lib/format';
import { buildPressCitation } from '@/lib/press-briefing';
import { PressCopyButton } from '@/app/prensa/_components/PressCopyButton';
import { EventSource } from './EventSource';

function download(file: string, type: string, text: string) {
  pressAction('archive_export');
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement('a');
  link.href = url;
  link.download = file;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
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
  citation,
  copySource,
}: {
  title: string;
  rows: Bar[];
  method: string;
  source: string;
  citation?: string;
  copySource: string;
}) {
  const ref = useRef<SVGSVGElement>(null);
  const bars = rows.slice(0, title.startsWith('Ranking') ? 10 : rows.length);
  const bottom = 85 + bars.length * 42;
  const footer = [metric, method, source].flatMap(
    (line) => line.match(/.{1,108}(?:\s|$)|\S+/g) ?? [],
  );
  return (
    <article className="space-y-3">
      <h3 className="text-lg font-bold">{title}</h3>
      {!rows.length ? (
        <p role="status">Sin observaciones suficientes.</p>
      ) : (
        <>
          <div
            className="overflow-x-auto rounded-lg"
            role="region"
            aria-label={`${title}. Gráfico desplazable horizontalmente.`}
            tabIndex={0}
          >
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
                Frecuencia de incidencias ·{' '}
                {rows.length > bars.length ? '10 primeros · ' : ''}escala de 0 a
                100 %
              </text>
              {bars.map((r, i) => (
                <g key={i} transform={`translate(24 ${80 + i * 42})`}>
                  <text y="15" fontSize="16">
                    {r.name.length > 42 ? r.name.slice(0, 40) + '…' : r.name}
                  </text>
                  <text y="32" fontSize="13" fill="#405967">
                    {r.coverage}
                  </text>
                  <rect
                    x="420"
                    y="6"
                    width="420"
                    height="19"
                    rx="3"
                    fill="#dde7ea"
                  />
                  <rect
                    x="420"
                    y="6"
                    width={r.rate * 4.2}
                    height="19"
                    rx="3"
                    fill="#007567"
                  />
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
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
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
              type="button"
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
            {citation ? (
              <PressCopyButton
                text={citation}
                label="Copiar cita"
                source={copySource}
                ctaId="copy_chart_citation"
                module="press_charts"
              />
            ) : null}
          </div>
          <details>
            <summary className="cursor-pointer">Ver tabla completa</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <caption className="sr-only">{title}</caption>
                <thead>
                  <tr>
                    <th scope="col">Grupo</th>
                    <th scope="col">Incidencias</th>
                    <th scope="col">Cobertura</th>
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
            </div>
          </details>
        </>
      )}
    </article>
  );
}

function range(e: Period) {
  return e.from === e.to ? e.from : `${e.from} → ${e.to}`;
}

const searchable = (text: string) =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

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

type PressYearData = Awaited<ReturnType<typeof getPressYear>>;

export type PressHistoryProps = {
  mode?: 'archive' | 'rankings' | 'special';
  picked: string;
  setPicked: (date: string) => void;
  initialYear?: { year: number; data: PressYearData } | null;
  loadedAt?: string;
  siteUrl?: string;
};

export function PressHistory({
  picked,
  setPicked,
  mode,
  initialYear = null,
  loadedAt,
  siteUrl: siteUrlProp,
}: PressHistoryProps) {
  const instance = getInstanceConfig();
  const siteUrl = siteUrlProp ?? instance.siteUrl;
  const [fallbackToday] = useState(() => new Date().toISOString().slice(0, 10));
  const today = loadedAt ? loadedAt.slice(0, 10) : fallbackToday;
  const [expanded, setExpanded] = useState(false);
  const [filter, setFilter] = useState('');
  const [search, setSearch] = useState('');
  const year = Number((picked || today).slice(0, 4));
  const initialData =
    initialYear && initialYear.year === year ? initialYear.data : undefined;
  const { data, isError, refetch } = useQuery({
    queryKey: ['press', year, mode, picked, expanded],
    queryFn: () =>
      getPressYear({
        data: mode ? { year, mode, date: picked, full: expanded } : year,
      }),
    staleTime: 600000,
    placeholderData: (previous, query) => query?.queryKey[1] === year && query.queryKey[3] === picked ? previous : undefined,
    initialData,
  });
  const stats = data?.stats;
  const daily = stats?.daily ?? [];
  const date = picked || daily.at(-1)?.date || today;
  const events: PressEvent[] = data?.events ?? [];
  const term = searchable(search.trim());
  const visible = events.filter(
    (e) =>
      (!filter || filter === e.category) &&
      searchable(`${e.label} ${e.category} ${e.source} ${range(e)}`).includes(
        term,
      ),
  );
  const { selected, mean, peers } = comparison(daily, date, events);
  useEffect(() => {
    if (mode === 'archive' && selected && mean !== null)
      pressAction('archive_comparison_view');
  }, [mode, selected?.date, mean]);
  const source = `Fuente: ${instance.brandName} · GBFS de ${instance.systemName} ${instance.cityName} · Extracción: ${stats?.generated ?? ''}`;
  const reports =
    mode && mode !== 'special'
      ? []
      : events.filter(
          (e) => e.category === 'Especial' || e.category === 'Ola de calor',
        );
  const rows: Bar[] = [];
  const missing: string[] = [];
  for (const event of reports) {
    const { rate, days, total, delta, matched } = specialReport(
      daily,
      event,
      events,
    );
    if (rate === null) missing.push(`${event.label} (${range(event)})`);
    else
      rows.push({
        name: event.label,
        rate,
        coverage: `${range(event)} · ${days}/${total} días · ${delta === null ? 'Sin referencia' : `${difference(delta)} pp (${matched} ${matched === 1 ? 'día' : 'días'})`}`,
        delta,
        matched,
        context: [event.source, event.url, event.endUrl]
          .filter(Boolean)
          .join(' · '),
      });
  }
  if (!reports.some((e) => e.category === 'Ola de calor'))
    missing.push('Olas de calor sin fechas registradas');
  if (instance.id === 'zaragoza' && !reports.some((e) => e.label === 'Pilar'))
    missing.push('Pilar sin fechas documentadas para esta edición');

  const accessedIso = loadedAt ?? stats?.generated ?? `${today}T00:00:00.000Z`;
  const accessedLabel = formatDateTimeLabel(accessedIso);
  const dateUrl = `${siteUrl}${mode ? appRoutes[mode]() : appRoutes.prensa()}?fecha=${date}`;
  const dateCitation = buildPressCitation({
    brandName: instance.brandName,
    systemName: instance.systemName,
    cityName: instance.cityName,
    year: date.slice(0, 4),
    accessedDateLabel: accessedLabel,
    url: dateUrl,
    subject: `Disponibilidad de ${instance.systemName} ${instance.cityName} el ${formatDateLabel(date)}`,
  });
  const chartCitation = (title: string) =>
    buildPressCitation({
      brandName: instance.brandName,
      systemName: instance.systemName,
      cityName: instance.cityName,
      year,
      accessedDateLabel: accessedLabel,
      url: dateUrl,
      subject: `${title} · ${instance.systemName} ${instance.cityName}`,
    });

  return (
    <div className="space-y-6">
      {mode && mode !== 'archive' && (
        <div className="flex flex-wrap gap-3">
          <label>
            Año{' '}
            <input
              type="number"
              min="1900"
              max={today.slice(0, 4)}
              defaultValue={year}
              onChange={(e) => {
                if (e.target.validity.valid && e.target.value.length === 4)
                  setPicked(e.target.value + '-01-01');
              }}
            />
          </label>
          <a href={dateUrl}>Enlace permanente</a>
          {mode === 'rankings' && (
            <>
              <a href={appRoutes.statsEstaciones()}>Estaciones por periodo</a>
              <a href={appRoutes.statsBarrios()}>Barrios</a>
              <label>
                Informe de actividad y horas sin servicio{' '}
                <input
                  type="month"
                  max={today.slice(0, 7)}
                  onChange={(e) => {
                    if (e.target.value && e.target.validity.valid)
                      location.assign(appRoutes.reportMonth(e.target.value));
                  }}
                />
              </label>
            </>
          )}
          {!stats && (
            <p role="status">
              {isError || data ? 'Sin datos para este año.' : 'Consultando…'}
            </p>
          )}
        </div>
      )}
      {(!mode || mode === 'archive') && (
        <>
          {' '}
          <section
            id="cifras"
            className="ui-section-card space-y-4"
            aria-labelledby="press-figures-title"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="press-figures-title"
                  className="text-xl font-black text-[var(--foreground)]"
                >
                  Cifras fechadas
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Elige un día o pulsa un acontecimiento para comparar la red.
                  Cada cifra indica la fecha de la muestra; la disponibilidad
                  cambia cada pocos minutos.
                </p>
              </div>
              {stats?.generated ? (
                <span className="ui-chip">
                  Extracción:{' '}
                  <time dateTime={stats.generated}>
                    {formatDateTimeLabel(stats.generated)}
                  </time>
                </span>
              ) : null}
            </div>

            <div className="flex flex-wrap items-end gap-4">
              <label
                className="flex flex-col gap-1 text-xs font-semibold text-[var(--muted)]"
                htmlFor="press-date"
              >
                Fecha de comparación
                <input
                  id="press-date"
                  aria-describedby="press-date-hint"
                  className="min-h-11 rounded border border-[var(--border)] bg-[var(--background)] p-2 text-sm text-[var(--foreground)]"
                  type="date"
                  min="1900-01-01"
                  max={today}
                  value={date}
                  onChange={(e) => {
                    if (e.target.validity.valid && e.target.value)
                      setPicked(e.target.value);
                  }}
                />
              </label>
              <button
                type="button"
                className="ui-inline-action"
                onClick={() => setPicked('')}
              >
                Último dato del año actual
              </button>
              <a className="ui-inline-action" href={dateUrl}>
                Enlace para citar esta fecha
              </a>
              <PressCopyButton
                text={dateCitation}
                label="Copiar cita de la fecha"
                source="press_figures"
                ctaId="copy_date_citation"
              />
              <PressCopyButton
                text={dateUrl}
                label="Copiar enlace permanente"
                source="press_figures"
                ctaId="archive_share"
              />
            </div>
            <p id="press-date-hint" className="text-xs text-[var(--muted)]">
              Día UTC cerrado. La fecha también determina el año de los
              informes, rankings y acontecimientos.
            </p>

            {isError ? (
              <p role="alert" className="text-sm text-[var(--danger)]">
                No se pudo consultar el histórico.{' '}
                <button
                  type="button"
                  className="ui-inline-action"
                  onClick={() => void refetch()}
                >
                  Reintentar
                </button>
              </p>
            ) : !data ? (
              <p
                role="status"
                aria-busy="true"
                className="text-sm text-[var(--muted)]"
              >
                Consultando {year}…
              </p>
            ) : !stats ? (
              <p role="alert" className="text-sm text-[var(--danger)]">
                Histórico temporalmente inaccesible.{' '}
                <button
                  type="button"
                  className="ui-inline-action"
                  onClick={() => void refetch()}
                >
                  Reintentar
                </button>
              </p>
            ) : (
              <>
                <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                  <div className="ui-metric-card">
                    <dt className="stat-label">Fecha de la muestra</dt>
                    <dd className="stat-value">
                      <time dateTime={date}>{formatDateLabel(date)}</time>
                    </dd>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Día UTC cerrado.
                    </p>
                  </div>
                  <div className="ui-metric-card">
                    <dt className="stat-label">Incidencias</dt>
                    <dd className="stat-value">
                      {selected ? format(selected.rate) : 'Sin datos'}
                    </dd>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {selected
                        ? 'Estaciones observadas con al menos una muestra sin bicis o anclajes.'
                        : `Sin datos para ${date}.`}
                    </p>
                  </div>
                  <div className="ui-metric-card">
                    <dt className="stat-label">Media de días equivalentes</dt>
                    <dd className="stat-value">
                      {mean === null ? 'Sin referencia' : format(mean)}
                    </dd>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {peers.length > 0
                        ? `${peers.length} ${peers.length === 1 ? 'día equivalente' : 'días equivalentes'}`
                        : 'Sin días equivalentes disponibles.'}
                    </p>
                  </div>
                  <div className="ui-metric-card">
                    <dt className="stat-label">Diferencia</dt>
                    <dd className="stat-value">
                      {mean !== null && selected
                        ? `${difference(selected.rate - mean)} pp`
                        : 'Sin comparación'}
                    </dd>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Puntos porcentuales frente a la media equivalente.
                    </p>
                  </div>
                </dl>
                <p className="text-xs leading-5 text-[var(--muted)]">
                  {metric} Se cuentan solo días cerrados. {daily.length}{' '}
                  {daily.length === 1 ? 'día' : 'días'} con datos en {year}.{' '}
                  {source}
                </p>
                {data.affected?.length ? (
                  <details>
                    <summary>
                      Estaciones y barrios afectados ({data.affected.length})
                    </summary>
                    <ul>
                      {data.affected.map((s, n) => (
                        <li key={n}>
                          {s.name} {s.district}
                        </li>
                      ))}
                    </ul>
                  </details>
                ) : null}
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
              </>
            )}
          </section>
          {data ? (
            <details
              open={!mode || expanded}
              onToggle={(e) => {if(mode) setExpanded(e.currentTarget.open)}}
            >
              <summary className="ui-inline-action">
                Buscar acontecimiento
              </summary>
              <section
                id="acontecimientos"
                className="ui-section-card space-y-4"
                aria-labelledby="press-events-title"
              >
                <div>
                  <h2
                    id="press-events-title"
                    className="text-xl font-black text-[var(--foreground)]"
                  >
                    Acontecimientos
                  </h2>
                  <p className="mt-1 text-sm text-[var(--muted)]">
                    Calendario histórico · {year} · {events.length} registros.
                    Selecciona un acontecimiento o periodo para llevar la
                    comparación a su primera fecha.
                  </p>
                </div>
                {data.unavailable.length > 0 && (
                  <p role="status" className="text-xs text-[var(--warning)]">
                    Calendario parcial. Fuentes sin actualizar:{' '}
                    {data.unavailable.join(' · ')}.
                  </p>
                )}
                <p className="text-sm text-[var(--muted)]">
                  Selección de acontecimientos y periodos orientativos. La
                  coincidencia de fechas no demuestra causalidad. Las
                  actividades de la agenda municipal son anuncios y no se
                  excluyen por sí solas de la comparación.
                </p>
                <div className="flex flex-wrap gap-2">
                  <label className="sr-only" htmlFor="press-event-search">
                    Buscar en el calendario
                  </label>
                  <input
                    id="press-event-search"
                    type="search"
                    aria-label="Buscar en el calendario"
                    placeholder="Equipo, evento, fecha o fuente"
                    className="min-h-11 min-w-0 flex-1 rounded border border-[var(--border)] bg-[var(--background)] p-2 text-sm text-[var(--foreground)]"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                  <label className="sr-only" htmlFor="press-event-category">
                    Tipo de acontecimiento
                  </label>
                  <select
                    id="press-event-category"
                    className="min-h-11 rounded border border-[var(--border)] bg-[var(--background)] p-2 text-sm text-[var(--foreground)]"
                    aria-label="Tipo de acontecimiento"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                  >
                    <option value="">Todas las categorías</option>
                    {[...new Set([...events.map((e) => e.category), filter])]
                      .filter(Boolean)
                      .map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                  </select>
                </div>
                <ul
                  className="max-h-64 space-y-2 overflow-auto text-sm"
                  aria-label={`Acontecimientos de ${year}`}
                >
                  {visible.map((e, i) => (
                    <li key={i}>
                      <button
                        type="button"
                        disabled={e.from > today}
                        className="text-left enabled:underline"
                        onClick={() => {
                          pressAction('archive_event_selected');
                          setPicked(
                            e.from < `${year}-01-01` ? `${year}-01-01` : e.from,
                          );
                        }}
                      >
                        {range(e)} · {e.category} · {e.label}
                      </button>{' '}
                      {e.from < e.to && e.from <= today && (
                        <input
                          type="date"
                          aria-label={'Día de ' + e.label}
                          min={e.from}
                          max={e.to < today ? e.to : today}
                          onChange={(ev) => {
                            if (ev.target.value && ev.target.validity.valid)
                              setPicked(ev.target.value);
                          }}
                        />
                      )}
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
                {!visible.length && (
                  <p role="status">Sin resultados para estos filtros.</p>
                )}
                <div>
                  <button
                    type="button"
                    disabled={!visible.length}
                    className="ui-inline-action"
                    onClick={() =>
                      download(
                        `calendario-${year}.csv`,
                        'text/csv;charset=utf-8',
                        '\uFEFF' +
                          toCsv(
                            [
                              'Desde',
                              'Hasta',
                              'Categoría',
                              'Nombre',
                              'Fuente',
                              'Enlace',
                              'Enlace de cierre',
                            ],
                            visible.map((e) => [
                              e.from,
                              e.to,
                              e.category,
                              e.label,
                              e.source,
                              e.url,
                              e.endUrl,
                            ]),
                          ),
                      )
                    }
                  >
                    Calendario CSV ({visible.length})
                  </button>
                </div>
              </section>
            </details>
          ) : null}
        </>
      )}
      {data && stats ? (
        <>
          {(!mode || mode === 'archive') && (
            <section
              id="archivo"
              className="ui-section-card space-y-6"
              aria-labelledby="press-archive-title"
            >
              <div>
                <h2
                  id="press-archive-title"
                  className="text-xl font-black text-[var(--foreground)]"
                >
                  Archivo y comparador
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {date}: compara la incidencia del día con la media de días
                  equivalentes.
                </p>
              </div>
              {!selected ? (
                <p role="status" className="text-sm text-[var(--muted)]">
                  Sin datos para {date}.
                </p>
              ) : mean === null ? (
                <p className="text-sm text-[var(--muted)]">
                  {date}: {format(selected.rate)} de estaciones con incidencias.
                  Sin días equivalentes disponibles.
                </p>
              ) : (
                <Chart
                  title={`Comparación · ${date}`}
                  source={source}
                  method={`% de estaciones observadas. Referencia: media de días equivalentes. ${equivalents}`}
                  citation={chartCitation(`Comparación · ${date}`)}
                  copySource="press_archive"
                  rows={[
                    {
                      name: date,
                      rate: selected.rate,
                      coverage: `Diferencia: ${difference(selected.rate - mean)} puntos porcentuales`,
                      delta: selected.rate - mean,
                    },
                    {
                      name: 'Media de días equivalentes',
                      rate: mean,
                      coverage: `${peers.length} días`,
                    },
                    ...peers.map((d) => ({
                      name: d.date,
                      rate: d.rate,
                      coverage: 'Día equivalente',
                    })),
                  ]}
                />
              )}
            </section>
          )}
          {(!mode || mode === 'special') && (
            <section className="ui-section-card">
              <Chart
                title={`Informes especiales · ${year}`}
                source={source}
                method={`Media diaria del porcentaje de estaciones observadas con incidencias. Entre paréntesis, días comparables. Diferencia en puntos porcentuales (pp): media de las diferencias diarias frente a la media de días equivalentes. ${equivalents}`}
                citation={chartCitation(`Informes especiales · ${year}`)}
                copySource="press_archive"
                rows={rows}
              />
              {reports
                .filter((e) => e.url)
                .map((e) => (
                  <p key={`${e.from}-${e.label}`} className="text-sm">
                    {e.label} · {range(e)} · <EventSource event={e} />
                    {e.cityEventPath ? (
                      <>
                        {' '}
                        · <CityEventLink event={e} />
                      </>
                    ) : null}
                  </p>
                ))}
              {!!missing.length && (
                <p role="status" className="text-sm text-[var(--muted)]">
                  Sin datos: {missing.join(' · ')}
                </p>
              )}
            </section>
          )}
          {(!mode || mode === 'rankings') && (
            <section
              id="rankings"
              className="ui-section-card space-y-6"
              aria-labelledby="press-rankings-title"
            >
              <div>
                <h2
                  id="press-rankings-title"
                  className="text-xl font-black text-[var(--foreground)]"
                >
                  Rankings de incidencia · {year}
                </h2>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  Estaciones y barrios con mayor porcentaje de días-estación con
                  incidencia en el año seleccionado. Los rankings tienen su
                  propia tabla y descarga CSV/SVG.
                </p>
              </div>
              {(['stations', 'districts'] as const).map((key) => (
                <Chart
                  key={key}
                  title={`Ranking de ${key === 'stations' ? 'estaciones' : 'barrios'} · ${year}`}
                  source={source}
                  method={`Porcentaje de días-estación con incidencia. Mínimo: 30 fechas observadas y 2 fechas con incidencia. Cobertura de la red: ${daily[0]?.date} a ${daily.at(-1)?.date} (${daily.length} días).`}
                  citation={chartCitation(
                    `Ranking de ${key === 'stations' ? 'estaciones' : 'barrios'} · ${year}`,
                  )}
                  copySource="press_rankings"
                  rows={stats[key].map((r) => ({
                    name: r.name,
                    rate: r.rate,
                    coverage: `${r.issues} de ${r.days} días-estación`,
                  }))}
                />
              ))}
              {!!stats.unmapped && (
                <p className="text-sm text-[var(--muted)]">
                  {stats.unmapped}{' '}
                  {stats.unmapped === 1
                    ? 'estación sin barrio asignado, excluida del ranking de barrios.'
                    : 'estaciones sin barrio asignado, excluidas del ranking de barrios.'}
                </p>
              )}
            </section>
          )}
        </>
      ) : null}
    </div>
  );
}
