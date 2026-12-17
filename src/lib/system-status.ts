import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { translate } from '@/lib/i18n/messages';
import { openApiDocument } from '@/lib/openapi-document';
import { appRoutes } from '@/lib/routes';
import { getInstanceTimezone } from '@/lib/instance-config';
import type { SharedDatasetSnapshot, StationsResponse, StatusResponse } from './api';

export type SystemCapability = {
  id:
    | 'predictions'
    | 'rankings'
    | 'history'
    | 'api'
    | 'scrapers'
    | 'ingestion';
  label: string;
  href: string;
  state: 'healthy' | 'degraded' | 'down';
  description: string;
};

export type SystemIncident = {
  id: string;
  severity: 'healthy' | 'degraded' | 'down';
  title: string;
  description: string;
};

function toDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }

  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

const INTL_LOCALE: Record<Locale, string> = { es: 'es-ES', en: 'en-GB' };

export function formatStatusDateTime(
  value: string | null | undefined,
  locale: Locale = DEFAULT_LOCALE
): string {
  const parsed = toDate(value);
  return parsed
    ? parsed.toLocaleString(INTL_LOCALE[locale], { timeZone: getInstanceTimezone() })
    : translate(locale, 'methodology.status.noData');
}

export function formatStatusNumber(value: number): string {
  return new Intl.NumberFormat('es-ES').format(value);
}

export function getHealthLabel(
  status: StatusResponse['pipeline']['healthStatus'],
  locale: Locale = DEFAULT_LOCALE
): string {
  switch (status) {
    case 'healthy':
      return translate(locale, 'methodology.status.healthy');
    case 'degraded':
      return translate(locale, 'methodology.status.degraded');
    case 'down':
      return translate(locale, 'methodology.status.down');
    default:
      return translate(locale, 'methodology.status.unknown');
  }
}

export function getHealthToneClasses(
  status: 'healthy' | 'degraded' | 'down'
): string {
  switch (status) {
    case 'healthy':
      return 'border-[var(--success)]/40 bg-[var(--success)]/12 text-[var(--success)]';
    case 'degraded':
      return 'border-[var(--warning)]/40 bg-[var(--warning)]/12 text-[var(--warning)]';
    case 'down':
      return 'border-[var(--danger)]/40 bg-[var(--danger)]/12 text-[var(--danger)]';
    default:
      return 'border-[var(--border)] bg-[var(--secondary)] text-[var(--foreground)]';
  }
}

export function getObservedCadenceLabel(
  status: StatusResponse,
  locale: Locale = DEFAULT_LOCALE
): string {
  if (status.pipeline.pollsLast24Hours <= 0) {
    return translate(locale, 'methodology.status.noRecentData');
  }

  const minutes = Math.max(1, Math.round((24 * 60) / status.pipeline.pollsLast24Hours));
  return translate(locale, 'methodology.status.cadence', { minutes });
}

export function getPipelineLagMinutes(status: StatusResponse): number | null {
  const lastPoll = toDate(status.pipeline.lastSuccessfulPoll);
  const lastCheck = toDate(status.quality.lastCheck);
  if (!lastPoll) {
    return null;
  }

  return Math.max(0, Math.round(((lastCheck?.getTime() ?? Date.now()) - lastPoll.getTime()) / 60_000));
}

export function getPipelineLagLabel(status: StatusResponse): string {
  const lagMinutes = getPipelineLagMinutes(status);

  if (lagMinutes === null) {
    return 'Sin referencia';
  }

  if (lagMinutes < 1) {
    return '<1 min';
  }

  return `${lagMinutes} min`;
}

export function getCoverageLabel(
  dataset: SharedDatasetSnapshot,
  locale: Locale = DEFAULT_LOCALE
): string {
  const firstRecordedAt = formatStatusDateTime(dataset.coverage.firstRecordedAt, locale);
  const lastRecordedAt = formatStatusDateTime(dataset.coverage.lastRecordedAt, locale);

  return translate(locale, 'methodology.status.coverage', {
    days: dataset.coverage.totalDays,
    from: firstRecordedAt,
    to: lastRecordedAt,
  });
}

export function getDatasetVersionLabel(
  dataset: SharedDatasetSnapshot,
  locale: Locale = DEFAULT_LOCALE
): string {
  const versionSeed =
    dataset.lastUpdated.lastSampleAt ??
    dataset.coverage.lastRecordedAt ??
    dataset.coverage.generatedAt;

  const parsed = toDate(versionSeed);

  if (!parsed) {
    return translate(locale, 'methodology.status.noDerivedVersion');
  }

  const datePart = parsed.toISOString().slice(0, 10).replace(/-/g, '');
  return `cov-${datePart}-${dataset.coverage.totalSamples}`;
}

export function getApiVersionLabel(): string {
  return openApiDocument.info.version;
}

