import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import {
  getEventCategoryLabel,
  translateEvent,
  type EventMessageKey,
} from '@/lib/i18n/events';
import type { Period } from './press';
import { zaragozaArchive } from './zaragoza-archive';

export const CITY_EVENT_TIME_ZONE = 'Europe/Madrid';
export const CITY_EVENT_YEARS = [2026, 2027] as const;

export type CityEventCategory =
  | 'festivo'
  | 'festival'
  | 'deporte'
  | 'cultura'
  | 'educacion'
  | 'tradicion'
  | 'servicio';

export type CityEventHolidayScope = 'nacional' | 'autonomico' | 'local';
export type CityEventStatus = 'scheduled' | 'completed' | 'cancelled';
export type CityEventVerification = 'verified' | 'pending';

export type CityEventSource = {
  label: string;
  url: string;
  /** YYYY-MM-DD de la última comprobación; null si la fecha no está confirmada. */
  verifiedAt: string | null;
  verification: CityEventVerification;
  note?: string;
};

export type CityEventLocation = {
  name: string;
  latitude?: number;
  longitude?: number;
  radiusMeters?: number;
};

export type CityEventDefinition = {
  id: string;
  slug: string;
  year: number;
  title: string;
  summary: string;
  description: string;
  category: CityEventCategory;
  /** Fecha local de inicio en Europe/Madrid (YYYY-MM-DD), inclusive. */
  from: string;
  /** Fecha local de fin en Europe/Madrid (YYYY-MM-DD), inclusive. */
  to: string;
  isPublicHoliday: boolean;
  holidayScope?: CityEventHolidayScope;
  location?: CityEventLocation;
  affectedDistricts?: readonly string[];
  source: CityEventSource;
  /** URL de la fuente principal. Se deriva de `source.url` al construir la entrada. */
  sourceUrl: string;
  /** YYYY-MM-DD de la última verificación, o null si está pendiente. */
  sourceVerifiedAt: string | null;
  /** Estado de verificación de la fecha. Se deriva de `source.verification`. */
  verification: CityEventVerification;
  additionalSources?: readonly CityEventSource[];
  /** Clave para enlazar ediciones históricas de `zaragozaArchive` sin duplicarlas. */
  archiveKey?: string;
  cancelled?: boolean;
  cancellationReason?: string;
};

export type CityEvent = CityEventDefinition & {
  status: CityEventStatus;
};

const VERIFIED_AT = '2026-12-30';
const NAGER_2026_URL = 'https://date.nager.at/api/v3/PublicHolidays/2026/ES';
const NAGER_2027_URL = 'https://date.nager.at/api/v3/PublicHolidays/2027/ES';
const ZARAGOZA_NEWS_URL = (id: number) => `https://www.zaragoza.es/sede/servicio/noticia/${id}`;
const PILAR_PROGRAM_URL =
  'https://www.zaragoza.es/sede/servicio/cultura/evento/programa-list.json?q=id==1972&fl=id,title,description,lastUpdated';
const ARAGON_SCHOOL_CALENDAR_URL =
  'https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1392479120808';
const UNIZAR_CALENDAR_2026_2027_URL =
  'https://academico.unizar.es/sites/academico/files/archivos/ficheros/vgacad/acuerdo_calendario_26-27.pdf';
const UNIZAR_CALENDAR_PAGE_URL = 'https://academico.unizar.es/calendario-academico/calendario';
const FIBA_FINAL_SIX_2026_URL =
  'https://www.fiba.basketball/en/events/euroleague-women-25-26/news/everything-you-need-to-know-about-the-euroleague-women-final-six-2026';
const FIBA_FINAL_SIX_2026_TIPOFF_URL =
  'https://www.fiba.basketball/en/events/euroleague-women-25-26/news/euroleague-women-final-six-tip-off-times-finalized-elw-25-26';
const BOA_FIESTAS_2027_URL =
  'https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1466225130707';
const BOA_FIESTAS_LOCALES_2027_URL =
  'https://www.boa.aragon.es/cgi-bin/EBOA/BRSCGI?CMD=VEROBJ&MLKOB=1476882940808';

const nagerSource = (year: 2026 | 2027, note?: string): CityEventSource => ({
  label: `Nager.Date · festivos oficiales de España y Aragón (${year})`,
  url: year === 2026 ? NAGER_2026_URL : NAGER_2027_URL,
  verifiedAt: VERIFIED_AT,
  verification: 'verified',
  ...(note ? { note } : {}),
});

const ayuntamientoSource = (id: number, label = 'Ayuntamiento de Zaragoza'): CityEventSource => ({
  label,
  url: ZARAGOZA_NEWS_URL(id),
  verifiedAt: VERIFIED_AT,
  verification: 'verified',
});

const calendarSource = (note: string, year: 2026 | 2027 = 2026): CityEventSource => ({
  label: 'Calendario civil de referencia (fecha fija)',
  url: year === 2026 ? NAGER_2026_URL : NAGER_2027_URL,
  verifiedAt: VERIFIED_AT,
  verification: 'verified',
  note,
});

type CityEventDefinitionInput = Omit<
  CityEventDefinition,
  'year' | 'sourceUrl' | 'sourceVerifiedAt' | 'verification'
> & { year?: number };

function event(definition: CityEventDefinitionInput): CityEventDefinition {
  const year = definition.year ?? Number(definition.from.slice(0, 4));
  return {
    ...definition,
    year,
    sourceUrl: definition.source.url,
    sourceVerifiedAt: definition.source.verifiedAt,
    verification: definition.source.verification,
  };
}

