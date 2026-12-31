'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { useLocation as useRouterLocation } from '@tanstack/react-router';
import { DataStateNotice } from '@/app/_components/DataStateNotice';
import { TrackedLink } from '@/app/_components/TrackedLink';
import { InteriorHeader } from '@/components/layout/interior';
import { Card } from '@/components/ui/card';
import { StationStatusLabel } from '@/components/ui/station-status';
import {
  buildEntitySelectEvent,
  buildQualityEvent,
  buildWorkflowEvent,
  resolveRouteKeyFromPathname,
  trackEvent,
} from '@/lib/analytics';
import type { StationSnapshot } from '@/lib/api-types';
import { createRootBreadcrumbs } from '@/lib/breadcrumbs';
import type { Destination } from '@/lib/destinations';
import { fetchStations } from '@/lib/fetch-stations';
import { formatInteger } from '@/lib/format';
import { formatDestinationDateTimeLabel } from '@/lib/i18n/destinations';
import { useT } from '@/lib/i18n/use-locale';
import { getCitizenStatus } from '@/lib/map-colors';
import type { StationPredictionsResponse } from '@/lib/predictions';
import { appRoutes } from '@/lib/routes';
import { getCityName } from '@/lib/site';
import {
  pickPredictionHorizon,
  planTrip,
  type StationSuggestion,
  type TripPlan,
} from '@/lib/trip-planner';
import {
  PlannerRequestError,
  PLANNER_ALTERNATIVES_LIMIT,
  getLatestPlannerRecordedAt,
  getPlannerDestinations,
  matchPlannerEndpointText,
  plannerEndpointFromDestination,
  plannerEndpointFromStation,
  resolvePlannerAvailabilityState,
  resolvePlannerDestinationSlug,
  searchPlannerSuggestions,
  swapPlannerFields,
  type PlannerEndpoint,
  type PlannerField,
  type PlannerRequestErrorCode,
  type PlannerSuggestion,
} from './planner-model';
import {
  createPlannerTranslator,
  formatPlannerWalk,
  type PlannerTranslator,
} from './planner-copy';
import {
  fetchPlannerPrediction,
  geocodePlannerAddress,
  getCurrentPlannerLocation,
} from './planner-geocoding';
import { PlannerCombobox } from './PlannerCombobox';

type PlannerClientProps = {
  initialDestinationSlug?: string | null;
  /** Solo para pruebas o integraciones que ya cargaron las estaciones. */
  initialStations?: StationSnapshot[];
};

type PredictionMap = Record<string, StationPredictionsResponse | null>;

type PlannerResult = {
  origin: PlannerEndpoint;
  destination: PlannerEndpoint;
  stations: StationSnapshot[];
  plan: TripPlan<StationSnapshot>;
  predictions: PredictionMap;
};

type LocationState = {
  status: 'idle' | 'loading' | 'ready' | 'error';
  point: PlannerEndpoint | null;
  errorCode?: PlannerRequestErrorCode;
};

const EMPTY_FIELD: PlannerField = { text: '', point: null };

function safeDateTimeLabel(value: string | null | undefined, locale: 'es' | 'en'): string | null {
  if (!value) {
    return null;
  }
  const time = Date.parse(value);
  if (!Number.isFinite(time)) {
    return null;
  }
  return formatDestinationDateTimeLabel(value, locale);
}

function plannerErrorMessage(
  code: PlannerRequestErrorCode,
  t: PlannerTranslator,
): string {
  switch (code) {
    case 'origin_not_found':
      return t('planner.error.originNotFound');
    case 'destination_not_found':
      return t('planner.error.destinationNotFound');
    case 'geolocation_denied':
      return t('planner.error.geolocationDenied');
    case 'geolocation_unsupported':
      return t('planner.error.geolocationUnsupported');
    case 'geolocation_unavailable':
      return t('planner.error.geolocationUnavailable');
    case 'geocode_network':
      return t('planner.error.geocodeNetwork');
    case 'stations_network':
      return t('planner.error.stationsNetwork');
    default:
      return t('planner.error.generic');
  }
}

