# Plan adaptado al repositorio — Crecimiento DatosBizi

Fecha: 2026-12-30

## 1. Punto de partida

La auditoría (`docs/growth/00-audit.md`) confirma que las bases de observatorio ya existen:
SEO técnico, informes, comparador, fichas de estación/barrio, buscador, analítica con
consentimiento, caché y jobs. El plan original se adapta para **no duplicar** esas piezas y
construir encima de ellas.

## 2. Alcance de esta entrega

### Entrega A — Destinos (`/destinos`, `/destinos/:slug`)

- **Datos:** `src/lib/destinations.ts` con 5 destinos piloto: Estación Zaragoza-Delicias,
  Campus San Francisco (Universidad de Zaragoza), Hospital Miguel Servet, Plaza del Pilar y
  Parque Grande José Antonio Labordeta. Coordenadas, alias, categoría, descripción, radio y
  nota de fuente aproximada.
- **Cálculo puro:** distancia haversine, estaciones dentro del radio, estación más cercana,
  alternativas, resumen de disponibilidad y mejores franjas horarias cuando existan datos.
- **Loader:** `src/server-functions/destinations.ts` sobre `fetchStations` y perfiles
  horarios cacheados; degrada sin datos.
- **Páginas:** índice y detalle con SEO único, canonical, JSON-LD `Place`, migas, enlaces a
  estaciones/barrio/mapa/BiciRadar, aviso de distancia en línea recta y `ShareButton`.
- **No hacer:** no tocar `routes.ts`, `sitemap`, buscador global, portada ni catálogo de
  analítica (lo integra el orquestador).

### Entrega B — Motor de descubrimientos (`/descubre`)

- **Reglas deterministas:** tipos priorizados (`station_improvement`, `station_decline`,
  `district_improvement`, `activity_record`, `availability_record`, `longest_empty`,
  `longest_full`, `peak_hour_change`, `unusual_day`, `weekend_pattern`, `night_activity`,
  `seasonal_change`, `year_comparison`, `event_impact`) con requisitos mínimos de cobertura.
- **Relevancia:** puntuación 0–100 configurable (magnitud 30, relevancia 20, calidad 20,
  novedad 15, actualidad 15) y puerta de calidad previa.
- **Seguridad estadística:** periodos equivalentes, días de misma semana, normalización de
  meses, exclusión de días incompletos, división segura, sin causalidad, deduplicación y
  language prudente.
- **Fuentes:** agregados existentes (`DailySystemStat`, `DailyStationStat`,
  `HourlyStationStat`, `StationCriticalEpisode`, rankings, informes mensuales sellados) y
  utilidades de `temporal-comparison`, `service-anomalies`, `months`, `timezone`.
- **Persistencia/caché:** sin migración de base de datos en esta entrega; catálogo
  determinista cacheado en Redis y recalculable. Job de precalentamiento con
  `defineCronJob` + `acquireJobLock` y registro en `src/jobs/standalone.ts`.
- **Páginas:** `/descubre` (índice y filtros por tipo), detalle permanente con slug estable,
  gráfico ligero, interpretación, cobertura, metodología, enlaces a entidad/informe,
  compartir y fecha de actualización. `noindex` cuando cobertura sea insuficiente.
- **No hacer:** no tocar `routes.ts`, `sitemap`, buscador global, portada ni catálogo de
  analítica.

### Entrega C — Calendario y acontecimientos (`/eventos`)

- **Datos:** `src/lib/city-events.ts` con calendario 2026 y 2027 (festivos, vacaciones,
  eventos deportivos, fiestas, conciertos, etc.) con fuente, fecha de verificación, categoría
  e `isPublicHoliday`. Reutilizar `zaragozaArchive`/`press` cuando aporten fuentes.
- **Análisis puro:** comparación con días equivalentes (4 anteriores y 4 posteriores si hay
  datos), exclusión de días incompletos y otros eventos mayores, variación absoluta/relativa,
  cobertura, límites de interpretación; futuro sin resultados históricos.
- **Páginas:** `/eventos`, `/eventos/:year` y `/eventos/:year/:slug` con contexto, fechas y
  fuente, indicadores, gráfico/distribución horaria si hay datos, limitaciones, relacionados,
  JSON-LD `Event`/`Place` cuando corresponda y migas.
- **No hacer:** no modificar `monthly-report` ni `routes.ts`/sitemap/buscador/analítica
  (el orquestador enlazará después).

### Entrega D — Integración transversal (orquestador)

- Registro de rutas en `src/lib/routes.ts` (`appRoutes`, `getIndexablePublicRouteRegistry`,
  redirecciones si aplica).
- Sitemap con criterios de calidad (solo destinos publicados, eventos pasados/futuros con
  fuente, descubrimientos con cobertura suficiente).
- Buscador global y header: nuevos grupos (`Destinos`, `Acontecimientos`, `Descubrimientos`)
  con tolerancia a tildes/alias.
- Portada: bloque «¿Sabías que…?» con hallazgo destacado y accesos a destinos/eventos.
- Analítica: ampliar catálogo con eventos de destino/descubrimiento/evento y documentar.
- Enlaces internos en estaciones, barrios, informes y prensa.
- Documentación: `docs/growth/01..12` y actualización de `ROADMAP.md`.

## 3. Criterios de aceptación globales

- `bun run lint`, `bun run test` y `bun run build` en verde.
- Las rutas existentes y `/api/*` mantienen contrato.
- URLs nuevas con canonical, metadatos, JSON-LD, migas y `noindex` cuando falten datos.
- Contenido sin cifras ficticias; toda cifra sale de datos reales o se muestra estado vacío.
- Sin dependencias nuevas ni servicios de pago.
- Responsive y modo oscuro conservados (clases `ui-*` y tokens existentes).
- Analítica respeta consentimiento y no envía datos personales.
- Documentar decisiones, archivos, pruebas y limitaciones.

## 4. Plan de ejecución por subagentes

| Subagente | Alcance | Propiedad de archivos |
|---|---|---|
| 1 | Destinos | `src/lib/destinations.ts`, `src/server-functions/destinations.ts`, `src/app/destinos/**`, tests nuevos de destinos |
| 2 | Motor de descubrimientos | `src/lib/insights/**`, `src/server-functions/insights.ts`, `src/app/descubre/**`, `src/jobs/insights-generation.ts`, `src/jobs/standalone.ts`, tests nuevos de insights |
| 3 | Calendario y eventos | `src/lib/city-events.ts`, `src/lib/city-event-analysis.ts`, `src/server-functions/events.ts`, `src/app/eventos/**`, tests nuevos de eventos |
| 4 | Integración y validación | Resto de archivos compartidos (`routes.ts`, `sitemap`, `global-search`, home, analytics, docs) y revisión final |

Cada subagente debe leer `CONTEXT.md`, `docs/product/datosbizi-observatorio.md`,
`docs/growth/00-audit.md`, `docs/growth/PLAN.md` y los patrones de las secciones existentes
antes de escribir. No puede modificar archivos fuera de su propiedad sin justificarlo.

## 5. Fuera de alcance de esta entrega

- Páginas de barrio ampliadas y `/comparar/barrios/:a/:b` (se deja documentado como
  siguiente paso; requiere refactor del árbol de rutas de `/comparar`).
- Widgets `/embed` (siguiente entrega; requiere revisar cabeceras `X-Frame-Options`/CSP).
- OG dinámico de nuevas entidades (se puede añadir después reutilizando `og-cards.ts`).
- Migración a tablas propias de descubrimientos/eventos (solo si se necesita histórico
  editorial; documentado como decisión aplazada).
