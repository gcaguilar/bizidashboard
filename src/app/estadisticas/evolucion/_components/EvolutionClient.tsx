'use client';

import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { getRouteApi, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { MetricCard, MetricGrid } from '@/components/ui/metric-card';
import { formatInteger } from '@/lib/format';
import { getCityName, getSystemName } from '@/lib/site';
import {
  EVOLUTION_ACTIVITY_LEGEND,
  EVOLUTION_AVAILABILITY_LEGEND,
  type EvolutionFrame,
  type EvolutionGranularity,
  type EvolutionMetric,
  type EvolutionSeries,
  type EvolutionSeriesStation,
} from '@/lib/evolution-model';
import { formatMonthLabel } from '@/lib/months';
import type { EvolutionMeta } from '@/lib/evolution-series';
import { evolutionSeriesQueryOptions } from '@/server-functions/evolution';

const EvolutionMap = lazy(() =>
  import('./EvolutionMap').then((module) => ({ default: module.EvolutionMap }))
);

const routeApi = getRouteApi('/estadisticas/evolucion');

type EvolutionClientProps = {
  meta: EvolutionMeta;
  initialSeries: EvolutionSeries;
  initialParams: { granularity: EvolutionGranularity; month: string | null };
};

const SPEEDS = [1, 2, 4] as const;

function FrameSparkline({
  frames,
  activeIndex,
  onSelect,
}: {
  frames: EvolutionFrame[];
  activeIndex: number;
  onSelect: (index: number) => void;
}) {
  const width = 600;
  const height = 48;
  const max = Math.max(1, ...frames.map((frame) => frame.observedCount));
  const points = frames.map((frame, index) => ({
    x: frames.length === 1 ? width / 2 : (index / (frames.length - 1)) * width,
    y: height - 4 - (frame.observedCount / max) * (height - 10),
  }));
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');
  const active = points[activeIndex];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="h-12 w-full cursor-pointer rounded-lg bg-[var(--secondary)]/60"
      role="img"
      aria-label="Evolución del número de estaciones observadas"
      onClick={(event) => {
        if (frames.length === 0) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
        onSelect(Math.round(ratio * (frames.length - 1)));
      }}
    >
      <path d={path} fill="none" stroke="#0f766e" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      {active ? (
        <line
          x1={active.x}
          x2={active.x}
          y1={0}
          y2={height}
          stroke="#2dd4bf"
          strokeWidth={1}
          vectorEffect="non-scaling-stroke"
        />
      ) : null}
    </svg>
  );
}