export const CITY_EVENT_CALENDAR_2026: readonly CityEventDefinition[] = [
  event({
    id: '2026-ano-nuevo',
    slug: 'ano-nuevo',
    title: 'Año Nuevo',
    summary: 'Primer día del año y festivo laboral en toda España.',
    description:
      'Festivo nacional de ámbito estatal. Se incluye en el calendario para separar los días no laborables de los acontecimientos que modifican la actividad urbana.',
    category: 'festivo',
    from: '2026-01-01',
    to: '2026-01-01',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2026),
  }),
  event({
    id: '2026-dia-de-reyes',
    slug: 'dia-de-reyes',
    title: 'Día de Reyes',
    summary: 'Epifanía del Señor, festivo nacional.',
    description:
      'Festivo laboral de ámbito nacional. La Cabalgata de Reyes se celebra en la ciudad en fechas próximas y figura en el archivo municipal de acontecimientos.',
    category: 'festivo',
    from: '2026-01-06',
    to: '2026-01-06',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2026),
  }),
  event({
    id: '2026-san-valero',
    slug: 'san-valero',
    title: 'San Valero',
    summary: 'Festivo local de Zaragoza.',
    description:
      'Festivo laboral de ámbito local en Zaragoza. El Ayuntamiento documenta la jornada en su archivo de noticias.',
    category: 'festivo',
    from: '2026-01-29',
    to: '2026-01-29',
    isPublicHoliday: true,
    holidayScope: 'local',
    archiveKey: 'san-valero',
    source: ayuntamientoSource(347547, 'Ayuntamiento de Zaragoza · San Valero 2026'),
  }),
  event({
    id: '2026-cincomarzada',
    slug: 'cincomarzada',
    title: 'Cincomarzada',
    summary: 'Fiesta popular y festivo local en Zaragoza.',
    description:
      'La Cincomarzada se celebra el 5 de marzo en el Parque del Tío Jorge. Es festivo laboral local y, al mismo tiempo, un acontecimiento festivo de referencia para la ciudad.',
    category: 'festival',
    from: '2026-03-05',
    to: '2026-03-05',
    isPublicHoliday: true,
    holidayScope: 'local',
    location: { name: 'Parque del Tío Jorge' },
    archiveKey: 'cincomarzada',
    source: ayuntamientoSource(349487, 'Ayuntamiento de Zaragoza · Cincomarzada 2026'),
  }),
  event({
    id: '2026-vacaciones-escolares-semana-santa',
    slug: 'vacaciones-escolares-semana-santa',
    title: 'Vacaciones escolares de Semana Santa',
    summary: 'Periodo de vacaciones escolares en Aragón del 30 de marzo al 6 de abril.',
    description:
      'Las vacaciones escolares de Semana Santa modifican la movilidad cotidiana de la ciudad. La Resolución de 29 de abril de 2025 fija el periodo del lunes 30 de marzo al lunes 6 de abril de 2026, ambos incluidos, para las enseñanzas no universitarias de Aragón.',
    category: 'educacion',
    from: '2026-03-30',
    to: '2026-04-06',
    isPublicHoliday: false,
    source: {
      label: 'Gobierno de Aragón · calendario escolar 2025-2026 (BOA)',
      url: ARAGON_SCHOOL_CALENDAR_URL,
      verifiedAt: VERIFIED_AT,
      verification: 'verified',
      note:
        'Vacaciones de Semana Santa del lunes 30 de marzo al lunes 6 de abril de 2026, ambos incluidos.',
    },
  }),
  event({
    id: '2026-jueves-santo',
    slug: 'jueves-santo',
    title: 'Jueves Santo',
    summary: 'Festivo autonómico en Aragón.',
    description:
      'Jueves Santo, calculado a partir del Domingo de Pascua (5 de abril de 2026). Es festivo laboral en Aragón.',
    category: 'festivo',
    from: '2026-04-02',
    to: '2026-04-02',
    isPublicHoliday: true,
    holidayScope: 'autonomico',
    source: nagerSource(2026, 'Festivo autonómico de Aragón (ES-AR).'),
  }),
  event({
    id: '2026-viernes-santo',
    slug: 'viernes-santo',
    title: 'Viernes Santo',
    summary: 'Festivo nacional.',
    description:
      'Viernes Santo, calculado a partir del Domingo de Pascua (5 de abril de 2026). Es festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2026-04-03',
    to: '2026-04-03',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2026),
  }),
  event({
    id: '2026-maraton-de-zaragoza',
    slug: 'maraton-de-zaragoza',
    title: 'Maratón de Zaragoza',
    summary: 'Carrera popular por las calles de Zaragoza.',
    description:
      'El Maratón de Zaragoza se celebra el domingo 12 de abril de 2026. El recorrido y los desvíos de tráfico pueden afectar a la bicicleta pública; se enlaza con el archivo municipal sin duplicar sus entradas.',
    category: 'deporte',
    from: '2026-04-12',
    to: '2026-04-12',
    isPublicHoliday: false,
    location: { name: 'Recorrido urbano de Zaragoza' },
    archiveKey: 'maraton',
    source: ayuntamientoSource(351807, 'Ayuntamiento de Zaragoza · Maratón 2026'),
  }),
  event({
    id: '2026-final-six-euroliga-femenina',
    slug: 'final-four-baloncesto',
    title: 'Final Six de la Euroliga Femenina',
    summary: 'Fase final de la Euroliga Femenina de baloncesto del 15 al 19 de abril en Zaragoza.',
    description:
      'La Final Six de la Euroliga Femenina 2025-2026 se disputa del 15 al 19 de abril de 2026 en el Pabellón Príncipe Felipe de Zaragoza. Los cuartos de final son el miércoles 15, las semifinales el viernes 17 y la final el domingo 19 de abril.',
    category: 'deporte',
    from: '2026-04-15',
    to: '2026-04-19',
    isPublicHoliday: false,
    location: { name: 'Pabellón Príncipe Felipe, Zaragoza' },
    source: {
      label: 'FIBA · EuroLeague Women Final Six 2026',
      url: FIBA_FINAL_SIX_2026_URL,
      verifiedAt: VERIFIED_AT,
      verification: 'verified',
      note:
        'La Final Six se celebra del 15 al 19 de abril de 2026 en el Pabellón Príncipe Felipe de Zaragoza.',
    },
    additionalSources: [
      {
        label: 'FIBA · horarios de la Final Six 2026',
        url: FIBA_FINAL_SIX_2026_TIPOFF_URL,
        verifiedAt: VERIFIED_AT,
        verification: 'verified',
      },
      ayuntamientoSource(336789, 'Ayuntamiento de Zaragoza · sede de la Final Six 2025-2027'),
    ],
  }),
  event({
    id: '2026-san-jorge',
    slug: 'san-jorge',
    title: 'San Jorge (Día de Aragón)',
    summary: 'Festivo autonómico en Aragón.',
    description:
      'San Jorge, Día de Aragón, es festivo laboral de ámbito autonómico. En Zaragoza coincide con la celebración cultural de San Jorge.',
    category: 'festivo',
    from: '2026-04-23',
    to: '2026-04-23',
    isPublicHoliday: true,
    holidayScope: 'autonomico',
    source: nagerSource(2026, 'Festivo autonómico de Aragón (ES-AR).'),
  }),
  event({
    id: '2026-dia-del-trabajo',
    slug: 'dia-del-trabajo',
    title: 'Día del Trabajo',
    summary: 'Festivo nacional.',
    description: 'Fiesta del Trabajo, festivo laboral en toda España.',
    category: 'festivo',
    from: '2026-05-01',
    to: '2026-05-01',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2026),
  }),
  event({
    id: '2026-asuncion-de-la-virgen',
    slug: 'asuncion-de-la-virgen',
    title: 'Asunción de la Virgen',
    summary: 'Festivo nacional.',
    description: 'Asunción de la Virgen, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2026-08-15',
    to: '2026-08-15',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2026),
  }),
  event({
    id: '2026-inicio-clases-universitarias',
    slug: 'inicio-clases-universitarias',
    title: 'Inicio de clases universitarias',
    summary: 'Comienzo de las clases del curso 2026-2027 en la Universidad de Zaragoza.',
    description:
      'El Acuerdo de Consejo de Gobierno de 4 de marzo de 2026 fija el inicio de las clases del curso 2026-2027 el lunes 7 de septiembre de 2026, tanto en el modelo general como en el sucesivo.',
    category: 'educacion',
    from: '2026-09-07',
    to: '2026-09-07',
    isPublicHoliday: false,
    source: {
      label: 'Universidad de Zaragoza · calendario académico 2026-2027',
      url: UNIZAR_CALENDAR_2026_2027_URL,
      verifiedAt: VERIFIED_AT,
      verification: 'verified',
      note: 'Acuerdo de Consejo de Gobierno de 4 de marzo de 2026: las clases comienzan el 7 de septiembre de 2026.',
    },
    additionalSources: [
      {
        label: 'Universidad de Zaragoza · página de calendario académico',
        url: UNIZAR_CALENDAR_PAGE_URL,
        verifiedAt: VERIFIED_AT,
        verification: 'verified',
      },
    ],
  }),
  event({
    id: '2026-inicio-curso-escolar',
    slug: 'inicio-curso-escolar',
    title: 'Inicio del curso escolar',
    summary: 'Comienzo de las clases del curso 2026-2027 en Aragón.',
    description:
      'Las clases del curso 2026-2027 en Aragón comienzan el martes 8 de septiembre de 2026 para Infantil, Primaria, Educación Especial y ESO; Bachillerato empieza el 9 de septiembre y la FP presencial el 10 de septiembre.',
    category: 'educacion',
    from: '2026-09-08',
    to: '2026-09-08',
    isPublicHoliday: false,
    source: {
      label: 'Gobierno de Aragón · calendario escolar 2026-2027 (BOA)',
      url: ARAGON_SCHOOL_CALENDAR_URL,
      verifiedAt: VERIFIED_AT,
      verification: 'verified',
      note:
        'Las actividades lectivas de Infantil, Primaria, Educación Especial y ESO comienzan el martes 8 de septiembre de 2026.',
    },
  }),
  event({
    id: '2026-fiestas-del-pilar',
    slug: 'fiestas-del-pilar',
    title: 'Fiestas del Pilar',
    summary: 'Fiestas patronales de Zaragoza del 10 al 18 de octubre.',
    description:
      'Del 10 al 18 de octubre de 2026 se celebran las Fiestas del Pilar. El programa municipal incluye actos en el centro histórico y espacios de la ciudad; la afluencia y los cortes de tráfico pueden afectar a la red de bicicleta pública.',
    category: 'festival',
    from: '2026-10-10',
    to: '2026-10-18',
    isPublicHoliday: false,
    location: { name: 'Zaragoza, centro histórico' },
    archiveKey: 'pilar',
    source: {
      label: 'Ayuntamiento de Zaragoza · programa del Pilar',
      url: PILAR_PROGRAM_URL,
      verifiedAt: VERIFIED_AT,
      verification: 'verified',
    },
    additionalSources: [
      ayuntamientoSource(363769, 'Ayuntamiento de Zaragoza · Pilar 2026'),
      ayuntamientoSource(364292, 'Ayuntamiento de Zaragoza · balance del Pilar 2026'),
    ],
  }),
  event({
    id: '2026-fiesta-nacional-y-ofrenda-de-flores',
    slug: 'fiesta-nacional-y-ofrenda-de-flores',
    title: 'Fiesta Nacional y Ofrenda de Flores',
    summary: 'Festivo nacional y Ofrenda de Flores a la Virgen del Pilar.',
    description:
      'El 12 de octubre se celebra la Fiesta Nacional de España y, en Zaragoza, la Ofrenda de Flores a la Virgen del Pilar, uno de los actos centrales de las Fiestas del Pilar.',
    category: 'festivo',
    from: '2026-10-12',
    to: '2026-10-12',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2026),
    additionalSources: [
      {
        label: 'Ayuntamiento de Zaragoza · programa del Pilar',
        url: PILAR_PROGRAM_URL,
        verifiedAt: VERIFIED_AT,
        verification: 'verified',
      },
    ],
  }),
  event({
    id: '2026-todos-los-santos-trasladado',
    slug: 'todos-los-santos-trasladado',
    title: 'Día siguiente a Todos los Santos (trasladado)',
    summary: 'Festivo autonómico trasladado al lunes 2 de noviembre.',
    description:
      'Traslado del festivo de Todos los Santos (1 de noviembre, domingo) al lunes 2 de noviembre de 2026 en Aragón.',
    category: 'festivo',
    from: '2026-11-02',
    to: '2026-11-02',
    isPublicHoliday: true,
    holidayScope: 'autonomico',
    source: nagerSource(2026, 'Festivo trasladado de Todos los Santos en Aragón (ES-AR).'),
  }),
  event({
    id: '2026-constitucion-trasladada',
    slug: 'constitucion-trasladada',
    title: 'Lunes siguiente al Día de la Constitución (trasladado)',
    summary: 'Festivo autonómico trasladado al lunes 7 de diciembre.',
    description:
      'Traslado del festivo del Día de la Constitución (6 de diciembre, domingo) al lunes 7 de diciembre de 2026 en Aragón.',
    category: 'festivo',
    from: '2026-12-07',
    to: '2026-12-07',
    isPublicHoliday: true,
    holidayScope: 'autonomico',
    source: nagerSource(2026, 'Festivo trasladado del Día de la Constitución en Aragón (ES-AR).'),
  }),
  event({
    id: '2026-inmaculada-concepcion',
    slug: 'inmaculada-concepcion',
    title: 'Inmaculada Concepción',
    summary: 'Festivo nacional.',
    description: 'Inmaculada Concepción, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2026-12-08',
    to: '2026-12-08',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2026),
  }),
  event({
    id: '2026-nochebuena',
    slug: 'nochebuena',
    title: 'Nochebuena',
    summary: 'Acontecimiento de referencia del calendario civil; no es festivo laboral.',
    description:
      'El 24 de diciembre es una fecha de referencia en el calendario civil, pero no figura como festivo laboral oficial. Se distingue expresamente de los festivos retribuidos.',
    category: 'tradicion',
    from: '2026-12-24',
    to: '2026-12-24',
    isPublicHoliday: false,
    source: calendarSource('No figura como festivo laboral en el calendario oficial.'),
  }),
  event({
    id: '2026-navidad',
    slug: 'navidad',
    title: 'Navidad',
    summary: 'Festivo nacional.',
    description: 'Natividad del Señor, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2026-12-25',
    to: '2026-12-25',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2026),
  }),
  event({
    id: '2026-nochevieja',
    slug: 'nochevieja',
    title: 'Nochevieja',
    summary: 'Acontecimiento de referencia del calendario civil; no es festivo laboral.',
    description:
      'El 31 de diciembre es una fecha de referencia en el calendario civil, pero no figura como festivo laboral oficial. Se distingue expresamente de los festivos retribuidos.',
    category: 'tradicion',
    from: '2026-12-31',
    to: '2026-12-31',
    isPublicHoliday: false,
    source: calendarSource('No figura como festivo laboral en el calendario oficial.'),
  }),
];