function errorCategoryFor(
  code: PlannerRequestErrorCode,
): 'network' | 'validation' | 'permission' | 'unknown' {
  if (code === 'geocode_network' || code === 'stations_network') {
    return 'network';
  }
  if (code === 'geolocation_denied' || code === 'geolocation_unsupported') {
    return 'permission';
  }
  if (code === 'origin_not_found' || code === 'destination_not_found') {
    return 'validation';
  }
  if (code === 'geolocation_unavailable') {
    return 'unknown';
  }
  return 'unknown';
}

function errorOperationFor(code: PlannerRequestErrorCode): string {
  if (code.startsWith('geolocation')) {
    return 'geolocation';
  }
  if (code === 'geocode_network' || code.includes('not_found')) {
    return 'geocode';
  }
  if (code === 'stations_network') {
    return 'stations';
  }
  return 'plan_trip';
}

function StationCard({
  title,
  kind,
  suggestion,
  arrivalMinutes,
  prediction,
  locale,
  t,
  dataIsCurrent,
}: {
  title: string;
  kind: 'pickup' | 'dropoff';
  suggestion: StationSuggestion<StationSnapshot> | null;
  arrivalMinutes: number | null;
  prediction: StationPredictionsResponse | null | undefined;
  locale: 'es' | 'en';
  t: PlannerTranslator;
  dataIsCurrent: boolean;
}) {
  if (!suggestion) {
    return (
      <Card variant="stat" className="gap-2 p-4">
        <h2 className="text-sm font-bold text-[var(--foreground)]">{title}</h2>
        <p className="text-xs leading-5 text-[var(--muted)]">
          {kind === 'pickup'
            ? t('planner.pickup.empty')
            : t('planner.dropoff.empty')}
        </p>
      </Card>
    );
  }

  const { station } = suggestion;
  const horizon = pickPredictionHorizon(arrivalMinutes);
  const point = horizon
    ? prediction?.predictions.find((item) => item.horizonMinutes === horizon)
    : null;
  const predicted =
    kind === 'pickup' ? point?.predictedBikesAvailable : point?.predictedAnchorsFree;
  const recordedLabel = safeDateTimeLabel(station.recordedAt, locale);
  const status = getCitizenStatus(station, locale);
  const availabilityText = dataIsCurrent
    ? t('planner.station.availabilityNow', {
        bikes: formatInteger(station.bikesAvailable, locale),
        anchors: formatInteger(station.anchorsFree, locale),
      })
    : t('planner.station.availabilityLast', {
        bikes: formatInteger(station.bikesAvailable, locale),
        anchors: formatInteger(station.anchorsFree, locale),
      });
  const predictedText =
    typeof predicted === 'number'
      ? kind === 'pickup'
        ? t('planner.station.predictedBikes', {
            count: formatInteger(predicted, locale),
          })
        : t('planner.station.predictedAnchors', {
            count: formatInteger(predicted, locale),
          })
      : null;

  return (
    <Card variant="stat" className="gap-2 p-4">
      <h2 className="text-sm font-bold text-[var(--foreground)]">{title}</h2>
      <TrackedLink
        href={appRoutes.stationDetail(station.id)}
        ctaEvent={{
          source: 'planner',
          ctaId: 'planner_station',
          destination: 'station_detail',
          sourceRole: 'utility',
          destinationRole: 'detail',
          transitionKind: 'within_public',
        }}
        className="text-base font-semibold text-[var(--primary)] underline-offset-2 hover:underline"
      >
        {station.name}
      </TrackedLink>
      <p className="text-sm text-[var(--foreground)]">
        {formatPlannerWalk(suggestion, locale, t)}
      </p>
      <StationStatusLabel status={status} />
      <p className="text-xs leading-5 text-[var(--muted)]">{availabilityText}</p>
      {recordedLabel ? (
        <p className="text-[11px] leading-4 text-[var(--muted)]">
          {t('planner.station.recordedAt', { date: recordedLabel })}
        </p>
      ) : null}
      {horizon && predictedText ? (
        <p className="text-xs leading-5 text-[var(--muted)]">
          {t('planner.station.prediction', {
            horizon,
            value: predictedText,
          })}
        </p>
      ) : null}
    </Card>
  );
}

