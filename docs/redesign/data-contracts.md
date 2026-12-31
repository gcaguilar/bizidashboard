# Contratos de datos del rediseño — Fase 0

Análisis de solo lectura sobre la referencia local `fc39ac73` (2026-12-31).
No se ha modificado código, esquema, datos ni creado commits. Este documento
es la única salida de la fase.

Objetivo: dejar explícito qué datos alimentan el recorrido
**Destino → Estación → Fiabilidad → Barrio → Descubrimiento → Informe**, qué
relaciones son reales, qué filtros y parámetros existen, cómo se aíslan los
modelos por ciudad y dónde hay oportunidades para eventos y evolución.

> Aviso de entorno para agentes: el PostgreSQL configurado en `.env` no era
> resoluble desde este entorno (`DATABASE_URL` apunta a un host interno no
> disponible). Las comprobaciones con «datos reales» de este documento usan
> la instantánea local `data/dev.db` (SQLite heredado, ignorado por git) y
> `public/data/distritos-zaragoza.geojson`. La aplicación en ejecución **no**
> usa `data/dev.db`: usa PostgreSQL con `search_path` al esquema definido por
> `CITY` (`src/lib/prisma-client.ts`, `src/lib/db.ts`). No tomes `data/dev.db`
> como fuente de producción.

---

## 1. Mapa de superficies y contratos

### 1.1 Destino

| Aspecto | Contrato |
| --- | --- |
| Rutas | `/destinos` (`src/app/destinos/index.tsx`) y `/destinos/:slug` (`src/app/destinos/$slug.tsx`). Sin alias históricos. |
| Dominio | `Destination` y catálogo estático `DESTINATIONS` en `src/lib/destinations.ts:55`. 5 destinos publicados: `estacion-delicias`, `campus-san-francisco`, `hospital-miguel-servet`, `plaza-del-pilar`, `parque-grande`. |
| Campos clave | `slug`, `name`, `category` (`transporte`, `universidad`, `sanidad`, `turismo`, `parque`), `aliases`, `lat`, `lon`, `searchRadius`, `published`, `districtName`, `districtSlug`, `sourceNote`. |
| Carga | `getDestinationsIndexData` y `getDestinationDetailData` en `src/server-functions/destinations.ts:92` y `:131`; ambos `createServerFn({ method: 'GET' })` con Zod (`locale` `es`/`en`). |
| Disponibilidad | `fetchStations()` en vivo para el índice y el detalle; nunca lee `StationStatus` crudo. `selectNearbyStations` filtra por radio Haversine (`getStationsWithinRadius`, `src/lib/destinations.ts:417`) y ordena por distancia/nombre/id. |
| Agregados | `buildBestTimeSlots` sobre `fetchCachedStationHourlyProfiles(30)` (`src/server-functions/destinations.ts:202`) y `summarizeDestinationHistory` sobre `fetchCachedStationDailyDemand(90)` (`:211`). Mínimo `MIN_DESTINATION_HOURLY_SAMPLES = 3`. |
| Frescura | `DESTINATION_DATA_STALE_AFTER_MS = 10 min` (`src/lib/destinations.ts:342`); `resolveDestinationDataState` degrada a `stale` si cualquier estación cercana o el snapshot es antiguo. |
| SEO / i18n | `isDestinationIndexable` (`src/lib/growth-indexability.ts`) exige slug, nombre, descripción, categoría, `sourceNote`, coordenadas y radio > 0. `published: true`. Textos editoriales en `src/lib/i18n/destinations.ts` y `destinations-editorial.ts`; rutas localizadas `/en/destinos/...`. |
| Restricción de ciudad | Todo el módulo está gateado por `isGrowthCity()` (Zaragoza): `listDestinations()` devuelve `[]` fuera de Zaragoza y los server functions lanzan `notFound()`. `src/lib/growth-city.ts`, `GROWTH_CITY_ID = 'zaragoza'`. |
| Navegación | Enlaza a estación (`appRoutes.stationDetail`), barrio declarado (`destination.districtSlug`), BiciRadar, mapa OSM y otros destinos. Enlazado desde estación (`findDestinationsForStation`), barrio (`findDestinationsForDistrict`), buscador global y portada. |

**Relaciones del destino**

- Destino → estación: por radio, no por barrio (`selectNearbyStations`).
- Destino → barrio: `districtName`/`districtSlug` son metadatos estáticos, no se
  calculan con el GeoJSON. La ficha enlaza al barrio aunque el punto caiga en
  otro polígono si el dato editorial estuviera mal.
- Estación → destino: `findDestinationsForStation` (`src/lib/destinations.ts:1137`)
  recorre todos los destinos publicados y devuelve los que incluyen la estación
  dentro de su `searchRadius`, con límite 3 en la ficha de estación
  (`resolveStationNearbyDestinations`, `src/app/estadisticas/estaciones/$stationId.tsx:61`).
- Barrio → destino: `findDestinationsForDistrict` (`:1168`) solo compara
  `destination.districtSlug` con el slug recibido; no usa estaciones cercanas ni
  polígonos.
- No existe relación Destino ↔ Descubrimiento, Destino ↔ Evento ni Destino ↔
  Informe: `Insight.entityType` no admite `destination`, y ni eventos ni
  informes guardan referencias a destinos.

### 1.2 Estación

| Aspecto | Contrato |
| --- | --- |
| Rutas | Canónica `/estadisticas/estaciones/:stationId` (`src/app/estadisticas/estaciones/$stationId.tsx`). `/estaciones/:stationId` redirige 308 (`src/app/estaciones/$stationId.tsx`). Directorio `/estadisticas/estaciones` (`.../index.tsx`). |
| Carga | `getPublicStationPageData` (`src/server-functions/seo-details.ts:36`) → `getStationSeoPageData` (`src/lib/seo-stations.ts:327`), memoizado con `cache()` de React. |
| Datos base | `getStationSeoRows` (`src/lib/seo-stations.ts:221`): `fetchStations()`, `fetchRankings('turnover', n)`, `fetchRankings('availability', n)`, `fetchDistrictCollection()`. Fallback `buildFallbackStations` si falla la red. |
| Payload de ficha | `StationPageSummary` (`station` recortado a id/name/bikes/anchors/capacity/lat/lon, `districtSlug`, `currentOccupancy`, `cityAverageOccupancy`), `patterns` (pattern rollup), `heatmap` (heatmap rollup), `predictions` (`getStationPredictions`), `relatedStations` (mismo barrio, indexables, 4), `districtPeerMetrics`, `highOccupancySlots`/`lowOccupancySlots` (3 cada uno), `peakHours`. |
| Predicción | `src/lib/predictions.ts`: horizontes `[30, 60]` minutos; caché `predictions:stationId=...` y backtest `predictions:backtest:stationId=...`; calibración por backtest si hay muestra. |
| Directorio | `StationDirectoryRow` (`toStationDirectoryRow`, `src/lib/seo-stations.ts:86`) solo expone `station` (id, name, bikes, anchors, capacity, lat, lon), `currentOccupancy`, `turnover`. **No incluye `districtSlug` ni `districtName`**: para filtrar por barrio en el directorio hay que ampliar primero el payload y el tipo, no basta la UI. |
| Filtros del directorio | Solo estado local de React en `StationsDirectory.tsx`: `todas`, `con-bicis`, `con-huecos`, `casi-vacias`, `casi-llenas`, `favoritas`; orden por bicis, huecos, usadas, problemáticas, ocupación, nombre. No se persisten en URL ni tienen parámetros de búsqueda. Favoritos en almacenamiento local (`useFavoriteStations`). |
| Relaciones | Estación → barrio (`summary.districtSlug`), estación → destinos cercanos, estación → dashboard (`/dashboard/estaciones/:id`), estación → comparador. Gestión de ocupación actual vs media de ciudad y avisos de vacía/llena. |
| SEO / 404 | `getPublicStationPageData` devuelve `null` y la ruta lanza `notFound()` real; `robots: noindex, follow` si no hay dato. Sitemap filtra por `station.indexability.includeInSitemap`. |

