import type { Locale } from '@/lib/i18n/locales';

/**
 * Copy propio de la portada en vivo (fase 1). Se mantiene fuera del catálogo
 * compartido para no acoplar esta sección a mensajes editados por otras áreas.
 */
export type HomeLiveCopy = {
  heroLabel: string;
  actionsLabel: string;
  findBike: string;
  findBikeHint: string;
  returnBike: string;
  returnBikeHint: string;
  criticalFilter: string;
  advancedMap: string;
  loadError: string;
  retry: string;
};

const HOME_LIVE_COPY: Record<Locale, HomeLiveCopy> = {
  es: {
    heroLabel: 'Red en directo',
    actionsLabel: 'Acciones rápidas de disponibilidad',
    findBike: 'Encontrar bici',
    findBikeHint: 'Estaciones con bicis libres',
    returnBike: 'Devolver bici',
    returnBikeHint: 'Estaciones con huecos libres',
    criticalFilter: '⚠️ Sin bici o sin hueco',
    advancedMap: 'Abrir mapa avanzado',
    loadError: 'No pudimos cargar las estaciones. Inténtalo de nuevo.',
    retry: 'Reintentar',
  },
  en: {
    heroLabel: 'Live network',
    actionsLabel: 'Quick availability actions',
    findBike: 'Find a bike',
    findBikeHint: 'Stations with bikes available',
    returnBike: 'Return a bike',
    returnBikeHint: 'Stations with free docks',
    criticalFilter: '⚠️ No bike or no dock',
    advancedMap: 'Open advanced map',
    loadError: 'We could not load the stations. Please try again.',
    retry: 'Try again',
  },
};

export function getHomeLiveCopy(locale: Locale): HomeLiveCopy {
  return HOME_LIVE_COPY[locale] ?? HOME_LIVE_COPY.es;
}