export const CITY_EVENT_CALENDAR_2027: readonly CityEventDefinition[] = [
  event({
    id: '2027-ano-nuevo',
    slug: 'ano-nuevo',
    title: 'Año Nuevo',
    summary: 'Festivo nacional.',
    description: 'Primer día del año, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-01-01',
    to: '2027-01-01',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-dia-de-reyes',
    slug: 'dia-de-reyes',
    title: 'Día de Reyes',
    summary: 'Epifanía del Señor, festivo nacional.',
    description: 'Festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-01-06',
    to: '2027-01-06',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-san-valero',
    slug: 'san-valero',
    title: 'San Valero',
    summary: 'Festivo local de Zaragoza.',
    description:
      'Festivo laboral de ámbito local en Zaragoza el viernes 29 de enero de 2027, San Valero.',
    category: 'festivo',
    from: '2027-01-29',
    to: '2027-01-29',
    isPublicHoliday: true,
    holidayScope: 'local',
    archiveKey: 'san-valero',
    source: {
      label: 'Gobierno de Aragón · fiestas locales 2027 (BOA)',
      url: BOA_FIESTAS_LOCALES_2027_URL,
      verifiedAt: VERIFIED_AT,
      verification: 'verified',
      note: 'La Resolución de 13 de noviembre de 2026 fija para Zaragoza el 29 de enero (San Valero).',
    },
  }),
  event({
    id: '2027-cincomarzada',
    slug: 'cincomarzada',
    title: 'Cincomarzada',
    summary: 'Fiesta popular y festivo local en Zaragoza.',
    description:
      'La Cincomarzada se celebra el viernes 5 de marzo de 2027 en el Parque del Tío Jorge. Es festivo laboral local y un acontecimiento festivo de referencia para la ciudad.',
    category: 'festival',
    from: '2027-03-05',
    to: '2027-03-05',
    isPublicHoliday: true,
    holidayScope: 'local',
    location: { name: 'Parque del Tío Jorge' },
    archiveKey: 'cincomarzada',
    source: {
      label: 'Gobierno de Aragón · fiestas locales 2027 (BOA)',
      url: BOA_FIESTAS_LOCALES_2027_URL,
      verifiedAt: VERIFIED_AT,
      verification: 'verified',
      note: 'La Resolución de 13 de noviembre de 2026 fija para Zaragoza el 5 de marzo (Cincomarzada).',
    },
  }),
  event({
    id: '2027-jueves-santo',
    slug: 'jueves-santo',
    title: 'Jueves Santo',
    summary: 'Festivo autonómico en Aragón.',
    description:
      'Jueves Santo, calculado a partir del Domingo de Pascua de 2027 (28 de marzo). Festivo laboral en Aragón.',
    category: 'festivo',
    from: '2027-03-25',
    to: '2027-03-25',
    isPublicHoliday: true,
    holidayScope: 'autonomico',
    source: nagerSource(2027, 'Festivo autonómico de Aragón (ES-AR).'),
  }),
  event({
    id: '2027-viernes-santo',
    slug: 'viernes-santo',
    title: 'Viernes Santo',
    summary: 'Festivo nacional.',
    description:
      'Viernes Santo, calculado a partir del Domingo de Pascua de 2027 (28 de marzo). Festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-03-26',
    to: '2027-03-26',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-san-jorge',
    slug: 'san-jorge',
    title: 'San Jorge (Día de Aragón)',
    summary: 'Festivo autonómico en Aragón.',
    description: 'San Jorge, Día de Aragón, festivo laboral de ámbito autonómico.',
    category: 'festivo',
    from: '2027-04-23',
    to: '2027-04-23',
    isPublicHoliday: true,
    holidayScope: 'autonomico',
    source: nagerSource(2027, 'Festivo autonómico de Aragón (ES-AR).'),
  }),
  event({
    id: '2027-dia-del-trabajo',
    slug: 'dia-del-trabajo',
    title: 'Día del Trabajo',
    summary: 'Festivo nacional.',
    description: 'Fiesta del Trabajo, festivo laboral en toda España.',
    category: 'festivo',
    from: '2027-05-01',
    to: '2027-05-01',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-asuncion-de-la-virgen',
    slug: 'asuncion-de-la-virgen',
    title: 'Asunción de la Virgen',
    summary: 'Festivo nacional.',
    description: 'Asunción de la Virgen, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-08-15',
    to: '2027-08-15',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-asuncion-trasladada',
    slug: 'asuncion-de-la-virgen-trasladada',
    title: 'Lunes siguiente a la Asunción de la Virgen (trasladado)',
    summary: 'Festivo autonómico trasladado al lunes 16 de agosto.',
    description:
      'Traslado del festivo de la Asunción de la Virgen (15 de agosto, domingo) al lunes 16 de agosto de 2027 en Aragón.',
    category: 'festivo',
    from: '2027-08-16',
    to: '2027-08-16',
    isPublicHoliday: true,
    holidayScope: 'autonomico',
    source: {
      label: 'Gobierno de Aragón · Decreto 163/2026 (BOA)',
      url: BOA_FIESTAS_2027_URL,
      verifiedAt: VERIFIED_AT,
      verification: 'verified',
      note:
        'El Decreto 163/2026 fija el lunes 16 de agosto de 2027 en sustitución del 15 de agosto, domingo.',
    },
  }),
  event({
    id: '2027-fiesta-nacional',
    slug: 'fiesta-nacional',
    title: 'Fiesta Nacional de España',
    summary: 'Festivo nacional.',
    description: 'Fiesta Nacional de España, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-10-12',
    to: '2027-10-12',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-todos-los-santos',
    slug: 'todos-los-santos',
    title: 'Todos los Santos',
    summary: 'Festivo nacional.',
    description: 'Día de Todos los Santos, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-11-01',
    to: '2027-11-01',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-dia-de-la-constitucion',
    slug: 'dia-de-la-constitucion',
    title: 'Día de la Constitución',
    summary: 'Festivo nacional.',
    description: 'Día de la Constitución Española, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-12-06',
    to: '2027-12-06',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-inmaculada-concepcion',
    slug: 'inmaculada-concepcion',
    title: 'Inmaculada Concepción',
    summary: 'Festivo nacional.',
    description: 'Inmaculada Concepción, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-12-08',
    to: '2027-12-08',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
  event({
    id: '2027-navidad',
    slug: 'navidad',
    title: 'Navidad',
    summary: 'Festivo nacional.',
    description: 'Natividad del Señor, festivo laboral de ámbito nacional.',
    category: 'festivo',
    from: '2027-12-25',
    to: '2027-12-25',
    isPublicHoliday: true,
    holidayScope: 'nacional',
    source: nagerSource(2027),
  }),
];

export const CITY_EVENT_CALENDAR: readonly CityEventDefinition[] = [
  ...CITY_EVENT_CALENDAR_2026,
  ...CITY_EVENT_CALENDAR_2027,
];

export const CITY_EVENT_CALENDAR_NOTES: Record<number, string> = {
  2026:
    'Calendario 2026 con festivos nacionales y de Aragón contrastados con Nager.Date. Las fechas escolares se verifican con el BOA, el inicio universitario con la Universidad de Zaragoza y la Final Six con FIBA; los festivos locales se apoyan en fuentes municipales.',
  2027:
    'Calendario oficial 2027 con festivos nacionales y de Aragón contrastados con Nager.Date y el BOE, incluido el traslado de la Asunción al 16 de agosto. Los festivos locales de Zaragoza (San Valero y Cincomarzada) se verifican con la resolución de fiestas locales del BOA; los acontecimientos aún no publicados se omiten hasta disponer de fuente oficial.',
};

export const CITY_EVENT_CATEGORY_LABELS: Record<CityEventCategory, string> = {
  festivo: 'Festivo',
  festival: 'Fiesta y festival',
  deporte: 'Deporte',
  cultura: 'Cultura',
  educacion: 'Educación',
  tradicion: 'Tradición',
  servicio: 'Servicio',
};

export const CITY_EVENT_STATUS_LABELS: Record<CityEventStatus, string> = {
  scheduled: 'Programado',
  completed: 'Finalizado',
  cancelled: 'Cancelado',
};

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const CITY_EVENT_YEAR_PATTERN = /^\d{4}$/;
const CITY_EVENT_SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Convierte un año sólo si es un entero de cuatro cifras (sin `parseInt` permisivo). */
export function parseCityEventYear(value: unknown): number | null {
  if (typeof value === 'number') {
    return Number.isInteger(value) && value >= 1000 && value <= 9999 ? value : null;
  }
  if (typeof value !== 'string' || !CITY_EVENT_YEAR_PATTERN.test(value)) {
    return null;
  }
  const year = Number(value);
  return Number.isInteger(year) && year >= 1000 && year <= 9999 ? year : null;
}

export function isValidCityEventSlug(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    value.length > 0 &&
    value.length <= 160 &&
    CITY_EVENT_SLUG_PATTERN.test(value)
  );
}

export function isCityEventDateKey(value: string): boolean {
  const match = DATE_KEY_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return (
    parsed.getUTCFullYear() === year &&
    parsed.getUTCMonth() === month - 1 &&
    parsed.getUTCDate() === day
  );
}

export function addDaysToCityEventDate(dateKey: string, days: number): string {
  if (!isCityEventDateKey(dateKey) || !Number.isFinite(days)) {
    return dateKey;
  }
  const [year, month, day] = dateKey.split('-').map(Number);
  const date = new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, (day ?? 1) + Math.trunc(days)));
  return date.toISOString().slice(0, 10);
}