**Riesgo de identidad**: `stationId` es un string opaco (`"263"`, etc.). No
convertirlo a número ni asumir que coincide con índices de arrays. El
serializador `stringifyRouterSearch` (`src/lib/router-search.ts`) evita que
`?stationId=254` se reescriba como `stationId=%22254%22`, pero
`normalizeStationIdValue` (`src/lib/dashboard-url-state.ts`) mantiene una
limpieza de comillas por compatibilidad.

### 1.3 Fiabilidad y barrio

| Aspecto | Contrato |
| --- | --- |
| Rutas | `/estadisticas/barrios` y `/estadisticas/barrios/:districtSlug`; `/barrios/:districtSlug` redirige 308 conservando `search` y `hash` (`src/app/barrios/$districtSlug.tsx`). Comparativa permanente `/comparar/barrios/:a/:b` (`src/app/comparar_.barrios.$a.$b.tsx`). |
| GeoJSON | `public/data/distritos-zaragoza.geojson`, 15 `features` con `properties.distrito`. `DISTRICTS_NAME_PROPERTY` configurable; fallback `distrito`. Carga en `src/lib/districts.server.ts` (archivo local) y cliente `src/lib/districts.ts`. |
| Asignación | `buildStationDistrictMap` (`src/lib/districts.ts:255`) hace point-in-polygon sobre `Station` (lon, lat) con `findDistrictName` (`:238`). Estaciones fuera de polígonos no pertenecen a ningún barrio. No hay tabla de asignación. |
| Snapshot del barrio | `getDistrictSeoSnapshot`/`getDistrictSeoRows` (`src/lib/seo-districts.ts:310` y `:312`): `fetchStations`, `fetchRankings('turnover')`, `fetchRankings('availability')`, `fetchDistrictCollection`; `buildDistrictSeoRows` agrega por nombre de distrito y `slugifyDistrictName`. |
| Perfil ampliado | `loadDistrictProfileAnalytics` (`src/lib/district-reliability-server.ts:183`) carga en paralelo estaciones, distritos, perfiles horarios de 30 días, demanda diaria de 90 días, ranking `turnover`, episodios críticos de 30 días y demanda mensual de 12 meses. Modelo puro: `buildDistrictProfile` (`src/lib/district-reliability.ts:1349`). |
| Ventanas | `DISTRICT_COMPARISON_HOURLY_DAYS = 30`; `DISTRICT_COMPARISON_DAILY_DAYS = 90`; franjas punta `07:00–09:59` y `17:00–19:59` (`src/lib/district-comparison.ts:14-20`). Ranking = última ventana `StationRanking` (rollup de 14 días, `ANALYTICS_WINDOWS.rankingDays`). Episodios = `StationCriticalEpisode` con `startedAt >= NOW() - INTERVAL '1 day' * 30` (`src/lib/district-reliability-server.ts:45`). |
| Fiabilidad | `DISTRICT_RELIABILITY_WEIGHTS` 0,35 bicis + 0,25 huecos + 0,25 hora punta + 0,075 episodios vacíos + 0,075 episodios llenos (`district-reliability.ts:40`). Episodios: `1 − (0,7·media + 0,3·máxima)/120`, acotado 0–1. Evidencia mínima: 60 % de estaciones con perfil horario, 24 muestras por estación, muestras en punta y fuente de episodios disponible (`:53-54`, `:1259`). Metodología `district-reliability-v2`. |
| Evolución mensual | Hasta 12 meses de `DailyStationStat` (`DISTRICT_MONTHLY_EVOLUTION_MONTHS = 12`), agregado único por estación/mes, actividad por estación-día; fallback a la serie diaria de 90 días con `status: 'partial'`/`fallbackUsed`. Exige 50 % de cobertura estación-día y ≥ 2 meses suficientes (`:56-59`). |
| Estados | `DistrictProfileModel.dataState`, `monthly.status` (`ok`, `partial`, `insufficient`, `unavailable`), `reliability.hasSufficientEvidence`/`reasons`. El snapshot no se pinta como actual si es `stale` (> 10 min). |
| Página | `src/app/estadisticas/barrios/$districtSlug.tsx`: cabecera, snapshot, indicadores vs mediana de ciudad, evolución mensual, fiabilidad, estaciones destacadas (`topStations`, 6 por turnover) y destinos del barrio (`findDestinationsForDistrict`). |
| Comparativa | `resolveDistrictComparisonPair` (`src/lib/district-comparison.ts`) ordena alfabéticamente `(a,b)`; si no coincide, 308. Mismo barrio o parámetros inválidos → 404. Métricas: bicis, huecos, ocupación, rotación, tensión por 100 anclajes, cobertura/problema (30 d), disponibilidad en punta (30 d), demanda diaria (90 d). |

**Punto crítico**: el barrio se identifica por **slug** en rutas y por **nombre**
en el GeoJSON y en `MonthlyReport.districts[].district`. Cualquier unión
Informe ↔ Barrio debe pasar por `slugifyDistrictName` o por el `districtSlug`
del snapshot; no asumir que el nombre ya es slug. En la ficha de barrio el
`topStations` se recorta a 6; no usar esa lista como censo de estaciones del
barrio (el censo es `stationCount` / `stationDistricts`).

### 1.4 Descubrimiento

