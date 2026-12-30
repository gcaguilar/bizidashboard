# Motor automático de descubrimientos

## 1. Situación inicial

No existía un sistema de hallazgos automáticos. Había diagnósticos y conclusiones
dentro del dashboard y de los informes mensuales, pero sin entidades propias, sin URLs
permanentes ni puntuación de relevancia reutilizable.

## 2. Funcionalidades reutilizadas

- Agregados históricos: `DailySystemStat`, `DailyStationStat`, `HourlyStationStat`
  (métricas mensuales por estación), `StationCriticalEpisode`, rankings, calendario de
  servicio (`src/lib/service-calendar.ts`).
- `temporal-comparison`, `service-anomalies`, `months`, `timezone`, `format`,
  `format.ts` (`formatRatioDelta`, `formatRatioMagnitude`, etc.).
- Caché Redis (`src/lib/cache/*`), jobs (`defineCronJob`, `acquireJobLock`, Sentry
  monitor), `buildSeoHead`, `structured-data`, `breadcrumbs`, `PublicPageViewTracker`,
  `TrackedLink`, `ShareButton`, `PageShell`, `SiteBreadcrumbs`.

## 3. Cambios realizados

### Dominio puro (`src/lib/insights/`)

- `types.ts`: `Insight`, `InsightsCatalog`, `InsightsDataset`, `InsightCandidate`,
  `InsightType` con los 14 tipos del plan.
- `config.ts`: pesos configurables (magnitud 30, relevancia 20, calidad 20, novedad 15,
  actualidad 15), umbrales de calidad y cobertura, `minIndexScore`, lista de tipos
  desactivables por entorno (`INSIGHTS_DISABLED_TYPES`), versión de metodología.
- `math.ts`: ratios seguros, cuantiles/mediana/MAD, días, meses, hash.
- `scoring.ts`: puerta de calidad previa (`evaluateInsightQuality`) y cálculo de
  relevancia 0–100; un hallazgo sin cobertura suficiente nunca se publica por mucha
  puntuación que tenga en otros factores.
- `slug.ts` y `copy.ts`: slugs estables, etiquetas, formato de unidades/variaciones,
  textos prudentes (porcentaje vs puntos porcentuales, sin causalidad).
- `rules/`: una regla por tipo, con contexto normalizado y salvaguardas:
  - `station_improvement` / `station_decline`: actividad media por día activo frente al
    mes anterior, excluyendo estaciones nuevas/retiradas/inactivas o sin línea base.
  - `district_improvement`: agregación de estaciones activas comparables por barrio.
  - `activity_record` / `availability_record`: récords con ventana histórica explícita,
    días completos y sin tratar empates como récord.
  - `longest_empty` / `longest_full`: rachas máximas de episodios críticos con umbral.
  - `peak_hour_change`: cambio de hora punta comparando perfiles horarios con mínimo de
    muestras.
  - `unusual_day`: detección robusta por día de la semana (mediana + MAD; z ≥ 2,5 o
    desviación ≥ 35 % si MAD = 0).
  - `weekend_pattern`: laborables vs fin de semana con medianas y exclusión de festivos.
  - `night_activity`: peso del movimiento neto 22:00–05:59, variación en puntos
    porcentuales.
  - `seasonal_change` y `year_comparison`: mismo mes histórico o año anterior, con
    normalización por días y emparejamiento de días equivalentes si el mes está en curso.
  - `event_impact`: días atípicos que coinciden con eventos del calendario. Respeta
    el calendario configurado por instancia (con prioridad y sin duplicar identidad) y,
    solo en Zaragoza, lo completa con las entradas verificadas y ya finalizadas del
    calendario público (`city-events.ts`) según el `nowIso` del catálogo. Otras
    ciudades no reciben el calendario público. Sin coincidencias no genera hallazgos,
    mantiene el lenguaje de coincidencia temporal y no atribuye causalidad.

### Carga de datos (`source.ts`)

- Adaptador inyectable (`InsightsSourceLoaders`) y adaptador vivo que lee los agregados
  existentes: sin escanear `StationStatus` crudo ni N+1 por estación.
- Cada fuente degrada por separado a vacío, marca `degraded` y nunca convierte ausencia
  de muestras en cero.

### Catálogo y caché (`catalog.ts`)

- `buildInsightsCatalog` puro y determinista para un `nowIso`.
- Deduplicación por firma/clave, supresión de repeticiones sin cambio relevante frente
  al catálogo del mes anterior (salvo récords/anomalías), límites por tipo y total.
- Caché Redis versionada por esquema/metodología/ciudad/mes: 24 h para meses cerrados y
  30 min para el mes en curso; si Redis falla, recalcula sin romper; catálogo degradado
  no se cachea como bueno.
- API: `getInsightsCatalog`, `getInsightBySlug`, `getFeaturedInsight`,
  `regenerateInsightsCatalog`, `invalidateInsightsCatalog`.

### Automatización (`src/jobs/insights-generation.ts`)

- Job diario `0 6 * * *` UTC con `defineCronJob`, monitor Sentry
  `insights-generation`, `acquireJobLock` y liberación en `finally`; idempotente.
- Registrado en `src/jobs/standalone.ts` (arranque diferido y parada).

### Páginas (`src/server-functions/insights.ts`, `src/app/descubre*`)

- `/descubre`: destacado, filtros por tipo (`?tipo=`), facetas, estado vacío honesto,
  canonical a `/descubre`, `noindex` en filtros; cada tarjeta enlaza al detalle.