export function buildSystemIncidents(
  status: StatusResponse,
  dataset: SharedDatasetSnapshot
): SystemIncident[] {
  const incidents: SystemIncident[] = [];

  if (status.pipeline.healthReason) {
    incidents.push({
      id: 'pipeline-health',
      severity: status.pipeline.healthStatus,
      title: `Pipeline ${getHealthLabel(status.pipeline.healthStatus).toLowerCase()}`,
      description: status.pipeline.healthReason,
    });
  }

  if (!status.quality.freshness.isFresh) {
    incidents.push({
      id: 'freshness',
      severity: status.pipeline.healthStatus === 'down' ? 'down' : 'degraded',
      title: 'Datos sin frescura operativa',
      description: `La ultima muestra confirmada es ${formatStatusDateTime(
        status.quality.freshness.lastUpdated
      )}.`,
    });
  }

  if (status.pipeline.validationErrors > 0) {
    incidents.push({
      id: 'validation-errors',
      severity: status.pipeline.validationErrors > 10 ? 'down' : 'degraded',
      title: 'Errores de validación acumulados',
      description: `${formatStatusNumber(status.pipeline.validationErrors)} incidencias de validación registradas.`,
    });
  }

  if (dataset.coverage.totalDays === 0 || dataset.stats.totalSamples === 0) {
    incidents.push({
      id: 'coverage',
      severity: 'down',
      title: 'Sin cobertura histórica suficiente',
      description: 'No hay historial agregado suficiente para alimentar rankings, predicciones o series temporales.',
    });
  }

  if (incidents.length === 0) {
    incidents.push({
      id: 'no-incidents',
      severity: 'healthy',
      title: 'Sin incidentes activos',
      description: 'La ingesta, la cobertura y la API responden dentro de los umbrales esperados.',
    });
  }

  return incidents;
}

export function buildSystemCapabilities(
  status: StatusResponse,
  dataset: SharedDatasetSnapshot,
  stations: StationsResponse
): SystemCapability[] {
  const hasHistory = dataset.coverage.totalDays > 0 && dataset.stats.totalSamples > 0;
  const hasLiveStations = stations.stations.length > 0 || status.quality.volume.recentStationCount > 0;
  const predictionsState =
    hasHistory && status.quality.freshness.lastUpdated
      ? status.pipeline.healthStatus === 'down'
        ? 'degraded'
        : 'healthy'
      : 'down';
  const rankingsState =
    hasHistory && dataset.stats.totalStations > 0
      ? status.pipeline.healthStatus === 'down'
        ? 'degraded'
        : 'healthy'
      : 'down';
  const historyState = hasHistory ? 'healthy' : 'down';
  const apiState = status.pipeline.healthStatus;
  const scrapersState = status.pipeline.pollsLast24Hours > 0 ? status.pipeline.healthStatus : 'down';
  const ingestionState = status.quality.freshness.isFresh
    ? status.pipeline.healthStatus === 'down'
      ? 'degraded'
      : 'healthy'
    : status.pipeline.healthStatus === 'healthy'
      ? 'degraded'
      : 'down';

  return [
    {
      id: 'predictions',
      label: 'Estado predicciones',
      href: appRoutes.dashboardView('data'),
      state: predictionsState,
      description: hasHistory
        ? 'La capa predictiva puede combinar histórico y snapshot actual.'
        : 'Falta histórico suficiente para sostener predicciones fiables.',
    },
    {
      id: 'rankings',
      label: 'Estado rankings',
      href: appRoutes.dashboardView('operations'),
      state: rankingsState,
      description: hasHistory
        ? 'Hay cobertura agregada para priorizacion por uso y disponibilidad.'
        : 'Los rankings necesitan histórico agregado para ser consistentes.',
    },
    {
      id: 'history',
      label: 'Estado histórico',
      href: appRoutes.dashboardView('data'),
      state: historyState,
      description: hasHistory
        ? `${formatStatusNumber(dataset.stats.totalSamples)} muestras agregadas disponibles.`
        : 'No hay muestras agregadas suficientes para auditoria o series temporales.',
    },
    {
      id: 'api',
      label: 'Estado API',
      href: appRoutes.developers(),
      state: apiState,
      description: hasLiveStations
        ? `La API pública sirve snapshots con versión ${getApiVersionLabel()}.`
        : 'La API no tiene snapshot operativo reciente que publicar.',
    },
    {
      id: 'scrapers',
      label: 'Estado scrapers',
      href: appRoutes.api.status(),
      state: scrapersState,
      description:
        status.pipeline.pollsLast24Hours > 0
          ? `${formatStatusNumber(status.pipeline.pollsLast24Hours)} recogidas registradas en 24 horas.`
          : 'No hay recogidas recientes registradas.',
    },
    {
      id: 'ingestion',
      label: 'Estado ingestion',
      href: appRoutes.status(),
      state: ingestionState,
      description: status.quality.freshness.isFresh
        ? `Última muestra útil ${formatStatusDateTime(status.quality.freshness.lastUpdated)}.`
        : 'La ingesta va retrasada respecto al umbral de frescura esperado.',
    },
  ];
}