| Aspecto | Contrato |
| --- | --- |
| Rutas | `/descubre` con `?tipo=<InsightType>` (`src/app/descubre/index.tsx`) y `/descubre/:year/:month/:slug` (`src/app/descubre.$year.$month.$slug.tsx`). |
| Dominio | `Insight`, `InsightsCatalog`, `InsightsDataset` en `src/lib/insights/types.ts`. 14 tipos `INSIGHT_TYPES` (`:3-18`); entidades `station`, `district`, `network`. Campos de relación: `entityType`, `entityId`, `entityName`, `districtSlug`, `related[]` (`station`/`district`/`report`). |
| Generación | `buildInsightsCatalog` puro (`src/lib/insights/catalog.ts:204`) sobre `InsightsDataset`; reglas en `src/lib/insights/rules/*`; carga en `src/lib/insights/source.ts`; archivador versionado en `src/lib/insights/archive.ts`. |
| Fuentes | `DailySystemStat` (serie diaria), `DailyStationStat` (estaciones y meses), `HourlyStationStat` vía `fetchCached...`, `getMonthlyStationMetrics`, `StationCriticalEpisode`, `Station`/GeoJSON y `SERVICE_CALENDAR_JSON`. El detalle nunca regenera ni archiva. |
| Mes | `defaultInsightsMonthKey` = mes cerrado anterior según día local (`src/lib/insights/source.ts`); ventana pública de 36 meses (`REPORT_MONTHS_WINDOW`) y gracia de sellado `isReportMonthSealable`. El índice muestra el mes por defecto; el detalle permite meses históricos archivados. |
| Calidad | Pesos por defecto: magnitud 30, relevancia 20, calidad 20, novedad 15, actualidad 15; `minCoverageRatio 0.7`, `minCoveredDays 7`, `minSamples 20`, `minActiveDays 7`, `minActiveStations 3`, `minIndexScore 45`, `minPublishScore 20` (`src/lib/insights/config.ts`). |
| Caché / archivo | `insights:catalog:<v>:<schema>:<methodology>:<cityId>:<month>:config=<hash>` (`catalog.ts:489`), TTL 24 h cerrado / 30 min en curso; archivo Redis `insights:archive...:<cityId>:<month>` (`archive.ts:356`, versiones máx. 5, 128 entradas/mes). Catálogo degradado no se cachea como bueno. |
| Enlaces | Descubrimiento → estación (`appRoutes.stationDetail`), barrio (`appRoutes.districtDetail`), informe del mes (`related` incluye `report`, y detalle añade `appRoutes.reportMonth`), evento solo para `event_impact` en Zaragoza con coincidencia exacta de fechas/etiqueta (`resolveInsightEventLink`, `src/lib/insights/event-links.ts`). |
| Filtros | Índice: solo `tipo` (validado con `isInsightType`; inválido → sin filtro y `noindex`). No hay filtro de entidad, barrio ni mes en el índice. Detalle: `year/month/slug`, regex estricta, fuera de ventana o mes sin sellar → 404; fallo de archivo/catálogo → 503. |
| SEO | Índice indexable solo sin filtro, no degradado y con destacado indexable. Detalle indexable si `insight.indexable`. Slugs estables por orden alfabético de `slugBase`; retiradas se excluyen inmediatamente de índice, portada, buscador y sitemap. |

### 1.5 Informe

| Aspecto | Contrato |
| --- | --- |
| Rutas | `/informes` (`src/app/informes/index.tsx`) y `/informes/:month` (`src/app/informes.$month.tsx`). `/informes-mensuales-bizi-zaragoza` redirige 308 a `/informes`. |
| Carga | `getReportsIndexPageData` (`src/server-functions/informes.ts`) y `getReportMonthPageData` (`src/server-functions/informes-month.ts`). |
| Dominio | `MonthlyReport` y tipos en `src/lib/monthly-report-types.ts`; ensamblado en `src/lib/monthly-report.ts:assembleMonthlyReport`; puerto `MonthlyReportSources` en `src/lib/monthly-report-sources.ts`. |
| Fuentes | `fetchCachedMonthlyDemandCurve(36)`, `fetchCachedDailyDemandCurve(daysInMonth, month)`, `fetchCachedSystemHourlyProfile`, `getDailyMobilityConclusions`, `getMonthlyStationMetrics`, `getMonthlyCriticalEpisodes`, `getMonthlyNetworkHeatmap`, `getStationsWithLatestStatus`, `fetchDistrictCollection`. |
| Contenido | Cabecera (demanda, ocupación, estaciones activas, muestra, variación, hora punta, cobertura), comparación, balance, resumen, highlights/recomendaciones, conclusiones prácticas, picos/horas, perfil laborable/fin de semana, tendencias (mensual/diaria/horaria), estacionalidad, barrios (`mostActive`, `leastActive`, `undersupplied`, `all`), heatmap, `problemSpots` (fricción, mañana, episodios), redistribución, top/least estaciones, anomalías. |
| Cobertura | `buildPeriodCoverage` con `monthDayCount(monthKey)` (28–31 días reales), `isClosed`, `isComplete` solo si cerrado y `coveredDays === expectedDays`. `expectedDays` y `coveredDays` viajan en `coverage` y `headline`. |
| Sellado / caché | Claves `reports:monthly:v2:live:<mes>` (SWR 10 min / tope 6 h) y `reports:monthly:v2:sealed:<mes>` (sin caducidad) + `MonthlyReportSnapshot` L2 + `MonthlyReportPdf`. `isReportMonthSealable` exige 4 h de gracia tras fin de mes. Job diario `05:00 UTC` (`src/jobs/monthly-report-seal.ts`) sella la ventana de 36 meses (35 cerrados) y precalienta PDFs de los 2 más recientes. `invalidateMonthlyReport` o subir `MONTHLY_REPORT_CACHE_VERSION` invalida. |
| API | `/api/reports?month=YYYY-MM[&format=csv|pdf][&section=<id>]`; JSON por defecto; CSV por secciones en `src/lib/monthly-report-export.ts`; PDF de página con fallback de tabla (`X-Report-Pdf: page|table`). |
| Eventos y meses | `getReportMonthPageData` cruza `monthEvents(month, calendar, daily)` con `matchCityEventForPeriod` (fechas exactas, etiqueta/URL). `getCityEventReportMonths` va en sentido evento → meses. |
| Enlaces | Informe → barrios por nombre (sin enlace directo en el payload), estaciones por id/nombre, evento por ruta, exportaciones, dashboard (`/dashboard/conclusiones` o similar), meses vecinos. |

**Cuidado con los estados**: el índice de informes usa `reportsDataState` y
`latestPeriodCoverage`; el detalle usa `dataState` y `coverageState`. Un mes
inválido redirige a `/informes`, pero un fallo del loader devuelve
`buildFallbackMonthlyReport` con `dataState: 'error'`. No mostrar cifras de un
fallback como si fueran dato real.

---

## 2. Verificación de la discrepancia 31 vs 30 días

### 2.1 Hallazgo principal (confirmado en código y en ejecución)

`buildMonthlyTemporalComparison` (`src/lib/temporal-comparison.ts:84`) compara
dos meses cerrados y completos con **totales brutos**, no con medias diarias:

```ts
if (left.isComplete && right.isComplete) {
  const rightDemand = sumDemand(rightRows);
  return {
    ...
    normalizedDemandRatio:
      rightDemand > 0 ? (sumDemand(leftRows) - rightDemand) / rightDemand : null,
  };
}
```

Se verificó ejecutando la función con julio (31 días) y junio (30 días), ambos
con 100 de demanda diaria y 10 muestras diarias, `nowIso = 2026-08-02`:

- Resultado actual: `normalizedDemandRatio = 0.033333...` (+3,33 %),
  `periodLabel = 'mes completo'`, `left.coveredDays = 31`,
  `right.coveredDays = 30`.
- Resultado esperado si se normaliza por día: `0`.

Consecuencias concretas:

1. `/informes/:month` usa ese ratio para `comparison.normalizedDemandRatio`,
   `headline.demandDeltaRatio` y el balance textual
   (`src/lib/monthly-report.ts:414-431`). En julio vs junio marcaría «mejora»
   aunque la actividad diaria sea idéntica (`TREND_THRESHOLD = 0.03`).
2. `/informes` calcula `latestTrend` con el mismo
   `buildMonthlyTemporalComparison` (`src/server-functions/informes.ts`), pero
   la tabla del archivo usa `demandTrendFor` (`src/app/informes/index.tsx:143`),
   que **sí** divide por `monthDayCount` (`:151`). Por tanto, el chip destacado
   y la fila del mismo mes pueden discrepar para el mismo par de meses.
3. `computeSeasonality` (`src/lib/monthly-report.ts:99`) también compara
   `monthly[].demandScore` brutos contra años anteriores. Solo afecta de forma
   sistemática a febrero en años bisiestos, pero contradice la regla de
   normalizar por duración.