export function enumerateCityEventDateKeys(from: string, to: string): string[] {
  if (!isCityEventDateKey(from) || !isCityEventDateKey(to) || from > to) {
    return [];
  }
  const keys: string[] = [];
  let cursor = from;
  for (let guard = 0; guard < 1300 && cursor <= to; guard += 1) {
    keys.push(cursor);
    cursor = addDaysToCityEventDate(cursor, 1);
  }
  return keys;
}

export function getDateKeyInTimeZone(
  value: Date | string,
  timeZone: string = CITY_EVENT_TIME_ZONE,
): string | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(date);
    const get = (type: string) => parts.find((part) => part.type === type)?.value ?? '';
    const year = get('year');
    const month = get('month');
    const day = get('day');
    return year && month && day ? `${year}-${month}-${day}` : null;
  } catch {
    return null;
  }
}

export function getHourInTimeZone(
  value: Date | string,
  timeZone: string = CITY_EVENT_TIME_ZONE,
): number | null {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  try {
    const parts = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      hour: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date);
    const hour = Number(parts.find((part) => part.type === 'hour')?.value);
    return Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : null;
  } catch {
    return null;
  }
}

/** Convierte un instante (o una fecha YYYY-MM-DD) a la fecha local de Madrid. */
export function toCityEventDateKey(
  value: Date | string = new Date(),
  timeZone: string = CITY_EVENT_TIME_ZONE,
): string {
  if (typeof value === 'string' && isCityEventDateKey(value)) {
    return value;
  }
  return getDateKeyInTimeZone(value, timeZone) ?? '1970-01-01';
}