- `/descubre/:year/:month/:slug`: `notFound()` real si no existe; titular, dato
  destacado, periodo, comparación contextual, gráfico SVG ligero, interpretación,
  cobertura, metodología, enlaces a estaciones/barrios/informes relacionados,
  `ShareButton`, fecha de actualización, JSON-LD `Article` + `BreadcrumbList`, migas,
  canonical, OG y `noindex` si no es indexable. Los hallazgos `event_impact` enlazan
  además a `/eventos/:year/:slug` solo cuando la etiqueta y las fechas coinciden
  inequívocamente con una única ficha pública verificada y finalizada
  (`src/lib/insights/event-links.ts`); si hay ambigüedad o discrepancia no se enlaza.
- `src/server-functions/insights.ts` expone también `getFeaturedInsightData` para
  portada.

### Integración

- `appRoutes.insights({ type })` y `appRoutes.insight(year, month, slug)`; `/descubre`
  en el registro de rutas.
- Sitemap: `/descubre` en el registro; detalles solo con `insight.indexable === true` y
  catálogo no degradado, con `updatedAt` como `lastmod`.
- Buscador global: grupo `Descubrimientos` con título, resumen, tipo y entidad.
- Portada: bloque «¿Sabías que…?» con hallazgo destacado (si existe) y enlace a
  `/descubre`; tarjeta «Descubre la ciudad».
- Analítica: `route_key` `insights` / `insight_detail` y vistas con
  `PublicPageViewTracker`.

## 4. Archivos

- `src/lib/insights/*` (nuevo)
- `src/server-functions/insights.ts` (nuevo)
- `src/jobs/insights-generation.ts` (nuevo) y `src/jobs/standalone.ts`
- `src/app/descubre/index.tsx`, `src/app/descubre.$year.$month.$slug.tsx`
- `src/lib/global-search.ts`, `src/app/sitemap[.]xml.ts`, `src/lib/routes.ts`,
  `src/server-functions/home.server.ts`, `src/app/index.tsx`
- `tests/insights-*.test.ts`

## 5. Migraciones necesarias

Ninguna. No hay tabla nueva: el catálogo es determinista y cacheado; si en el futuro se
quiere histórico editorial se valorará una tabla aditiva.

## 6. Impacto en rendimiento

- Sin recorrido del histórico completo por visita: se leen agregados y el catálogo se
  sirve desde Redis; el job diario precalcula.
- Reglas puras en memoria sobre el dataset acotado del mes y su referencia; sin N+1.
- El detalle lee catálogo/archivo en modo solo lectura; si el archivo o el catálogo no están disponibles responde 503, y un slug inexistente o retirado 404. La caché incluye hash de configuración y el mes recién cerrado no se publica hasta pasar la gracia de sellado. Los slugs retirados se excluyen inmediatamente de índice, portada, buscador y sitemap.

## 7. Pruebas ejecutadas

- `tests/insights-rules.test.ts`, `tests/insights-catalog.test.ts`,
  `tests/insights-source.test.ts`, `tests/insights-job.test.ts` (43 pruebas en verde):
  periodos sin datos, estaciones nuevas/eliminadas/inactivas, meses incompletos y de
  distinta duración, valores extremos, DST/festivos, duplicados, división por cero,
  regeneración idempotente, deduplicación, días equivalentes, porcentaje vs puntos
  porcentuales, puerta de calidad, pesos, desactivación de tipos y reglas.
- `tests/insights-events.test.ts` (8 pruebas) junto con `insights-rules` y
  `insights-source` (38 pruebas en verde): coincidencia con evento público
  verificado y finalizado, exclusión de pendientes/futuros, prioridad del calendario
  de instancia, deduplicación, aislamiento de otras ciudades, enlace inequívoco a
  ficha, rechazo de ambigüedad y lenguaje sin causalidad.
- Tests existentes de jobs (`tests/jobs/standalone.test.ts`), analítica y
  `PublicPageViewTracker` ejecutados.

## 8. Limitaciones y trabajo pendiente

- `event_impact` combina el calendario configurable de la instancia
  (`SERVICE_CALENDAR_JSON`) con el calendario público de Zaragoza únicamente para la
  instancia de Zaragoza y solo con entradas `verification: verified` y estado
  `completed` en el `nowIso` del catálogo; pendientes, canceladas y futuras quedan
  fuera. Si varios eventos comparten fecha, la coincidencia elige la primera entrada
  determinista (priorizando el calendario de instancia) y emite un único hallazgo por
  día.
- El enlace a `/eventos/:year/:slug` exige coincidencia exacta de fechas y de
  identidad de la etiqueta con una única ficha pública verificada y finalizada en el
  momento de generación del hallazgo; si la ficha no existe, cambia de fechas o hay
  ambigüedad, el hallazgo se muestra sin enlace. El calendario público es estático
  (2026–2027) y no se amplía con fechas no verificadas.
- Sin eventos de instancia ni coincidencia pública no se generan hallazgos de impacto
  de eventos.
- El historial editorial usa instantáneas versionadas en Redis sin TTL (ver `13-archive.md`), con retirada explícita y lectura tras regeneración. La durabilidad depende de la persistencia y copias de Redis; no sustituye un backup.
- OG dinámico del detalle conectado mediante `/api/og/growth`; las claves inválidas no se cachean.