4. Los descubrimientos **sí** normalizan: `buildEquivalentMonthComparison`
   (`src/lib/insights/rules/shared.ts:51`) usa `targetPerDay = total / coveredDays`
   para meses completos y empareja días del mes si alguno está en curso. Un
   hallazgo de julio vs junio puede decir «estable» mientras el informe dice
   «+3,3 %».

**Consejo para agentes**: no arreglar esto desde la UI con cálculos paralelos.
El arreglo correcto es cambiar la rama de meses completos de
`buildMonthlyTemporalComparison` a una comparación de medias diarias (o
normalizar por `coveredDays`/`monthDayCount`) y alinear `computeSeasonality`.
Actualizar `tests/months-boundaries.test.ts` con un caso 31 vs 30 y revisar
consumidores: `src/lib/monthly-report.ts`, `src/server-functions/informes.ts`,
`src/app/informes/index.tsx`, `src/lib/comparison-hub-builders.ts` y
`src/lib/social/story.ts`, que leen el mismo campo
`normalizedDemandRatio`/`comparison`. Mantener el nombre del campo para no romper
el contrato de `/api/reports` ni snapshots sellados; si cambia el cálculo de un
mes ya sellado, invalidar con `invalidateMonthlyReport` o subir la versión.

### 2.2 Otras ventanas de 30/31 días que no son equivalentes

| Superficie | Ventana real | Dónde | Implicación |
| --- | --- | --- | --- |
| Fiabilidad y comparativa de barrio | 30 días móviles | `DISTRICT_COMPARISON_HOURLY_DAYS = 30`; `getStationHourlyProfiles` usa `CURRENT_DATE - INTERVAL '1 day' * 29`; episodios `NOW() - INTERVAL '1 day' * 30`; `src/lib/district-reliability-server.ts:45-58` | No es el mes natural. En un mes de 31 días, la fiabilidad y la comparativa no coinciden con el mes calendario ni con el informe. |
| Evolución mensual del barrio | Mes calendario real | `monthDayCount` + `currentMonthDayCount` (`district-reliability.ts:654`, `:917`); `activityPerStationDay = totalDemand / stationDays` | Actividad normalizada por estación-día, correcta para 31 vs 30, pero `expectedDays` del mes usa el calendario UTC de `nowIso`; el mes en curso se trunca con el día UTC. |
| Cobertura del informe | `monthDayCount` real | `buildPeriodCoverage` (`temporal-comparison.ts:57`); fixture de pruebas `tests/helpers/monthly-report-fixture.ts` usa `coveredDays: 30, expectedDays: 31` | Un mes de 31 días con 30 días es `periodo incompleto`, no completo. El estado de portada debe seguir esa semántica. |
| Estado de cobertura de históricos | 30 días fijos | `expectedDays: 30` en `fetchHistoryMetadata` (`src/lib/data-fetcher.ts:365`) | Es una ventana móvil de 30 días, no un mes; no reutilizar este valor para cobertura mensual. |
| Evolución/mes de descubrimientos | Mes calendario, día local | `getMonthPeriod` (`src/lib/insights/rules/context.ts:150`) usa `dayKeyInTimeZone` y `monthDayCount`; `defaultInsightsMonthKey` usa día local | Correcto frente a 31/30 y frente a cambio de mes en Madrid; el `nowIso` UTC del informe puede ir un día por detrás cerca de medianoche. |
| Ranking de barrio/estación | 14 días | `ANALYTICS_WINDOWS.rankingDays = 14` (`src/analytics/types.ts:24`); `runRankingRollup` (`src/analytics/queries/rankings.ts`) | La «actividad media por estación» del barrio sale del ranking de 14 días, no de 30 ni del mes, aunque el periodo se muestre como `rankings` aparte. |

### 2.3 Convenciones temporales que un rediseño no debe mezclar

- `getMonthBounds` (`src/lib/months.ts`) trabaja en UTC (`YYYY-MM-01T00:00Z`).
- `getDailyDemandCurve` y `getStationDailyDemand` agrupan por
  `TO_CHAR(bucketStart/bucketDate, 'YYYY-MM-DD')` en UTC; en cambio
  `getMonthlyStationMetrics` (`src/analytics/queries/monthly-report.ts:50`)
  convierte `bucketStart` a `getInstanceTimezone()` para mañana/heatmap y
  `getSystemHourlyProfile`/`getStationHourlyProfiles` usan `localHour()` con la
  zona de la instancia.
- `assembleMonthlyReport` y `district-reliability` calculan el mes actual con
  `nowIso.slice(0, 7)`/`/^\d{4}-\d{2}/`, no con día local; `insights` sí usa
  `dayKeyInTimeZone`.
- `getEvolutionLiveStationRows` (`src/analytics/queries/evolution.ts:190`) usa
  `new Date().toISOString().slice(0, 10)` (UTC) para el fotograma vivo.

Son riesgos de contrato, no necesariamente errores visibles hoy. Si se tocan
ventanas o cortes de mes, hacerlo con pruebas cerca de medianoche UTC/Madrid y
de DST, y no cambiar la convención de una superficie de forma aislada.

---

## 3. Filtros, parámetros compatibles y relaciones con datos reales

### 3.1 Inventario de parámetros por ruta

| Ruta | Parámetros | Validación / comportamiento |
| --- | --- | --- |
| `/destinos`, `/destinos/:slug` | `slug` de ruta (se resuelve con alias/tildes y se redirige 308 al canónico); `locale` de contexto | `resolveDestinationSlug`, `isValidDestinationSlug`; sin query params de filtro. |
| `/estadisticas/estaciones` | ninguno | Filtros/orden solo en estado React; no persistidos en URL. |
| `/estadisticas/estaciones/:stationId` | `stationId` string de ruta | Id exacto de `Station`; si no existe, 404. |
| `/estadisticas/barrios/:districtSlug` | `districtSlug` de ruta | Slug derivado de `slugifyDistrictName`; sin query params. |
| `/comparar/barrios/:a/:b` | dos slugs | `resolveDistrictComparisonPair`: orden canónico y 308 si están invertidos; iguales → 404. |
| `/comparar` | `dimension`, `left`, `right`, `scope` | Todos string opcionales (`validateSearch` Zod, `src/app/comparar.tsx:30`); `scope` admite opciones sintéticas como media de ciudad; ruta `noindex` y `ssr: 'data-only'`. |
| `/descubre` | `tipo` | `InsightType` exacto; inválido se ignora y no se indexa el filtro. |
| `/descubre/:year/:month/:slug` | `year`, `month`, `slug` | `year` 4 dígitos, `month` `01-12`, `slug` 1..160; ventana 36 meses; 404 si no existe/retirado/no sellado; 503 si archivo/catálogo falla. |
| `/eventos`, `/eventos/:year`, `/eventos/:year/:slug` | `year`, `slug` | `parseCityEventYear`, `isValidCityEventSlug`; año sin calendario muestra estado vacío; slug inexistente 404; sin query params de categoría aunque `getCityEvents({ category })` exista en la librería. |
| `/informes` | `sub` (solo suscripción en la UI) | No hay filtro de mes en query; el archivo lista todos los meses publicados. |
| `/informes/:month` | `month` de ruta | `isValidMonthKey`; inválido redirige a `/informes`; mes fuera de ventana devuelve fallback. |
| `/estadisticas/evolucion` | `granularity`, `month`, `metric`, `date`, `station` | Zod: `granularity` `week|day|month`; `month` `YYYY-MM`; `metric` `availability|activity`; `date` `YYYY-MM-DD`; `station` string ≤ 40. `loaderDeps` solo pasa `granularity` y `month`; el servidor ignora `month` si `granularity !== 'day'`; `metric`, `date`, `station` son estado cliente. |
| `/explorar` | `q` | `z.string().trim().max(200).optional()`; búsqueda global (`searchGlobalContent`). |
| `/dashboard` | `mode`, `stationId`, `q`, `timeWindow`, `onlyWithBikes`, `onlyWithAnchors`, `mapLat`, `mapLng`, `mapZoom`, `month`, `period`, `rankingTab`, `rankingSearch`, `rankingShowAll`, `density` | `dashboardSearchSchema` (`src/lib/dashboard-search.ts`). `timeWindow` `24h|7d|30d|365d`; booleanos `1|true`; `stationId` se coerciona a string; `month` regex; `period` enum de `PERIODS`. |
| `/dashboard/conclusiones`, `/dashboard/flujo`, `/dashboard/redistribucion`, `/dashboard/alertas` | `month`, `period`, `district`, `days`, `search`, etc. | Ver `validateSearch` en cada ruta; `dashboardAlertsSearchSchema` y `buildDashboardAlertsViewQuery` para filtros de alertas; el estado se comparte en URL. |

