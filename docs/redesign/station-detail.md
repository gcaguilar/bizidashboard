# Entrega 2 · Ficha pública de estación

Referencia auditada: `fc39ac73` (main, sin commits). Alcance: solo ficha
`/estadisticas/estaciones/$stationId`, sus componentes/datos exclusivos y su
módulo i18n (`station.ts`). No se tocaron directorio, portada, cabecera, footer,
`src/styles.css`, `InteriorHeader`/`RelatedContent` ni módulos comunes.

## Auditoría del original (`fc39ac73`)

La ficha original (`src/app/estadisticas/estaciones/$stationId.tsx`, 312 líneas)
ya tenía capacidades que se conservan:

- Ruta canónica con `stationId` interno opaco; 404 real para IDs inexistentes;
  redirección histórica `/estaciones/:id` sin cambios.
- SEO: title/description con `{name}`, `{system}`, `{city}` y `{brand}`;
  canonical, hreflang recíproco, `og:image` dinámico
  (`/api/og/station?stationId=…`), JSON-LD de `WebPage`, `FAQPage` y
  `BreadcrumbList`; `noindex, follow` si no hay datos.
- Skeleton de carga, error propio y 404 propio; favoritos en `localStorage`,
  compartir con `ShareButton`, estado ciudadano, avisos de vacía/llena.
- Métricas actuales (bicis, huecos, capacidad, ocupación), resumen, predicción
  a 30/60 min con aviso de estimación y precisión medida, comparativa con el
  barrio, mejores horas, franjas de mayor/menor ocupación, destinos cercanos y
  alternativas del mismo barrio.
- i18n es/en en `src/lib/i18n/messages/station.ts`.

Gaps detectados:

- La jerarquía no destacaba el estado actual ni la hora de la última
  observación; estado, alerta y métricas competían en bloques separados.
- No había mapa local; el mapa pesado (MapLibre) no debe cargarse en esta
  ficha.
- No había acciones de «cómo llegar» ni «comparar»; los enlaces de barrio y
  alternativas no se localizaban en inglés.
- Las alternativas solo mostraban nombre/disponibilidad del mismo barrio, sin
  distancia; si no había alternativas, la sección desaparecía.
- La predicción solo mostraba bicis, no los huecos previstos por horizonte.
- «Mejor hora» ocultaba el fin de semana si no había datos de ese tipo de día.
- No había bloque de fiabilidad con periodo, ni enlaces reales a
  descubrimientos. Además, la primera versión de esta entrega mostraba el ID
  interno como «Nº {id}», lo que es incorrecto cuando el ID interno y el número
  público no coinciden (por ejemplo, ID interno `270` → estación `22` «Delicias
  Llegadas»).
- No se usaban `InteriorHeader` ni `RelatedContent` del sistema de diseño.

## Cambios realizados

### Ficha y componentes exclusivos

- `src/app/estadisticas/estaciones/$stationId.tsx`
  - `InteriorHeader` con H1 único, migas `SiteBreadcrumbs`, descripción con el
    antetítulo `Ficha pública de estación` (conserva el texto esperado por la
    prueba e2e), chip de número público verificado, enlace localizado al barrio
    y acciones: favorito, compartir, cómo llegar, comparar y mapa/dashboard.
  - El loader y la URL siguen usando el **ID interno** (`params.stationId` y
    `appRoutes.stationDetail(station.id)`). El chip visible **nunca** usa el ID
    interno: `resolveStationPublicIdentity` reutiliza sin editar el helper
    `parseStationIdentity` del directorio, que extrae el número público
    únicamente si el nombre lo trae verificado (`22- Delicias Llegadas` → `Nº
    22` con ID interno `270`). Si el nombre no aporta un número verificado, el
    chip `Nº` se omite por completo.
  - `StationCurrentStatus`, mapa local, alternativas, predicción, mejores horas,
    fiabilidad, comparativa de barrio, bloque de barrio, franjas, destinos y
    `RelatedContent` para descubrimientos reales.
  - `head`: se conserva title/description/canonical/hreflang/OG y se añade
    `noindex, follow` si la estación no es indexable según la política central
    (el `noindex` sin datos ya existía). JSON-LD conserva `WebPage`, `FAQPage` y
    `BreadcrumbList`.
  - Error y 404 usan también `InteriorHeader`; se conservan sus copy y enlaces
    de recuperación.