function AlternativeList({
  title,
  items,
  locale,
  t,
}: {
  title: string;
  items: StationSuggestion<StationSnapshot>[];
  locale: 'es' | 'en';
  t: PlannerTranslator;
}) {
  if (items.length === 0) {
    return null;
  }
  return (
    <div>
      <h3 className="font-bold text-[var(--foreground)]">{title}</h3>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map((item) => {
          const status = getCitizenStatus(item.station, locale);
          const meta = t('planner.alternatives.itemMeta', {
            bikes: formatInteger(item.station.bikesAvailable, locale),
            anchors: formatInteger(item.station.anchorsFree, locale),
          });
          return (
            <li
              key={item.station.id}
              className="ui-surface-block flex flex-col gap-1 p-3"
            >
              <TrackedLink
                href={appRoutes.stationDetail(item.station.id)}
                ctaEvent={{
                  source: 'planner_alternatives',
                  ctaId: 'planner_alternative_station',
                  destination: 'station_detail',
                  sourceRole: 'utility',
                  destinationRole: 'detail',
                  transitionKind: 'within_public',
                }}
                className="text-sm font-semibold text-[var(--primary)] underline-offset-2 hover:underline"
              >
                {item.station.name}
              </TrackedLink>
              <p className="text-xs text-[var(--muted)]">
                {formatPlannerWalk(item, locale, t)}
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <StationStatusLabel status={status} />
                <span className="text-xs text-[var(--muted)]">{meta}</span>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function PlannerClient({
  initialDestinationSlug,
  initialStations,
}: PlannerClientProps) {
  const { locale } = useT();
  const t = useMemo(() => createPlannerTranslator(locale), [locale]);
  const pathname = useRouterLocation().pathname;
  const routeKey = resolveRouteKeyFromPathname(pathname);
  const resultHeadingId = useId();

  const destinations = useMemo(() => getPlannerDestinations(locale), [locale]);
  const initialPrefill = useMemo(
    () => resolvePlannerDestinationSlug(initialDestinationSlug, destinations),
    [destinations, initialDestinationSlug],
  );

  const [origin, setOrigin] = useState<PlannerField>(EMPTY_FIELD);
  const [destination, setDestination] = useState<PlannerField>(() => {
    if (!initialPrefill) {
      return EMPTY_FIELD;
    }
    const point = plannerEndpointFromDestination(initialPrefill);
    return point ? { text: initialPrefill.name, point } : EMPTY_FIELD;
  });
  const [useLocation, setUseLocation] = useState(false);
  const [location, setLocation] = useState<LocationState>({
    status: 'idle',
    point: null,
  });
  const [stations, setStations] = useState<StationSnapshot[]>(
    initialStations ?? [],
  );
  const [stationsBusy, setStationsBusy] = useState(!initialStations);
  const stationsLoadedRef = useRef(Boolean(initialStations));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<PlannerResult | null>(null);
  const submissionIdRef = useRef(0);
  const workflowStartedRef = useRef(false);

  useEffect(() => {
    if (initialStations) {
      return;
    }
    let active = true;
    fetchStations()
      .then((loaded) => {
        if (!active) {
          return;
        }
        setStations(Array.isArray(loaded) ? loaded : []);
        stationsLoadedRef.current = true;
        setStationsBusy(false);
      })
      .catch(() => {
        if (active) {
          setStationsBusy(false);
        }
      });
    return () => {
      active = false;
    };
  }, [initialStations]);

  const invalidateResult = () => {
    setResult(null);
    setError(null);
  };

  const markWorkflowStart = () => {
    if (workflowStartedRef.current) {
      return;
    }
    workflowStartedRef.current = true;
    trackEvent(
      buildWorkflowEvent('workflow_start', {
        surface: 'public',
        routeKey,
        source: 'plan_form',
        workflowName: 'planner',
        section: 'start',
      }),
    );
  };

  const trackPlannerError = (
    code: PlannerRequestErrorCode,
    resultValue: 'error' | 'empty' = 'error',
  ) => {
    trackEvent(
      buildQualityEvent('operation_error', {
        surface: 'public',
        routeKey,
        source: 'plan_form',
        feature: 'planner',
        section: 'form',
        operation: errorOperationFor(code),
        errorCategory: errorCategoryFor(code),
        errorCode: code,
        result: resultValue,
      }),
    );
  };

  const resolveCurrentLocation = async (): Promise<PlannerEndpoint> => {
    setLocation({ status: 'loading', point: null });
    try {
      const point = await getCurrentPlannerLocation(
        t('planner.location.label'),
      );
      setLocation({ status: 'ready', point });
      return point;
    } catch (caught) {
      const code: PlannerRequestErrorCode =
        caught instanceof PlannerRequestError
          ? caught.code
          : 'geolocation_unavailable';
      setLocation({ status: 'error', point: null, errorCode: code });
      throw new PlannerRequestError(code);
    }
  };

  const handleUseLocationChange = (checked: boolean) => {
    invalidateResult();
    setUseLocation(checked);
    if (!checked) {
      setLocation({ status: 'idle', point: null });
      return;
    }
    if (location.status === 'ready' && location.point) {
      return;
    }
    void resolveCurrentLocation().catch(() => undefined);
  };

  const handleSwap = () => {
    const swapped = swapPlannerFields(
      {
        origin,
        destination,
        originUsesLocation: useLocation,
      },
      {
        currentLocation: location.point,
        locationLabel: t('planner.location.label'),
      },
    );
    setOrigin(swapped.origin);
    setDestination(swapped.destination);
    setUseLocation(swapped.originUsesLocation);
    setLocation({ status: 'idle', point: null });
    invalidateResult();
  };

  const handleOriginTextChange = (value: string) => {
    setOrigin({ text: value, point: null });
    invalidateResult();
  };

  const handleDestinationTextChange = (value: string) => {
    setDestination({ text: value, point: null });
    invalidateResult();
  };

  const selectSuggestion = (
    field: 'origin' | 'destination',
    suggestion: PlannerSuggestion,
  ) => {
    invalidateResult();
    if (suggestion.kind === 'station') {
      const point = plannerEndpointFromStation(suggestion.station);
      if (!point) {
        return;
      }
      const nextField = { text: suggestion.station.name, point };
      if (field === 'origin') {
        setOrigin(nextField);
      } else {
        setDestination(nextField);
      }
      // Elegir una sugerencia solo completa el punto: no es una navegación.
      trackEvent(
        buildEntitySelectEvent({
          surface: 'public',
          routeKey,
          entityType: 'station',
          source: 'planner_station_suggestion',
          module: field,
        }),
      );
      return;
    }

    const point = plannerEndpointFromDestination(suggestion.destination);
    if (!point) {
      return;
    }
    const nextField = { text: suggestion.destination.name, point };
    if (field === 'origin') {
      setOrigin(nextField);
    } else {
      setDestination(nextField);
    }
  };

  const chooseCatalogDestination = (catalogDestination: Destination) => {
    const point = plannerEndpointFromDestination(catalogDestination);
    if (!point) {
      return;
    }
    invalidateResult();
    setDestination({ text: catalogDestination.name, point });
  };

  const originSuggestions = useMemo(
    () =>
      useLocation
        ? []
        : searchPlannerSuggestions(origin.text, stations, destinations),
    [destinations, origin.text, stations, useLocation],
  );
  const destinationSuggestions = useMemo(
    () => searchPlannerSuggestions(destination.text, stations, destinations),
    [destination.text, destinations, stations],
  );

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (busy) {
      return;
    }
    setError(null);
    setResult(null);

    const originMissing =
      !useLocation && !origin.point && origin.text.trim().length < 3;
    const destinationMissing =
      !destination.point && destination.text.trim().length < 3;
    if (originMissing || destinationMissing) {
      setError(t('planner.error.required'));
      trackEvent(
        buildQualityEvent('form_validation_error', {
          surface: 'public',
          routeKey,
          source: 'plan_form',
          feature: 'planner',
          section: 'form',
          operation: 'plan_trip',
          errorCategory: 'validation',
          result: 'error',
        }),
      );
      return;
    }

    setBusy(true);
    markWorkflowStart();
    const submissionId = ++submissionIdRef.current;

    try {
      let stationList = stations;
      if (!stationsLoadedRef.current) {
        try {
          const loaded = await fetchStations();
          stationList = Array.isArray(loaded) ? loaded : [];
          stationsLoadedRef.current = true;
          setStations(stationList);
        } catch {
          throw new PlannerRequestError('stations_network');
        }
      }

      const resolveEndpoint = async (
        field: 'origin' | 'destination',
      ): Promise<PlannerEndpoint> => {
        if (field === 'origin' && useLocation) {
          if (location.status === 'ready' && location.point) {
            return location.point;
          }
          return resolveCurrentLocation();
        }
        const current = field === 'origin' ? origin : destination;
        if (current.point) {
          return current.point;
        }
        const trimmed = current.text.trim();
        const matched = matchPlannerEndpointText(
          trimmed,
          stationList,
          destinations,
        );
        if (matched) {
          return matched;
        }
        const geocoded = await geocodePlannerAddress(trimmed, locale);
        if (!geocoded) {
          throw new PlannerRequestError(
            field === 'origin' ? 'origin_not_found' : 'destination_not_found',
          );
        }
        return geocoded;
      };

      const [resolvedOrigin, resolvedDestination] = await Promise.all([
        resolveEndpoint('origin'),
        resolveEndpoint('destination'),
      ]);

      if (submissionId !== submissionIdRef.current) {
        return;
      }

      const plan = planTrip(stationList, resolvedOrigin, resolvedDestination, {
        alternativesLimit: PLANNER_ALTERNATIVES_LIMIT,
      });

      const predictions: PredictionMap = {};
      const wantPickup =
        plan.pickup && pickPredictionHorizon(plan.pickupArrivalMinutes);
      const wantDropoff =
        plan.dropoff && pickPredictionHorizon(plan.dropoffArrivalMinutes);
      await Promise.all([
        wantPickup && plan.pickup
          ? fetchPlannerPrediction(plan.pickup.station.id).then((prediction) => {
              predictions[plan.pickup!.station.id] = prediction;
            })
          : null,
        wantDropoff && plan.dropoff
          ? fetchPlannerPrediction(plan.dropoff.station.id).then((prediction) => {
              predictions[plan.dropoff!.station.id] = prediction;
            })
          : null,
      ]);

      if (submissionId !== submissionIdRef.current) {
        return;
      }

      setResult({
        origin: resolvedOrigin,
        destination: resolvedDestination,
        stations: stationList,
        plan,
        predictions,
      });
      trackEvent(
        buildWorkflowEvent('workflow_complete', {
          surface: 'public',
          routeKey,
          source: 'plan_form',
          workflowName: 'planner',
          result: 'success',
        }),
      );
    } catch (caught) {
      if (submissionId !== submissionIdRef.current) {
        return;
      }
      const code: PlannerRequestErrorCode =
        caught instanceof PlannerRequestError
          ? caught.code
          : 'geocode_network';
      setError(plannerErrorMessage(code, t));
      const emptyResult = code === 'origin_not_found' || code === 'destination_not_found';
      trackPlannerError(code, emptyResult ? 'empty' : 'error');
    } finally {
      if (submissionId === submissionIdRef.current) {
        setBusy(false);
      }
    }
  };

  const breadcrumbs = createRootBreadcrumbs({
    label: t('planner.breadcrumb.planner'),
    href: appRoutes.planner(),
  }).map((item, index) => ({
    label: index === 0 ? t('planner.breadcrumb.home') : item.label,
    href: item.href ?? undefined,
  }));

  const locationMessage =
    location.status === 'loading'
      ? t('planner.location.loading')
      : location.status === 'ready'
        ? t('planner.location.ready')
        : location.status === 'error' && location.errorCode
          ? plannerErrorMessage(location.errorCode, t)
          : null;

  const originValue = useLocation ? t('planner.location.label') : origin.text;
  const prefilledSlug = initialPrefill?.slug ?? null;
  const prefilledActive = Boolean(
    prefilledSlug && destination.point?.destinationSlug === prefilledSlug,
  );
  const resultRecordedAt = result
    ? getLatestPlannerRecordedAt(result.stations)
    : null;
  const resultRecordedLabel = safeDateTimeLabel(resultRecordedAt, locale);
  const resultDataState = result
    ? resolvePlannerAvailabilityState(result.stations)
    : 'empty';
  const resultDataIsCurrent = resultDataState === 'ok';

  return (
    <div className="flex flex-col gap-6">
      <InteriorHeader
        title={t('planner.hero.title')}
        description={t('planner.hero.description')}
        breadcrumbs={breadcrumbs}
      />

      <form
        onSubmit={submit}
        aria-busy={busy || undefined}
        className="ui-section-card flex flex-col gap-4 p-4"
      >
        <div className="flex flex-col gap-1">
          <h2 className="text-sm font-bold text-[var(--foreground)]">
            {t('planner.form.title')}
          </h2>
          <p
            id="planner-selection-help"
            className="text-xs leading-5 text-[var(--muted)]"
          >
            {t('planner.help')}
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] md:items-start">
          <div className="flex min-w-0 flex-col gap-1">
            <PlannerCombobox
              label={t('planner.origin.label')}
              field="origin"
              value={originValue}
              placeholder={t('planner.placeholder')}
              suggestions={originSuggestions}
              locale={locale}
              t={t}
              busy={stationsBusy}
              disabled={useLocation}
              ariaDescribedBy="planner-selection-help"
              emptyMessage={t('planner.suggestions.empty')}
              onValueChange={handleOriginTextChange}
              onSelectSuggestion={(suggestion) =>
                selectSuggestion('origin', suggestion)
              }
            />
            <label className="mt-1 flex min-h-11 items-center gap-2 text-xs text-[var(--muted)]">
              <input
                type="checkbox"
                checked={useLocation}
                onChange={(event) => handleUseLocationChange(event.target.checked)}
                className="h-4 w-4 accent-[var(--primary)]"
              />
              {t('planner.useLocation')}
            </label>
            {locationMessage ? (
              <p
                role={location.status === 'error' ? 'alert' : 'status'}
                className={`text-xs ${
                  location.status === 'error'
                    ? 'text-[var(--danger)]'
                    : 'text-[var(--muted)]'
                }`}
              >
                {locationMessage}
              </p>
            ) : null}
          </div>

          <div className="flex items-start justify-center md:pt-6">
            <button
              type="button"
              onClick={handleSwap}
              aria-label={t('planner.swap')}
              title={t('planner.swap')}
              className="ui-secondary-button min-h-11 min-w-11 shrink-0 gap-2 px-3"
            >
              <span aria-hidden="true">⇅</span>
              <span className="text-xs font-semibold">
                {t('planner.swap.visible')}
              </span>
            </button>
          </div>

          <div className="flex min-w-0 flex-col gap-1">
            <PlannerCombobox
              label={t('planner.destination.label')}
              field="destination"
              value={destination.text}
              placeholder={t('planner.placeholder')}
              suggestions={destinationSuggestions}
              locale={locale}
              t={t}
              busy={stationsBusy}
              ariaDescribedBy="planner-selection-help"
              emptyMessage={t('planner.suggestions.empty')}
              onValueChange={handleDestinationTextChange}
              onSelectSuggestion={(suggestion) =>
                selectSuggestion('destination', suggestion)
              }
            />
            {prefilledActive && initialPrefill ? (
              <p
                className="text-xs leading-5 text-[var(--muted)]"
                data-prefilled-destination={initialPrefill.slug}
              >
                {t('planner.prefilled', { name: initialPrefill.name })}
              </p>
            ) : null}
          </div>
        </div>

        {destinations.length > 0 ? (
          <div className="flex flex-col gap-2 border-t border-[var(--border)] pt-3">
            <p className="text-xs font-bold uppercase tracking-[0.08em] text-[var(--muted)]">
              {t('planner.destinations.label', { city: getCityName() })}
            </p>
            <p className="text-xs leading-5 text-[var(--muted)]">
              {t('planner.destinations.hint')}
            </p>
            <div className="flex flex-wrap gap-2">
              {destinations.map((catalogDestination) => {
                const selected =
                  destination.point?.destinationSlug === catalogDestination.slug;
                return (
                  <button
                    key={catalogDestination.slug}
                    type="button"
                    aria-pressed={selected}
                    aria-label={t('planner.destinations.chipAria', {
                      name: catalogDestination.name,
                    })}
                    onClick={() => chooseCatalogDestination(catalogDestination)}
                    className={`ui-chip min-h-11 px-3 py-2 text-left text-xs ${
                      selected
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--foreground)]'
                        : ''
                    }`}
                  >
                    {catalogDestination.name}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <button
            type="submit"
            disabled={busy}
            className="ui-primary-button min-h-11 w-full sm:w-auto"
          >
            {busy ? t('planner.submit.busy') : t('planner.submit')}
          </button>
          {busy ? (
            <p role="status" aria-live="polite" className="text-xs text-[var(--muted)]">
              {t('planner.loading')}
            </p>
          ) : null}
        </div>
        {error ? (
          <p role="alert" className="text-xs leading-5 text-[var(--danger)]">
            {error}
          </p>
        ) : null}
      </form>

      {result ? (
        <section
          aria-live="polite"
          aria-labelledby={resultHeadingId}
          className="flex flex-col gap-4"
        >
          <h2 id={resultHeadingId} className="sr-only">
            {t('planner.result.region')}
          </h2>
          <p className="text-sm text-[var(--foreground)]">
            {result.plan.rideMinutes !== null
              ? t('planner.result.summary', {
                  origin: result.origin.label,
                  destination: result.destination.label,
                  minutes: formatInteger(result.plan.rideMinutes, locale),
                })
              : t('planner.result.summaryNoRide', {
                  origin: result.origin.label,
                  destination: result.destination.label,
                })}
          </p>
          <p className="text-xs leading-5 text-[var(--muted)]">
            {t('planner.result.estimateNote')}
          </p>
          {resultRecordedLabel ? (
            <p className="text-xs text-[var(--muted)]">
              {t('planner.result.availabilityUpdated', {
                date: resultRecordedLabel,
              })}
            </p>
          ) : null}
          {resultDataState === 'stale' ? (
            <DataStateNotice
              state="stale"
              locale={locale}
              title={t('planner.result.stale.title')}
              description={t('planner.result.stale.body', {
                date: resultRecordedLabel ?? '—',
              })}
            />
          ) : null}
          {resultDataState === 'empty' ? (
            <DataStateNotice
              state="empty"
              locale={locale}
              title={t('planner.result.empty.title')}
              description={t('planner.result.empty.body')}
            />
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            <StationCard
              title={t('planner.pickup.title')}
              kind="pickup"
              suggestion={result.plan.pickup}
              arrivalMinutes={result.plan.pickupArrivalMinutes}
              prediction={
                result.plan.pickup
                  ? result.predictions[result.plan.pickup.station.id]
                  : null
              }
              locale={locale}
              t={t}
              dataIsCurrent={resultDataIsCurrent}
            />
            <StationCard
              title={t('planner.dropoff.title')}
              kind="dropoff"
              suggestion={result.plan.dropoff}
              arrivalMinutes={result.plan.dropoffArrivalMinutes}
              prediction={
                result.plan.dropoff
                  ? result.predictions[result.plan.dropoff.station.id]
                  : null
              }
              locale={locale}
              t={t}
              dataIsCurrent={resultDataIsCurrent}
            />
          </div>
          {result.plan.alternativePickups.length +
            result.plan.alternativeDropoffs.length >
          0 ? (
            <div className="flex flex-col gap-2">
              <p className="text-xs leading-5 text-[var(--muted)]">
                {t('planner.alternatives.intro')}
              </p>
              <div className="grid gap-4 text-xs text-[var(--muted)] md:grid-cols-2">
                <AlternativeList
                  title={t('planner.alternatives.pickupTitle')}
                  items={result.plan.alternativePickups}
                  locale={locale}
                  t={t}
                />
                <AlternativeList
                  title={t('planner.alternatives.dropoffTitle')}
                  items={result.plan.alternativeDropoffs}
                  locale={locale}
                  t={t}
                />
              </div>
            </div>
          ) : null}
        </section>
      ) : null}

      <div className="flex flex-col gap-2 text-xs leading-5 text-[var(--muted)]">
        <p>{t('planner.note.times')}</p>
        <p>{t('planner.note.availability')}</p>
        <p>{t('planner.note.geocoding')}</p>
      </div>
    </div>
  );
}