**Consejo para agentes**: cualquier filtro nuevo debe declararse en
`validateSearch` y, si cambia la consulta al servidor, en `loaderDeps` y en el
schema Zod del server function; si es solo visual, mantenerlo en URL con
`navigate({ search })` para no perderlo al volver. No mezclar parámetros de
pantallas distintas (`month` de informes no es `month` de evolución: en
evolución solo aplica a `granularity=day`; `stationId` del dashboard no es
`station` de evolución). Las rutas con `noindex` (filtros de `/descubre`,
`/comparar`, dashboard) no deben pasar al sitemap.

### 3.2 Verificación con datos reales disponibles

Comprobación hecha con `data/dev.db` + `public/data/distritos-zaragoza.geojson`
(no es la base de producción, pero sí datos reales de estaciones de Zaragoza):

- **Estaciones**: 275, todas `isActive = 1`; capacidades 15–41; 550 filas en
  `StationStatus` (2026-03-08 a 2026-03-10); 275 filas en
  `HourlyStationStat` (solo 2026-03-08, 1 muestra cada una); **0 filas en
  `DailyStationStat`**; 275 en `StationRanking` (una ventana, `turnoverScore = 0`,
  `totalHours = 1`); 275 en `StationPattern` y `StationHeatmapCell`; 115 alertas.
  Por tanto, con `dev.db` **no** se pueden validar ventanas de 30/31 días,
  series mensuales, informes ni fiabilidad con episodios; esas pantallas
  quedarán vacías/insuficientes.
- **Barrios**: 15 distritos en GeoJSON; los 275 puntos asignan 273 estaciones y
  dejan **2 fuera de todo polígono** (`263- 146- Pza. Serrano Berges` y
  `266- 143- Sta. Isabel: Víctor Jara`). Los 15 distritos tienen al menos una
  estación. La suma de estaciones por barrio puede ser menor que 275; no es un
  error de dato.
- **Destinos** (5 publicados, radios y coordenadas actuales; distancia Haversine
  y radio):
  - `estacion-delicias` (radio 650 m): 8 estaciones; 3 en La Almozara y 5 en
    Delicias. Su `districtSlug` declarado es `la-almozara` (el punto cae en La
    Almozara).
  - `campus-san-francisco` (750 m): 17 estaciones; 16 en Universidad y 1 en
    Delicias. Declarado `universidad`.
  - `hospital-miguel-servet` (650 m): 7 estaciones; 6 en Universidad y 1 en
    Casablanca. Declarado `universidad`.
  - `plaza-del-pilar` (550 m): 8 estaciones; 6 en Casco Histórico y 2 en Centro.
    Declarado `casco-historico`.
  - `parque-grande` (800 m): 11 estaciones; 6 en Universidad y 5 en Torrero.
    Declarado `universidad`.

Esto confirma una relación importante: **Destino → Estación cruza barrios**.
La página de destino lista y enlaza todas las estaciones del radio, pero el
barrio del destino solo enlaza los destinos cuyo `districtSlug` coincide. Por
ejemplo, `plaza-del-pilar` muestra estaciones del Centro, pero la ficha de
Centro no lista el destino; `parque-grande` muestra 5 estaciones de Torrero,
pero solo aparece en la ficha de Universidad. Si el rediseño quiere «estaciones
cercanas» o «destinos cercanos» por barrio, debe decidir si la relación es
editorial (`districtSlug`) o geográfica (radio/estaciones) y no presentar ambas
como equivalentes.

Otras relaciones verificables con estos datos:

- `Station` → barrio: se calcula en cada petición con GeoJSON; no hay FK ni
  columna de barrio en `Station`.
- `Station` → destino: `findDestinationsForStation` mira el mismo radio; es
  recíproco de Destino → Estación para los 5 destinos publicados, salvo el
  límite de 3 que aplica la ficha de estación.
- `Station` → `StationPattern`/`StationHeatmapCell`/`StationRanking`: existen
  para 275 estaciones en `dev.db`; `HourlyStationStat`/`DailyStationStat` usan
  `stationId` como FK lógica (Prisma relation con `onDelete: Cascade`).
- `MonthlyReport` → barrio: el payload guarda `district` como **nombre**, no
  slug; `MonthlyReport` → estación usa `stationId` y `stationName`.
- `Insight` → entidad: `entityType` ∈ `station|district|network`; para
  `district` el identificador útil es `entityId`/`districtSlug`; para `station`
  `entityId` es el id de `Station`. Los `related` pueden apuntar a
  `station|district|report`; no hay `destination` ni `event` en `related`
  (el evento se resuelve aparte con `resolveInsightEventLink`).
- `Evento` → estación/barrio: `analyzeCityEvent` devuelve `stations` (id, nombre,
  deltas) y `districts` (nombre, deltas) calculados desde `HourlyStationStat` y
  `buildStationDistrictMap`; la ficha de evento enlaza estaciones, pero pinta
  los barrios como texto sin enlace a `/estadisticas/barrios/:slug`.
- `Evento` ↔ `Informe`: el informe enlaza a la ficha de evento cuando
  `matchCityEventForPeriod` encuentra una coincidencia inequívoca por fechas y
  etiqueta/URL; `getCityEventReportMonths` calcula los meses que cubre un
  evento. No hay FK persistida.

### 3.3 Relaciones que todavía no existen (oportunidades de contrato)

- Destino ↔ Descubrimiento / Evento / Informe: no hay campo ni resolución.
  Añadirlo requiere ampliar tipos y loaders, no solo enlaces.
- Barrio ↔ Descubrimiento: `/descubre` no filtra por barrio; se puede filtrar
  por `insight.districtSlug` en memoria en el índice, pero el catálogo es del
  mes por defecto y no incluye todos los meses.
- Barrio ↔ Evento: el análisis devuelve nombres de barrio; falta normalizar a
  slug con `slugifyDistrictName` para enlazar a la ficha de barrio.
- Estación ↔ Evento: ya existe en la ficha de evento (`analysis.stations` enlaza
  a estación), pero no en la ficha de estación (no muestra eventos próximos o
  pasados que la afecten).
- Directorio de estaciones ↔ barrio: falta `districtSlug`/`districtName` en
  `StationDirectoryRow`.