- `_components/StationCurrentStatus.tsx` (nuevo): estado actual jerárquico con
  badge ciudadano, última observación localizada por zona horaria de la
  instancia, métricas grandes, barra de ocupación con `role="progressbar"`,
  aviso de vacía/llena/buena y resumen. No inventa datos si falta la hora.
- `_components/StationLocalMap.tsx` (nuevo): SVG local ligero y determinista
  (sin teselas, sin MapLibre, sin peticiones externas) con la estación y hasta
  4 alternativas por coordenadas reales; `role="img"`, `<title>`, `<desc>`,
  leyenda textual y Distancias en línea recta. Si faltan coordenadas muestra
  estado explícito. Enlaces externos a OpenStreetMap solo con coordenadas
  válidas.
- `_components/StationAlternatives.tsx` (nuevo): alternativas ordenadas por
  distancia real (`distanceMeters`), con distancia formateada, disponibilidad
  visible incluso cuando es 0, badge de estado, pista si la estación actual está
  vacía/llena y estado vacío visible si no hay alternativas; enlaces localizados
  es/en.
- `_components/StationReliabilityCard.tsx` (nuevo): muestra los porcentajes ya
  calculados de tiempo sin bicis y tiempo sin huecos (`emptyShare`/`fullShare`)
  junto al periodo (`windowStart`–`windowEnd`) y horas observadas cuando el
  ranking los aporta. Sin datos → `DataStateNotice empty`; con un solo
  indicador → `partial`. No calcula una fórmula nueva de fiabilidad.
- `_components/StationPredictionCard.tsx`: mantiene la estimación honesta y
  añade, por horizonte (30/60 min), los huecos libres previstos ya presentes en
  `predictedAnchorsFree`; se conservan avisos de confianza baja, precisión no
  medida y disclaimer.
- `_components/StationBestTime.tsx`: muestra siempre laborables y fin de semana
  en tarjetas separadas; si un tipo de día no tiene datos suficientes lo indica
  con copy propio y mantiene el `DataStateNotice` global de cobertura.
- `_components/StationDetailSkeleton.tsx`: copy localizado y `aria-busy`.
- `src/lib/station-detail.ts` (nuevo): formateo localizado de fecha/hora y
  periodo, URLs de cómo llegar/OpenStreetMap solo con coordenadas válidas y
  `resolveStationPublicIdentity`, que delega en `parseStationIdentity` del
  directorio (sin modificar el directorio) para obtener el número público
  verificado y el nombre visible.
- `src/lib/i18n/messages/station.ts`: mismas claves existentes conservadas; se
  añaden copy es/en del estado actual, mapa, alternativas vacías, fiabilidad,
  descubrimientos, predicción de huecos, día sin datos y carga. El placeholder
  de `station.hero.stationNumber` pasa a ser `{number}` para dejar explícito
  que no recibe el ID interno.

### Datos (aditivo, sin fórmulas nuevas)

- `src/lib/seo-stations.ts` amplía el payload de la ficha:
  - `station.recordedAt` desde el snapshot existente.
  - `relatedStations`: hasta 4 estaciones por distancia real reutilizando
    `distanceMeters` de `nearest-station.ts`; incluye coordenadas, capacidad y
    disponibilidad. Se conserva `toRelatedStationSummary` por compatibilidad.
  - `reliability`: ventana y `emptyShare`/`fullShare` ya calculados por
    `buildStationComparisonMetrics` a partir del ranking de disponibilidad
    existente; no se recalcula nada en UI.
  - `relatedInsights`: lecturas públicas cacheadas de descubrimientos
    (`getCachedPublicInsights`) que coinciden con la estación o su barrio; si no
    hay relación real o la caché falla, devuelve `[]`.
  - `indexable` desde la decisión SEO central.
- `src/lib/station-prediction-view.ts`: añade `anchors` a partir de
  `predictedAnchorsFree`; sin cambios en el modelo predictivo.

### Diseño, i18n, multiciudad y teclado

- Estilo de interiores/portada con tokens semánticos y utilidades `.ui-*`
  (`ui-page-hero`, `ui-section-card`, `ui-metric-card`, `ui-surface-block`,
  `ui-chip`, `ui-primary-button`, `ui-inline-action`), compatible con claro y
  oscuro; sin CSS global ni hex nuevos.
