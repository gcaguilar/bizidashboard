'use client';

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react';
import { getRouteApi, useNavigate } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { RelatedContent } from '@/components/layout/interior';
import { ShareButton } from '@/app/_components/ShareButton';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card } from '@/components/ui/card';
import { MetricCard, MetricGrid } from '@/components/ui/metric-card';
import { formatDecimal, formatInteger, formatPercent } from '@/lib/format';
import { getCityName, getSystemName } from '@/lib/site';
import { appRoutes } from '@/lib/routes';
import { useT } from '@/lib/i18n/use-locale';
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
import { getEvolutionCopy, localizeLegend } from './evolution-copy';
import type { EvolutionMapProps } from './EvolutionMap';
import {
  buildEvolutionShareUrl,
  buildFrameDelta,
  buildFrameEventMap,
  buildTimelineEventMarks,
  formatDateTimeLocalized,
  formatFrameLabelLocalized,
  formatFrameShortLabelLocalized,
  formatSigned,
  type EvolutionEventMarker,
  type TimelineEventMark,
} from './evolution-view-model';

const EvolutionMap = lazy(() =>
  import('./EvolutionMap').then((module) => ({ default: module.EvolutionMap }))
);

const routeApi = getRouteApi('/estadisticas/evolucion');

type EvolutionClientProps = {
  meta: EvolutionMeta;
  initialSeries: EvolutionSeries;
  initialParams: { granularity: EvolutionGranularity; month: string | null };
  events?: EvolutionEventMarker[];
  /** Sustitución opcional del mapa para pruebas o carga diferida propia. */
  MapComponent?: ComponentType<EvolutionMapProps>;
};

const SPEEDS = [1, 2, 4] as const;

