import type { Locale } from '@/lib/i18n/locales';
import { parseStationIdentity } from '@/app/estadisticas/estaciones/_components/stations-directory-model';

const INTL_LOCALE: Record<Locale, string> = { es: 'es-ES', en: 'en-US' };

function safeDate(value: string | null | undefined): Date | null {
  if (!value) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Fecha y hora localizada de la última observación, o null si no es válida. */
export function formatStationDateTime(
  value: string | null | undefined,
  locale: Locale,
  timeZone: string,
): string | null {
  const date = safeDate(value);
  if (!date) {
    return null;
  }
  try {
    return new Intl.DateTimeFormat(INTL_LOCALE[locale], {
      timeZone,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).format(date);
  } catch {
    return null;
  }
}

/** Periodo de la ventana de fiabilidad en formato localizado. */
export function formatStationPeriod(
  start: string | null | undefined,
  end: string | null | undefined,
  locale: Locale,
  timeZone: string,
): string | null {
  const startDate = safeDate(start);
  const endDate = safeDate(end);
  if (!startDate || !endDate) {
    return null;
  }
  try {
    const formatter = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
      timeZone,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    return `${formatter.format(startDate)} – ${formatter.format(endDate)}`;
  } catch {
    return null;
  }
}

function validCoordinates(lat: number, lon: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    lat >= -90 &&
    lat <= 90 &&
    lon >= -180 &&
    lon <= 180
  );
}

/** Enlace externo de indicaciones hasta la estación usando sus coordenadas reales. */
export function getStationDirectionsUrl(lat: number, lon: number): string | null {
  if (!validCoordinates(lat, lon)) {
    return null;
  }
  const destination = encodeURIComponent(`${lat},${lon}`);
  return `https://www.google.com/maps/dir/?api=1&destination=${destination}`;
}

/** Enlace a OpenStreetMap centrado en las coordenadas reales de la estación. */
export function getStationOpenStreetMapUrl(lat: number, lon: number): string | null {
  if (!validCoordinates(lat, lon)) {
    return null;
  }
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;
}

/**
 * Identidad visible de la estación. Reutiliza el parser del directorio y
 * deriva el número público solo del nombre verificado; el ID interno nunca se
 * usa como número público.
 */
export function resolveStationPublicIdentity(station: {
  id?: string;
  name: string;
}): { publicNumber: string | null; displayName: string } {
  return parseStationIdentity(station.name);
}
