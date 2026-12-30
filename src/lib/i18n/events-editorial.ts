import type { CityEventDefinition, CityEventSource } from '@/lib/city-events';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  translateArchiveCategory,
  translateArchiveSource,
} from '@/lib/i18n/events';
import type { Period } from '@/lib/press';

type AdditionalSourceEnglishEditorial = {
  label?: string;
  note?: string;
};

export type CityEventEnglishEditorial = {
  title: string;
  summary: string;
  description: string;
  categoryLabel: string;
  locationName?: string;
  sourceLabel: string;
  sourceNote?: string;
  additionalSources?: readonly AdditionalSourceEnglishEditorial[];
};

/**
 * English editorial content for every calendar event in 2026 and 2027, keyed
 * by `year/slug` so URLs and slugs never change. Spanish remains the source of
 * truth in `CITY_EVENT_CALENDAR`; this map only feeds localized copies.
 */
export const EVENT_ENGLISH_EDITORIAL: Readonly<
  Record<string, CityEventEnglishEditorial>
> = {
  '2026/ano-nuevo': {
    title: "New Year's Day",
    summary: 'First day of the year and a public holiday across Spain.',
    description:
      'State-wide national public holiday. It is included in the calendar to separate non-working days from events that change urban activity.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
  },
  '2026/dia-de-reyes': {
    title: 'Epiphany (Three Kings’ Day)',
    summary: 'Epiphany, a national public holiday.',
    description:
      'National public holiday. The Three Kings Parade takes place in the city on nearby dates and is listed in the municipal events archive.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
  },
  '2026/san-valero': {
    title: 'San Valero',
    summary: 'Local public holiday in Zaragoza.',
    description:
      'Local public holiday in Zaragoza. The City Council documents the day in its news archive.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Zaragoza City Council · San Valero 2026',
  },
  '2026/cincomarzada': {
    title: 'Cincomarzada',
    summary: 'Popular festival and local public holiday in Zaragoza.',
    description:
      'Cincomarzada is celebrated on 5 March in Tío Jorge Park. It is a local public holiday and, at the same time, a landmark festival event for the city.',
    categoryLabel: 'Festivals and celebrations',
    locationName: 'Tío Jorge Park',
    sourceLabel: 'Zaragoza City Council · Cincomarzada 2026',
  },
  '2026/vacaciones-escolares-semana-santa': {
    title: 'Easter school holidays',
    summary: 'School holiday period in Aragon from 30 March to 6 April.',
    description:
      'The Easter school holidays change everyday mobility in the city. Resolution of 29 April 2025 sets the period from Monday 30 March to Monday 6 April 2026, both inclusive, for non-university education in Aragon.',
    categoryLabel: 'Education',
    sourceLabel: 'Government of Aragon · 2025-2026 school calendar (BOA)',
    sourceNote:
      'Easter holidays from Monday 30 March to Monday 6 April 2026, both inclusive.',
  },
  '2026/jueves-santo': {
    title: 'Maundy Thursday',
    summary: 'Regional public holiday in Aragon.',
    description:
      'Maundy Thursday, calculated from Easter Sunday (5 April 2026). It is a public holiday in Aragon.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
    sourceNote: 'Regional public holiday in Aragon (ES-AR).',
  },
  '2026/viernes-santo': {
    title: 'Good Friday',
    summary: 'National public holiday.',
    description:
      'Good Friday, calculated from Easter Sunday (5 April 2026). It is a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
  },
  '2026/maraton-de-zaragoza': {
    title: 'Zaragoza Marathon',
    summary: 'Popular race through the streets of Zaragoza.',
    description:
      'The Zaragoza Marathon is held on Sunday 12 April 2026. The route and traffic diversions may affect the public bike system; it links to the municipal archive without duplicating its entries.',
    categoryLabel: 'Sport',
    locationName: 'Zaragoza urban route',
    sourceLabel: 'Zaragoza City Council · 2026 Marathon',
  },
  '2026/final-four-baloncesto': {
    title: "Women's EuroLeague Final Six",
    summary:
      "Women's basketball EuroLeague final phase from 15 to 19 April in Zaragoza.",
    description:
      "The Women's EuroLeague 2025-2026 Final Six is played from 15 to 19 April 2026 at the Príncipe Felipe Arena in Zaragoza. The quarter-finals are on Wednesday 15, the semi-finals on Friday 17 and the final on Sunday 19 April.",
    categoryLabel: 'Sport',
    locationName: 'Príncipe Felipe Arena, Zaragoza',
    sourceLabel: 'FIBA · EuroLeague Women Final Six 2026',
    sourceNote:
      'The Final Six is held from 15 to 19 April 2026 at the Príncipe Felipe Arena in Zaragoza.',
    additionalSources: [
      { label: 'FIBA · Final Six 2026 tip-off times' },
      { label: 'Zaragoza City Council · Final Six 2025-2027 venue' },
    ],
  },
  '2026/san-jorge': {
    title: 'San Jorge (Aragon Day)',
    summary: 'Regional public holiday in Aragon.',
    description:
      'San Jorge, Aragon Day, is a regional public holiday. In Zaragoza it coincides with the cultural celebration of San Jorge.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
    sourceNote: 'Regional public holiday in Aragon (ES-AR).',
  },
  '2026/dia-del-trabajo': {
    title: 'Labour Day',
    summary: 'National public holiday.',
    description: 'Labour Day, a public holiday across Spain.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
  },
  '2026/asuncion-de-la-virgen': {
    title: 'Assumption of the Virgin',
    summary: 'National public holiday.',
    description: 'Assumption of the Virgin, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
  },
  '2026/inicio-clases-universitarias': {
    title: 'Start of university classes',
    summary: 'Start of 2026-2027 classes at the University of Zaragoza.',
    description:
      'The Governing Council Agreement of 4 March 2026 sets the start of 2026-2027 classes on Monday 7 September 2026, both in the general and successive models.',
    categoryLabel: 'Education',
    sourceLabel: 'University of Zaragoza · 2026-2027 academic calendar',
    sourceNote:
      'Governing Council Agreement of 4 March 2026: classes begin on 7 September 2026.',
    additionalSources: [
      { label: 'University of Zaragoza · academic calendar page' },
    ],
  },
  '2026/inicio-curso-escolar': {
    title: 'Start of the school year',
    summary: 'Start of 2026-2027 classes in Aragon.',
    description:
      'Classes for the 2026-2027 school year in Aragon begin on Tuesday 8 September 2026 for Infant, Primary, Special Education and ESO; Bachillerato begins on 9 September and in-person vocational training on 10 September.',
    categoryLabel: 'Education',
    sourceLabel: 'Government of Aragon · 2026-2027 school calendar (BOA)',
    sourceNote:
      'Teaching activities for Infant, Primary, Special Education and ESO begin on Tuesday 8 September 2026.',
  },
  '2026/fiestas-del-pilar': {
    title: 'Fiestas del Pilar',
    summary: "Zaragoza's patron saint festivities from 10 to 18 October.",
    description:
      'From 10 to 18 October 2026 the Fiestas del Pilar take place. The municipal programme includes events in the historic centre and venues across the city; crowds and traffic closures may affect the public bike network.',
    categoryLabel: 'Festivals and celebrations',
    locationName: 'Zaragoza, historic centre',
    sourceLabel: 'Zaragoza City Council · Pilar programme',
    additionalSources: [
      { label: 'Zaragoza City Council · Pilar 2026' },
      { label: 'Zaragoza City Council · Pilar 2026 review' },
    ],
  },
  '2026/fiesta-nacional-y-ofrenda-de-flores': {
    title: 'National Day and Offering of Flowers',
    summary:
      'National public holiday and Offering of Flowers to the Virgin of the Pillar.',
    description:
      'On 12 October Spain celebrates its National Day and, in Zaragoza, the Offering of Flowers to the Virgin of the Pillar, one of the central events of the Fiestas del Pilar.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
    additionalSources: [
      { label: 'Zaragoza City Council · Pilar programme' },
    ],
  },
  '2026/todos-los-santos-trasladado': {
    title: "Day after All Saints' Day (transferred)",
    summary: 'Regional public holiday transferred to Monday 2 November.',
    description:
      "Transfer of the All Saints' Day public holiday (1 November, Sunday) to Monday 2 November 2026 in Aragon.",
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
    sourceNote:
      "Transferred public holiday for All Saints' Day in Aragon (ES-AR).",
  },
  '2026/constitucion-trasladada': {
    title: 'Monday after Constitution Day (transferred)',
    summary: 'Regional public holiday transferred to Monday 7 December.',
    description:
      'Transfer of the Constitution Day public holiday (6 December, Sunday) to Monday 7 December 2026 in Aragon.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
    sourceNote:
      'Transferred public holiday for Constitution Day in Aragon (ES-AR).',
  },
  '2026/inmaculada-concepcion': {
    title: 'Immaculate Conception',
    summary: 'National public holiday.',
    description: 'Immaculate Conception, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
  },
  '2026/nochebuena': {
    title: 'Christmas Eve',
    summary: 'Reference event in the civil calendar; not a public holiday.',
    description:
      '24 December is a reference date in the civil calendar, but it is not listed as an official public holiday. It is expressly distinguished from paid public holidays.',
    categoryLabel: 'Tradition',
    sourceLabel: 'Reference civil calendar (fixed date)',
    sourceNote: 'Not listed as a public holiday in the official calendar.',
  },
  '2026/navidad': {
    title: 'Christmas Day',
    summary: 'National public holiday.',
    description: 'Nativity of the Lord, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2026)',
  },
  '2026/nochevieja': {
    title: "New Year's Eve",
    summary: 'Reference event in the civil calendar; not a public holiday.',
    description:
      '31 December is a reference date in the civil calendar, but it is not listed as an official public holiday. It is expressly distinguished from paid public holidays.',
    categoryLabel: 'Tradition',
    sourceLabel: 'Reference civil calendar (fixed date)',
    sourceNote: 'Not listed as a public holiday in the official calendar.',
  },

  '2027/ano-nuevo': {
    title: "New Year's Day",
    summary: 'National public holiday.',
    description: 'First day of the year, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/dia-de-reyes': {
    title: 'Epiphany (Three Kings’ Day)',
    summary: 'Epiphany, a national public holiday.',
    description: 'Epiphany is a national public holiday across Spain.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/san-valero': {
    title: 'San Valero',
    summary: 'Local public holiday in Zaragoza.',
    description:
      'Local public holiday in Zaragoza on Friday 29 January 2027, San Valero.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Government of Aragon · 2027 local holidays (BOA)',
    sourceNote:
      'Resolution of 13 November 2026 sets 29 January (San Valero) for Zaragoza.',
  },
  '2027/cincomarzada': {
    title: 'Cincomarzada',
    summary: 'Popular festival and local public holiday in Zaragoza.',
    description:
      'Cincomarzada is celebrated on Friday 5 March 2027 in Tío Jorge Park. It is a local public holiday and a landmark festival event for the city.',
    categoryLabel: 'Festivals and celebrations',
    locationName: 'Tío Jorge Park',
    sourceLabel: 'Government of Aragon · 2027 local holidays (BOA)',
    sourceNote:
      'Resolution of 13 November 2026 sets 5 March (Cincomarzada) for Zaragoza.',
  },
  '2027/jueves-santo': {
    title: 'Maundy Thursday',
    summary: 'Regional public holiday in Aragon.',
    description:
      'Maundy Thursday, calculated from Easter Sunday 2027 (28 March). Public holiday in Aragon.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
    sourceNote: 'Regional public holiday in Aragon (ES-AR).',
  },
  '2027/viernes-santo': {
    title: 'Good Friday',
    summary: 'National public holiday.',
    description:
      'Good Friday, calculated from Easter Sunday 2027 (28 March). National public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/san-jorge': {
    title: 'San Jorge (Aragon Day)',
    summary: 'Regional public holiday in Aragon.',
    description: 'San Jorge, Aragon Day, a regional public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
    sourceNote: 'Regional public holiday in Aragon (ES-AR).',
  },
  '2027/dia-del-trabajo': {
    title: 'Labour Day',
    summary: 'National public holiday.',
    description: 'Labour Day, a public holiday across Spain.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/asuncion-de-la-virgen': {
    title: 'Assumption of the Virgin',
    summary: 'National public holiday.',
    description: 'Assumption of the Virgin, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/asuncion-de-la-virgen-trasladada': {
    title: 'Monday after the Assumption of the Virgin (transferred)',
    summary: 'Regional public holiday transferred to Monday 16 August.',
    description:
      'Transfer of the Assumption of the Virgin public holiday (15 August, Sunday) to Monday 16 August 2027 in Aragon.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Government of Aragon · Decree 163/2026 (BOA)',
    sourceNote:
      'Decree 163/2026 sets Monday 16 August 2027 instead of 15 August, Sunday.',
  },
  '2027/fiesta-nacional': {
    title: 'National Day of Spain',
    summary: 'National public holiday.',
    description: 'National Day of Spain, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/todos-los-santos': {
    title: "All Saints' Day",
    summary: 'National public holiday.',
    description: "All Saints' Day, a national public holiday.",
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/dia-de-la-constitucion': {
    title: 'Constitution Day',
    summary: 'National public holiday.',
    description: 'Spanish Constitution Day, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/inmaculada-concepcion': {
    title: 'Immaculate Conception',
    summary: 'National public holiday.',
    description: 'Immaculate Conception, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
  '2027/navidad': {
    title: 'Christmas Day',
    summary: 'National public holiday.',
    description: 'Nativity of the Lord, a national public holiday.',
    categoryLabel: 'Public holiday',
    sourceLabel: 'Nager.Date · official public holidays in Spain and Aragon (2027)',
  },
};

export function getCityEventEditorialKey(
  event: Pick<CityEventDefinition, 'year' | 'slug'>,
): string {
  return `${event.year}/${event.slug}`;
}

function localizeSource(
  source: CityEventSource,
  editorial: { label?: string; note?: string } | undefined,
): CityEventSource {
  if (!editorial) {
    return source;
  }
  const next: CityEventSource = { ...source };
  if (editorial.label) {
    next.label = editorial.label;
  }
  if (editorial.note !== undefined) {
    next.note = editorial.note;
  }
  return next;
}

/**
 * Returns a localized copy of a calendar event. Spanish returns the original
 * object untouched; English merges the editorial translation while keeping
 * id, slug, dates, status, category, coordinates and source URLs as data.
 */
export function localizeCityEvent<T extends CityEventDefinition>(
  event: T,
  locale: Locale = DEFAULT_LOCALE,
): T {
  if (locale === DEFAULT_LOCALE) {
    return event;
  }
  const editorial = EVENT_ENGLISH_EDITORIAL[getCityEventEditorialKey(event)];
  if (!editorial) {
    return event;
  }

  const localized: T = {
    ...event,
    title: editorial.title,
    summary: editorial.summary,
    description: editorial.description,
    source: localizeSource(event.source, {
      label: editorial.sourceLabel,
      ...(editorial.sourceNote !== undefined ? { note: editorial.sourceNote } : {}),
    }),
  };

  if (editorial.locationName && event.location) {
    localized.location = { ...event.location, name: editorial.locationName };
  }

  if (event.additionalSources && editorial.additionalSources) {
    localized.additionalSources = event.additionalSources.map((source, index) => {
      const sourceEditorial = editorial.additionalSources?.[index];
      return localizeSource(source, sourceEditorial);
    });
  }

  return localized;
}

export function localizeCityEvents<T extends CityEventDefinition>(
  events: readonly T[],
  locale: Locale = DEFAULT_LOCALE,
): T[] {
  return events.map((event) => localizeCityEvent(event, locale));
}

const ARCHIVE_LABEL_TRANSLATIONS: Record<string, string> = {
  Pilar: 'Pilar',
  'Cabalgata de Reyes': 'Three Kings Parade',
  'Media Maratón de Zaragoza': 'Zaragoza Half Marathon',
  'Maratón de Zaragoza': 'Zaragoza Marathon',
  'Inicio anunciado de la alerta municipal por calor':
    'Announced start of the municipal heat alert',
  'Carrera de Bomberos': 'Firefighters Race',
  '10K de Bomberos': 'Firefighters 10K',
  'Carrera de la Mujer': "Women's Race",
  'Desvíos por el maratón': 'Marathon diversions',
  'Despedida del antiguo Bizi': 'Farewell to the old Bizi',
  'Estreno del nuevo Bizi eléctrico': 'Launch of the new electric Bizi',
  '225 aniversario del Teatro Principal':
    '225th anniversary of the Teatro Principal',
  'Ampliación de Bizi a todos los distritos': 'Bizi expansion to all districts',
  'Padre Guilherme en la plaza del Pilar': 'Padre Guilherme in Plaza del Pilar',
  'Ola de calor peninsular': 'Peninsular heatwave',
  'Ola de calor · provincia afectada: Zaragoza':
    'Heatwave · affected province: Zaragoza',
  'Paros por Palestina': 'Strikes for Palestine',
  'Bunbury en La Romareda': 'Bunbury at La Romareda',
};

function translateArchiveLabel(label: string, locale: Locale): string {
  if (locale === 'es') return label;
  if (label.startsWith('Programa del Pilar · ')) {
    return `Pilar Programme · ${label.slice('Programa del Pilar · '.length)}`;
  }
  if (label.startsWith('Independencia · ')) {
    return `Independencia · ${label.slice('Independencia · '.length)}`;
  }
  return ARCHIVE_LABEL_TRANSLATIONS[label] ?? label;
}

/** Localizes the editorial chrome/metadata of a municipal archive period. */
export function localizeEventArchivePeriod(
  period: Period,
  locale: Locale = DEFAULT_LOCALE,
): Period {
  if (locale === DEFAULT_LOCALE) {
    return period;
  }
  return {
    ...period,
    label: translateArchiveLabel(period.label, locale),
    category: translateArchiveCategory(period.category, locale),
    source: translateArchiveSource(period.source, locale),
  };
}

export function localizeEventArchivePeriods(
  periods: readonly Period[],
  locale: Locale = DEFAULT_LOCALE,
): Period[] {
  return periods.map((period) => localizeEventArchivePeriod(period, locale));
}
