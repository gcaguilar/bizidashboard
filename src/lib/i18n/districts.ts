import { formatDateLabel, formatDateTimeLabel } from '@/lib/format';
import { getInstanceConfig } from '@/lib/instance-config';
import { DEFAULT_LOCALE, type Locale } from '@/lib/i18n/locales';
import { defineArea } from '@/lib/i18n/messages/define';

/**
 * Districts dictionary (`src/app/estadisticas/barrios/**`, permanent district
 * comparison and district insights). Kept outside the global `messages/index`
 * merge so the district area can be integrated without touching shared
 * registries. Spanish is the source of truth and preserves the existing copy
 * verbatim; missing English entries fall back to Spanish.
 */
export const districtMessages = defineArea({
  es: {
    'district.breadcrumb.home': 'Inicio',
    'district.breadcrumb.stats': 'Estadísticas',
    'district.breadcrumb.districts': 'Barrios',
    'district.breadcrumb.compare': 'Comparar',
    'district.format.noData': 'Sin datos',
    'district.format.noComparableData': 'Sin datos comparables',
    'district.format.noScore': 'Sin puntuación',
    'district.format.noDate': 'sin fecha',
    'district.format.percent': '{value}%',
    'district.loader.error.load': 'No se pudieron cargar los datos de barrios',
    'district.loader.error.empty': 'No hay datos disponibles para cargar los barrios',

    // Hub (index)
    'district.hub.seo.title': 'Barrios {system} {city} - {brand}',
    'district.hub.seo.description':
      'Compara barrios de {city} por estaciones de {system}, actividad y disponibilidad.',
    'district.hub.ld.name': 'Barrios de {city} con más uso de {system}',
    'district.hub.ld.description':
      'Explora qué barrios de {city} concentran más uso de {system}, cuántas estaciones activas tienen y qué zonas conviene seguir.',
    'district.hub.hero.eyebrow': 'Comparativa por barrios',
    'district.hub.hero.title': 'Barrios de {city} con más uso de {system}',
    'district.hub.hero.summary':
      'Compara cuántas estaciones y bicis hay en cada barrio, y abre su ficha para ver el detalle.',
    'district.hub.cadence': 'Actualización diaria',
    'district.hub.updatedAt': 'Actualizado {date}',
    'district.hub.cta.map': 'Abrir mapa avanzado',
    'district.hub.cta.stations': 'Explorar estaciones',
    'district.hub.partial.title': 'Datos parciales',
    'district.hub.empty.reason':
      'Todavía no hay suficientes datos para mostrar esta página con confianza.',
    'district.hub.fallback.stats.coverage.label': 'Cobertura',
    'district.hub.fallback.stats.coverage.value': 'Sin datos',
    'district.hub.fallback.stats.coverage.detail':
      'Aún no hay suficiente cobertura de datos para esta vista.',
    'district.hub.fallback.stats.status.label': 'Estado',
    'district.hub.fallback.stats.status.value': 'Pendiente',
    'district.hub.fallback.stats.status.detail':
      'La página estará lista cuando haya datos suficientes.',
    'district.hub.fallback.stats.while.label': 'Mientras tanto',
    'district.hub.fallback.stats.while.value': 'Explora la red',
    'district.hub.fallback.stats.while.detail':
      'Puedes abrir el mapa y consultar las estaciones disponibles ahora.',
    'district.hub.fallback.sectionTitle': 'Cobertura pendiente',
    'district.hub.stats.districts.label': 'Barrios con datos',
    'district.hub.stats.districts.detail':
      'Barrios con estaciones activas y ubicación asignada.',
    'district.hub.stats.stations.label': 'Estaciones en total',
    'district.hub.stats.stations.detail':
      'Estaciones activas incluidas en los barrios mostrados.',
    'district.hub.stats.bikes.label': 'Bicis agregadas',
    'district.hub.stats.bikes.detail':
      'Bicicletas disponibles actualmente en los barrios representados.',
    'district.hub.section.title': 'Barrios destacados',
    'district.hub.item.detail':
      '{stations} estaciones · {activity} {unit} de media · {bikes} bicis disponibles',
    'district.hub.error.eyebrow': 'Barrios no disponible',
    'district.hub.error.title': 'No se pudo cargar la lista de barrios',
    'district.hub.error.body':
      'Intenta de nuevo en unos minutos o consulta el estado del sistema.',

    // Detail sheet
    'district.detail.seo.title': '{system} en {name}, {city} | {brand}',
    'district.detail.seo.description':
      'Consulta estaciones, bicis disponibles y actividad de {system} en {name}, {city}.',
    'district.detail.ld.name':
      '{name}: uso de {system}, estaciones y actividad en {city}',
    'district.detail.ld.description':
      'Analiza el uso de {system} en {name}, descubre sus estaciones más activas y compara la actividad del barrio con {city}.',
    'district.detail.ld.itemList': 'Estaciones destacadas',
    'district.detail.error.eyebrow': 'Barrio no disponible',
    'district.detail.error.title': 'No se pudo cargar esta ficha de barrio',
    'district.detail.error.body':
      'Intenta de nuevo en unos minutos o vuelve a la comparativa general de barrios.',
    'district.detail.error.primary': 'Ver barrios',
    'district.detail.error.secondary': 'Ver estado',
    'district.detail.notFound.eyebrow': 'Ficha de barrio',
    'district.detail.notFound.title': 'No encontramos el barrio «{name}»',
    'district.detail.notFound.body':
      'No existe una ficha pública para este barrio en {city}. Comprueba la dirección o consulta la lista de barrios disponibles.',
    'district.detail.notFound.back': 'Ver todos los barrios',
    'district.detail.hero.eyebrow': 'Ficha pública de barrio',
    'district.detail.hero.title': 'Bizi en {name}',
    'district.detail.hero.intro':
      'Mira cuántas estaciones, bicis y huecos hay en el barrio y compáralo con el resto de {city}.',
    'district.detail.snapshot': 'Snapshot',
    'district.detail.snapshot.stale': 'Snapshot caducado',
    'district.detail.generatedAt': 'Generado: {date}',
    'district.detail.dataState.staleDescription':
      'El último snapshot de estaciones supera el umbral de frescura de 10 minutos o tiene una fecha no válida. Los valores de disponibilidad se etiquetan como caducados y no se presentan como disponibilidad actual.',
    'district.detail.dataState.partialDescription':
      'Alguna serie agregada falta o es parcial. Los indicadores sin muestra suficiente se muestran como «Sin datos» y no se rellenan.',
    'district.dataState.subject.detail': 'esta ficha de barrio',
    'district.dataState.subject.comparison': 'esta comparativa de barrios',
    'district.dataState.partialDescription':
      'Alguna serie agregada falta o es parcial. Los indicadores sin muestra suficiente se muestran como «Sin datos» y no se rellenan.',
    'district.dataState.action': 'Revisar estado',
    'district.detail.stat.stations': 'Estaciones',
    'district.detail.stat.bikes.current': 'Bicis disponibles',
    'district.detail.stat.bikes.stale': 'Bicis en el último snapshot',
    'district.detail.stat.anchors.current': 'Huecos libres',
    'district.detail.stat.anchors.stale': 'Huecos en el último snapshot',
    'district.detail.stat.activity': 'Índice de actividad medio',
    'district.detail.summary.title': 'Resumen del barrio',
    'district.detail.summary.current':
      '{name} reúne {stations} estaciones Bizi con {bikes} bicis y {anchors} huecos libres en este momento.',
    'district.detail.summary.stale':
      'Según el último snapshot registrado{datePart}, {name} reúne {stations} estaciones Bizi con {bikes} bicis y {anchors} huecos. Estas cifras no representan disponibilidad actual.',
    'district.detail.summary.comparison':
      'Su índice de actividad medio es {activity}, frente a {cityActivity} en los barrios con datos. El riesgo medio de quedarte sin bicis o huecos es {risk}, frente a {cityRisk} en la ciudad.',
    'district.detail.how.title': 'Cómo aprovechar esta ficha',
    'district.detail.how.body':
      'Empieza por las estaciones destacadas si buscas una bici o un hueco concreto. Usa la comparativa para ver qué zonas tienen más movimiento o más problemas de disponibilidad.',
    'district.detail.how.map': 'Abrir mapa avanzado',
    'district.detail.analytics.unavailable.title': 'Indicadores ampliados no disponibles',
    'district.detail.analytics.unavailable.body':
      'No hay agregados suficientes para calcular la comparación con la mediana de la ciudad, la evolución mensual o la fiabilidad experimental de este barrio ahora mismo.',
    'district.detail.stations.title': 'Estaciones destacadas',
    'district.detail.stations.item': '{bikes} bicis · {anchors} huecos',
    'district.detail.destinations.title': 'Destinos en {name}',
    'district.detail.destinations.intro':
      'Consulta estaciones cercanas y mejores horarios para llegar a estos puntos del barrio.',
    'district.detail.siblings.title': 'Otros barrios',
    'district.detail.siblings.intro':
      'Abre la ficha de otro barrio o compara {name} con él usando indicadores normalizados, periodo y limitaciones.',
    'district.detail.siblings.compare': 'Comparar con {name}',

    // Insights sections (indicators, monthly evolution, reliability)
    'district.insights.indicators.heading': 'Indicadores normalizados y mediana de la ciudad',
    'district.insights.indicators.intro':
      'Valores del barrio frente a la mediana de los barrios con dato en el mismo periodo. La normalización por estación y capacidad evita comparar barrios de tamaños distintos sin contexto.',
    'district.insights.snapshot': 'Snapshot: {date}{stale}',
    'district.insights.snapshot.staleSuffix': ' · caducado',
    'district.insights.ranking': 'Ranking: {period}',
    'district.insights.hourlyChip': 'Horarios: últimos {days} días',
    'district.insights.dailyChip': 'Demanda diaria: últimos {days} días',
    'district.insights.stale.title': 'Snapshot de disponibilidad caducado',
    'district.insights.unavailable.title': 'Datos de disponibilidad no disponibles',
    'district.insights.stale.body':
      'El último snapshot de estaciones supera el umbral de frescura de 10 minutos o tiene una fecha no válida. La ocupación se muestra como referencia del último snapshot, no como disponibilidad actual.',
    'district.insights.unavailable.body':
      'No se puede confirmar la frescura del snapshot de estaciones; los valores de disponibilidad son orientativos.',
    'district.insights.table.indicator': 'Indicador',
    'district.insights.table.district': 'Barrio',
    'district.insights.table.cityMedian': 'Mediana ciudad',
    'district.insights.table.difference': 'Diferencia',
    'district.insights.table.sample': 'Muestra',
    'district.insights.sample.district.one': '{count} barrio',
    'district.insights.sample.district.other': '{count} barrios',
    'district.insights.period.undated': 'último corte disponible sin fechar',
    'district.insights.note':
      'Hora punta considerada: {peakHours} (hora local del sistema). Los indicadores sin muestras suficientes se muestran como «Sin datos»; no se sustituyen por cero. El índice de actividad estima variaciones de bicis y huecos, no viajes oficiales.',
    'district.insights.monthly.heading': 'Evolución mensual y mediana de la ciudad',
    'district.insights.monthly.intro':
      'Actividad media por estación y día y ocupación media por mes, calculadas desde la demanda diaria agregada de los últimos {days} días. El mes en curso es provisional.',
    'district.insights.monthly.introMonths':
      'Actividad media por estación y día y ocupación media por mes con el histórico mensual de DailyStationStat de los últimos {months} meses o el máximo disponible. El mes en curso es provisional.',
    'district.insights.monthly.window': 'Ventana: últimos {days} días',
    'district.insights.monthly.windowMonths': 'Ventana: últimos {months} meses (o máximo disponible)',
    'district.insights.monthly.status.ok': 'Estado: completo',
    'district.insights.monthly.status.partial': 'Estado: parcial',
    'district.insights.monthly.status.insufficient': 'Estado: evidencia insuficiente',
    'district.insights.monthly.status.unavailable': 'Estado: sin datos',
    'district.insights.monthly.coverageSummary':
      'Cobertura del periodo: {percent} · {observed}/{total} estaciones · {months} meses con datos',
    'district.insights.monthly.source.monthly':
      'Fuente: DailyStationStat (histórico mensual, máximo 12 meses)',
    'district.insights.monthly.source.daily':
      'Fuente: demanda diaria agregada (ventana limitada)',
    'district.insights.monthly.table.month': 'Mes',
    'district.insights.monthly.table.activity': 'Actividad media diaria',
    'district.insights.monthly.table.occupancy': 'Ocupación',
    'district.insights.monthly.table.coverage': 'Cobertura',
    'district.insights.monthly.table.median': 'Mediana ciudad',
    'district.insights.monthly.empty.title': 'Sin evolución mensual suficiente para {name}',
    'district.insights.monthly.coverage': 'Cobertura observada: {coverage}',
    'district.insights.monthly.coverageItem':
      '{month}: {percent} ({observed}/{total} estaciones)',
    'district.insights.monthly.provisional': 'Provisional',
    'district.insights.monthly.coverageInline':
      'Cobertura {percent} · {observed}/{total} estaciones',
    'district.insights.monthly.insufficientCoverage': 'Cobertura insuficiente en el barrio',
    'district.insights.monthly.occupancy': 'Ocupación media: {value}',
    'district.insights.monthly.cityMedian': 'Mediana ciudad ({count} barrios)',
    'district.insights.monthly.medianOccupancy': 'Ocupación mediana: {value}',
    'district.insights.monthly.noData':
      'Sin datos suficientes para este barrio en el mes.',
    'district.insights.reliability.heading': 'Fiabilidad experimental',
    'district.insights.reliability.intro':
      'Puntuación orientativa de 0 a 100 sobre disponibilidad y episodios críticos separados sin bicis (empty) y sin anclajes (full), con media y máxima duración. No es una evaluación contractual del operador ni una garantía de servicio.',
    'district.insights.reliability.scoreLabel': 'Puntuación experimental',
    'district.insights.reliability.insufficientLabel': 'Evidencia insuficiente',
    'district.insights.reliability.profiles': 'Perfiles: {covered}/{total} estaciones',
    'district.insights.reliability.hourlySamples': '{count} muestras horarias',
    'district.insights.reliability.peakSamples': 'Hora punta: {count} muestras',
    'district.insights.reliability.episodes':
      'Episodios: {count} en {stations} estaciones',
    'district.insights.reliability.period': 'Periodo: últimos {days} días',
    'district.insights.reliability.stale.title': 'Snapshot de disponibilidad caducado',
    'district.insights.reliability.freshness.title':
      'Frescura del snapshot no confirmada',
    'district.insights.reliability.stale.body':
      'La puntuación usa perfiles horarios y episodios de los últimos días; el snapshot de estaciones no se presenta como disponibilidad actual.',
    'district.insights.reliability.freshness.body':
      'El snapshot de estaciones no tiene una fecha reciente válida; la fiabilidad se mantiene como referencia experimental.',
    'district.insights.reliability.contribution': 'Aportación: {points} puntos',
    'district.insights.reliability.formula': 'Fórmula:',
    'district.insights.reliability.periodAndCoverage':
      'Periodo: {period}. Cobertura horaria mínima exigida: 60% de las estaciones del barrio y 24 muestras por estación con perfiles. Episodios: 85% disponibilidad + 15% repartido entre episodios sin bicis (0,075) y sin anclajes (0,075); dentro de cada tipo, media 70% y máxima 30% con tope de 120 min. Sin episodios registrados disponibles no se publica puntuación.',
    'district.insights.reliability.insufficient.title':
      'No se calcula la puntuación con evidencia insuficiente',

    // Reliability model copy
    'district.reliability.formula':
      '100 × (0,35 × bicis + 0,25 × huecos + 0,25 × hora punta + 0,075 × episodios sin bicis + 0,075 × episodios sin anclajes)',
    'district.reliability.episodeFormula':
      'cada tipo de episodio = 1 − (0,7 × duración media + 0,3 × duración máxima) / 120, acotado entre 0 y 1',
    'district.reliability.period':
      'Perfiles horarios y episodios de los últimos {days} días; disponibilidad del último snapshot',
    'district.reliability.component.bikes.label': 'Bicis disponibles',
    'district.reliability.component.bikes.hint':
      'Proporción ponderada de horas-estación sin quedarse vacía · últimos {days} días',
    'district.reliability.component.anchors.label': 'Huecos disponibles',
    'district.reliability.component.anchors.hint':
      'Proporción ponderada de horas-estación sin quedarse llena · últimos {days} días',
    'district.reliability.component.peakHour.label': 'Hora punta',
    'district.reliability.component.peakHour.hint':
      'Horas-estación con servicio en {peakHours} · últimos {days} días',
    'district.reliability.component.episodes.label': 'Episodios críticos',
    'district.reliability.component.episodes.hint':
      'Duración media de episodios vacíos o llenos · últimos {days} días · {formula}',
    'district.reliability.component.episodesEmpty.label': 'Episodios sin bicis (empty)',
    'district.reliability.component.episodesEmpty.hint':
      'Duración media y máxima de episodios sin bicis · últimos {days} días · {formula}',
    'district.reliability.component.episodesFull.label': 'Episodios sin anclajes (full)',
    'district.reliability.component.episodesFull.hint':
      'Duración media y máxima de episodios sin anclajes · últimos {days} días · {formula}',
    'district.reliability.reason.noStations':
      'El barrio no tiene estaciones asignadas en el GeoJSON de distritos.',
    'district.reliability.reason.noHourlyProfiles':
      'No hay perfiles horarios con muestras para este barrio en los últimos {days} días.',
    'district.reliability.reason.lowHourlyCoverage':
      'La cobertura horaria alcanza {covered} de {total} estaciones; se exige al menos {percent}%.',
    'district.reliability.reason.lowSamples':
      'Hay {samples} muestras horarias; se exigen al menos {minimum} ({perStation} por estación).',
    'district.reliability.reason.noPeakSamples':
      'No hay muestras horarias en las franjas de hora punta.',
    'district.reliability.reason.noEpisodes':
      'No hay agregado de episodios críticos disponible para el periodo.',
    'district.insights.reliability.episodeEmpty':
      'Sin bicis (empty): media {average} min · máxima {maximum} min · {count} episodios',
    'district.insights.reliability.episodeFull':
      'Sin anclajes (full): media {average} min · máxima {maximum} min · {count} episodios',
    'district.reliability.reason.missingComponents':
      'Faltan componentes del cálculo para completar la puntuación.',

    // Monthly evolution model reasons
    'district.monthly.reason.noDemand':
      'No hay demanda diaria agregada por estación en la ventana disponible.',
    'district.monthly.reason.insufficientMonths.one':
      'Solo hay {count} mes con cobertura suficiente; se necesitan al menos {minimum}.',
    'district.monthly.reason.insufficientMonths.other':
      'Solo hay {count} meses con cobertura suficiente; se necesitan al menos {minimum}.',
    'district.monthly.reason.fallback':
      'No se pudo leer el histórico mensual de 12 meses; se muestra la serie diaria disponible como respaldo.',

    // Indicator definitions (model rows)
    'district.indicator.occupancy.label': 'Ocupación del último snapshot',
    'district.indicator.occupancy.hint':
      'Bicis disponibles / anclajes totales del barrio · snapshot de estaciones',
    'district.indicator.activityPerStation.label': 'Actividad media por estación',
    'district.indicator.activityPerStation.hint':
      'Índice de actividad en la ventana del ranking · {unit}',
    'district.indicator.activityPer100Anchors.label': 'Actividad por 100 anclajes',
    'district.indicator.activityPer100Anchors.hint':
      'Actividad media por estación normalizada por capacidad · {unit} / 100 anclajes',
    'district.indicator.activityPer100Anchors.value': '{value} {unit} / 100 anclajes',
    'district.indicator.availabilityRiskHoursPerStation.label':
      'Horas sin servicio por estación',
    'district.indicator.availabilityRiskHoursPerStation.hint':
      'Horas medias vacías o llenas por estación en la ventana del ranking',
    'district.indicator.problemShare.label': 'Tiempo con problemas',
    'district.indicator.problemShare.hint':
      'Horas-estación vacías o llenas ponderadas por muestras · últimos {days} días',
    'district.indicator.peakHourServiceShare.label': 'Disponibilidad en hora punta',
    'district.indicator.peakHourServiceShare.hint':
      'Proporción de horas-estación con servicio en {peakHours} · últimos {days} días',
    'district.indicator.dailyActivityPerStation.label':
      'Actividad diaria por estación',
    'district.indicator.dailyActivityPerStation.hint':
      'Índice de actividad medio por estación y día · {unit} · últimos {days} días',

    // Permanent comparison
    'district.compare.seo.title':
      'Comparar {left} y {right}: indicadores por barrio | {brand}',
    'district.compare.seo.description':
      'Comparativa de {system} entre {left} y {right} en {city}: ocupación, actividad normalizada, tiempo con problemas y hora punta, con periodo y limitaciones.',
    'district.compare.notFound.eyebrow': 'Comparativa de barrios',
    'district.compare.notFound.title': 'No encontramos esta comparativa de barrios',
    'district.compare.notFound.body':
      'Revisa que los dos barrios existan y sean distintos. Puedes abrir el comparador de barrios o consultar la lista de barrios disponibles.',
    'district.compare.notFound.primary': 'Ver barrios',
    'district.compare.notFound.secondary': 'Abrir comparador',
    'district.compare.error.eyebrow': 'Comparativa no disponible',
    'district.compare.error.title': 'No se pudo cargar la comparativa de barrios',
    'district.compare.error.body':
      'Intenta de nuevo en unos minutos o vuelve al comparador general.',
    'district.compare.error.primary': 'Ir al comparador',
    'district.compare.error.secondary': 'Ver estado',
    'district.compare.hero.eyebrow': 'Comparativa compartible de barrios',
    'district.compare.hero.title': '{left} frente a {right}',
    'district.compare.breadcrumb.pair': '{left} y {right}',
    'district.compare.placeholderDistrict': 'barrio',
    'district.compare.hero.intro':
      'Indicadores normalizados por tamaño y capacidad para comparar dos barrios de {city} con el mismo periodo y las limitaciones visibles.',
    'district.compare.share.text':
      'Comparativa de {system} entre {left} y {right} en {city}, con periodo y limitaciones.',
    'district.compare.snapshot': 'Snapshot: {date}',
    'district.compare.ranking': 'Ranking: {period}',
    'district.compare.hourlyChip': 'Horarios: últimos {days} días',
    'district.compare.dailyChip': 'Demanda diaria: últimos {days} días',
    'district.compare.openInteractive': 'Abrir comparador interactivo',
    'district.compare.methods.heading': 'Cómo se calculan los indicadores',
    'district.compare.methods.current.title': 'Disponibilidad actual',
    'district.compare.methods.current.body':
      'Bicis, huecos y ocupación salen del último snapshot de estaciones{datePart}. Puede cambiar en minutos.',
    'district.compare.methods.current.datePart': ' ({date})',
    'district.compare.methods.ranking.title': 'Actividad y riesgo del ranking',
    'district.compare.methods.ranking.body':
      'Media por estación en la ventana del ranking ({period}). La actividad por 100 anclajes divide esa media entre la capacidad media por estación.',
    'district.compare.methods.problems.title': 'Problemas y hora punta',
    'district.compare.methods.problems.body':
      'Perfiles horarios de los últimos {days} días, ponderados por muestras. Hora punta: {peakHours} (hora local).',
    'district.compare.methods.daily.title': 'Actividad diaria normalizada',
    'district.compare.methods.daily.body':
      'Índice de actividad medio por estación y día con la demanda diaria agregada de los últimos {days} días. No son viajes oficiales.',
    'district.compare.differences.title': 'Diferencias entre barrios',
    'district.compare.differences.intro':
      'Diferencias absolutas o en puntos porcentuales («pp»). No implican una valoración causa efecto ni una evaluación contractual del operador.',
    'district.compare.difference': 'Diferencia: {value}',
    'district.compare.limitations.title': 'Periodo y limitaciones',
    'district.compare.methodology': 'Consultar metodología',
    'district.compare.side.summary':
      '{stations} estaciones · {capacity} anclajes · cobertura horaria {covered}/{total} estaciones',
    'district.compare.side.viewSheet': 'Ver ficha de {name}',
    'district.compare.side.topStations': 'Estaciones destacadas',
    'district.compare.undated': 'último corte disponible sin fechar',
    'district.compare.peakHoursLabel': '07:00–09:59 y 17:00–19:59',
    'district.compare.daysWindow': 'últimos {days} días',

    'district.compare.metric.bikes.label': 'Bicis disponibles ahora',
    'district.compare.metric.bikes.hint':
      'Último snapshot disponible · puede cambiar en minutos',
    'district.compare.metric.bikes.value': '{count} bicis',
    'district.compare.metric.anchors.label': 'Huecos libres ahora',
    'district.compare.metric.anchors.hint':
      'Último snapshot disponible · puede cambiar en minutos',
    'district.compare.metric.anchors.value': '{count} huecos',
    'district.compare.metric.occupancy.label': 'Ocupación actual',
    'district.compare.metric.occupancy.hint':
      'Bicis disponibles / anclajes totales del barrio · último snapshot',
    'district.compare.metric.rotation.label': 'Actividad media por estación',
    'district.compare.metric.rotation.hint':
      'Índice de actividad en la ventana del ranking · {unit}',
    'district.compare.metric.tension.label': 'Actividad por 100 anclajes',
    'district.compare.metric.tension.hint':
      'Actividad media por estación normalizada por capacidad · {unit} / 100 anclajes',
    'district.compare.metric.tension.value': '{value} {unit} / 100 anclajes',
    'district.compare.metric.coverage.label': 'Tiempo con problemas',
    'district.compare.metric.coverage.hint':
      'Horas-estación vacías o llenas ponderadas por muestras · últimos {days} días',
    'district.compare.metric.availability.label': 'Hora punta con servicio',
    'district.compare.metric.availability.hint':
      'Proporción de horas-estación sin incidencia en {peakHours} · últimos {days} días',
    'district.compare.metric.demand.label': 'Actividad diaria por estación',
    'district.compare.metric.demand.hint':
      'Índice de actividad medio por estación y día · {unit} · últimos {days} días',

    'district.compare.unit.bikes': 'bicis',
    'district.compare.unit.anchors': 'huecos',
    'district.compare.unit.docks': 'anclajes',
    'district.compare.option.primaryLabel': 'Actividad media',
    'district.compare.option.secondaryLabel': 'Estaciones',
    'district.compare.option.secondaryDisplay': '{count} estaciones',
    'district.compare.option.tertiaryLabel': 'Tiempo con problemas',
    'district.compare.option.note':
      'Riesgo medio en el ranking: {value} h sin servicio por estación',
    'district.compare.option.coverageHint':
      ' · {covered}/{total} estaciones con perfil horario',
    'district.compare.option.demandHint': ' · {covered}/{total} estaciones · {days} días',

    'district.compare.limitation.index':
      'El índice de actividad estima variaciones de bicis y huecos; no cuenta viajes oficiales ni movimientos reales.',
    'district.compare.limitation.snapshot':
      'La disponibilidad actual es un snapshot y puede cambiar en minutos. Los porcentajes de problemas y de hora punta son medias ponderadas del periodo indicado.',
    'district.compare.limitation.assignment':
      'La asignación de estaciones a barrios depende del GeoJSON de distritos; las estaciones fuera de sus límites no se incluyen en ningún barrio.',
    'district.compare.limitation.peakHours':
      'Hora punta considerada: {peakHours} (hora local del sistema).',
    'district.compare.limitation.noData':
      'Los valores sin muestra suficiente se muestran como «Sin datos»; no se sustituyen por cero.',
    'district.compare.limitation.noReliability':
      'Esta comparativa no calcula la puntuación experimental de fiabilidad 0–100 ni la duración separada de episodios críticos empty/full; consulta la ficha de cada barrio para ese desglose.',
    'district.compare.limitation.noRanking':
      'No hay un corte de ranking disponible: la actividad y el riesgo de disponibilidad se muestran como «Sin datos».',
    'district.compare.limitation.rankingDated':
      'La actividad y el riesgo de disponibilidad proceden del último corte del ranking entre {start} y {end}.',
    'district.compare.limitation.rankingUndated':
      'La actividad y el riesgo de disponibilidad proceden del último corte del ranking disponible, cuya ventana no se ha podido fechar.',
    'district.compare.limitation.noHourlyProfiles':
      'No hay perfiles horarios con muestras para {name} en los últimos {days} días.',
    'district.compare.limitation.partialHourlyProfiles':
      'Los perfiles horarios de {name} cubren {covered} de {total} estaciones en los últimos {days} días.',
    'district.compare.limitation.noDailyDemand':
      'No hay demanda diaria agregada para {name} en los últimos {days} días.',
    'district.compare.limitation.partialDailyDemand':
      'La demanda diaria de {name} cubre {covered} de {total} estaciones en los últimos {days} días.',

    // Interactive comparator permanent comparison block
    'district.compare.panel.title': 'Comparativa permanente de estos dos barrios',
    'district.compare.panel.body':
      'Abre la ficha compartible con el mismo periodo, indicadores normalizados y limitaciones de {left} y {right}.',
    'district.compare.panel.link':
      'Abrir comparativa permanente: {left} frente a {right}',
  },
  en: {
    'district.breadcrumb.home': 'Home',
    'district.breadcrumb.stats': 'Statistics',
    'district.breadcrumb.districts': 'Districts',
    'district.breadcrumb.compare': 'Compare',
    'district.format.noData': 'No data',
    'district.format.noComparableData': 'No comparable data',
    'district.format.noScore': 'No score',
    'district.format.noDate': 'no date',
    'district.format.percent': '{value}%',
    'district.loader.error.load': 'Could not load district data',
    'district.loader.error.empty': 'There is no data available to load districts',

    // Hub (index)
    'district.hub.seo.title': 'Districts in {city} for {system} - {brand}',
    'district.hub.seo.description':
      'Compare districts in {city} by {system} stations, activity and availability.',
    'district.hub.ld.name': 'Districts in {city} with the most {system} use',
    'district.hub.ld.description':
      'Explore which districts in {city} concentrate the most {system} use, how many active stations they have and which areas to follow.',
    'district.hub.hero.eyebrow': 'District comparison',
    'district.hub.hero.title': 'Districts in {city} with the most {system} use',
    'district.hub.hero.summary':
      'Compare how many stations and bikes each district has and open its sheet for details.',
    'district.hub.cadence': 'Daily update',
    'district.hub.updatedAt': 'Updated {date}',
    'district.hub.cta.map': 'Open advanced map',
    'district.hub.cta.stations': 'Explore stations',
    'district.hub.partial.title': 'Partial data',
    'district.hub.empty.reason':
      'There is not yet enough data to show this page with confidence.',
    'district.hub.fallback.stats.coverage.label': 'Coverage',
    'district.hub.fallback.stats.coverage.value': 'No data',
    'district.hub.fallback.stats.coverage.detail':
      'There is not yet enough data coverage for this view.',
    'district.hub.fallback.stats.status.label': 'Status',
    'district.hub.fallback.stats.status.value': 'Pending',
    'district.hub.fallback.stats.status.detail':
      'The page will be ready when there is enough data.',
    'district.hub.fallback.stats.while.label': 'In the meantime',
    'district.hub.fallback.stats.while.value': 'Explore the network',
    'district.hub.fallback.stats.while.detail':
      'You can open the map and check the stations available right now.',
    'district.hub.fallback.sectionTitle': 'Coverage pending',
    'district.hub.stats.districts.label': 'Districts with data',
    'district.hub.stats.districts.detail':
      'Districts with active stations and assigned location.',
    'district.hub.stats.stations.label': 'Stations in total',
    'district.hub.stats.stations.detail':
      'Active stations included in the shown districts.',
    'district.hub.stats.bikes.label': 'Aggregated bikes',
    'district.hub.stats.bikes.detail':
      'Bikes currently available in the represented districts.',
    'district.hub.section.title': 'Featured districts',
    'district.hub.item.detail':
      '{stations} stations · {activity} {unit} on average · {bikes} bikes available',
    'district.hub.error.eyebrow': 'Districts unavailable',
    'district.hub.error.title': 'Could not load the district list',
    'district.hub.error.body':
      'Try again in a few minutes or check the system status.',

    // Detail sheet
    'district.detail.seo.title': '{system} in {name}, {city} | {brand}',
    'district.detail.seo.description':
      'Check {system} stations, available bikes and activity in {name}, {city}.',
    'district.detail.ld.name':
      '{name}: {system} use, stations and activity in {city}',
    'district.detail.ld.description':
      'Analyse {system} use in {name}, discover its most active stations and compare the district activity with {city}.',
    'district.detail.ld.itemList': 'Featured stations',
    'district.detail.error.eyebrow': 'District unavailable',
    'district.detail.error.title': 'This district sheet could not be loaded',
    'district.detail.error.body':
      'Try again in a few minutes or go back to the district comparison hub.',
    'district.detail.error.primary': 'View districts',
    'district.detail.error.secondary': 'View status',
    'district.detail.notFound.eyebrow': 'District sheet',
    'district.detail.notFound.title': 'We could not find the district “{name}”',
    'district.detail.notFound.body':
      'There is no public sheet for this district in {city}. Check the address or see the list of available districts.',
    'district.detail.notFound.back': 'View all districts',
    'district.detail.hero.eyebrow': 'Public district sheet',
    'district.detail.hero.title': 'Bizi in {name}',
    'district.detail.hero.intro':
      'See how many stations, bikes and free docks are in the district and compare it with the rest of {city}.',
    'district.detail.snapshot': 'Snapshot',
    'district.detail.snapshot.stale': 'Out-of-date snapshot',
    'district.detail.generatedAt': 'Generated: {date}',
    'district.detail.dataState.staleDescription':
      'The latest station snapshot is older than the 10-minute freshness threshold or has an invalid date. Availability values are labelled as out of date and are not presented as current availability.',
    'district.detail.dataState.partialDescription':
      'Some aggregated series are missing or partial. Indicators without enough samples are shown as “No data” and are not filled in.',
    'district.dataState.subject.detail': 'this district sheet',
    'district.dataState.subject.comparison': 'this district comparison',
    'district.dataState.partialDescription':
      'Some aggregated series are missing or partial. Indicators without enough samples are shown as “No data” and are not filled in.',
    'district.dataState.action': 'Check status',
    'district.detail.stat.stations': 'Stations',
    'district.detail.stat.bikes.current': 'Available bikes',
    'district.detail.stat.bikes.stale': 'Bikes in the latest snapshot',
    'district.detail.stat.anchors.current': 'Free docks',
    'district.detail.stat.anchors.stale': 'Free docks in the latest snapshot',
    'district.detail.stat.activity': 'Average activity index',
    'district.detail.summary.title': 'District summary',
    'district.detail.summary.current':
      '{name} has {stations} Bizi stations with {bikes} bikes and {anchors} free docks right now.',
    'district.detail.summary.stale':
      'According to the latest recorded snapshot{datePart}, {name} has {stations} Bizi stations with {bikes} bikes and {anchors} free docks. These figures do not represent current availability.',
    'district.detail.summary.comparison':
      'Its average activity index is {activity}, compared with {cityActivity} in districts with data. The average risk of finding no bikes or free docks is {risk}, compared with {cityRisk} across the city.',
    'district.detail.how.title': 'How to use this sheet',
    'district.detail.how.body':
      'Start with the featured stations if you are looking for a bike or a free dock. Use the comparison to see which areas have more movement or more availability problems.',
    'district.detail.how.map': 'Open advanced map',
    'district.detail.analytics.unavailable.title': 'Extended indicators unavailable',
    'district.detail.analytics.unavailable.body':
      'There are not enough aggregates right now to calculate the comparison with the city median, the monthly evolution or the experimental reliability for this district.',
    'district.detail.stations.title': 'Featured stations',
    'district.detail.stations.item': '{bikes} bikes · {anchors} free docks',
    'district.detail.destinations.title': 'Destinations in {name}',
    'district.detail.destinations.intro':
      'Check nearby stations and the best times to reach these places in the district.',
    'district.detail.siblings.title': 'Other districts',
    'district.detail.siblings.intro':
      'Open another district sheet or compare it with {name} using normalised indicators, period and limitations.',
    'district.detail.siblings.compare': 'Compare with {name}',

    // Insights sections
    'district.insights.indicators.heading': 'Normalised indicators and city median',
    'district.insights.indicators.intro':
      'District values compared with the median of districts with data in the same period. Normalisation by station and capacity avoids comparing districts of different sizes without context.',
    'district.insights.snapshot': 'Snapshot: {date}{stale}',
    'district.insights.snapshot.staleSuffix': ' · out of date',
    'district.insights.ranking': 'Ranking: {period}',
    'district.insights.hourlyChip': 'Hours: last {days} days',
    'district.insights.dailyChip': 'Daily demand: last {days} days',
    'district.insights.stale.title': 'Availability snapshot out of date',
    'district.insights.unavailable.title': 'Availability data unavailable',
    'district.insights.stale.body':
      'The latest station snapshot is older than the 10-minute freshness threshold or has an invalid date. Occupancy is shown as a reference from the latest snapshot, not as current availability.',
    'district.insights.unavailable.body':
      'The freshness of the station snapshot cannot be confirmed; availability values are indicative.',
    'district.insights.table.indicator': 'Indicator',
    'district.insights.table.district': 'District',
    'district.insights.table.cityMedian': 'City median',
    'district.insights.table.difference': 'Difference',
    'district.insights.table.sample': 'Sample',
    'district.insights.sample.district.one': '{count} district',
    'district.insights.sample.district.other': '{count} districts',
    'district.insights.period.undated': 'latest undated ranking period',
    'district.insights.note':
      'Peak hours considered: {peakHours} (local system time). Indicators without enough samples are shown as “No data”; they are not replaced by zero. The activity index estimates variations in bikes and free docks, not official trips.',
    'district.insights.monthly.heading': 'Monthly evolution and city median',
    'district.insights.monthly.intro':
      'Average activity per station and day and average occupancy per month, calculated from aggregated daily demand over the last {days} days. The current month is provisional.',
    'district.insights.monthly.introMonths':
      'Average activity per station and day and average occupancy per month from the DailyStationStat monthly history for the last {months} months or the maximum available. The current month is provisional.',
    'district.insights.monthly.window': 'Window: last {days} days',
    'district.insights.monthly.windowMonths': 'Window: last {months} months (or maximum available)',
    'district.insights.monthly.status.ok': 'Status: complete',
    'district.insights.monthly.status.partial': 'Status: partial',
    'district.insights.monthly.status.insufficient': 'Status: insufficient evidence',
    'district.insights.monthly.status.unavailable': 'Status: no data',
    'district.insights.monthly.coverageSummary':
      'Period coverage: {percent} · {observed}/{total} stations · {months} months with data',
    'district.insights.monthly.source.monthly':
      'Source: DailyStationStat (monthly history, up to 12 months)',
    'district.insights.monthly.source.daily':
      'Source: aggregated daily demand (limited window)',
    'district.insights.monthly.table.month': 'Month',
    'district.insights.monthly.table.activity': 'Average daily activity',
    'district.insights.monthly.table.occupancy': 'Occupancy',
    'district.insights.monthly.table.coverage': 'Coverage',
    'district.insights.monthly.table.median': 'City median',
    'district.insights.monthly.empty.title':
      'Not enough monthly evolution for {name}',
    'district.insights.monthly.coverage': 'Observed coverage: {coverage}',
    'district.insights.monthly.coverageItem':
      '{month}: {percent} ({observed}/{total} stations)',
    'district.insights.monthly.provisional': 'Provisional',
    'district.insights.monthly.coverageInline':
      'Coverage {percent} · {observed}/{total} stations',
    'district.insights.monthly.insufficientCoverage':
      'Insufficient coverage in the district',
    'district.insights.monthly.occupancy': 'Average occupancy: {value}',
    'district.insights.monthly.cityMedian': 'City median ({count} districts)',
    'district.insights.monthly.medianOccupancy': 'Median occupancy: {value}',
    'district.insights.monthly.noData':
      'Not enough data for this district in the month.',
    'district.insights.reliability.heading': 'Experimental reliability',
    'district.insights.reliability.intro':
      'Indicative score from 0 to 100 on availability and critical episodes split into empty (no bikes) and full (no docks), with average and maximum duration. It is not a contractual assessment of the operator or a service guarantee.',
    'district.insights.reliability.scoreLabel': 'Experimental score',
    'district.insights.reliability.insufficientLabel': 'Insufficient evidence',
    'district.insights.reliability.profiles': 'Profiles: {covered}/{total} stations',
    'district.insights.reliability.hourlySamples': '{count} hourly samples',
    'district.insights.reliability.peakSamples': 'Peak hours: {count} samples',
    'district.insights.reliability.episodes':
      'Episodes: {count} in {stations} stations',
    'district.insights.reliability.period': 'Period: last {days} days',
    'district.insights.reliability.stale.title': 'Availability snapshot out of date',
    'district.insights.reliability.freshness.title':
      'Snapshot freshness not confirmed',
    'district.insights.reliability.stale.body':
      'The score uses hourly profiles and episodes from recent days; the station snapshot is not presented as current availability.',
    'district.insights.reliability.freshness.body':
      'The station snapshot does not have a valid recent date; reliability remains an experimental reference.',
    'district.insights.reliability.contribution': 'Contribution: {points} points',
    'district.insights.reliability.formula': 'Formula:',
    'district.insights.reliability.periodAndCoverage':
      'Period: {period}. Minimum hourly coverage required: 60% of the district stations and 24 samples per station with profiles. Episodes: 85% availability + 15% split between empty episodes (0.075) and full episodes (0.075); within each kind, average 70% and maximum 30% with a 120 min cap. Without recorded episodes available, no score is published.',
    'district.insights.reliability.insufficient.title':
      'The score is not calculated with insufficient evidence',

    // Reliability model copy
    'district.reliability.formula':
      '100 × (0.35 × bikes + 0.25 × free docks + 0.25 × peak hours + 0.075 × empty episodes + 0.075 × full episodes)',
    'district.reliability.episodeFormula':
      'each episode kind = 1 − (0.7 × average duration + 0.3 × maximum duration) / 120, clamped between 0 and 1',
    'district.reliability.period':
      'Hourly profiles and episodes from the last {days} days; availability from the latest snapshot',
    'district.reliability.component.bikes.label': 'Available bikes',
    'district.reliability.component.bikes.hint':
      'Weighted share of station-hours without being empty · last {days} days',
    'district.reliability.component.anchors.label': 'Available docks',
    'district.reliability.component.anchors.hint':
      'Weighted share of station-hours without being full · last {days} days',
    'district.reliability.component.peakHour.label': 'Peak hours',
    'district.reliability.component.peakHour.hint':
      'Station-hours with service during {peakHours} · last {days} days',
    'district.reliability.component.episodes.label': 'Critical episodes',
    'district.reliability.component.episodes.hint':
      'Average duration of empty or full episodes · last {days} days · {formula}',
    'district.reliability.component.episodesEmpty.label': 'Empty episodes (no bikes)',
    'district.reliability.component.episodesEmpty.hint':
      'Average and maximum duration of empty episodes · last {days} days · {formula}',
    'district.reliability.component.episodesFull.label': 'Full episodes (no docks)',
    'district.reliability.component.episodesFull.hint':
      'Average and maximum duration of full episodes · last {days} days · {formula}',
    'district.reliability.reason.noStations':
      'The district has no stations assigned in the district GeoJSON.',
    'district.reliability.reason.noHourlyProfiles':
      'There are no hourly profiles with samples for this district in the last {days} days.',
    'district.reliability.reason.lowHourlyCoverage':
      'Hourly coverage reaches {covered} of {total} stations; at least {percent}% is required.',
    'district.reliability.reason.lowSamples':
      'There are {samples} hourly samples; at least {minimum} are required ({perStation} per station).',
    'district.reliability.reason.noPeakSamples':
      'There are no hourly samples in peak-hour slots.',
    'district.reliability.reason.noEpisodes':
      'There is no critical episode aggregate available for the period.',
    'district.insights.reliability.episodeEmpty':
      'Empty (no bikes): average {average} min · maximum {maximum} min · {count} episodes',
    'district.insights.reliability.episodeFull':
      'Full (no docks): average {average} min · maximum {maximum} min · {count} episodes',
    'district.reliability.reason.missingComponents':
      'Calculation components are missing to complete the score.',

    // Monthly evolution model reasons
    'district.monthly.reason.noDemand':
      'There is no aggregated daily demand per station in the available window.',
    'district.monthly.reason.insufficientMonths.one':
      'There is only {count} month with enough coverage; at least {minimum} are required.',
    'district.monthly.reason.insufficientMonths.other':
      'There are only {count} months with enough coverage; at least {minimum} are required.',
    'district.monthly.reason.fallback':
      'The 12-month monthly history could not be read; the available daily series is shown as a fallback.',

    // Indicator definitions
    'district.indicator.occupancy.label': 'Occupancy in the latest snapshot',
    'district.indicator.occupancy.hint':
      'Available bikes / total district docks · station snapshot',
    'district.indicator.activityPerStation.label': 'Average activity per station',
    'district.indicator.activityPerStation.hint':
      'Activity index in the ranking window · {unit}',
    'district.indicator.activityPer100Anchors.label': 'Activity per 100 docks',
    'district.indicator.activityPer100Anchors.hint':
      'Average activity per station normalised by capacity · {unit} / 100 docks',
    'district.indicator.activityPer100Anchors.value': '{value} {unit} / 100 docks',
    'district.indicator.availabilityRiskHoursPerStation.label':
      'Hours without service per station',
    'district.indicator.availabilityRiskHoursPerStation.hint':
      'Average empty or full hours per station in the ranking window',
    'district.indicator.problemShare.label': 'Time with problems',
    'district.indicator.problemShare.hint':
      'Empty or full station-hours weighted by samples · last {days} days',
    'district.indicator.peakHourServiceShare.label': 'Peak-hour availability',
    'district.indicator.peakHourServiceShare.hint':
      'Share of station-hours with service during {peakHours} · last {days} days',
    'district.indicator.dailyActivityPerStation.label': 'Daily activity per station',
    'district.indicator.dailyActivityPerStation.hint':
      'Average activity index per station and day · {unit} · last {days} days',

    // Permanent comparison
    'district.compare.seo.title':
      'Compare {left} and {right}: district indicators | {brand}',
    'district.compare.seo.description':
      '{system} comparison between {left} and {right} in {city}: occupancy, normalised activity, time with problems and peak hours, with period and limitations.',
    'district.compare.notFound.eyebrow': 'District comparison',
    'district.compare.notFound.title': 'We could not find this district comparison',
    'district.compare.notFound.body':
      'Check that both districts exist and are different. You can open the district comparator or see the list of available districts.',
    'district.compare.notFound.primary': 'View districts',
    'district.compare.notFound.secondary': 'Open comparator',
    'district.compare.error.eyebrow': 'Comparison unavailable',
    'district.compare.error.title': 'The district comparison could not be loaded',
    'district.compare.error.body':
      'Try again in a few minutes or go back to the general comparator.',
    'district.compare.error.primary': 'Go to comparator',
    'district.compare.error.secondary': 'View status',
    'district.compare.hero.eyebrow': 'Shareable district comparison',
    'district.compare.hero.title': '{left} versus {right}',
    'district.compare.breadcrumb.pair': '{left} and {right}',
    'district.compare.placeholderDistrict': 'district',
    'district.compare.hero.intro':
      'Indicators normalised by size and capacity to compare two districts in {city} with the same period and visible limitations.',
    'district.compare.share.text':
      '{system} comparison between {left} and {right} in {city}, with period and limitations.',
    'district.compare.snapshot': 'Snapshot: {date}',
    'district.compare.ranking': 'Ranking: {period}',
    'district.compare.hourlyChip': 'Hours: last {days} days',
    'district.compare.dailyChip': 'Daily demand: last {days} days',
    'district.compare.openInteractive': 'Open interactive comparator',
    'district.compare.methods.heading': 'How indicators are calculated',
    'district.compare.methods.current.title': 'Current availability',
    'district.compare.methods.current.body':
      'Bikes, free docks and occupancy come from the latest station snapshot{datePart}. It can change within minutes.',
    'district.compare.methods.current.datePart': ' ({date})',
    'district.compare.methods.ranking.title': 'Activity and risk from the ranking',
    'district.compare.methods.ranking.body':
      'Average per station in the ranking window ({period}). Activity per 100 docks divides that average by the average capacity per station.',
    'district.compare.methods.problems.title': 'Problems and peak hours',
    'district.compare.methods.problems.body':
      'Hourly profiles from the last {days} days, weighted by samples. Peak hours: {peakHours} (local time).',
    'district.compare.methods.daily.title': 'Normalised daily activity',
    'district.compare.methods.daily.body':
      'Average activity index per station and day from aggregated daily demand over the last {days} days. These are not official trips.',
    'district.compare.differences.title': 'Differences between districts',
    'district.compare.differences.intro':
      'Absolute differences or percentage points (“pp”). They do not imply a causal assessment or a contractual evaluation of the operator.',
    'district.compare.difference': 'Difference: {value}',
    'district.compare.limitations.title': 'Period and limitations',
    'district.compare.methodology': 'View methodology',
    'district.compare.side.summary':
      '{stations} stations · {capacity} docks · hourly coverage {covered}/{total} stations',
    'district.compare.side.viewSheet': 'View {name} sheet',
    'district.compare.side.topStations': 'Featured stations',
    'district.compare.undated': 'latest undated ranking period',
    'district.compare.peakHoursLabel': '07:00–09:59 and 17:00–19:59',
    'district.compare.daysWindow': 'last {days} days',

    'district.compare.metric.bikes.label': 'Available bikes right now',
    'district.compare.metric.bikes.hint':
      'Latest available snapshot · can change within minutes',
    'district.compare.metric.bikes.value': '{count} bikes',
    'district.compare.metric.anchors.label': 'Free docks right now',
    'district.compare.metric.anchors.hint':
      'Latest available snapshot · can change within minutes',
    'district.compare.metric.anchors.value': '{count} free docks',
    'district.compare.metric.occupancy.label': 'Current occupancy',
    'district.compare.metric.occupancy.hint':
      'Available bikes / total district docks · latest snapshot',
    'district.compare.metric.rotation.label': 'Average activity per station',
    'district.compare.metric.rotation.hint':
      'Activity index in the ranking window · {unit}',
    'district.compare.metric.tension.label': 'Activity per 100 docks',
    'district.compare.metric.tension.hint':
      'Average activity per station normalised by capacity · {unit} / 100 docks',
    'district.compare.metric.tension.value': '{value} {unit} / 100 docks',
    'district.compare.metric.coverage.label': 'Time with problems',
    'district.compare.metric.coverage.hint':
      'Empty or full station-hours weighted by samples · last {days} days',
    'district.compare.metric.availability.label': 'Peak-hour service',
    'district.compare.metric.availability.hint':
      'Share of station-hours without incidents during {peakHours} · last {days} days',
    'district.compare.metric.demand.label': 'Daily activity per station',
    'district.compare.metric.demand.hint':
      'Average activity index per station and day · {unit} · last {days} days',

    'district.compare.unit.bikes': 'bikes',
    'district.compare.unit.anchors': 'free docks',
    'district.compare.unit.docks': 'docks',
    'district.compare.option.primaryLabel': 'Average activity',
    'district.compare.option.secondaryLabel': 'Stations',
    'district.compare.option.secondaryDisplay': '{count} stations',
    'district.compare.option.tertiaryLabel': 'Time with problems',
    'district.compare.option.note':
      'Average risk in the ranking: {value} h without service per station',
    'district.compare.option.coverageHint':
      ' · {covered}/{total} stations with hourly profile',
    'district.compare.option.demandHint': ' · {covered}/{total} stations · {days} days',

    'district.compare.limitation.index':
      'The activity index estimates variations in bikes and free docks; it does not count official trips or real movements.',
    'district.compare.limitation.snapshot':
      'Current availability is a snapshot and can change within minutes. Problem and peak-hour percentages are weighted averages for the stated period.',
    'district.compare.limitation.assignment':
      'Assigning stations to districts depends on the district GeoJSON; stations outside their boundaries are not included in any district.',
    'district.compare.limitation.peakHours':
      'Peak hours considered: {peakHours} (local system time).',
    'district.compare.limitation.noData':
      'Values without enough samples are shown as “No data”; they are not replaced by zero.',
    'district.compare.limitation.noReliability':
      'This comparison does not calculate the 0–100 experimental reliability score or the separate empty/full critical episode durations; open each district sheet for that breakdown.',
    'district.compare.limitation.noRanking':
      'There is no ranking period available: activity and availability risk are shown as “No data”.',
    'district.compare.limitation.rankingDated':
      'Activity and availability risk come from the latest ranking period between {start} and {end}.',
    'district.compare.limitation.rankingUndated':
      'Activity and availability risk come from the latest available ranking period, whose window could not be dated.',
    'district.compare.limitation.noHourlyProfiles':
      'There are no hourly profiles with samples for {name} in the last {days} days.',
    'district.compare.limitation.partialHourlyProfiles':
      'The hourly profiles for {name} cover {covered} of {total} stations in the last {days} days.',
    'district.compare.limitation.noDailyDemand':
      'There is no aggregated daily demand for {name} in the last {days} days.',
    'district.compare.limitation.partialDailyDemand':
      'The daily demand for {name} covers {covered} of {total} stations in the last {days} days.',

    // Interactive comparator permanent comparison block
    'district.compare.panel.title': 'Permanent comparison of these two districts',
    'district.compare.panel.body':
      'Open the shareable sheet with the same period, normalised indicators and limitations for {left} and {right}.',
    'district.compare.panel.link':
      'Open permanent comparison: {left} versus {right}',
  },
});

