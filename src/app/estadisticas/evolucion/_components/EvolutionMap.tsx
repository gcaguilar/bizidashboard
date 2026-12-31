'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Layer, Map as MapLibreMap, Popup, Source } from 'react-map-gl/maplibre';
import type { LayerProps, MapLayerMouseEvent, MapRef } from 'react-map-gl/maplibre';
import maplibreWorkerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import { Button } from '@/components/ui/button';
import {
  bucketKeyForDay,
  getEvolutionActivityColor,
  getEvolutionAvailabilityColor,
  getEvolutionMarkerRadius,
  type EvolutionGranularity,
  type EvolutionFrameValue,
  type EvolutionMetric,
  type EvolutionSeriesStation,
} from '@/lib/evolution-model';
import { MAP_FONT_STACK, resolveMapStyle } from '@/lib/map-style';
import { formatInteger } from '@/lib/format';
import type { Locale } from '@/lib/i18n/locales';
import { getInstanceConfig } from '@/lib/instance-config';
import { getDefaultDashboardMapView } from '@/lib/map-view-state';
import type { EvolutionCopy } from './evolution-copy';
import { formatFrameLabelLocalized } from './evolution-view-model';

function getDefaultView() {
  const view = getDefaultDashboardMapView();
  return { latitude: view.latitude, longitude: view.longitude, zoom: view.zoom };
}

function getDistrictsUrl(): string | null {
  return getInstanceConfig().districts?.geojsonUrl ?? null;
}
const MAP_TIMEOUT_MS = 12_000;

type Feature = {
  type: 'Feature';
  properties: {
    stationId: string;
    stationName: string;
    markerColor: string;
    radius: number;
    glyph: string;
    opacity: number;
    isNew: number;
    isSelected: number;
    bikes: number;
    anchors: number;
    occupancy: number;
    demand: number;
    firstDay: string | null;
    lastDay: string | null;
  };
  geometry: { type: 'Point'; coordinates: [number, number] };
};

type Collection = { type: 'FeatureCollection'; features: Feature[] };

const DISTRICT_FILL_LAYER: LayerProps = {
  id: 'evolution-districts-fill',
  type: 'fill',
  source: 'evolution-districts',
  paint: {
    'fill-color': '#14b8a6',
    'fill-opacity': 0.06,
  },
};

const DISTRICT_LINE_LAYER: LayerProps = {
  id: 'evolution-districts-line',
  type: 'line',
  source: 'evolution-districts',
  paint: {
    'line-color': '#2dd4bf',
    'line-width': 1,
    'line-opacity': 0.45,
    'line-dasharray': [2, 2],
  },
};

const NEW_HALO_LAYER: LayerProps = {
  id: 'evolution-new-halo',
  type: 'circle',
  source: 'evolution-stations',
  filter: ['==', ['get', 'isNew'], 1],
  paint: {
    'circle-color': '#2dd4bf',
    'circle-opacity': 0.28,
    'circle-radius': ['+', ['get', 'radius'], 10],
    'circle-stroke-color': '#2dd4bf',
    'circle-stroke-width': 1,
  },
};

const SELECTED_HALO_LAYER: LayerProps = {
  id: 'evolution-selected-halo',
  type: 'circle',
  source: 'evolution-stations',
  filter: ['==', ['get', 'isSelected'], 1],
  paint: {
    'circle-color': 'rgba(45, 212, 191, 0.16)',
    'circle-radius': ['+', ['get', 'radius'], 8],
    'circle-stroke-color': '#2dd4bf',
    'circle-stroke-width': 2,
  },
};

const STATION_LAYER: LayerProps = {
  id: 'evolution-stations-circles',
  type: 'circle',
  source: 'evolution-stations',
  paint: {
    'circle-color': ['coalesce', ['get', 'markerColor'], '#64748b'],
    'circle-radius': ['get', 'radius'],
    'circle-opacity': ['get', 'opacity'],
    'circle-stroke-color': '#f8fafc',
    'circle-stroke-width': ['case', ['==', ['get', 'isSelected'], 1], 2.5, 1.2],
  },
};

const GLYPH_LAYER: LayerProps = {
  id: 'evolution-stations-glyphs',
  type: 'symbol',
  source: 'evolution-stations',
  layout: {
    'text-field': ['coalesce', ['get', 'glyph'], ''],
    'text-font': MAP_FONT_STACK,
    'text-size': 10,
    'text-allow-overlap': true,
    'text-ignore-placement': true,
  },
  paint: {
    'text-color': '#ffffff',
    'text-halo-color': 'rgba(0, 0, 0, 0.4)',
    'text-halo-width': 0.5,
  },
};

function glyphFor(value: EvolutionFrameValue, metric: EvolutionMetric): string {
  if (metric === 'activity') {
    if (value.demand >= 10) return '↑';
    if (value.demand >= 4) return '+';
    if (value.demand >= 1) return '=';
    return '·';
  }
  if (value.bikes <= 0) return '0';
  if (value.anchors <= 0) return 'L';
  if (value.occupancy > 0.55) return '=';
  if (value.occupancy > 0.25) return '~';
  return '!';
}