- Informe ↔ barrio: falta slug en `MonthlyReport.districts`; se puede derivar
  con `slugifyDistrictName`, pero conviene hacerlo en el servidor para no
  duplicar la regla.

---

## 4. Modelos precalculados por ciudad

### 4.1 Aislamiento por ciudad

- `CITY` es a la vez identificador de instancia y **nombre de esquema** de
  PostgreSQL. `normalizeDatabaseSchemaName` (`src/lib/postgres-schema.ts`)
  valida el identificador; `createPostgresPrismaClient`
  (`src/lib/prisma-client.ts`) añade `options=-c search_path=<city>,public` y
  `schema: <city>` al adaptador Prisma. `getCity()` (`src/lib/db.ts`) devuelve
  el mismo valor. Las migraciones crean las tablas dentro del esquema activo.
- `src/lib/city-catalog.ts` contiene ~50 ciudades con GBFS, centro, zona horaria
  y `supportsEbikes`; no todas tienen datos ni superficies de crecimiento.
- `isGrowthCity()` (`src/lib/growth-city.ts`) solo es cierto para
  `city === 'zaragoza'`. Destinos y eventos públicos están restringidos a
  Zaragoza: fuera de Zaragoza, `listDestinations()` es `[]`, sus server
  functions lanzan `notFound()`, y `getCityEvents*` de `src/server-functions/events.ts`
  también lanzan `notFound()`.
- `Insight.cityId` viene de `getInstanceConfig().id`/`CITY` y se incluye en
  claves de catálogo y archivo (`insightsCatalogCacheKey`, `insightsArchiveKey`).
  Es la única capa que aísla explícitamente por ciudad en Redis.

### 4.2 Tablas y modelos por esquema

Definidas en `prisma/schema.prisma` (PostgreSQL, un esquema por ciudad):

| Tabla | Papel | Productor / consumidor |
| --- | --- | --- |
| `Station` | Censo: id, name, lat, lon, capacity, isActive | Ingesta GBFS (`src/jobs/bizi-collection.ts`) y `src/analytics/queries/read.ts`; asignación de barrio en memoria con GeoJSON |
| `StationStatus` | Snapshots crudos con retención de 40 días (`src/analytics/retention.ts`) | Ingesta; rollups y episodios; nunca en páginas públicas (salvo `getStationStatusHistory` para tendencia de predicción) |
| `HourlyStationStat` | Bucket horario UTC con min/max/avg/anclajes/ocupación/muestras | Rollup horario; base de perfiles, rankings, heatmap, patrones, movilidad, eventos, fiabilidad, informes e insights |
| `DailyStationStat` | Agregado diario permanente por estación | Rollup diario; serie mensual de barrios, destinos, evolución, insights y reserva del informe |
| `DailySystemStat` | Serie diaria de red (demanda, ocupación, balance, muestras) | `syncDailySystemStats` (`src/analytics/queries/daily-system.ts`); `/api/history`, insights y resiliencia del informe |
| `StationRanking` | Ranking por ventana (`windowStart`, `windowEnd`) | `runRankingRollup` cada hora; ventana de 14 días (`ANALYTICS_WINDOWS.rankingDays`); alimenta estación/barrio/comparativa |
| `StationPattern` | Perfil laborable/fin de semana × hora por estación | `runPatternRollup`; ficha de estación |
| `StationHeatmapCell` | Heatmap día de semana × hora local por estación | `runHeatmapRollup`; ficha de estación y comparativa |
| `StationAlert` | Alertas derivadas (`LOW_BIKES`, `LOW_ANCHORS`) con ventana | `runAlertRollup`; dashboard/alertas |
| `StationCriticalEpisode` | Rachas exactas `empty`/`full` (`startedAt`, `endedAt`, `durationMinutes`, `monthKey`) | `refreshMonthlyCriticalEpisodes` (job horario para mes en curso y sellado de mes cerrado); fiabilidad de barrio, informe e insights |
| `AnalyticsWatermark` | Marcas de rollups, incluida `critical-episodes:<mes>` | `src/analytics/watermarks.ts` y jobs |
| `MobilityBriefingCache` | Briefing de red cacheado en Postgres | `src/lib/network-briefing.ts` y job de analítica |
| `MonthlyReportSnapshot` | JSON completo del informe sellado (L2) | `src/lib/monthly-report.ts` / `monthly-report-snapshot.ts`; lectura de meses cerrados |
| `MonthlyReportPdf` | Bytes del PDF público por mes | `monthly-report-pdf-store.ts`; se precalienta al sellar y se sirve en `/api/reports?format=pdf` |
| `JobLock` | Bloqueos de jobs | `src/analytics/job-lock.ts`; serializa sellado, invalidación y agregación |

Ciclo de refresco relevante:

- `src/jobs/analytics-aggregation.ts`: cada hora al minuto 10 UTC (`schedule: '10 * * * *'`):
  rollup horario → ranking → heatmap → patrón → alertas → rollup diario (si
  corresponde) → retención → `DailySystemStat` → episodios del mes en curso →
  `bumpRollupVersion()` → calentado de cachés (estaciones, movilidad, histórico,
  informe del mes).
- `src/jobs/monthly-report-seal.ts`: diario 05:00 UTC; sella hasta 35 meses
  cerrados de la ventana de 36 y precalienta PDFs de los 2 más recientes.
- `src/jobs/insights-generation.ts`: diario 06:00 UTC; regenera/archiva
  descubrimientos y mantiene el catálogo público.
- `src/jobs/rebalancing-prewarm.ts`: refresca cada 15 min los informes base de
  redistribución de 7, 15 y 30 días.
- `src/jobs/bizi-collection.ts`: ingesta GBFS continua.

### 4.3 Cachés Redis y alcance por ciudad

Claves relevantes (verificar siempre en el código antes de añadir una nueva):

- **Con versión de rollup** (`getRollupVersion` / `bumpRollupVersion`,
  `src/lib/cache/rollup-version.ts`):
  `analytics:daily-demand:days=...`, `analytics:monthly-demand:limit=...`,
  `analytics:system-hourly-profile:days=...:month=...`,
  `analytics:hourly-mobility-signals:...`,
  `analytics:station-hourly-profiles:days=...`,
  `analytics:station-daily-demand:days=...`,
  `analytics:stations-latest`,
  `district-reliability:critical-episodes:days=...:rollup=...`,
  `district-reliability:monthly-demand:months=...:rollup=...`,
  `evolution:meta:<rollup>`, `evolution:series:<granularity>:<month|all>:<rollup>`,
  `mobility:...:rollup=...`, `predictions:...` (con TTL propio), etc.
- **Sin versión de rollup**: `reports:monthly:v2:live|sealed:<mes>`,
  `rebalancing-report:v2:days=...:base`, `rebalancing:global-metrics:days=...`,
  `rebalancing:time-band-metrics:v2:days=...`, `mobility:conclusions:month=...`.
- **Con `cityId` explícito**: `insights:catalog:...:<cityId>:<mes>:config=...`
  y `insights:archive:...:<cityId>:<mes>`.
- **Datos estáticos en código**: destinos (`src/lib/destinations.ts`), eventos
  (`src/lib/city-events.ts`), archivo de prensa (`src/lib/zaragoza-archive.ts`),
  distritos (`public/data/distritos-zaragoza.geojson`).