- Todo el copy nuevo pasa por `station.ts` en es/en y por los parámetros
  `{system}`, `{city}`, `{brand}` de la instancia. No hay «Zaragoza» fijo en la
  ficha; destinos y descubrimientos dependen de sus catálogos/instancia.
- Teclado: un solo H1, secciones con `aria-labelledby`, acciones y tarjetas con
  `TrackedLink`/`TrackedAnchor` y foco visible global, SVG como `role="img"` con
  título/descripción, barra con `role="progressbar"`, avisos con `role="status"`
  y estados vacío/parcial con `DataStateNotice`.

## Pruebas ejecutadas

- `bunx vitest run tests/station-detail.test.tsx tests/data-state-render.test.tsx tests/i18n-station.test.ts tests/i18n-station-children.test.ts tests/estacion-growth.test.ts tests/lib/station-prediction-view.test.tsx tests/lib/station-prediction-accuracy.test.tsx tests/station-best-time.test.ts tests/station-district-comparison.test.ts tests/data-state-surfaces.test.ts`
  → **10 archivos, 54 pruebas superadas**.
- `tests/station-detail.test.tsx` (nuevo, 11 pruebas): helpers de fecha/periodo
  y enlaces, caso explícito ID interno `270` → estación pública `Nº 22` y
  omisión de `Nº` sin número verificado, SEO/noindex/ID interno, estado actual,
  alternativas con ceros y vacío, mapa SVG y degradación sin coordenadas,
  fiabilidad con/ sin periodo, predicción de bicis y huecos, y horarios
  laborables/fin de semana.
- `bunx oxlint` sobre todos los archivos propios de la entrega → sin avisos.
- `bunx tsc --noEmit`: sin errores en archivos de esta entrega. El árbol de
  trabajo compartido tiene errores de TypeScript y algún fallo de prueba en
  archivos de otras entregas en curso (`descubre`, `global-search`, informes,
  tests de distritos), ajenos a este alcance.
- No se ejecutó build global ni commits.

## Límites y pendientes

- No hay PostgreSQL/Redis de producción accesibles en este entorno ni servidor
  levantado; no se hicieron capturas ni e2e de navegador. La validación visual
  y de interacción real queda pendiente para la QA integrada de la entrega.
- Descubrimientos: se muestran solo coincidencias reales del catálogo público
  cacheado (mes público actual, indexables, de la estación o su barrio). Si la
  caché no está disponible o no hay coincidencias, `RelatedContent` no pinta
  sección; no se inventan enlaces ni se consulta el archivo histórico completo.
- Destinos: se mantiene el catálogo editorial existente (solo ciudades con
  catálogo, hoy crecimiento/Zaragoza); en otras instancias la sección no aparece.
- Número público: depende de que el nombre de la estación incluya el prefijo
  verificado que reconoce `parseStationIdentity` (p. ej. `22- Delicias
  Llegadas`). Si no lo incluye no se muestra `Nº`; nunca se cae al ID interno.
- Alternativas: máximo 4 por distancia en línea recta, no por ruta peatonal;
  si faltan coordenadas de origen o de otras estaciones la lista puede quedar
  vacía y se muestra el estado vacío. La disponibilidad es la del snapshot actual.
- Fiabilidad: depende de que el ranking de disponibilidad exista y traiga
  ventana; si solo hay una métrica se marca parcial y no se rellena la otra con
  cero. El periodo es el de la ventana del ranking (14 días según el contrato
  actual), no un cálculo propio de la ficha.
- Predicción: sigue siendo `historical-baseline-v1`; los huecos previstos son
  el `predictedAnchorsFree` ya calculado por el modelo y no una observación.
  No se añadió una métrica de precisión por horizonte distinta de la existente.
- Enlaces externos de cómo llegar/OpenStreetMap dependen de coordenadas válidas
  y abren un sitio de terceros; no se añadió mapa de teselas ni geocodificación.
- El botón de favorito y compartir son componentes compartidos existentes: no
  se modificaron sus tamaños táctiles ni su lógica; conservan foco y ARIA.
- `progress.md` y el resto de documentación de rediseño no se editaron desde
  esta ficha.
