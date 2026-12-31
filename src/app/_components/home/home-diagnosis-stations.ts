import { ANALYTICS_WINDOWS } from '@/analytics/types';
import type { HomeDiagnosisSummary } from '@/lib/home-diagnosis';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { translate } from '@/lib/i18n/messages';

export type HomeDiagnosisFilter = 'all' | 'bikes' | 'anchors';
export type HomeDiagnosisTab = 'activity' | 'empty' | 'full';

export const HOME_DIAGNOSIS_MAX_STATIONS = 5;

export const HOME_DIAGNOSIS_TABS: readonly HomeDiagnosisTab[] = [
  'activity',
  'empty',
  'full',
];

type DiagnosisCopy = {
  tabs: Record<HomeDiagnosisTab, string>;
  hints: Record<HomeDiagnosisTab, string>;
  rankingLink: string;
  period: (window: string) => string;
};

export function getHomeDiagnosisRankingWindowLabel(locale: Locale = DEFAULT_LOCALE): string {
  return translate(locale, 'home.diagnosis.issue.window', {
    days: ANALYTICS_WINDOWS.rankingDays,
  });
}

export function getHomeDiagnosisCopy(locale: Locale = DEFAULT_LOCALE): DiagnosisCopy {
  const isEnglish = locale === 'en';

  return {
    tabs: {
      activity: isEnglish ? 'Activity' : 'Actividad',
      empty: isEnglish ? 'No bikes' : 'Sin bicicletas',
      full: isEnglish ? 'No docks' : 'Sin huecos',
    },
    hints: {
      activity: translate(locale, 'home.diagnosis.tab.movement'),
      empty: translate(locale, 'home.diagnosis.tab.review'),
      full: translate(locale, 'home.diagnosis.tab.review'),
    },
    rankingLink: isEnglish ? 'See station ranking' : 'Ver ranking de estaciones',
    period: (window) => (isEnglish ? `Period: ${window}` : `Periodo: ${window}`),
  };
}

export function stationMatchesDiagnosisFilter(
  station: HomeDiagnosisSummary['station'],
  filter: HomeDiagnosisFilter,
): boolean {
  if (filter === 'bikes') {
    return station.bikesAvailable > 0;
  }

  if (filter === 'anchors') {
    return station.anchorsFree > 0;
  }

  return true;
}

function numericHours(value: number | string | null | undefined): number | null {
  if (value == null) {
    return 0;
  }

  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function getAvailabilityHours(
  summary: HomeDiagnosisSummary,
  tab: 'empty' | 'full',
): { hours: number; totalHours: number; share: number } | null {
  const availability = summary.availability;
  if (!availability) {
    return null;
  }

  const totalHours = numericHours(availability.totalHours);
  if (totalHours === null || totalHours <= 0) {
    return null;
  }

  const hours = numericHours(tab === 'empty' ? availability.emptyHours : availability.fullHours);
  if (hours === null || hours <= 0) {
    return null;
  }

  return { hours, totalHours, share: hours / totalHours };
}

/** Ordena la unión de problemas por proporción de horas vacías o llenas. */
export function selectHomeDiagnosisStations({
  tab,
  problemStations,
  mostUsedStations,
  filter,
}: {
  tab: HomeDiagnosisTab;
  problemStations: HomeDiagnosisSummary[];
  mostUsedStations: HomeDiagnosisSummary[];
  filter: HomeDiagnosisFilter;
}): HomeDiagnosisSummary[] {
  if (tab === 'activity') {
    return [...mostUsedStations]
      .filter((summary) => stationMatchesDiagnosisFilter(summary.station, filter))
      .sort(
        (a, b) =>
          Number(b.turnover?.turnoverScore ?? 0) - Number(a.turnover?.turnoverScore ?? 0),
      )
      .slice(0, HOME_DIAGNOSIS_MAX_STATIONS);
  }

  const seen = new Set<string>();
  const ranked: {
    summary: HomeDiagnosisSummary;
    share: number;
    hours: number;
  }[] = [];

  for (const summary of problemStations) {
    if (seen.has(summary.station.id)) {
      continue;
    }
    seen.add(summary.station.id);

    if (!stationMatchesDiagnosisFilter(summary.station, filter)) {
      continue;
    }

    const availability = getAvailabilityHours(summary, tab);
    if (!availability) {
      continue;
    }

    ranked.push({
      summary,
      share: availability.share,
      hours: availability.hours,
    });
  }

  return ranked
    .sort((a, b) => b.share - a.share || b.hours - a.hours)
    .slice(0, HOME_DIAGNOSIS_MAX_STATIONS)
    .map((entry) => entry.summary);
}

/** Etiqueta de periodo + métrica para las pestañas de vaciado y saturación. */
export function buildStationPeriodMetricLabel(
  tab: 'empty' | 'full',
  availability: HomeDiagnosisSummary['availability'],
  locale: Locale = DEFAULT_LOCALE,
): string | null {
  if (!availability) {
    return null;
  }

  const totalHours = numericHours(availability.totalHours);
  if (totalHours === null || totalHours <= 0) {
    return null;
  }

  const hours = numericHours(tab === 'empty' ? availability.emptyHours : availability.fullHours);
  if (hours === null) {
    return null;
  }

  return translate(
    locale,
    tab === 'empty' ? 'home.diagnosis.issue.empty' : 'home.diagnosis.issue.full',
    {
      percent: Math.round((hours / totalHours) * 100),
      window: getHomeDiagnosisRankingWindowLabel(locale),
    },
  );
}