**Aviso de aislamiento**: salvo las claves de insights, las cachés de rollups,
informes, evolución, redistribución y fiabilidad **no incluyen `cityId`**. Si
varias instancias comparten el mismo Redis (o el mismo proceso con distinto
`CITY`), colisionan. El modelo asume un despliegue/Redis por ciudad. Si el
rediseño va a compartir Redis entre ciudades, hay que prefijar las claves o
demostrar que cada instancia es aislada; no asumirlo.

### 4.4 Capas de datos y divergencias conocidas

- `HourlyStationStat` es la fuente primaria de la mayoría de superficies
  analíticas; `DailyStationStat` se usa para meses, destinos (90 días),
  evolución y parte de insights. No siempre coinciden al día: los rollups
  diarios se generan con retraso (`rollupDailyDelayMinutes = 90`) y el día en
  curso se calcula en vivo en `DailySystemStat`/evolución.
- `getMonthlyDemandCurve` prefiere `DailyStationStat` y cae a
  `HourlyStationStat` si no hay filas diarias (`src/analytics/queries/read.ts`).
  `getDailyDemandCurve` usa siempre `HourlyStationStat`. Un mismo mes puede
  diferir ligeramente entre superficies.
- `getHistorical`/insights mezclan `monthDaily` (de `HourlyStationStat`) con
  `DailySystemStat` por día, priorizando la fila con más muestras
  (`normalizeDailyRows`); no sumar ambas series.
- `StationCriticalEpisode` se recalcula desde `StationStatus`; fuera de la
  retención de 40 días los meses antiguos solo sobreviven en
  `MonthlyReportSnapshot`/PDF/archivo de insights. Un backfill que borre
  episodios puede degradar meses ya sellados; hay que invalidar el informe.
- `data/dev.db` es una base SQLite antigua con datos de muestra (275 estaciones,
  sin `DailyStationStat` ni episodios). No es el esquema Prisma actual de
  PostgreSQL (`MonthlyReportSnapshot`, `MonthlyReportPdf`,
  `StationCriticalEpisode`, `DailySystemStat`, etc. pueden no existir allí).
  Sirve para pruebas relacionales offline, no para medir cobertura.

---

## 5. Oportunidades para eventos y evolución

### 5.1 Eventos

Lo que ya existe y debe preservarse:

- Modelo `CityEventDefinition`/`CityEvent` (`src/lib/city-events.ts`):
  `id`, `slug`, `year`, `title`, `summary`, `description`, `category`
  (`festivo`, `festival`, `deporte`, `cultura`, `educacion`, `tradicion`,
  `servicio`), `from`/`to` (fechas locales `Europe/Madrid`, inclusivas),
  `isPublicHoliday`, `holidayScope`, `location`, `affectedDistricts`, `source`,
  `verification`, `archiveKey`, `cancelled`. Estado calculado:
  `scheduled|completed|cancelled`.
- Calendarios estáticos 2026 y 2027; 37 entradas (27 festivos, 3 festival, 2
  deporte, 2 tradición, 3 educación); categorías `cultura`/`servicio` existen en
  el tipo pero no tienen entradas. Solo Zaragoza (`isGrowthCity`).
- Análisis puro `analyzeCityEvent` (`src/lib/city-event-analysis.ts:1196`):
  4 días equivalentes por día de evento (mismo día de la semana, hasta 12
  semanas), exclusión de otros eventos, cobertura de estaciones ≥ 90 %,
  detección de DST, comparación anterior y posterior, disponibilidad, horas,
  estaciones y barrios afectados (umbral de afectación 10 %), limitaciones y
  nota de no causalidad. Futuros, en curso y cancelados no tienen análisis
  histórico por diseño.
- Páginas `/eventos`, `/eventos/:year`, `/eventos/:year/:slug`; detalle con
  fuentes, verificación, gráfico comparativo, estaciones enlazadas, barrios,
  ediciones anteriores, informes mensuales relacionados y eventos relacionados.
  El índice y el año no tienen filtros por query; agrupan por año/categoría y
  enlazan a meses.
- Integración con informe (`monthEvents` + `matchCityEventForPeriod`), insights
  (`event_impact`, solo Zaragoza, solo verificados y finalizados, sin duplicar
  el calendario de instancia) y buscador global.

Oportunidades concretas para el rediseño:

1. **Eventos futuros y en curso**: hoy la ficha devuelve `analysis` vacío con
   `kind: future|ongoing` en lugar de mostrar contexto de calendario y enlaces a
   meses/ediciones. Una tarjeta de «próximo evento» puede usar
   `getCityEvents({ year, category, now })` sin inventar análisis; respetar
   `noindex` para futuros/pendientes y no mostrar cifras como si fueran
   observadas.
2. **Relaciones por barrio y destino**: `affectedDistricts` y `location`
   (`latitude`, `longitude`, `radiusMeters`) ya están en el tipo pero no se
   usan en el calendario actual. Si se rellenan con fuente verificada, se puede
   relacionar evento ↔ barrio (slug) y evento ↔ destino (radio), y enlazar los
   barrios del análisis con `/estadisticas/barrios/:slug`. Mantener la regla de
   no inventar geometría si falta fuente.
3. **Filtros y URL**: `getCityEvents` ya acepta `year` y `category`; el índice
   no expone `categoria` en `validateSearch`. Añadirlo como filtro de UI con
   `noindex` y canonical a `/eventos` sería barato, pero requiere
   actualizar `getCityEventsIndexData`, la ruta y la analítica.
4. **Cronología y meses**: el detalle ya enlaza `reportMonths`; se puede
   enlazar también al bloque de eventos del informe o a descubrimientos del
   mismo mes. Evitar duplicar la lógica de matching: usar
   `matchCityEventForPeriod`/`getCityEventReportMonths`.
5. **Calendario por instancia**: para otras ciudades, la vía existente es
   `SERVICE_CALENDAR_JSON` (`holidays` + `events` con `kind`
   `event|strike|works|weather`) y `collectEventImpactCalendar`; el calendario
   público de Zaragoza no debe filtrarse a otras instancias. No hardcodear
   nuevos eventos de ciudad fuera de `city-events.ts`.
6. **Analítica de producto**: el diccionario (`src/lib/analytics/events.ts` y
   `docs/analytics/event-dictionary.md`) no tiene eventos específicos para
   fichas de evento, filtros de eventos ni reproducción de evolución; se usan
   genéricos (`public_page_view`, `entity_select`, `cta_click`,
   `navigation_click`). Si se añaden eventos nuevos, actualizar catálogo,
   diccionario y pruebas, y respetar propiedades allowlist (sin IDs, slugs ni
   texto libre).

### 5.2 Evolución

Lo que ya existe:

- Ruta `/estadisticas/evolucion` (`src/app/estadisticas/evolucion.tsx`),
  servidores `getEvolutionPageData`/`getEvolutionSeries`
  (`src/server-functions/evolution.ts`), modelo puro
  `buildEvolutionSeries` (`src/lib/evolution-model.ts:224`), consultas
  `src/analytics/queries/evolution.ts`.
- Fuente principal `DailyStationStat`; si no hay filas diarias cae a
  `HourlyStationStat` (365 días) y cierra el último día con el snapshot vivo
  (`fetchStations`, día UTC). `getEvolutionCoverage` informa `source:
  daily|hourly|none`.
- Granularidades `week|day|month` (`bucketKeyForDay`); etiquetas es-ES; marcos
  con `observedCount`, `stationCount`, `isPartial`, `bikesAvailable`,
  `occupancyAvg`, `activityAvg`, `values` por estación. Huecos: `STALE_FRAMES`
  (día 1, semana 2, mes 0); los valores heredados van `stale: true`, con
  `demand: 0`, y no deben contarse como observados. Umbral de `isPartial`:
  `observedCount < 85 % del máximo` o cobertura de días < 80 %.