export type DistrictMessageKey = keyof typeof districtMessages.es;
export type DistrictMessageParams = Record<string, string | number>;
export type DistrictTranslator = (
  key: DistrictMessageKey,
  params?: DistrictMessageParams,
) => string;

const CATALOGS: Record<Locale, Partial<Record<DistrictMessageKey, string>>> = {
  es: districtMessages.es,
  en: districtMessages.en,
};

function interpolate(template: string, params?: DistrictMessageParams): string {
  if (!params) {
    return template;
  }
  return template.replace(/\{(\w+)\}/g, (placeholder, name: string) =>
    name in params ? String(params[name]) : placeholder,
  );
}

function defaultDistrictParams(): DistrictMessageParams {
  try {
    const config = getInstanceConfig();
    return {
      brand: config.brandName,
      city: config.cityName,
      system: config.systemName,
    };
  } catch {
    return { brand: 'BiciDashboard', city: 'Zaragoza', system: 'bici pública' };
  }
}

/** Translates a district key; missing English entries fall back to Spanish. */
export function translateDistrict(
  locale: Locale,
  key: DistrictMessageKey,
  params?: DistrictMessageParams,
): string {
  const template = CATALOGS[locale][key] ?? districtMessages.es[key];
  return interpolate(template, { ...defaultDistrictParams(), ...params });
}

export function createDistrictTranslator(
  locale: Locale = DEFAULT_LOCALE,
): DistrictTranslator {
  return (key, params) => translateDistrict(locale, key, params);
}

const INTL_LOCALE: Record<Locale, string> = { es: 'es-ES', en: 'en-US' };

/** Date labels for districts; Spanish delegates to the shared formatters. */
export function formatDistrictDateLabel(
  value: string | Date,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (locale === 'es') {
    return formatDateLabel(value);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return translateDistrict(locale, 'district.format.noData');
  }
  return date.toLocaleDateString(INTL_LOCALE[locale], {
    timeZone: getInstanceConfig().timezone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function formatDistrictDateTimeLabel(
  value: string | Date,
  locale: Locale = DEFAULT_LOCALE,
): string {
  if (locale === 'es') {
    return formatDateTimeLabel(value);
  }
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) {
    return translateDistrict(locale, 'district.format.noData');
  }
  return date.toLocaleString(INTL_LOCALE[locale], {
    timeZone: getInstanceConfig().timezone,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