function StationDetail({
  frames,
  station,
  stationId,
  onClose,
}: {
  frames: EvolutionFrame[];
  station: EvolutionSeriesStation | undefined;
  stationId: string;
  onClose: () => void;
}) {
  const values = frames.map((frame) => frame.values[stationId] ?? null);
  const latest = [...values].reverse().find((value) => value && !value.stale) ?? values[values.length - 1];
  const maxOccupancy = Math.max(0.01, ...values.map((value) => value?.occupancy ?? 0));

  return (
    <div className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">Estación seleccionada</p>
          <h3 className="mt-1 text-base font-black text-[var(--foreground)]">{station?.name ?? stationId}</h3>
          <p className="text-[11px] text-[var(--muted)]">ID {stationId} · capacidad {station?.capacity ?? '—'}</p>
        </div>
        <Button variant="chip" size="sm" onClick={onClose} aria-label="Cerrar detalle">
          ×
        </Button>
      </div>

      {latest ? (
        <div className="grid grid-cols-2 gap-2 text-sm">
          <div className="rounded-lg bg-[var(--secondary)] px-3 py-2">
            <p className="text-[10px] uppercase text-[var(--muted)]">Bicis</p>
            <p className="font-bold text-[var(--foreground)]">{formatInteger(Math.round(latest.bikes))}</p>
          </div>
          <div className="rounded-lg bg-[var(--secondary)] px-3 py-2">
            <p className="text-[10px] uppercase text-[var(--muted)]">Huecos</p>
            <p className="font-bold text-[var(--foreground)]">{formatInteger(Math.round(latest.anchors))}</p>
          </div>
          <div className="rounded-lg bg-[var(--secondary)] px-3 py-2">
            <p className="text-[10px] uppercase text-[var(--muted)]">Ocupación</p>
            <p className="font-bold text-[var(--foreground)]">{Math.round(latest.occupancy * 100)}%</p>
          </div>
          <div className="rounded-lg bg-[var(--secondary)] px-3 py-2">
            <p className="text-[10px] uppercase text-[var(--muted)]">Rotación/día</p>
            <p className="font-bold text-[var(--foreground)]">{latest.demand.toFixed(1)}</p>
          </div>
        </div>
      ) : (
        <p className="text-xs text-[var(--muted)]">Sin datos en el fotograma actual.</p>
      )}

      <div>
        <p className="text-[11px] font-semibold text-[var(--foreground)]">Ocupación a lo largo del tiempo</p>
        <div className="mt-2 flex h-12 items-end gap-[2px]">
          {values.map((value, index) => (
            <div
              key={index}
              className="min-w-[2px] flex-1 rounded-t-sm bg-[var(--primary)]/70"
              style={{ height: `${Math.max(4, ((value?.occupancy ?? 0) / maxOccupancy) * 100)}%` }}
              title={value ? `${Math.round(value.occupancy * 100)}%` : 'Sin datos'}
            />
          ))}
        </div>
      </div>

      <p className="text-[11px] leading-relaxed text-[var(--muted)]">
        Primera observación: <strong className="text-[var(--foreground)]">{station?.firstDay ?? 'sin datos'}</strong>.
        Última observación: <strong className="text-[var(--foreground)]">{station?.lastDay ?? 'sin datos'}</strong>.
        No son fechas oficiales de apertura o cierre.
      </p>
    </div>
  );
}