export function getCityEventStatus(
  definition: Pick<CityEventDefinition, 'from' | 'to'> & {
    cancelled?: boolean;
  },
  now: Date | string = new Date(),
  timeZone: string = CITY_EVENT_TIME_ZONE,
): CityEventStatus {
  if (definition.cancelled) return 'cancelled';
  const today = toCityEventDateKey(now, timeZone);
  if (today > definition.to) return 'completed';
  return 'scheduled';
}

export function resolveCityEvent(
  definition: CityEventDefinition,
  now: Date | string = new Date(),
  timeZone: string = CITY_EVENT_TIME_ZONE,
): CityEvent {
  return {
    ...definition,
    status: getCityEventStatus(definition, now, timeZone),
  };
}

export function getCityEvents(options: {
  year?: number | string | null;
  category?: CityEventCategory | null;
  now?: Date | string;
  timeZone?: string;
} = {}): CityEvent[] {
  const year =
    options.year === null || options.year === undefined
      ? null
      : parseCityEventYear(options.year);
  if (year === null && options.year !== null && options.year !== undefined) {
    return [];
  }
  const timeZone = options.timeZone ?? CITY_EVENT_TIME_ZONE;
  const now = options.now ?? new Date();
  return CITY_EVENT_CALENDAR.filter(
    (definition) =>
      (year === null || definition.year === year) &&
      (!options.category || definition.category === options.category),
  )
    .map((definition) => resolveCityEvent(definition, now, timeZone))
    .sort((left, right) => {
      const byDate = left.from.localeCompare(right.from);
      if (byDate !== 0) return byDate;
      if (left.isPublicHoliday !== right.isPublicHoliday) {
        return left.isPublicHoliday ? -1 : 1;
      }
      return left.title.localeCompare(right.title);
    });
}

