# Páginas de destinos

## 1. Situación inicial

No existían páginas de destinos. El planificador (`/planificar`) y las fichas de
estación cubrían parte del trayecto, pero no había landings por lugar con estaciones
cercanas, disponibilidad actual, alternativas y mejores horarios.

## 2. Funcionalidades reutilizadas

- Red de estaciones y estado actual vía `fetchStations` (`/api/stations`).
- Perfiles horarios y demanda diaria cacheados (`fetchCachedStationHourlyProfiles`,
  `fetchCachedStationDailyDemand` de `src/lib/analytics-series.ts`).
- Componentes y utilidades: `PageShell`, `SiteBreadcrumbs`, `PublicPageViewTracker`,
  `TrackedLink`, `TrackedAnchor`, `ShareButton`, `StationStatusBadge`, `buildSeoHead`,
  `structured-data`, `format.ts`, `breadcrumbs.ts`.
- Enlaces a BiciRadar (`/biciradar`), mapa de estaciones y ficha de estación.

## 3. Cambios realizados

### Modelo y lógica pura (`src/lib/destinations.ts`)

- `Destination` con `slug`, `name`, `category`, `aliases`, `description`, `lat`, `lon`,
  `searchRadius`, `published`, `districtName`, `districtSlug`, `sourceNote`.
- Cinco destinos piloto publicados:
  1. `estacion-delicias` — Estación Zaragoza-Delicias.
  2. `campus-san-francisco` — Campus San Francisco (Universidad de Zaragoza).
  3. `hospital-miguel-servet` — Hospital Universitario Miguel Servet.
  4. `plaza-del-pilar` — Plaza del Pilar.
  5. `parque-grande` — Parque Grande José Antonio Labordeta.
- Coordenadas aproximadas tomadas de OpenStreetMap con nota de verificación y radio de
  búsqueda prudente; deben validarse con trabajo de campo antes de ajustar radio.
- Funciones puras: normalización de texto/slug, búsqueda por slug/alias con tolerancia a
  tildes y mayúsculas, distancia haversine, filtrado por radio, estación más cercana,
  alternativas, resumen de disponibilidad, mejores franjas horarias con umbral mínimo de
  muestras, resumen histórico de demanda, comparación entre estaciones, formato de
  distancia aproximada, URL de mapa OSM, FAQ específica y degradación sin datos.
- Utilidades para enlazado interno: `findDestinationsForStation` y
  `findDestinationsForDistrict`.

### Datos de página (`src/server-functions/destinations.ts`)

- `getDestinationsIndexData` y `getDestinationDetailData` con `createServerFn`.
- Si falla la red de estaciones se marca `stationDataAvailable=false` y no se muestran
  cifras; si fallan los agregados horarios/diarios se devuelve estado vacío, nunca ceros.

### Páginas

- `/destinos` (`src/app/destinos/index.tsx`): listado con disponibilidad resumida por
  destino, estación más cercana, enlaces a detalle, BiciRadar y estaciones; breadcrumbs,
  `CollectionPage` + `ItemList` JSON-LD, metadatos únicos, canonical y responsive.
- `/destinos/:slug` (`src/app/destinos/$slug.tsx`): disponibilidad de bicis/anclajes en
  estaciones cercanas, estación más cercana, alternativas con distancia aproximada en
  línea recta, histórico, mejores horarios para recoger/devolver, comparación breve,
  enlace a mapa, BiciRadar, fichas de estación, FAQ, `Place` + `BreadcrumbList` +
  `FAQPage` JSON-LD y `ShareButton`. Slug desconocido → `notFound()` real (404).
- Enlaces añadidos desde la ficha de estación (`Destinos cercanos`) y desde la ficha de
  barrio (`Destinos en <barrio>`).

### Integración

- `appRoutes.destinations()` y `appRoutes.destination(slug)` en `src/lib/routes.ts`.
- Registro en `getIndexablePublicRouteRegistry` (`/destinos`) y entradas de detalle en
  `sitemap.xml`.
- Entradas `Destinos` en el buscador global (`src/lib/global-search.ts`) con alias.
- Enlace en el bloque de portada «Descubre la ciudad» y navegación de pie/buscador.
- `route_key` de analítica (`destinations`, `destination_detail`) y vistas con
  `PublicPageViewTracker` (`destination_hub` / `destination_detail`).

## 4. Migraciones necesarias

Ninguna. No se añade tabla ni cambio de esquema; los datos son estáticos (destinos) y
dinámicos de fuentes existentes.

## 5. Impacto en rendimiento

- Sin consultas nuevas a `StationStatus`: se reutilizan `/api/stations` y las funciones
  cacheadas de perfiles/demanda.
- Cálculo en memoria sobre 5 destinos; sin N+1.
- La página no carga MapLibre: enlaza al mapa existente y a OSM.

## 6. Pruebas ejecutadas

- `tests/destinations.test.ts` (16 pruebas): pilotos publicados, normalización de
  tildes/alias, haversine, radio y orden, degradación sin estaciones, alternativas,
  resumen de disponibilidad, comparación, formato de distancia, mejores horarios con
  umbral de muestras, demanda histórica, FAQ sin datos inventados.
- Verificación manual con `bunx vitest run` de las suites de rutas, sitemap, navegación
  e i18n afectadas.

## 7. Limitaciones y trabajo pendiente

- Coordenadas y radios pendientes de validación de campo.
- Las distancias son geográficas aproximadas en línea recta, indicado en la interfaz.
- OG dinámico por destino conectado vía `/api/og/growth?kind=destination`.
- Índice y fichas traducidos al inglés y servidos bajo `/en/destinos` con canonical/hreflang; los nombres de estación y barrio siguen siendo datos.
