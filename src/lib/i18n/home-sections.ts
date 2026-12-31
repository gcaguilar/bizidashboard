import type { Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';

/**
 * Copy for the home discovery sections owned by `HomeExploreSection`,
 * `OpenDataSection` and `HomeFAQ`. Kept in its own module so these blocks can
 * ship without editing the shared message registry.
 */
export const homeSectionsMessages = defineArea({
  es: {
    'home.explore.primary.barrios.title': 'Barrios',
    'home.explore.primary.barrios.description':
      'Por barrios: disponibilidad, evolución y comparativas territoriales.',
    'home.explore.primary.estaciones.title': 'Estaciones',
    'home.explore.primary.estaciones.description':
      'Consulta el estado y la actividad de cada estación de la red.',
    'home.explore.primary.horarios.title': 'Horarios',
    'home.explore.primary.horarios.description':
      'Descubre las horas punta y los patrones por franja horaria.',
    'home.explore.primary.evolucion.title': 'Evolución',
    'home.explore.primary.evolucion.description':
      'Sigue cómo cambia la red y cada estación a lo largo del tiempo.',
    'home.explore.primary.comparar.title': 'Comparar',
    'home.explore.primary.comparar.description':
      'Compara estaciones, barrios, meses y horarios en una sola vista.',
    'home.explore.primary.informes.title': 'Informes',
    'home.explore.primary.informes.description':
      'Informes mensuales con contexto, evolución y exportaciones.',
    'home.explore.secondary.kicker': 'Más accesos',
    'home.openData.title': 'Datos abiertos',
    'home.openData.description':
      'Descarga los datos en CSV, usa la API pública y consulta la metodología y la sala de prensa.',
    'home.openData.link.api': 'API y datos abiertos',
    'home.openData.link.methodology': 'Metodología',
    'home.openData.link.press': 'Prensa',
    'home.faq.link.nearest': 'Ver estaciones',
    'home.faq.link.return': 'Buscar huecos libres',
    'home.faq.link.count': 'Ver el dato actualizado',
    'home.faq.link.empty': 'Ver estaciones con fricción',
    'home.faq.link.bestTime': 'Ver estadísticas por horas',
    'home.faq.link.districts': 'Ver barrios',
    'home.faq.link.activity': 'Cómo se calcula',
    'home.faq.link.official': 'Aviso legal',
    'home.faq.link.studies': 'Cómo citar y reutilizar',
    'home.faq.return.answer':
      'Para devolver la bici, busca estaciones con huecos libres en el directorio o el mapa y filtra por «con huecos» antes de salir. Si tu destino está lleno, revisa estaciones cercanas con anclajes disponibles.',
    'home.faq.count.question': '¿Cuántas estaciones tiene {system} {city}?',
    'home.faq.count.answer':
      'El número de estaciones operativas puede variar con el mantenimiento o las ampliaciones. Consulta el dato actualizado y el directorio en vivo para ver cuántas hay hoy.',
    'home.faq.empty.question': '¿Qué hago si la estación está llena o vacía?',
    'home.faq.empty.answer':
      'Las estaciones vacías no tienen bicis y las llenas no tienen huecos. Consulta las estaciones cercanas con huecos o bicis y revisa la fricción histórica de cada estación en {brand} para saber qué alternativa suele funcionar mejor.',
    'home.faq.bestTime.answer':
      'No hay una única mejor hora: consulta las estadísticas por horas para ver las franjas con más bicis y huecos. Los patrones se basan en medias históricas, así que el día concreto puede cambiar; comprueba la disponibilidad actual antes de salir.',
    'home.faq.districts.question': '¿Qué puedo consultar por barrios?',
    'home.faq.districts.answer':
      'Cada barrio tiene su ficha con estaciones, disponibilidad, actividad estimada, evolución mensual y problemas recurrentes. Puedes comparar barrios entre sí o con la mediana de la ciudad.',
    'home.faq.activity.question': '¿Cómo se calcula la actividad estimada?',
    'home.faq.official.question': '¿Es {brand} la web oficial de {system} {city}?',
    'home.faq.official.answer':
      'No. {brand} es un proyecto independiente que reutiliza el feed público GBFS de {system} {city}; la fuente de los datos es el sistema oficial. Para altas, abonos, pagos o incidencias del servicio hay que acudir a la web oficial del servicio.',
    'home.faq.studies.question': '¿Puedo reutilizar los datos en estudios o investigaciones?',
    'home.faq.studies.answer':
      'Sí. Puedes reutilizar los datos citando {brand} como fuente y la fecha de consulta. En el área de desarrolladores tienes la cita sugerida y los datos descargables para tus estudios.',
  },
  en: {
    'home.explore.primary.barrios.title': 'Districts',
    'home.explore.primary.barrios.description':
      'By district: availability, evolution and territorial comparisons.',
    'home.explore.primary.estaciones.title': 'Stations',
    'home.explore.primary.estaciones.description':
      'Check the status and activity of every station in the network.',
    'home.explore.primary.horarios.title': 'Time of day',
    'home.explore.primary.horarios.description':
      'Discover peak hours and patterns across the day.',
    'home.explore.primary.evolucion.title': 'Evolution',
    'home.explore.primary.evolucion.description':
      'Follow how the network and each station change over time.',
    'home.explore.primary.comparar.title': 'Compare',
    'home.explore.primary.comparar.description':
      'Compare stations, districts, months and hours in one view.',
    'home.explore.primary.informes.title': 'Reports',
    'home.explore.primary.informes.description':
      'Monthly reports with context, evolution and exports.',
    'home.explore.secondary.kicker': 'More access points',
    'home.openData.title': 'Open data',
    'home.openData.description':
      'Download data as CSV, use the public API and read the methodology and press page.',
    'home.openData.link.api': 'API and open data',
    'home.openData.link.methodology': 'Methodology',
    'home.openData.link.press': 'Press',
    'home.faq.link.nearest': 'Browse stations',
    'home.faq.link.return': 'Find free docks',
    'home.faq.link.count': 'See the updated figure',
    'home.faq.link.empty': 'See stations under strain',
    'home.faq.link.bestTime': 'View time-of-day statistics',
    'home.faq.link.districts': 'View districts',
    'home.faq.link.activity': 'How it is calculated',
    'home.faq.link.official': 'Legal notice',
    'home.faq.link.studies': 'How to cite and reuse',
    'home.faq.return.answer':
      'To return a bike, look for stations with free docks in the directory or map and filter by “with free docks” before you set out. If your destination is full, check nearby stations with available docks.',
    'home.faq.count.question': 'How many stations does {system} {city} have?',
    'home.faq.count.answer':
      'The number of working stations can change with maintenance or network expansions. Check the updated figure and the live directory to see how many there are today.',
    'home.faq.empty.question': 'What should I do if the station is full or empty?',
    'home.faq.empty.answer':
      'Empty stations have no bikes and full stations have no free docks. Check nearby stations with bikes or free docks and review each station’s historical friction in {brand} to see which alternative usually works best.',
    'home.faq.bestTime.answer':
      'There is no single best time: check the time-of-day statistics to see the windows with the most bikes and free docks. Patterns are based on historical averages, so the actual day may differ; check current availability before you set out.',
    'home.faq.districts.question': 'What can I check by district?',
    'home.faq.districts.answer':
      'Each district has its own page with stations, availability, estimated activity, monthly evolution and recurring problems. You can compare districts with each other or with the city median.',
    'home.faq.activity.question': 'How is estimated activity calculated?',
    'home.faq.official.question': 'Is {brand} the official {system} {city} website?',
    'home.faq.official.answer':
      'No. {brand} is an independent project that reuses the public GBFS feed of {system} {city}; the data source is the official system. For memberships, subscriptions, payments or service issues, use the official service website.',
    'home.faq.studies.question': 'Can I reuse the data in studies or research?',
    'home.faq.studies.answer':
      'Yes. You can reuse the data by citing {brand} as the source and the date you accessed it. The developers section includes the suggested citation and downloadable data for your studies.',
  },
});

export type HomeSectionsMessageKey = keyof typeof homeSectionsMessages.es;
export type HomeSectionsMessageParams = Record<string, string | number>;

function interpolate(template: string, params?: HomeSectionsMessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

export function translateHomeSection(
  locale: Locale,
  key: HomeSectionsMessageKey,
  params?: HomeSectionsMessageParams,
): string {
  const template = homeSectionsMessages[locale][key] ?? homeSectionsMessages.es[key];
  return interpolate(template, params);
}