export function getCityEventBySlug(
  year: number | string,
  slug: string,
  now: Date | string = new Date(),
  timeZone: string = CITY_EVENT_TIME_ZONE,
): CityEvent | null {
  const yearNumber = parseCityEventYear(year);
  if (yearNumber === null || !isValidCityEventSlug(slug)) return null;
  const definition = CITY_EVENT_CALENDAR.find(
    (candidate) => candidate.year === yearNumber && candidate.slug === slug,
  );
  return definition ? resolveCityEvent(definition, now, timeZone) : null;
}

export function getCityEventById(
  id: string,
  now: Date | string = new Date(),
  timeZone: string = CITY_EVENT_TIME_ZONE,
): CityEvent | null {
  const definition = CITY_EVENT_CALENDAR.find((candidate) => candidate.id === id);
  return definition ? resolveCityEvent(definition, now, timeZone) : null;
}

export function getCityEventYears(): number[] {
  return Array.from(new Set(CITY_EVENT_CALENDAR.map((event) => event.year))).sort((a, b) => a - b);
}

export function getCityEventYearNotes(
  year: number,
  locale: Locale = DEFAULT_LOCALE,
): string | null {
  const note = CITY_EVENT_CALENDAR_NOTES[year];
  if (!note) return null;
  if (locale === DEFAULT_LOCALE) return note;
  return translateEvent(locale, `event.yearNote.${year}` as EventMessageKey);
}