function TimelineSparkline({
  frames,
  activeIndex,
  eventMarks,
  onSelect,
  ariaLabel,
}: {
  frames: EvolutionFrame[];
  activeIndex: number;
  eventMarks: TimelineEventMark[];
  onSelect: (index: number) => void;
  ariaLabel: string;
}) {
  const width = 600;
  const height = 64;
  const max = Math.max(1, ...frames.map((frame) => frame.observedCount));
  const points = frames.map((frame, index) => ({
    x: frames.length === 1 ? width / 2 : (index / (frames.length - 1)) * width,
    y: height - 6 - (frame.observedCount / max) * (height - 16),
  }));
  const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x},${point.y}`).join(' ');
  const active = points[activeIndex];

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio="none"
      className="h-16 w-full cursor-pointer touch-manipulation rounded-lg bg-[var(--secondary)]/60"
      role="img"
      aria-label={ariaLabel}
      onClick={(event) => {
        if (frames.length === 0) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width));
        onSelect(Math.round(ratio * (frames.length - 1)));
      }}
    >
      <path d={path} fill="none" stroke="#0f766e" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      {eventMarks.map((mark, index) => {
        const point = points[mark.frameIndex];
        if (!point) return null;
        return (
          <g key={`${mark.event.id}-${index}`} aria-label={`${mark.event.title} · ${mark.event.from}`}>
            <line
              x1={point.x}
              x2={point.x}
              y1={0}
              y2={height}
              stroke="#b45309"
              strokeWidth={1.4}
              strokeDasharray="2 3"
              vectorEffect="non-scaling-stroke"
            />
            <circle cx={point.x} cy={6} r={3} fill="#b45309" />
          </g>
        );
      })}
      {active ? (
        <line
          x1={active.x}
          x2={active.x}
          y1={0}
          y2={height}
          stroke="#2dd4bf"
          strokeWidth={1.5}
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
  copy,
  locale,
}: {
  frames: EvolutionFrame[];
  station: EvolutionSeriesStation | undefined;
  stationId: string;
  onClose: () => void;
  copy: ReturnType<typeof getEvolutionCopy>;
  locale: 'es' | 'en';
}) {
  const values = frames.map((frame) => frame.values[stationId] ?? null);
  const latest =
    [...values].reverse().find((value) => value && !value.stale) ?? values[values.length - 1];
  const maxOccupancy = Math.max(0.01, ...values.map((value) => value?.occupancy ?? 0));
  const chartLabel = `${copy.stationChart}: ${station?.name ?? stationId}`;

  return (
    <Card variant="section">
      <div className="flex items-start justify-between gap-2">
        <div>
          <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
            {copy.stationSelected}
          </p>
          <h3 className="mt-1 text-base font-black text-[var(--foreground)]">
            {station?.name ?? stationId}
          </h3>
          <p className="text-[11px] text-[var(--muted)]">
            {copy.stationIdCapacity(stationId, station ? String(station.capacity) : '—')}
          </p>
        </div>
        <Button variant="chip" size="sm" className="min-h-11 min-w-11" onClick={onClose} aria-label={copy.stationClose}>
          ×
        </Button>
      </div>

      {latest ? (
        <div className="mt-3 grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          <div className="rounded-lg bg-[var(--secondary)] px-3 py-2">
            <p className="text-[10px] uppercase text-[var(--muted)]">{copy.stationBikes}</p>
            <p className="font-bold text-[var(--foreground)]">
              {formatInteger(Math.round(latest.bikes), locale)}
            </p>
          </div>
          <div className="rounded-lg bg-[var(--secondary)] px-3 py-2">
            <p className="text-[10px] uppercase text-[var(--muted)]">{copy.stationAnchors}</p>
            <p className="font-bold text-[var(--foreground)]">
              {formatInteger(Math.round(latest.anchors), locale)}
            </p>
          </div>
          <div className="rounded-lg bg-[var(--secondary)] px-3 py-2">
            <p className="text-[10px] uppercase text-[var(--muted)]">{copy.stationOccupancy}</p>
            <p className="font-bold text-[var(--foreground)]">
              {Math.round(latest.occupancy * 100)}%
            </p>
          </div>
          <div className="rounded-lg bg-[var(--secondary)] px-3 py-2">
            <p className="text-[10px] uppercase text-[var(--muted)]">{copy.stationRotation}</p>
            <p className="font-bold text-[var(--foreground)]">{latest.demand.toFixed(1)}</p>
          </div>
        </div>
      ) : (
        <p className="mt-3 text-xs text-[var(--muted)]">{copy.stationNoData}</p>
      )}
      {latest?.stale ? (
        <p className="mt-2 text-[11px] text-[var(--muted)]">{copy.stationStaleNote}</p>
      ) : null}

      <div className="mt-4">
        <p className="text-[11px] font-semibold text-[var(--foreground)]">{copy.stationChart}</p>
        <div
          role="img"
          aria-label={chartLabel}
          className="mt-2 flex h-12 items-end gap-[2px]"
        >
          {values.map((value, index) => (
            <div
              key={index}
              className={`min-w-[2px] flex-1 rounded-t-sm ${
                value?.stale ? 'bg-[var(--primary)]/30' : 'bg-[var(--primary)]/70'
              }`}
              style={{ height: `${Math.max(4, ((value?.occupancy ?? 0) / maxOccupancy) * 100)}%` }}
              title={value ? `${Math.round(value.occupancy * 100)}%` : copy.noData}
            />
          ))}
        </div>
      </div>

      <p className="mt-3 text-[11px] leading-relaxed text-[var(--muted)]">
        {copy.stationFirst}:{' '}
        <strong className="text-[var(--foreground)]">{station?.firstDay ?? '—'}</strong>.{' '}
        {copy.stationLast}:{' '}
        <strong className="text-[var(--foreground)]">{station?.lastDay ?? '—'}</strong>.{' '}
        {copy.stationObservationNote}
      </p>

      <div className="mt-3">
        <TrackedLink
          href={appRoutes.stationDetail(stationId)}
          navigationEvent={{
            source: 'evolution_station_detail',
            destination: 'station_detail',
            module: 'evolution',
            transitionKind: 'within_public',
          }}
          className="ui-inline-action"
        >
          {copy.stationOpen}
        </TrackedLink>
      </div>
    </Card>
  );
}

export function EvolutionClient({
  meta,
  initialSeries,
  initialParams,
  events = [],
  MapComponent = EvolutionMap,
}: EvolutionClientProps) {
  const search = routeApi.useSearch();
  const navigate = useNavigate({ from: '/estadisticas/evolucion' });
  const { locale } = useT();
  const copy = getEvolutionCopy(locale);
  const mapSectionRef = useRef<HTMLElement | null>(null);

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

  const lastInitialKey = initialSeries.frames[initialSeries.frames.length - 1]?.key ?? null;
  const [selectedKey, setSelectedKey] = useState<string | null>(
    () => search.date ?? lastInitialKey
  );
  const lastUrlDateRef = useRef<string | undefined>(search.date);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]>(1);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);

  // La URL es la fuente de verdad cuando cambia desde fuera (enlace de evento,
  // atrás/adelante). En la hidratación inicial el estado ya arranca con
  // `search.date`, así que no se pierde la fecha seleccionada.
  useEffect(() => {
    if (lastUrlDateRef.current === search.date) return;
    lastUrlDateRef.current = search.date;
    setSelectedKey(search.date ?? null);
  }, [search.date]);

  const frameIndex = useMemo(() => {
    if (frames.length === 0) return 0;
    if (selectedKey) {
      const found = frames.findIndex((frame) => frame.key === selectedKey);
      if (found >= 0) return found;
      const earlier = frames.filter((frame) => frame.key <= selectedKey).length;
      if (earlier > 0) return earlier - 1;
    }
    return frames.length - 1;
  }, [selectedKey, frames]);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const query = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (!isFullscreen || typeof document === 'undefined') return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsFullscreen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isFullscreen]);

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
        lastUrlDateRef.current = key ?? undefined;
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
      goToFrame(frameIndex + 1, true);
    }, 900 / speed);
    return () => window.clearInterval(timer);
  }, [frameIndex, frames.length, goToFrame, playing, reducedMotion, speed]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(target.tagName)) return;
      if (event.key === ' ') {
        event.preventDefault();
        setPlaying((value) => (reducedMotion ? false : !value));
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
  }, [frameIndex, goToFrame, reducedMotion]);

  const frame = frames[frameIndex] ?? null;
  const previousFrame = frameIndex > 0 ? frames[frameIndex - 1] ?? null : null;
  const delta = buildFrameDelta(previousFrame, frame);
  const legend = metric === 'activity' ? EVOLUTION_ACTIVITY_LEGEND : EVOLUTION_AVAILABILITY_LEGEND;
  const localizedLegend = useMemo(
    () => localizeLegend(legend, metric, copy),
    [legend, metric, copy]
  );
  const frameEvents = useMemo(
    () => buildFrameEventMap(frames, events, granularity),
    [frames, events, granularity]
  );
  const timelineEventMarks = useMemo(
    () => buildTimelineEventMarks(frames, events, granularity),
    [frames, events, granularity]
  );
  const activeEvents = frame ? frameEvents.get(frame.key) ?? [] : [];
  const shareUrl = buildEvolutionShareUrl({
    granularity,
    month: granularity === 'day' ? month : null,
    metric,
    date: frame?.key ?? selectedKey,
    station: selectedStationId,
  });
  const frameLabel = frame ? formatFrameLabelLocalized(frame.key, granularity, locale) : '—';
  const firstShortLabel = frames[0]
    ? formatFrameShortLabelLocalized(frames[0].key, granularity, locale)
    : '';
  const lastShortLabel = frames[frames.length - 1]
    ? formatFrameShortLabelLocalized(frames[frames.length - 1].key, granularity, locale)
    : '';

  const replay = () => {
    if (frames.length < 2) return;
    goToFrame(0);
    setPlaying(!reducedMotion);
  };

  const goToPresent = () => {
    setPlaying(false);
    goToFrame(frames.length - 1);
  };

  const relatedLinks = [
    {
      href: appRoutes.reports(),
      label: copy.related.reports.label,
      description: copy.related.reports.description,
    },
    {
      href: appRoutes.methodology(),
      label: copy.related.methodology.label,
      description: copy.related.methodology.description,
    },
    {
      href: appRoutes.statsEstaciones(),
      label: copy.related.stations.label,
      description: copy.related.stations.description,
    },
    ...(events.length > 0
      ? [
          {
            href: appRoutes.events(),
            label: copy.related.events.label,
            description: copy.related.events.description,
          },
        ]
      : []),
  ];

  const mapShellClass = isFullscreen
    ? 'fixed inset-0 z-[120] flex h-[100dvh] w-screen flex-col overflow-hidden bg-[var(--background)]'
    : 'relative h-[68vh] min-h-[460px] w-full overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--card)] shadow-[var(--shadow-md)] sm:h-[calc(100vh-17rem)] sm:min-h-[560px]';

  return (
    <div className="mx-auto w-full max-w-[1280px] space-y-5">
      <header className="ui-page-hero">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
          {copy.eyebrow}
        </p>
        <h1 className="mt-2 text-3xl font-black leading-tight text-[var(--foreground)] md:text-4xl">
          {copy.title({ system: getSystemName(), city: getCityName() })}
        </h1>
        <p className="mt-3 max-w-3xl text-sm text-[var(--muted)] md:text-base">
          {copy.description}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-[var(--muted)]">
          <span className="ui-chip">
            {meta.firstDay && meta.lastDay
              ? `${meta.firstDay} → ${meta.lastDay}`
              : copy.metaRangeEmpty}
          </span>
          <span className="ui-chip">
            {copy.metaStations(formatInteger(series.stations.length, locale))}
          </span>
          <span className="ui-chip">
            {copy.metaDays(formatInteger(meta.dayCount, locale))}
          </span>
          {seriesQuery.isFetching ? <span className="ui-chip">{copy.metaUpdating}</span> : null}
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <Button onClick={replay} disabled={frames.length < 2} className="min-h-11">
            {copy.actionReplay}
          </Button>
          <Button variant="cta" onClick={goToPresent} disabled={frames.length === 0} className="min-h-11">
            {copy.actionPresent}
          </Button>
          <ShareButton
            title={copy.shareTitle({ system: getSystemName(), city: getCityName() })}
            url={shareUrl}
            text={copy.shareText({
              frame: frameLabel,
              metric: copy.metricOptions[metric],
            })}
            source="evolution_timeline"
            locale={locale}
            className="ui-inline-action min-h-11"
          />
        </div>
      </header>

      {frames.length === 0 ? (
        <Card className="ui-section-card">
          <h2 className="text-lg font-black text-[var(--foreground)]">{copy.emptyTitle}</h2>
          <p className="mt-2 text-sm text-[var(--muted)]">{copy.emptyBody}</p>
        </Card>
      ) : (
        <>
          <section ref={mapSectionRef} aria-label={copy.mapRegionLabel} className={mapShellClass}>
            <div className="relative min-h-0 flex-1 overflow-hidden">
              <Suspense
                fallback={
                  <div className="flex h-full items-center justify-center text-sm text-[var(--muted)]">
                    {copy.mapLoading}
                  </div>
                }
              >
                <MapComponent
                  stations={series.stations}
                  values={frame?.values ?? {}}
                  granularity={granularity}
                  frameKey={frame?.key ?? ''}
                  metric={metric}
                  selectedStationId={selectedStationId}
                  onSelectStation={(stationId) =>
                    updateSearch({ station: stationId ?? undefined })
                  }
                  reducedMotion={reducedMotion}
                  locale={locale}
                  copy={copy}
                />
              </Suspense>

              <div className="pointer-events-auto absolute left-2 top-2 z-30 flex max-w-[calc(100%-5rem)] items-start gap-2 rounded-xl border border-[var(--border)] bg-[var(--card)]/92 p-2.5 shadow-[var(--shadow-md)] backdrop-blur sm:left-3 sm:top-3 sm:max-w-[min(26rem,calc(100%-4rem))] sm:p-3">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--muted)]">
                    {copy.frameDateLabel}
                  </p>
                  <p
                    className="mt-0.5 text-xl font-black leading-tight text-[var(--foreground)] sm:text-2xl"
                    aria-live={playing ? 'off' : 'polite'}
                  >
                    {frameLabel}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]">
                    <span>
                      {copy.frameCounter(
                        formatInteger(frameIndex + 1, locale),
                        formatInteger(frames.length, locale)
                      )}
                    </span>
                    {frame?.isPartial ? (
                      <Badge variant="warning" className="px-2 py-0.5 text-[9px]">
                        {copy.partialBadge}
                      </Badge>
                    ) : null}
                  </p>
                  <p className="mt-0.5 text-[10px] text-[var(--muted)]">
                    {copy.frameUpdated(formatDateTimeLocalized(series.generatedAt, locale))}
                  </p>
                </div>
                <Button
                  variant="chip"
                  size="icon"
                  className="min-h-11 min-w-11 shrink-0 text-base"
                  aria-label={isFullscreen ? copy.mapFullscreenExit : copy.mapFullscreenEnter}
                  title={isFullscreen ? copy.mapFullscreenExit : copy.mapFullscreenEnter}
                  aria-pressed={isFullscreen}
                  onClick={() => setIsFullscreen((value) => !value)}
                >
                  {isFullscreen ? '⤡' : '⛶'}
                </Button>
              </div>

              <div className="pointer-events-none absolute inset-x-2 bottom-5 z-20 sm:inset-x-auto sm:left-3 sm:max-w-[min(38rem,calc(100%-4rem))]">
                <div className="pointer-events-auto max-h-[34%] overflow-auto rounded-xl border border-[var(--border)] bg-[var(--card)]/92 p-2.5 shadow-[var(--shadow-md)] backdrop-blur">
                  <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--muted)]">
                    {copy.mapLegendTitle} · {copy.metricOptions[metric]}
                  </p>
                  <ul className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1.5">
                    {localizedLegend.map((entry) => (
                      <li
                        key={entry.color}
                        className="flex items-center gap-1.5 text-[11px] leading-tight text-[var(--foreground)]"
                        title={entry.description}
                        aria-label={`${entry.label}: ${entry.description}`}
                      >
                        <span
                          className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-white/70 text-[10px] font-bold text-white"
                          style={{ backgroundColor: entry.color }}
                          aria-hidden="true"
                        >
                          {entry.icon}
                        </span>
                        <span>{entry.label}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 hidden text-[10px] leading-snug text-[var(--muted)] sm:block">
                    {copy.mapLegendSize} {copy.mapLegendRing} {copy.mapLegendStale}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {selectedStationId ? (
            <StationDetail
              frames={frames}
              station={stationById.get(selectedStationId)}
              stationId={selectedStationId}
              onClose={() => updateSearch({ station: undefined })}
              copy={copy}
              locale={locale}
            />
          ) : null}

          <MetricGrid columns={4} className="mt-0">
            <MetricCard
              label={copy.metricStations}
              value={formatInteger(frame?.stationCount ?? 0, locale)}
              detail={frame?.isPartial ? copy.metricStationsPartial : copy.metricStationsDetail}
            />
            <MetricCard
              label={copy.metricBikes}
              value={formatInteger(frame?.bikesAvailable ?? 0, locale)}
              detail={copy.metricBikesDetail}
            />
            <MetricCard
              label={copy.metricOccupancy}
              value={formatPercent(frame?.occupancyAvg ?? 0)}
              detail={copy.metricOccupancyDetail}
            />
            <MetricCard
              label={copy.metricActivity}
              value={formatDecimal(frame?.activityAvg ?? 0, locale)}
              detail={copy.metricActivityDetail}
            />
          </MetricGrid>

          <section className="ui-section-card" aria-label={copy.timelineLabel}>
            <div className="flex flex-wrap items-center gap-2">
              <Button
                onClick={() => goToFrame(frameIndex - 1)}
                aria-label={copy.prevFrame}
                title={copy.prevFrame}
                variant="icon-button"
                size="icon"
                className="min-h-11 min-w-11"
                disabled={frameIndex <= 0}
              >
                ‹
              </Button>
              <Button
                onClick={() => setPlaying((value) => !value)}
                aria-label={playing ? copy.pause : copy.play}
                aria-pressed={playing}
                className="min-h-11"
                disabled={reducedMotion || frames.length < 2}
              >
                {playing ? `❚❚ ${copy.pause}` : `▶ ${copy.play}`}
              </Button>
              <Button
                onClick={() => goToFrame(frameIndex + 1)}
                aria-label={copy.nextFrame}
                title={copy.nextFrame}
                variant="icon-button"
                size="icon"
                className="min-h-11 min-w-11"
                disabled={frameIndex >= frames.length - 1}
              >
                ›
              </Button>

              <div className="mx-1 hidden h-6 w-px bg-[var(--border)] sm:block" />

              <div
                className="flex flex-wrap items-center gap-1"
                role="group"
                aria-label={copy.granularityLabel}
              >
                {(['week', 'day', 'month'] as const).map((option) => (
                  <Button
                    key={option}
                    variant={granularity === option ? 'default' : 'chip'}
                    size="sm"
                    className="min-h-11"
                    aria-pressed={granularity === option}
                    onClick={() => {
                      setPlaying(false);
                      setSelectedKey(null);
                      updateSearch({
                        granularity: option,
                        month: option === 'day' ? month ?? defaultMonth ?? undefined : undefined,
                        date: undefined,
                      });
                    }}
                  >
                    {copy.granularity[option]}
                  </Button>
                ))}
              </div>

              {granularity === 'day' && meta.months.length > 0 ? (
                <label className="flex items-center gap-2 text-xs text-[var(--muted)]">
                  {copy.monthLabel}
                  <select
                    className="min-h-11 rounded-lg border border-[var(--input)] bg-[var(--card)] px-2 text-xs text-[var(--foreground)]"
                    value={month ?? ''}
                    aria-label={copy.monthAria}
                    onChange={(event) => {
                      setPlaying(false);
                      setSelectedKey(null);
                      updateSearch({ month: event.target.value, date: undefined });
                    }}
                  >
                    {[...meta.months].reverse().map((option) => (
                      <option key={option} value={option}>
                        {formatMonthLabel(option, locale)}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}

              <div className="mx-1 hidden h-6 w-px bg-[var(--border)] sm:block" />

              <div
                className="flex flex-wrap items-center gap-1"
                role="group"
                aria-label={copy.metricLabel}
              >
                {(['availability', 'activity'] as const).map((option) => (
                  <Button
                    key={option}
                    variant={metric === option ? 'default' : 'chip'}
                    size="sm"
                    className="min-h-11"
                    aria-pressed={metric === option}
                    onClick={() => updateSearch({ metric: option })}
                  >
                    {copy.metricOptions[option]}
                  </Button>
                ))}
              </div>

              <label className="ml-auto flex items-center gap-2 text-xs text-[var(--muted)]">
                {copy.speedLabel}
                <select
                  className="min-h-11 rounded-lg border border-[var(--input)] bg-[var(--card)] px-2 text-xs text-[var(--foreground)]"
                  value={speed}
                  aria-label={copy.speedLabel}
                  onChange={(event) =>
                    setSpeed(Number(event.target.value) as (typeof SPEEDS)[number])
                  }
                >
                  {SPEEDS.map((option) => (
                    <option key={option} value={option}>
                      {option}×
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-lg font-black text-[var(--foreground)]">{frameLabel}</p>
                <p className="text-[11px] text-[var(--muted)]">
                  {copy.frameCounter(
                    formatInteger(frameIndex + 1, locale),
                    formatInteger(frames.length, locale)
                  )}
                  {frame?.isPartial ? ` · ${copy.partialBadge.toLowerCase()}` : ''}
                </p>
              </div>
              {frame?.isPartial ? <Badge variant="warning">{copy.partialBadge}</Badge> : null}
            </div>

            <div className="mt-3">
              <TimelineSparkline
                frames={frames}
                activeIndex={frameIndex}
                eventMarks={timelineEventMarks}
                onSelect={(index) => goToFrame(index)}
                ariaLabel={
                  timelineEventMarks.length > 0
                    ? copy.eventsTimelineAria(
                        formatInteger(timelineEventMarks.length, locale)
                      )
                    : copy.timelineLabel
                }
              />
              <input
                type="range"
                min={0}
                max={Math.max(0, frames.length - 1)}
                value={frameIndex}
                aria-label={copy.sliderAria}
                className="mt-2 min-h-11 w-full accent-[var(--primary)]"
                onChange={(event) => goToFrame(Number(event.target.value))}
              />
              <div className="flex justify-between text-[10px] text-[var(--muted)]">
                <span>{firstShortLabel}</span>
                <span>{lastShortLabel}</span>
              </div>
            </div>

            <div
              className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/50 p-3"
              aria-live={playing ? 'off' : 'polite'}
            >
              <p className="text-xs font-bold text-[var(--foreground)]">{copy.changesTitle}</p>
              {delta.hasPrevious ? (
                <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-[var(--muted)]">
                  <span className="ui-chip">
                    {copy.changeBikes}: {formatSigned(delta.bikes ?? 0)}
                  </span>
                  <span className="ui-chip">
                    {copy.changeOccupancy}: {formatSigned((delta.occupancy ?? 0) * 100, 1)}{' '}
                    {copy.changePoints}
                  </span>
                  <span className="ui-chip">
                    {copy.changeActivity}: {formatSigned(delta.activity ?? 0, 1)}
                  </span>
                  <span className="ui-chip">
                    {copy.changeStations}: {formatSigned(delta.stations ?? 0)}
                  </span>
                </div>
              ) : (
                <p className="mt-1 text-[11px] text-[var(--muted)]">{copy.changesNoPrevious}</p>
              )}
            </div>

            {timelineEventMarks.length > 0 ? (
              <div className="mt-4 rounded-xl border border-[var(--border)] bg-[var(--secondary)]/50 p-3">
                <p className="text-xs font-bold text-[var(--foreground)]">{copy.eventsTitle}</p>
                <p className="mt-1 text-[11px] leading-relaxed text-[var(--muted)]">
                  {copy.eventsNote}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-semibold text-[var(--foreground)]">
                    {copy.eventsCurrent}:
                  </span>
                  {activeEvents.length > 0 ? (
                    activeEvents.map((event) => (
                      <TrackedLink
                        key={event.id}
                        href={appRoutes.event(event.year, event.slug)}
                        navigationEvent={{
                          source: 'evolution_events',
                          destination: 'event_detail',
                          module: 'evolution',
                          transitionKind: 'within_public',
                        }}
                        className="ui-chip min-h-9"
                      >
                        {event.title}
                      </TrackedLink>
                    ))
                  ) : (
                    <span className="text-[11px] text-[var(--muted)]">{copy.eventsNoneCurrent}</span>
                  )}
                </div>
                <details className="mt-2">
                  <summary className="cursor-pointer text-[11px] font-semibold text-[var(--primary)]">
                    {copy.eventsListSummary(
                      formatInteger(timelineEventMarks.length, locale)
                    )}
                  </summary>
                  <ul className="mt-2 space-y-1.5">
                    {timelineEventMarks.map((mark) => (
                      <li
                        key={mark.event.id}
                        className="flex flex-wrap items-center gap-2 text-[11px] text-[var(--muted)]"
                      >
                        <span className="font-semibold text-[var(--foreground)]">
                          {mark.event.title}
                        </span>
                        <span>
                          {copy.eventsPeriod(mark.event.from, mark.event.to)}
                        </span>
                        <TrackedLink
                          href={appRoutes.event(mark.event.year, mark.event.slug)}
                          navigationEvent={{
                            source: 'evolution_events',
                            destination: 'event_detail',
                            module: 'evolution',
                            transitionKind: 'within_public',
                          }}
                          className="ui-inline-action min-h-8"
                        >
                          {copy.eventsOpen}
                        </TrackedLink>
                      </li>
                    ))}
                  </ul>
                </details>
              </div>
            ) : null}
          </section>

          {series.findings.length > 0 ? (
            <section className="ui-section-card">
              <h2 className="text-lg font-black text-[var(--foreground)]">
                {copy.findingsTitle}
              </h2>
              <p className="mt-1 text-xs text-[var(--muted)]">{copy.findingsSubtitle}</p>
              <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {series.findings.map((finding) => (
                  <div
                    key={finding.id}
                    className="rounded-xl border border-[var(--border)] bg-[var(--secondary)] p-3"
                  >
                    <Badge
                      variant={
                        finding.tone === 'positive'
                          ? 'success'
                          : finding.tone === 'negative'
                            ? 'danger'
                            : 'muted'
                      }
                    >
                      {finding.label}
                    </Badge>
                    <p className="mt-2 text-xs leading-snug text-[var(--foreground)]">
                      {finding.detail}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </>
      )}

      <section className="ui-section-card">
        <h2 className="text-lg font-black text-[var(--foreground)]">{copy.methodologyTitle}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-xs leading-relaxed text-[var(--muted)]">
          {copy.methodologyNotes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      </section>

      <RelatedContent title={copy.relatedTitle} links={relatedLinks} />
    </div>
  );
}