export function EvolutionClient({ meta, initialSeries, initialParams }: EvolutionClientProps) {
  const search = routeApi.useSearch();
  const navigate = useNavigate({ from: '/estadisticas/evolucion' });

  const granularity: EvolutionGranularity = search.granularity ?? initialParams.granularity;
  const metric: EvolutionMetric = search.metric ?? 'availability';
  const defaultMonth = meta.months[meta.months.length - 1] ?? null;
  const month = search.month ?? initialParams.month ?? defaultMonth;
  const selectedStationId = search.station ?? null;
  const seriesMonth = granularity === 'day' ? month : null;

  const [initialPayload] = useState(() => ({
    granularity: initialParams.granularity,
    month: initialParams.month,
  }));
  const seriesQuery = useQuery({
    ...evolutionSeriesQueryOptions(granularity, seriesMonth),
    initialData:
      initialPayload.granularity === granularity && initialPayload.month === seriesMonth
        ? initialSeries
        : undefined,
  });
  const series = seriesQuery.data ?? initialSeries;
  const frames = series.frames;

  const stationById = useMemo(
    () => new Map(series.stations.map((station) => [station.id, station])),
    [series.stations]
  );

  // El fotograma se guarda por clave (no por índice) para que un cambio de
  // granularidad no desplace la selección a una fecha distinta.
  const lastInitialKey = initialSeries.frames[initialSeries.frames.length - 1]?.key ?? null;
  const [selectedKey, setSelectedKey] = useState<string | null>(() => search.date ?? lastInitialKey);
  const [syncedDate, setSyncedDate] = useState<string | undefined>(() => search.date);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [reducedMotion, setReducedMotion] = useState(false);

  const effectiveKey =
    search.date && search.date !== syncedDate ? search.date : selectedKey;
  const frameIndex = useMemo(() => {
    if (frames.length === 0) return 0;
    if (effectiveKey) {
      const found = frames.findIndex((frame) => frame.key === effectiveKey);
      if (found >= 0) return found;
      const earlier = frames.filter((frame) => frame.key <= effectiveKey).length;
      if (earlier > 0) return earlier - 1;
    }
    return frames.length - 1;
  }, [effectiveKey, frames]);

  useEffect(() => {
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  const updateSearch = useCallback(
    (patch: Record<string, string | undefined>) => {
      void navigate({
        replace: true,
        resetScroll: false,
        search: (previous) => ({ ...previous, ...patch }),
      });
    },
    [navigate]
  );

  const goToFrame = useCallback(
    (index: number, syncUrl = true) => {
      const clamped = Math.min(Math.max(0, index), Math.max(0, frames.length - 1));
      const key = frames[clamped]?.key ?? null;
      setSelectedKey(key);
      if (syncUrl) {
        setSyncedDate(key ?? undefined);
        updateSearch({ date: key ?? undefined });
      }
    },
    [frames, updateSearch]
  );

  useEffect(() => {
    if (!playing || frames.length < 2 || reducedMotion) return;
    const timer = window.setInterval(() => {
      if (frameIndex >= frames.length - 1) {
        setPlaying(false);
        return;
      }
      goToFrame(frameIndex + 1, false);
    }, 900 / speed);
    return () => window.clearInterval(timer);
  }, [frameIndex, frames.length, goToFrame, playing, reducedMotion, speed]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(target.tagName)) return;
      if (event.key === ' ') {
        event.preventDefault();
        setPlaying((value) => !value);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        goToFrame(frameIndex + 1);
      } else if (event.key === 'ArrowLeft') {
        event.preventDefault();
        goToFrame(frameIndex - 1);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [frameIndex, goToFrame]);

  const frame = frames[frameIndex] ?? null;
  const legend = metric === 'activity' ? EVOLUTION_ACTIVITY_LEGEND : EVOLUTION_AVAILABILITY_LEGEND;

  const replay = () => {
    if (frames.length < 2) return;
    goToFrame(0);
    setPlaying(!reducedMotion);
  };

  const goToPresent = () => {
    setPlaying(false);
    goToFrame(frames.length - 1);
  };

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5">
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">Historial observado</p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          Evolución de la red {getSystemName()} {getCityName()}
        </h1>
        <p className="mt-3 max-w-3xl text-sm text-[var(--muted)] md:text-base">
          Reproduce día a día cómo cambian la disponibilidad y la rotación estimada de cada estación.
          Los colores muestran el estado de cada punto, el tamaño representa su capacidad actual y
          los anillos señalan las estaciones que aparecen por primera vez en los datos.
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
          <span className="ui-chip">
            {meta.firstDay && meta.lastDay ? `${meta.firstDay} → ${meta.lastDay}` : 'Sin series históricas'}
          </span>
          <span className="ui-chip">{formatInteger(series.stations.length)} estaciones</span>
          <span className="ui-chip">{formatInteger(meta.dayCount)} días de datos</span>
          {seriesQuery.isFetching ? <span className="ui-chip">Actualizando…</span> : null}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button onClick={replay} disabled={frames.length < 2}>
            ▶ Reproducir evolución
          </Button>
          <Button variant="cta" onClick={goToPresent} disabled={frames.length === 0}>
            Ir al presente
          </Button>
        </div>
      </header>

      {frames.length === 0 ? (
        <Card className="ui-section-card">
          <h2 className="text-lg font-black text-[var(--foreground)]">Todavía no hay fotogramas para mostrar</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">
            La visualización necesita agregados diarios o el estado actual de las estaciones.
            Vuelve a intentarlo cuando el pipeline de datos haya generado el primer rollup.
          </p>
        </Card>
      ) : (
        <>
          <MetricGrid columns={4}>
            <MetricCard
              label="Estaciones observadas"
              value={formatInteger(frame?.stationCount ?? 0)}
              detail={frame?.isPartial ? 'Fotograma con cobertura parcial' : 'Con datos en este fotograma'}
            />
            <MetricCard
              label="Bicis disponibles"
              value={formatInteger(frame?.bikesAvailable ?? 0)}
              detail="Suma de la media de bicis por estación"
            />
            <MetricCard
              label="Ocupación media"
              value={`${Math.round((frame?.occupancyAvg ?? 0) * 100)}%`}
              detail="Bicis respecto a la capacidad actual"
            />
            <MetricCard
              label="Rotación estimada"
              value={(frame?.activityAvg ?? 0).toFixed(1)}
              detail="Movimientos diarios por estación"
            />
          </MetricGrid>

          <section className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
            <Card variant="panel" className="h-[440px] sm:h-[520px]">
              <Suspense fallback={<div className="flex h-full items-center justify-center text-sm text-[var(--muted)]">Cargando mapa…</div>}>
                <EvolutionMap
                  stations={series.stations}
                  values={frame?.values ?? {}}
                  granularity={granularity}
                  frameKey={frame?.key ?? ''}
                  metric={metric}
                  selectedStationId={selectedStationId}
                  onSelectStation={(stationId) => updateSearch({ station: stationId ?? undefined })}
                  reducedMotion={reducedMotion}
                />
              </Suspense>
            </Card>

            <Card className="ui-section-card">
              {selectedStationId ? (
                <StationDetail
                  frames={frames}
                  station={stationById.get(selectedStationId)}
                  stationId={selectedStationId}
                  onClose={() => updateSearch({ station: undefined })}
                />
              ) : (
                <div className="space-y-3">
                  <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">Cómo leer el mapa</p>
                  <h3 className="text-base font-black text-[var(--foreground)]">
                    {metric === 'availability' ? 'Disponibilidad' : 'Actividad estimada'}
                  </h3>
                  <div className="space-y-2">
                    {legend.map((entry) => (
                      <div key={entry.color} className="flex items-start gap-2">
                        <span
                          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/70 text-[10px] font-bold text-white"
                          style={{ backgroundColor: entry.color }}
                          aria-hidden="true"
                        >
                          {entry.icon}
                        </span>
                        <span className="text-[11px] leading-snug text-[var(--muted)]">
                          <strong className="text-[var(--foreground)]">{entry.label}</strong> · {entry.description}
                        </span>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-[var(--border)] pt-3 text-[11px] leading-relaxed text-[var(--muted)]">
                    <p><strong className="text-[var(--foreground)]">Tamaño</strong>: capacidad actual de la estación.</p>
                    <p className="mt-1"><strong className="text-[var(--foreground)]">Anillo teal</strong>: primera observación en este fotograma.</p>
                    <p className="mt-1"><strong className="text-[var(--foreground)]">Opacidad baja</strong>: dato recurrente de un hueco de muestreo.</p>
                  </div>
                </div>
              )}
            </Card>
          </section>

          <section className="ui-section-card" aria-label="Controles de la línea de tiempo">
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={() => goToFrame(frameIndex - 1)} aria-label="Fotograma anterior" variant="icon-button" size="icon" disabled={frameIndex <= 0}>
                ‹
              </Button>
              <Button
                onClick={() => setPlaying((value) => !value)}
                aria-label={playing ? 'Pausar' : 'Reproducir'}
                aria-pressed={playing}
                disabled={reducedMotion || frames.length < 2}
              >
                {playing ? '❚❚ Pausar' : '▶ Reproducir'}
              </Button>
              <Button
                onClick={() => goToFrame(frameIndex + 1)}
                aria-label="Fotograma siguiente"
                variant="icon-button"
                size="icon"
                disabled={frameIndex >= frames.length - 1}
              >
                ›
              </Button>

              <div className="mx-1 h-6 w-px bg-[var(--border)]" />

              <div className="flex items-center gap-1" role="group" aria-label="Granularidad temporal">
                {(['week', 'day', 'month'] as const).map((option) => (
                  <Button
                    key={option}
                    variant={granularity === option ? 'default' : 'chip'}
                    size="sm"
                    aria-pressed={granularity === option}
                    onClick={() => {
                      updateSearch({
                        granularity: option,
                        month: option === 'day' ? month ?? defaultMonth ?? undefined : undefined,
                        date: undefined,
                      });
                      setPlaying(false);
                    }}
                  >
                    {option === 'week' ? 'Semana' : option === 'day' ? 'Día' : 'Mes'}
                  </Button>
                ))}
              </div>

              {granularity === 'day' && meta.months.length > 0 ? (
                <label className="ml-1 flex items-center gap-2 text-xs text-[var(--muted)]">
                  Mes
                  <select
                    className="min-h-8 rounded-lg border border-[var(--input)] bg-[var(--card)] px-2 text-xs text-[var(--foreground)]"
                    value={month ?? ''}
                    aria-label="Mes del timelapse diario"
                    onChange={(event) => {
                      updateSearch({ month: event.target.value, date: undefined });
                      setPlaying(false);
                    }}
                  >
                    {[...meta.months].reverse().map((option) => (
                      <option key={option} value={option}>
                        {formatMonthLabel(option)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <div className="mx-1 h-6 w-px bg-[var(--border)]" />

              <div className="flex items-center gap-1" role="group" aria-label="Métrica del mapa">
                <Button
                  variant={metric === 'availability' ? 'default' : 'chip'}
                  size="sm"
                  aria-pressed={metric === 'availability'}
                  onClick={() => updateSearch({ metric: 'availability' })}
                >
                  Disponibilidad
                </Button>
                <Button
                  variant={metric === 'activity' ? 'default' : 'chip'}
                  size="sm"
                  aria-pressed={metric === 'activity'}
                  onClick={() => updateSearch({ metric: 'activity' })}
                >
                  Actividad
                </Button>
              </div>

              <label className="ml-auto flex items-center gap-2 text-xs text-[var(--muted)]">
                Velocidad
                <select
                  className="min-h-8 rounded-lg border border-[var(--input)] bg-[var(--card)] px-2 text-xs text-[var(--foreground)]"
                  value={speed}
                  aria-label="Velocidad de reproducción"
                  onChange={(event) => setSpeed(Number(event.target.value) as (typeof SPEEDS)[number])}
                >
                  {SPEEDS.map((option) => (
                    <option key={option} value={option}>{option}×</option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-bold text-[var(--foreground)]">{frame?.label}</p>
                <p className="text-[11px] text-[var(--muted)]">
                  {frameIndex + 1} de {frames.length} fotogramas
                  {frame?.isPartial ? ' · cobertura parcial' : ''}
                </p>
              </div>
              {frame?.isPartial ? <Badge variant="warning">Cobertura parcial</Badge> : null}
            </div>

            <div className="mt-3">
              <FrameSparkline frames={frames} activeIndex={frameIndex} onSelect={(index) => goToFrame(index)} />
              <input
                type="range"
                min={0}
                max={Math.max(0, frames.length - 1)}
                value={frameIndex}
                aria-label="Seleccionar fecha del timelapse"
                className="mt-2 w-full accent-[var(--primary)]"
                onChange={(event) => goToFrame(Number(event.target.value))}
              />
              <div className="flex justify-between text-[10px] text-[var(--muted)]">
                <span>{frames[0]?.shortLabel}</span>
                <span>{frames[frames.length - 1]?.shortLabel}</span>
              </div>
            </div>
          </section>

          {series.findings.length > 0 ? (
            <section className="ui-section-card">
              <h2 className="text-lg font-black text-[var(--foreground)]">Qué cambia entre el inicio y el final</h2>
              <p className="mt-1 text-xs text-[var(--muted)]">
                Basado en el primer fotograma con cobertura completa y el último disponible.
              </p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {series.findings.map((finding) => (
                  <div key={finding.id} className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3">
                    <Badge variant={finding.tone === 'positive' ? 'success' : finding.tone === 'negative' ? 'danger' : 'muted'}>
                      {finding.label}
                    </Badge>
                    <p className="mt-2 text-xs leading-snug text-[var(--foreground)]">{finding.detail}</p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}

      <section className="ui-section-card">
        <h2 className="text-lg font-black text-[var(--foreground)]">Nota metodológica</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[var(--muted)]">
          <li>Los días son UTC y coinciden con los agregados diarios de estación; el último fotograma puede incluir el estado en vivo.</li>
          <li>La primera y la última observación indican cuándo una estación aparece o deja de verse en los datos, no una apertura o cierre oficial.</li>
          <li>El tamaño usa la capacidad actual: el proyecto no guarda el histórico de cambios de capacidad.</li>
          <li>La actividad es una estimación de rotación a partir de los mínimos y máximos de bicis y anclajes; no cuenta viajes reales.</li>
          <li>Los huecos de muestreo se heredan con opacidad reducida y su rotación se muestra como cero para no inventar movimientos.</li>
          <li>El último fotograma de la serie semanal o mensual puede estar incompleto; se marca como cobertura parcial.</li>
        </ul>
      </section>
    </div>
  );
}