export function groupCityEventsByCategory(
  events: readonly CityEvent[],
  locale: Locale = DEFAULT_LOCALE,
): Array<{ category: CityEventCategory; label: string; events: CityEvent[] }> {
  const order = Object.keys(CITY_EVENT_CATEGORY_LABELS) as CityEventCategory[];
  return order
    .map((category) => ({
      category,
      label: getEventCategoryLabel(category, locale),
      events: events.filter((event) => event.category === category),
    }))
    .filter((group) => group.events.length > 0);
}

export function getRelatedCityEvents(
  current: CityEvent,
  calendar: readonly CityEvent[] = getCityEvents(),
  limit = 6,
): CityEvent[] {
  return calendar
    .filter((candidate) => candidate.id !== current.id)
    .map((candidate) => {
      const sameCategory = candidate.category === current.category ? 2 : 0;
      const sameYear = candidate.year === current.year ? 1 : 0;
      const sameMonth =
        candidate.from.slice(0, 7) === current.from.slice(0, 7) ? 2 : 0;
      const yearDistance = Math.abs(candidate.year - current.year);
      return { candidate, score: sameCategory + sameYear + sameMonth - yearDistance };
    })
    .sort(
      (left, right) =>
        right.score - left.score ||
        left.candidate.from.localeCompare(right.candidate.from) ||
        left.candidate.title.localeCompare(right.candidate.title),
    )
    .slice(0, limit)
    .map(({ candidate }) => candidate);
}

const archiveMatchers: Record<string, (period: Period) => boolean> = {
  pilar: (period) => period.category === 'Especial' && /pilar/i.test(period.label),
  cincomarzada: (period) => /cincomarzada/i.test(period.label),
  maraton: (period) => /^marat[oó]n de zaragoza$/i.test(period.label),
  'san-valero': (period) => /san valero/i.test(period.label),
};

/**
 * Recupera ediciones históricas ya documentadas en `zaragozaArchive`.
 * Por defecto solo devuelve años anteriores para no duplicar la edición actual.
 */