- `EvolutionSeries` incluye `findings` (estaciones con datos, bicis, ocupación,
  rotación, primeras/últimas observaciones recientes; no son aperturas/cierres
  oficiales). Colores/leyendas en `evolution-model.ts:478-524`.
- `EvolutionClient` usa `evolutionSeriesQueryOptions` con `staleTime` 5 min;
  `granularity`/`month` se cargan en servidor; `metric`, `date`, `station` se
  validan en la URL pero se resuelven en cliente. `month` solo se aplica a
  `granularity=day`; `week`/`month` usan la ventana histórica completa
  (`resolveWindow`, `src/lib/evolution-series.ts`).
- Caché: `evolution:meta:<rollup>` 300 s; serie 300 s abierta / 86 400 s mes
  cerrado; la versión de rollup invalida al cambiar.

Oportunidades concretas:

1. **Superponer eventos**: `city-events.ts` ya da fechas y estados; se pueden
   marcar en la línea temporal (solo Zaragoza, respetando `cancelled` y sin
   atribuir causalidad) y enlazar a `/eventos/:year/:slug`. No hay que tocar
   `DailyStationStat`; es una capa de presentación/contrato de `EvolutionSeries`.
2. **Filtros de barrio/estación/destino**: hoy `station` es selección de una
   estación y no hay filtro por barrio ni destino. `EvolutionStationMeta` tiene
   id/lat/lon/capacity/isActive; para barrio hay que unir con GeoJSON
   (`buildStationDistrictMap`) y decidir si se agrega o solo se resalta. Para
   destino, reutilizar `findDestinationsForStation`/radios, sin duplicar
   Haversine.
3. **Hacer el estado compartible y SSR cuando aplique**: `metric`, `date` y
   `station` ya están en `validateSearch`; si se quiere que el HTML inicial
   respete el filtro, hay que pasarlos por `loaderDeps`/server function y no
   dejar que solo el cliente los aplique. Mantener la regla de que `month` solo
   tiene sentido con `granularity=day` (o ampliar el contrato explícitamente).
4. **Evitar mezclas de fuente**: `DailyStationStat` y el snapshot vivo del día
   actual pueden discrepar; documentar en UI la fuente (`meta.source`) y la
   diferencia entre valor observado y heredado (`stale`). No convertir huecos
   en cero.
5. **Cronología con informes y descubrimientos**: `EvolutionSeries` no enlaza
   a estación, barrio, informe ni descubrimiento. Añadir `stationId`/`slug` a
   las tarjetas de detalle y un enlace a `/informes/:mes` para el marco activo
   es una integración barata si se conserva el contrato de frames.
6. **Rendimiento**: la serie semanal/mensual puede recorrer muchos buckets; la
   agregación ya se hace en servidor y se cachea por rollup. No mover el
   cálculo de `buildEvolutionSeries` al cliente ni consultar `StationStatus`
   crudo.

### 5.3 Oportunidades transversales de evolución del dato

- **Unificar la normalización temporal** (sección 2) antes de añadir gráficos
  comparativos en informes/barrios; de lo contrario el rediseño amplificará
  cifras que no cuadran entre superficies.
- **Exponer cobertura y método en cada superficie**: ya existen
  `ActivityIndexHint`, `MetricEvidence`, `DataStateNotice`, `metric-registry`
  y `metodologia`; reutilizarlos en lugar de crear etiquetas propias. La
  cobertura debe ser la misma que la del modelo (`coverage`, `periods`,
  `reliability.coverage`, `insight.coverage`), no una estimación de UI.
- **No usar `StationStatus` crudo en páginas públicas**: el coste y la retención
  de 40 días lo desaconsejan; usar rollups, episodios, informes sellados y
  catálogos. La excepción existente es la tendencia reciente de predicciones
  (`getStationStatusHistory`, ventana corta) y el cálculo de episodios.
- **Conservar `isGrowthCity`**: destinos y eventos son de Zaragoza; si se
  generalizan, definir primero el contrato de datos por ciudad (GeoJSON,
  catálogo editorial, calendario) antes de quitar el gate.

---

## 6. Consejos operativos para agentes del rediseño

1. **Preservar contratos públicos**: no renombrar rutas, parámetros, campos de
   `/api/reports`, `/api/*`, ni cambiar redirecciones 308. Las URLs históricas
   `/estaciones/:id`, `/barrios/:slug` y `/informes-mensuales-bizi-zaragoza`
   deben seguir redirigiendo. No tocar BiciRadar.
2. **No añadir migraciones ni escrituras**: los modelos actuales cubren los
   recorridos; cualquier necesidad nueva de datos debe justificarse y, en Fase
   0, solo documentarse. No escribir en Postgres desde componentes de UI.
3. **Separar cálculo y presentación**: reutilizar `destinations.ts`,
   `district-reliability.ts`, `district-comparison.ts`, `temporal-comparison.ts`,
   `insights/*`, `monthly-report.ts`, `evolution-model.ts`, `format.ts`,
   `months.ts`, `data-state.ts`. No duplicar fórmulas, umbrales, ventanas ni
   redondeos en JSX.
4. **Un test por contrato antes de tocar una ventana**: para 31 vs 30 usar
   `buildMonthlyTemporalComparison` con julio/junio (31/30) y febrero bisiesto;
   para barrios usar `buildDistrictMonthlyEvolution` con meses de distinta
   duración; para evolución usar frames con huecos y `stale`. No actualizar
   snapshots de informes sellados sin invalidarlos.
5. **Fechas y zona horaria**: pasar `nowIso` explícito en modelos puros; no
   usar `new Date()` dentro de ellos. Si se toca un corte de mes, probar
   `Europe/Madrid` cerca de las 23:00–00:00 UTC y DST. Distinguir `YYYY-MM` de
   `YYYY-MM-DD` y día local de día UTC.
6. **Ciudad antes que nada**: comprobar `CITY`, `getInstanceConfig().id`,
   `isGrowthCity()` y el `schema` de Prisma antes de asumir datos de Zaragoza.
   Si se añade una caché Redis, incluir `cityId` o documentar que el despliegue
   es de una sola ciudad.
7. **Datos reales vs QA**: no usar `data/dev.db` como verdad de producción ni
   confundir fixtures de `tests/helpers` con observaciones reales. Si no hay
   PostgreSQL accesible, dejar constancia en la entrega y validar la lógica con
   los modelos puros y tests; no inventar cifras para capturas.
8. **Enlaces y estado**: los filtros nuevos deben ir en `validateSearch` +
   `loaderDeps` si afectan al servidor; los filtros solo visuales deben
   persistir en URL si el usuario espera «volver» o compartir. No exponer IDs
   de estación/barrio en propiedades de analítica si la allowlist no lo
   permite; usar `entity_type`/tokens.
9. **SEO e idioma**: mantener `noindex` en filtros/comparativas y estados
   degradados, canonical correcto, JSON-LD existente y las dos versiones
   (`es`/`en`) cuando se añadan textos. No romper `buildSeoHead` ni las
   migas `src/lib/breadcrumbs.ts`.
10. **Archivos propios**: en el rediseño, un agente por propietario de archivos;
    este documento es la referencia de datos de Fase 0. No modificar
    `docs/redesign/implementation-plan.md` ni `progress.md` desde aquí.