function colorFor(
  value: EvolutionFrameValue,
  capacity: number,
  metric: EvolutionMetric
): string {
  return metric === 'activity'
    ? getEvolutionActivityColor(value.demand)
    : getEvolutionAvailabilityColor(value, capacity);
}

export type EvolutionMapProps = {
  stations: EvolutionSeriesStation[];
  values: Record<string, EvolutionFrameValue>;
  granularity: EvolutionGranularity;
  frameKey: string;
  metric: EvolutionMetric;
  selectedStationId: string | null;
  onSelectStation: (stationId: string | null) => void;
  reducedMotion: boolean;
  locale: Locale;
  copy: EvolutionCopy;
};

export function EvolutionMap({
  stations,
  values,
  granularity,
  frameKey,
  metric,
  selectedStationId,
  onSelectStation,
  reducedMotion,
  locale,
  copy,
}: EvolutionMapProps) {
  const mapRef = useRef<MapRef | null>(null);
  const [isDark, setIsDark] = useState(() =>
    typeof document !== 'undefined' && document.documentElement.classList.contains('dark')
  );
  const [showDistricts, setShowDistricts] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [hasError, setHasError] = useState(false);


  useEffect(() => {
    const timer = setTimeout(() => {
      if (!isReady) setHasError(true);
    }, MAP_TIMEOUT_MS);
    return () => clearTimeout(timer);
  }, [isReady]);

  const stationById = useMemo(
    () => new Map(stations.map((station) => [station.id, station])),
    [stations]
  );

  const collection = useMemo<Collection>(() => {
    const features: Feature[] = [];

    for (const station of stations) {
      const value = values[station.id];
      if (!value || !Number.isFinite(station.lat) || !Number.isFinite(station.lon)) continue;

      const firstBucket = station.firstDay
        ? bucketKeyForDay(station.firstDay, granularity)
        : null;

      features.push({
        type: 'Feature',
        properties: {
          stationId: station.id,
          stationName: station.name,
          markerColor: colorFor(value, station.capacity, metric),
          radius: getEvolutionMarkerRadius(station.capacity),
          glyph: glyphFor(value, metric),
          opacity: value.stale ? 0.38 : 0.94,
          isNew: firstBucket && firstBucket === frameKey ? 1 : 0,
          isSelected: selectedStationId === station.id ? 1 : 0,
          bikes: value.bikes,
          anchors: value.anchors,
          occupancy: value.occupancy,
          demand: value.demand,
          firstDay: station.firstDay,
          lastDay: station.lastDay,
        },
        geometry: { type: 'Point', coordinates: [station.lon, station.lat] },
      });
    }

    return { type: 'FeatureCollection', features };
  }, [frameKey, granularity, metric, selectedStationId, stations, values]);

  const fitNetwork = () => {
    const map = mapRef.current?.getMap();
    if (!map || collection.features.length === 0) return;

    let minLon = Infinity;
    let maxLon = -Infinity;
    let minLat = Infinity;
    let maxLat = -Infinity;
    for (const feature of collection.features) {
      const [lon, lat] = feature.geometry.coordinates;
      minLon = Math.min(minLon, lon);
      maxLon = Math.max(maxLon, lon);
      minLat = Math.min(minLat, lat);
      maxLat = Math.max(maxLat, lat);
    }

    map.fitBounds(
      [
        [minLon, minLat],
        [maxLon, maxLat],
      ],
      { padding: 48, duration: reducedMotion ? 0 : 600, maxZoom: 14.5 }
    );
  };

  useEffect(() => {
    if (isReady) fitNetwork();
    // Solo al montar: el usuario puede moverse libremente entre fotogramas.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isReady]);

  const handleClick = (event: MapLayerMouseEvent) => {
    const feature = event.features?.[0];
    if (!feature) {
      onSelectStation(null);
      return;
    }
    const stationId = (feature.properties as Record<string, unknown> | undefined)?.stationId;
    if (typeof stationId === 'string') onSelectStation(stationId);
  };

  const mapStyle = useMemo(() => resolveMapStyle(isDark ? 'dark' : 'light'), [isDark]);
  const selected = selectedStationId ? stationById.get(selectedStationId) : undefined;
  const selectedValue = selectedStationId ? values[selectedStationId] : undefined;

  return (
    <div
      role="region"
      aria-label={copy.mapRegionLabel}
      className="relative h-full w-full overflow-hidden"
    >
      <div className="absolute right-2 top-2 z-30 flex flex-col gap-1.5">
        <Button
          variant="icon-button"
          size="icon"
          className="h-11 w-11 bg-[var(--card)]/90 shadow-sm backdrop-blur"
          aria-label={copy.mapZoomIn}
          title={copy.mapZoomIn}
          onClick={() => mapRef.current?.getMap()?.zoomIn({ duration: 240 })}
        >
          +
        </Button>
        <Button
          variant="icon-button"
          size="icon"
          className="h-11 w-11 bg-[var(--card)]/90 shadow-sm backdrop-blur"
          aria-label={copy.mapZoomOut}
          title={copy.mapZoomOut}
          onClick={() => mapRef.current?.getMap()?.zoomOut({ duration: 240 })}
        >
          −
        </Button>
        <Button
          variant="icon-button"
          size="icon"
          className="h-11 w-11 bg-[var(--card)]/90 shadow-sm backdrop-blur"
          aria-label={copy.mapCenter}
          title={copy.mapCenter}
          onClick={fitNetwork}
        >
          ⌖
        </Button>
        <Button
          variant="chip"
          size="sm"
          className="min-h-11 bg-[var(--card)]/90 px-2 text-[var(--foreground)] shadow-sm backdrop-blur"
          aria-pressed={showDistricts}
          aria-label={showDistricts ? copy.mapHideDistricts : copy.mapShowDistricts}
          title={showDistricts ? copy.mapHideDistricts : copy.mapShowDistricts}
          onClick={() => setShowDistricts((visible) => !visible)}
        >
          ▦
        </Button>
        <Button
          variant="chip"
          size="sm"
          className="min-h-11 bg-[var(--card)]/90 px-2 text-[var(--foreground)] shadow-sm backdrop-blur"
          aria-pressed={isDark}
          aria-label={isDark ? copy.mapLight : copy.mapDark}
          title={isDark ? copy.mapLight : copy.mapDark}
          onClick={() => setIsDark((dark) => !dark)}
        >
          ◐
        </Button>
      </div>

      {hasError && !isReady ? (
        <div
          role="status"
          className="absolute inset-x-4 top-20 z-30 mx-auto max-w-sm rounded-lg border border-[var(--border)] bg-[var(--card)] px-3 py-2 text-center text-xs text-[var(--muted)] shadow-md"
        >
          {copy.mapTimeout}
        </div>
      ) : null}

      <MapLibreMap
        ref={mapRef}
        onLoad={() => setIsReady(true)}
        onError={() => setHasError(true)}
        onClick={handleClick}
        interactiveLayerIds={['evolution-stations-circles']}
        initialViewState={getDefaultView()}
        style={{ width: '100%', height: '100%' }}
        mapStyle={mapStyle}
        workerUrl={maplibreWorkerUrl}
        attributionControl={false}
      >
        {getDistrictsUrl() ? (
          <Source id="evolution-districts" type="geojson" data={getDistrictsUrl() as string}>
            <Layer
              {...({
                ...DISTRICT_FILL_LAYER,
                layout: { visibility: showDistricts ? 'visible' : 'none' },
              } as LayerProps)}
            />
            <Layer
              {...({
                ...DISTRICT_LINE_LAYER,
                layout: { visibility: showDistricts ? 'visible' : 'none' },
              } as LayerProps)}
            />
          </Source>
        ) : null}

        <Source id="evolution-stations" type="geojson" data={collection}>
          <Layer {...NEW_HALO_LAYER} />
          <Layer {...SELECTED_HALO_LAYER} />
          <Layer {...STATION_LAYER} />
          <Layer {...GLYPH_LAYER} />
        </Source>

        {selected && selectedValue ? (
          <Popup
            longitude={selected.lon}
            latitude={selected.lat}
            offset={16}
            closeOnClick={false}
            className="station-map-popup"
            onClose={() => onSelectStation(null)}
          >
            <div className="min-w-[190px] text-[var(--foreground)]">
              <p className="text-sm font-bold">{selected.name}</p>
              <p className="mt-1 text-[11px] text-[var(--muted)]">
                {formatFrameLabelLocalized(frameKey, granularity, locale)}
              </p>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                <span>
                  {copy.stationBikes}: <strong>{formatInteger(Math.round(selectedValue.bikes), locale)}</strong>
                </span>
                <span>
                  {copy.stationAnchors}: <strong>{formatInteger(Math.round(selectedValue.anchors), locale)}</strong>
                </span>
                <span>
                  {copy.stationOccupancy}: <strong>{Math.round(selectedValue.occupancy * 100)}%</strong>
                </span>
                <span>
                  {copy.stationRotation}: <strong>{selectedValue.demand.toFixed(1)}</strong>
                </span>
              </div>
              <p className="mt-2 text-[10px] leading-snug text-[var(--muted)]">
                {selectedValue.stale ? `${copy.stationStaleNote} ` : ''}
                {copy.stationPopupFirst}: {selected.firstDay ?? '—'}. {copy.stationPopupLast}: {selected.lastDay ?? '—'}.
              </p>
            </div>
          </Popup>
        ) : null}
      </MapLibreMap>

      <p className="pointer-events-none absolute bottom-1 right-2 z-10 text-[9px] text-white/70">
        © OpenStreetMap · OpenFreeMap
      </p>
    </div>
  );
}