export function getArchiveEditionsForEvent(
  event: Pick<CityEventDefinition, 'year' | 'archiveKey' | 'from' | 'to'>,
  options: {
    archive?: readonly Period[];
    includeCurrentYear?: boolean;
  } = {},
): Period[] {
  if (!event.archiveKey) return [];
  const matcher = archiveMatchers[event.archiveKey];
  if (!matcher) return [];
  const archive = options.archive ?? zaragozaArchive;
  const seen = new Set<string>();
  return archive
    .filter((period) => matcher(period))
    .filter((period) => {
      const periodYear = Number.parseInt(period.from.slice(0, 4), 10);
      return options.includeCurrentYear || periodYear < event.year;
    })
    .filter((period) => {
      const key = `${period.from}|${period.to}|${period.label}|${period.url ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((left, right) => left.from.localeCompare(right.from));
}

/**
 * Periodos del archivo municipal que aportan contexto adicional a un año y no
 * están ya representados por una entrada del calendario (misma URL de fuente o
 * misma edición enlazada por `archiveKey`). Así se reutilizan partidos,
 * conciertos, cortes o alertas sin duplicar el acontecimiento principal.
 */
export function getArchivePeriodsForYear(
  year: number,
  events: readonly CityEventDefinition[] = CITY_EVENT_CALENDAR.filter((event) => event.year === year),
  archive: readonly Period[] = zaragozaArchive,
): Period[] {
  const yearEvents = events.filter((event) => event.year === year);
  const eventUrls = new Set<string>();
  for (const event of yearEvents) {
    eventUrls.add(event.source.url);
    for (const source of event.additionalSources ?? []) {
      eventUrls.add(source.url);
    }
  }

  const seen = new Set<string>();
  return archive
    .filter((period) => period.from.startsWith(`${year}-`))
    .filter((period) => {
      if (period.url && eventUrls.has(period.url)) return false;
      const represented = yearEvents.some((event) => {
        if (!event.archiveKey) return false;
        const matcher = archiveMatchers[event.archiveKey];
        return Boolean(matcher?.(period));
      });
      if (represented) return false;
      const key = `${period.from}|${period.to}|${period.category}|${period.label}|${period.url ?? ''}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((left, right) => left.from.localeCompare(right.from) || left.label.localeCompare(right.label));
}

/** Año (YYYY-MM) de un evento para enlazar con el informe mensual correspondiente. */
export function getCityEventMonthKey(event: Pick<CityEventDefinition, 'from'>): string {
  return isCityEventDateKey(event.from) ? event.from.slice(0, 7) : '';
}

function formatDateKeyUtc(
  dateKey: string,
  options: Intl.DateTimeFormatOptions,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (!isCityEventDateKey(dateKey)) return dateKey;
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Intl.DateTimeFormat(locale === 'en' ? 'en-GB' : 'es-ES', {
    ...options,
    timeZone: 'UTC',
  }).format(new Date(Date.UTC(year ?? 1970, (month ?? 1) - 1, day ?? 1)));
}

export function formatCityEventDate(
  dateKey: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return formatDateKeyUtc(
    dateKey,
    { day: 'numeric', month: 'long', year: 'numeric' },
    locale,
  );
}

export function formatCityEventShortDate(
  dateKey: string,
  locale: Locale = DEFAULT_LOCALE,
): string {
  return formatDateKeyUtc(dateKey, { day: 'numeric', month: 'short' }, locale);
}

export function formatCityEventDateRange(
  event: Pick<CityEventDefinition, 'from' | 'to'>,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (!isCityEventDateKey(event.from)) return event.from;
  if (!isCityEventDateKey(event.to) || event.from === event.to) {
    return formatCityEventDate(event.from, locale);
  }
  const sameYear = event.from.slice(0, 4) === event.to.slice(0, 4);
  const sameMonth = sameYear && event.from.slice(0, 7) === event.to.slice(0, 7);
  if (sameMonth) {
    const fromDay = Number(event.from.slice(8, 10));
    const toDay = Number(event.to.slice(8, 10));
    const monthYear = formatDateKeyUtc(
      event.from,
      { month: 'long', year: 'numeric' },
      locale,
    );
    return locale === 'en'
      ? `${fromDay}–${toDay} ${monthYear}`
      : `${fromDay}–${toDay} de ${monthYear}`;
  }
  if (sameYear) {
    return `${formatDateKeyUtc(
      event.from,
      { day: 'numeric', month: 'long' },
      locale,
    )} – ${formatCityEventDate(event.to, locale)}`;
  }
  return `${formatCityEventDate(event.from, locale)} – ${formatCityEventDate(event.to, locale)}`;
}

export function getCityEventsIndexPath(): string {
  return '/eventos';
}

export function getCityEventYearPath(year: number | string): string {
  return `/eventos/${encodeURIComponent(String(year))}`;
}

export function getCityEventPath(year: number | string, slug: string): string {
  return `/eventos/${encodeURIComponent(String(year))}/${encodeURIComponent(slug)}`;
}

export function isCityEventIndexable(
  event: Pick<CityEvent, 'status' | 'verification'> | null | undefined,
): boolean {
  return Boolean(
    event &&
      event.status === 'completed' &&
      event.verification === 'verified',
  );
}

function normalizeMatchText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function getEventMatchAliases(
  event: Pick<CityEventDefinition, 'title' | 'slug' | 'archiveKey'>,
): Set<string> {
  const aliases = new Set<string>();
  const add = (value: string | undefined) => {
    if (!value) return;
    const normalized = normalizeMatchText(value);
    if (normalized) aliases.add(normalized);
  };
  add(event.title);
  add(event.title.replace(/\([^)]*\)/g, ' '));
  add(event.title.replace(/\s+y\s+.*$/i, ' '));
  add(event.slug.replace(/-/g, ' '));
  add(event.archiveKey);
  return aliases;
}

/**
 * Encuentra la ficha de calendario correspondiente a un periodo del archivo de
 * prensa o del calendario de servicio. Exige coincidencia de identidad (título,
 * slug, clave de archivo o URL de fuente) y de fechas exactas; si hay varias
 * fichas compatibles devuelve null para no crear enlaces falsos o ambiguos.
 */
export function matchCityEventForPeriod(
  period: { from: string; to?: string; label: string; url?: string },
  events: readonly CityEventDefinition[] = CITY_EVENT_CALENDAR,
): CityEventDefinition | null {
  const from = period.from;
  const to = period.to || period.from;
  if (!isCityEventDateKey(from) || !isCityEventDateKey(to) || from > to) return null;

  const periodLabel = normalizeMatchText(period.label);
  const periodUrl = period.url?.trim() ?? '';
  if (!periodLabel && !periodUrl) return null;

  const matches = events.filter((event) => {
    if (event.from !== from || event.to !== to) return false;
    if (periodUrl) {
      const urls = [event.source.url, ...(event.additionalSources ?? []).map((source) => source.url)];
      if (urls.some((url) => url.trim() === periodUrl)) return true;
    }
    if (!periodLabel) return false;
    return getEventMatchAliases(event).has(periodLabel);
  });

  return matches.length === 1 ? matches[0]! : null;
}
